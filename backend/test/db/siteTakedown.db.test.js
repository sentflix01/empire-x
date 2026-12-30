'use strict';

/**
 * Websites can be reported and taken down (DECISIONS 2026-12-18) against a
 * real Postgres: a signed-in visitor reports a site, an admin takes it down
 * from the report or from the Websites tab, the public address answers
 * "unavailable" (410) and the owner sees why, the site leaves every public
 * list, the owner cannot edit, republish or delete it, an appeal or an admin
 * restore brings it back with its old status, and every step is audit-logged.
 */
const request = require('supertest');
const express = require('express');

jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../utils/mailer', () => ({
  sendCustomEmail: jest.fn(async () => undefined),
  sendOrderConfirmation: jest.fn(async () => undefined),
}));

const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const migrate116 = require('../../db/migrate116');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/showrooms', require('../../routes/showrooms'));
  app.use('/api/moderation', require('../../routes/moderation'));
  app.use('/api/appeals', require('../../routes/appeals'));
  app.use('/api/admin', require('../../routes/admin'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

let app; let admin; let admin2; let owner; let visitor;
const users = [];
let seq = 0;

async function newUser() { const u = await createUser(); users.push(u); return u; }
async function site(status = 'published') {
  seq += 1;
  const slug = `takedown-test-${Date.now()}-${seq}`;
  const row = await one(
    `INSERT INTO showrooms (owner_id, title, category, status, slug, sections) VALUES ($1, 'Takedown test shop', 'Retail', $2, $3, '[]') RETURNING id, slug`,
    [owner.id, status, slug],
  );
  return row;
}

beforeAll(async () => {
  await migrate116(pool);
  app = buildApp();
  admin = await newUser();
  admin2 = await newUser();
  owner = await newUser();
  visitor = await newUser();
  await pool.query("UPDATE users SET role = 'admin' WHERE id = ANY($1::uuid[])", [[admin.id, admin2.id]]);
});
afterAll(async () => {
  const ids = users.map((u) => u.id);
  await pool.query("DELETE FROM reports WHERE reporter_id = ANY($1::uuid[]) OR (target_type = 'showroom' AND target_id IN (SELECT id FROM showrooms WHERE owner_id = ANY($1::uuid[])))", [ids]);
  await pool.query("DELETE FROM appeals WHERE decision_id IN (SELECT id FROM moderation_decisions WHERE target_type = 'showroom' AND target_id IN (SELECT id FROM showrooms WHERE owner_id = ANY($1::uuid[])))", [ids]);
  await pool.query("DELETE FROM moderation_decisions WHERE target_type = 'showroom' AND target_id IN (SELECT id FROM showrooms WHERE owner_id = ANY($1::uuid[]))", [ids]);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  await pool.query('DELETE FROM showrooms WHERE owner_id = ANY($1::uuid[])', [ids]);
  for (const id of ids) await deleteUser(id);
});

describe('migrate116', () => {
  it('is idempotent and refuses to publish a taken-down site at the database', async () => {
    await migrate116(pool);
    const s = await site('draft');
    await pool.query("UPDATE showrooms SET status = 'archived', removed_at = NOW() WHERE id = $1", [s.id]);
    await expect(pool.query("UPDATE showrooms SET status = 'published' WHERE id = $1", [s.id]))
      .rejects.toThrow(/showrooms_removed_not_published/);
  });
});

describe('reporting a website', () => {
  it('accepts a report on the site itself, and the queue shows the site with its address', async () => {
    const s = await site();
    const res = await request(app).post('/api/moderation/report').set(auth(visitor))
      .send({ target_type: 'showroom', target_id: s.id, reason: 'scam', details: 'Fake shop' });
    expect(res.status).toBeLessThan(300);
    const queue = await request(app).get('/api/moderation/reports?status=pending&limit=200').set(auth(admin));
    expect(queue.status).toBe(200);
    const row = queue.body.find((r) => r.target_type === 'showroom' && r.target_id === s.id);
    expect(row).toBeDefined();
    expect(row.target_owner_id).toBe(owner.id);
    expect(row.target_preview).toContain('Takedown test shop');
    expect(row.target_link).toBe(`/showroom/${s.slug}`);
    expect(row.target_removed).toBe(false);
  });
});

describe('takedown from a report', () => {
  it('hides the site, answers 410 at its address, tells the owner and the reporter, and keeps the row', async () => {
    const s = await site();
    await request(app).post('/api/moderation/report').set(auth(visitor)).send({ target_type: 'showroom', target_id: s.id, reason: 'scam' });
    const report = await one("SELECT id FROM reports WHERE target_type = 'showroom' AND target_id = $1", [s.id]);
    const act = await request(app).post(`/api/moderation/reports/${report.id}/action`).set(auth(admin))
      .send({ action: 'remove_content', reason: 'Sells items it does not have' });
    expect(act.status).toBe(200);

    const row = await one('SELECT status, status_before_removal, removed_at, removed_by, removal_reason FROM showrooms WHERE id = $1', [s.id]);
    expect(row.status).toBe('archived');
    expect(row.status_before_removal).toBe('published');
    expect(row.removed_at).not.toBeNull();
    expect(row.removed_by).toBe(admin.id);

    const pub = await request(app).get(`/api/showrooms/slug/${s.slug}`);
    expect(pub.status).toBe(410);
    expect(pub.body.error).toBe('site_unavailable');
    expect(pub.body.removal_reason).toBeUndefined();
    const own = await request(app).get(`/api/showrooms/slug/${s.slug}`).set(auth(owner));
    expect(own.status).toBe(410);
    expect(own.body.is_owner).toBe(true);
    expect(own.body.removal_reason).toBe('Sells items it does not have');
    // The address with the site's number gives the same answers (it showed the owner a normal draft).
    const pubById = await request(app).get(`/api/showrooms/${s.id}`);
    expect(pubById.status).toBe(410);
    expect(pubById.body).toEqual({ error: 'site_unavailable', message: 'This website is unavailable.' });
    const ownById = await request(app).get(`/api/showrooms/${s.id}`).set(auth(owner));
    expect(ownById.status).toBe(410);
    expect(ownById.body).toMatchObject({ is_owner: true, removal_reason: 'Sells items it does not have' });
    expect(ownById.body.removed_by).toBeUndefined();

    const notice = await one("SELECT title FROM notifications WHERE user_id = $1 AND type = 'moderation' ORDER BY created_at DESC LIMIT 1", [owner.id]);
    expect(notice.title).toBe('Your website was taken down');
    const told = await one("SELECT body FROM notifications WHERE user_id = $1 AND type = 'moderation' ORDER BY created_at DESC LIMIT 1", [visitor.id]);
    expect(told.body).toContain('We took the website down');
  });
});

describe('a taken-down site', () => {
  let s;
  beforeAll(async () => {
    s = await site();
    const res = await request(app).post(`/api/admin/showrooms/${s.id}/takedown`).set(auth(admin)).send({ reason: 'Impersonates another business' });
    expect(res.status).toBe(200);
  });

  it('is gone from the public lists and the sitemap', async () => {
    const list = await request(app).get('/api/showrooms');
    expect(JSON.stringify(list.body)).not.toContain(s.id);
    const sitemap = await request(app).get('/api/showrooms/sitemap-data');
    expect(JSON.stringify(sitemap.body)).not.toContain(s.slug);
  });

  it('cannot be edited, republished or deleted by its owner', async () => {
    const put = await request(app).put(`/api/showrooms/${s.id}`).set(auth(owner)).send({ status: 'published' });
    expect(put.status).toBe(423);
    expect(put.body.error).toBe('site_taken_down');
    const del = await request(app).delete(`/api/showrooms/${s.id}`).set(auth(owner));
    expect(del.status).toBe(423);
    expect(await one('SELECT id FROM showrooms WHERE id = $1', [s.id])).toBeDefined();
  });

  it('shows in the admin Websites tab as taken down', async () => {
    const res = await request(app).get('/api/admin/showrooms?filter=taken_down&q=takedown-test').set(auth(admin));
    expect(res.status).toBe(200);
    const row = res.body.showrooms.find((r) => r.id === s.id);
    expect(row.removal_reason).toBe('Impersonates another business');
    expect(row.owner_email).toBe(owner.email);
  });

  it('can be appealed, and a reversed appeal brings it back live', async () => {
    const decision = await one("SELECT id FROM moderation_decisions WHERE target_type = 'showroom' AND target_id = $1", [s.id]);
    const mine = await request(app).get('/api/appeals/mine').set(auth(owner));
    expect(mine.status).toBe(200);
    expect(JSON.stringify(mine.body)).toContain(decision.id);
    const filed = await request(app).post('/api/appeals').set(auth(owner))
      .send({ decision_id: decision.id, statement: 'This is my own shop; here is my trade licence number.' });
    expect(filed.status).toBe(201);
    const appealId = filed.body.id ?? filed.body.appeal?.id;
    const decided = await request(app).post(`/api/appeals/${appealId}/decide`).set(auth(admin2))
      .send({ outcome: 'reversed', note: 'Licence checked' });
    expect(decided.status).toBe(200);
    const row = await one('SELECT status, removed_at FROM showrooms WHERE id = $1', [s.id]);
    expect(row.status).toBe('published');
    expect(row.removed_at).toBeNull();
    // The fixture has no paid business, so only its owner passes the plan gate; the 410 is gone.
    expect((await request(app).get(`/api/showrooms/slug/${s.slug}`).set(auth(owner))).status).toBe(200);
    expect((await request(app).get(`/api/showrooms/${s.id}`).set(auth(owner))).status).toBe(200);
  });
});

describe('admin takedown and restore', () => {
  it('need a reason, refuse a site that does not exist, and are audit-logged', async () => {
    const s = await site('draft');
    expect((await request(app).post(`/api/admin/showrooms/${s.id}/takedown`).set(auth(admin)).send({})).status).toBe(422);
    expect((await request(app).post('/api/admin/showrooms/00000000-0000-4000-8000-000000000000/takedown').set(auth(admin)).send({ reason: 'x' })).status).toBe(404);
    expect((await request(app).post(`/api/admin/showrooms/${s.id}/takedown`).set(auth(visitor)).send({ reason: 'x' })).status).toBe(403);

    expect((await request(app).post(`/api/admin/showrooms/${s.id}/takedown`).set(auth(admin)).send({ reason: 'Spam site' })).status).toBe(200);
    const again = await request(app).post(`/api/admin/showrooms/${s.id}/takedown`).set(auth(admin)).send({ reason: 'Spam site' });
    expect(again.body.already_down).toBe(true);

    expect((await request(app).post(`/api/admin/showrooms/${s.id}/restore`).set(auth(admin)).send({})).status).toBe(422);
    const restored = await request(app).post(`/api/admin/showrooms/${s.id}/restore`).set(auth(admin)).send({ reason: 'Owner removed the spam' });
    expect(restored.status).toBe(200);
    expect(restored.body.status).toBe('draft');
    expect((await request(app).post(`/api/admin/showrooms/${s.id}/restore`).set(auth(admin)).send({ reason: 'again' })).status).toBe(404);

    const actions = (await pool.query("SELECT action FROM audit_logs WHERE entity_type = 'showroom' AND entity_id = $1 ORDER BY created_at", [s.id])).rows.map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(['showroom.takedown', 'showroom.restore']));
  });

  it('an admin cannot take down their own website', async () => {
    const mine = await one(
      `INSERT INTO showrooms (owner_id, title, category, status, slug, sections) VALUES ($1, 'Admin shop', 'Retail', 'draft', $2, '[]') RETURNING id`,
      [admin.id, `takedown-admin-${Date.now()}`],
    );
    const res = await request(app).post(`/api/admin/showrooms/${mine.id}/takedown`).set(auth(admin)).send({ reason: 'test' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('SELF_ACTION');
  });
});
