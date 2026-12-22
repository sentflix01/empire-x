'use strict';

/**
 * Website history against real Postgres (DECISIONS 2026-12-22, Step 14):
 * what an Update replaces is kept, 10 at most, for the owner only, and goes
 * with the website and the account.
 */
const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');
const { anonymizeAccount, exportAccountData } = require('../../lib/accountData');
const { deleteBusinessRecord } = require('../../lib/businessDeletion');
const { KEPT_VERSIONS } = require('../../lib/showroomHistory');

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use('/api/showrooms', require('../../routes/showrooms'));
app.use('/api/businesses/:businessId', require('../../routes/publishAcknowledgements'));

const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const text = (t) => JSON.stringify([{ type: 'about', title: 'About us', content: t }]);
const put = (u, id, body) => request(app).put(`/api/showrooms/${id}`).set(auth(u)).send(body);
const list = (u, id) => request(app).get(`/api/showrooms/${id}/versions`).set(auth(u));
const open = (u, id, v) => request(app).get(`/api/showrooms/${id}/versions/${v}`).set(auth(u));

/** Confirms what "Before you publish" asks for these sections, as an owner does in Studio. */
async function confirmTopics(u, businessId) {
  const { body } = await request(app).post(`/api/businesses/${businessId}/publish-check`).set(auth(u)).send({ sections: text('one') });
  await request(app).post(`/api/businesses/${businessId}/acknowledgements`).set(auth(u)).send({ topics: body.missing }).expect(201);
}

const remove = (u, id, v) => request(app).delete(`/api/showrooms/${id}/versions/${v}`).set(auth(u));

let owner; let stranger; let admin; let bizId;
beforeAll(async () => {
  [owner, stranger, admin] = await Promise.all([createUser(), createUser(), createUser()]);
  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.id]);
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  await confirmTopics(owner, bizId);
});
afterEach(() => { delete process.env.FF_WEBSITE_HISTORY; });
afterAll(async () => { for (const u of [owner, stranger, admin]) await deleteUser(u.id); });

/** A live site holding `first`. */
async function site(first = 'one', status = 'published') {
  const { rows: [s] } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, slug, category, sections, status) VALUES ($1,$2,'Selam',$3,'Food',$4,$5) RETURNING id`,
    [owner.id, bizId, `selam-${tag()}`, text(first), status]);
  return s.id;
}
const kept = async (id) => {
  const { rows } = await pool.query('SELECT sections FROM showroom_versions WHERE showroom_id=$1 ORDER BY replaced_at DESC, id DESC', [id]);
  return rows.map((r) => JSON.parse(r.sections)[0].content);
};

it('keeps the version an Update replaces and gives it back whole', async () => {
  const id = await site('one');
  expect((await list(owner, id)).body).toEqual({ versions: [] });
  expect((await put(owner, id, { status: 'published', title: 'Selam 2', sections: text('two') })).status).toBe(200);
  const res = await list(owner, id);
  expect(res.status).toBe(200);
  expect(res.headers['cache-control']).toBe('private, no-store');
  expect(res.body.versions).toEqual([{ id: expect.any(String), title: 'Selam', replaced_at: expect.any(String) }]);
  const v = await open(owner, id, res.body.versions[0].id);
  expect(v.body).toMatchObject({ title: 'Selam', category: 'Food', sections: text('one') });
  expect(v.body).not.toHaveProperty('owner_id');
  // Opening a version changes nothing on the live site.
  expect((await pool.query('SELECT title FROM showrooms WHERE id=$1', [id])).rows[0].title).toBe('Selam 2');
});

it('keeps nothing for an Update that changes no content, or for draft edits', async () => {
  const id = await site('one');
  await put(owner, id, { status: 'published', sections: text('one') });
  expect(await kept(id)).toEqual([]);
  const draft = await site('one', 'draft');
  await put(owner, draft, { sections: text('two') });
  expect(await kept(draft)).toEqual([]);
});

it('keeps the live version when a site is unpublished, once', async () => {
  const id = await site('one');
  await put(owner, id, { status: 'draft' });
  await put(owner, id, { sections: text('draft words') });
  expect(await kept(id)).toEqual(['one']);
  await put(owner, id, { status: 'published', sections: text('one') });
  await put(owner, id, { status: 'published', sections: text('two') });
  expect(await kept(id)).toEqual(['one']);
});

it('works the same for a Demo site, whose 24-hour window restarts', async () => {
  const demo = await createUser();
  await pool.query('UPDATE users SET is_demo=TRUE WHERE id=$1', [demo.id]);
  const { rows: [s] } = await pool.query(
    `INSERT INTO showrooms (owner_id, title, category, sections, status, expires_at) VALUES ($1,'D','Food',$2,'published', NOW() + INTERVAL '1 minute') RETURNING id`, [demo.id, text('one')]);
  const res = await put(demo, s.id, { status: 'published', sections: text('two') });
  expect(res.status).toBe(200);
  expect(new Date(res.body.expires_at).getTime()).toBeGreaterThan(Date.now() + 23 * 3600 * 1000);
  expect(await kept(s.id)).toEqual(['one']);
  await deleteUser(demo.id);
});

it('keeps nothing when the Update is refused', async () => {
  const id = await site('one');
  expect((await put(owner, id, { sections: 'not json' })).status).toBe(400);
  expect((await put(stranger, id, { sections: text('two') })).status).toBe(403);
  expect(await kept(id)).toEqual([]);
});

it(`keeps the last ${KEPT_VERSIONS}, newest first`, async () => {
  const id = await site('v0');
  for (let i = 1; i <= KEPT_VERSIONS + 2; i += 1) await put(owner, id, { sections: text(`v${i}`) });
  const want = Array.from({ length: KEPT_VERSIONS }, (_, i) => `v${KEPT_VERSIONS + 1 - i}`);
  expect(await kept(id)).toEqual(want);
  expect((await list(owner, id)).body.versions).toHaveLength(KEPT_VERSIONS);
});

it('two updates at once each keep the version they replaced', async () => {
  const id = await site('one');
  const done = await Promise.all(['two', 'three'].map((t) => put(owner, id, { sections: text(t) })));
  expect(done.map((r) => r.status)).toEqual([200, 200]);
  const live = JSON.parse((await pool.query('SELECT sections FROM showrooms WHERE id=$1', [id])).rows[0].sections)[0].content;
  expect([...(await kept(id)), live].sort()).toEqual(['one', 'three', 'two']);
});

it('is for the owner only, admins included, and only through its own site', async () => {
  const id = await site('one'); const other = await site('x');
  await put(owner, id, { sections: text('two') });
  const v = (await list(owner, id)).body.versions[0].id;
  for (const u of [stranger, admin]) {
    expect((await list(u, id)).status).toBe(404);
    expect((await open(u, id, v)).status).toBe(404);
    expect((await remove(u, id, v)).status).toBe(404);
  }
  expect((await remove(owner, other, v)).status).toBe(404);
  expect(await kept(id)).toEqual(['one']);
  expect((await request(app).get(`/api/showrooms/${id}/versions`)).status).toBe(401);
  expect((await open(owner, other, v)).status).toBe(404);
  expect((await open(owner, id, 'not-an-id')).status).toBe(404);
});

it('is closed while a site is taken down', async () => {
  const id = await site('one');
  await put(owner, id, { sections: text('two') });
  const v = (await list(owner, id)).body.versions[0].id;
  await pool.query("UPDATE showrooms SET status='archived', removed_at=NOW() WHERE id=$1", [id]);
  expect((await list(owner, id)).status).toBe(423);
  expect((await open(owner, id, v)).status).toBe(423);
  expect((await remove(owner, id, v)).status).toBe(423);
  expect(await kept(id)).toEqual(['one']);
});

it('the owner deletes one version; the others and the live site stay', async () => {
  const id = await site('one');
  await put(owner, id, { sections: text('two') });
  await put(owner, id, { sections: text('three') });
  const v = (await list(owner, id)).body.versions[0].id;
  expect((await remove(owner, id, v)).body).toEqual({ success: true });
  expect(await kept(id)).toEqual(['one']);
  expect((await remove(owner, id, v)).status).toBe(404);
  expect((await pool.query('SELECT sections FROM showrooms WHERE id=$1', [id])).rows[0].sections).toBe(text('three'));
});

it('drops section types that were retired since', async () => {
  const id = await site('one');
  await pool.query('INSERT INTO showroom_versions (showroom_id, owner_id, title, category, sections) VALUES ($1,$2,$3,$4,$5)',
    [id, owner.id, 'Old', 'Food', JSON.stringify([{ type: 'testimonials' }, { type: 'about' }])]);
  const v = (await list(owner, id)).body.versions[0].id;
  expect(JSON.parse((await open(owner, id, v)).body.sections)).toEqual([{ type: 'about' }]);
});

it('a version that breaks a rule made later still opens whole; Update then names the problem', async () => {
  const id = await site('one');
  const long = JSON.stringify([{ type: 'about', title: 'About us', content: 'x'.repeat(6000) }]);
  await pool.query('INSERT INTO showroom_versions (showroom_id, owner_id, title, category, sections) VALUES ($1,$2,$3,$4,$5)', [id, owner.id, 'Old', 'Food', long]);
  const v = (await list(owner, id)).body.versions[0].id;
  const { body } = await open(owner, id, v);
  expect(body.sections).toBe(long);
  const refused = await put(owner, id, { status: 'published', sections: body.sections });
  expect(refused.status).toBe(400);
  expect(refused.body.field).toBe('sections[0].content');
});

it('a version above the plan the business has now is refused on Update, and the live site stays', async () => {
  const id = await site('one');
  const pro = JSON.stringify([{ type: 'live_location_tracking' }]);
  await pool.query("UPDATE business_subscriptions SET tier='normal' WHERE business_id=$1", [bizId]);
  const before = await kept(id);
  const refused = await put(owner, id, { status: 'published', sections: pro });
  expect(refused.status).toBe(402);
  expect(refused.body).toMatchObject({ error: 'subscription_required', requiredTier: 'pro' });
  expect((await pool.query('SELECT sections, status FROM showrooms WHERE id=$1', [id])).rows[0]).toMatchObject({ status: 'published' });
  expect(await kept(id)).toEqual(before);
});

it('is in the account export', async () => {
  const id = await site('one');
  await put(owner, id, { sections: text('two') });
  const data = await exportAccountData(owner.id);
  expect(data.showroom_versions.some((v) => v.showroom_id === id && v.sections === text('one'))).toBe(true);
});

it('goes with the business', async () => {
  const seller = await createUser();
  const { businessId } = await createPublicBusiness(seller.id);
  await confirmTopics(seller, businessId);
  const { rows: [s] } = await pool.query(`INSERT INTO showrooms (owner_id, business_id, title, category, sections, status) VALUES ($1,$2,'B','Food',$3,'published') RETURNING id`, [seller.id, businessId, text('one')]);
  await put(seller, s.id, { sections: text('two') });
  expect(await kept(s.id)).toEqual(['one']);
  const client = await pool.connect();
  try { await client.query('BEGIN'); await deleteBusinessRecord(client, businessId, seller.id); await client.query('COMMIT'); } finally { client.release(); }
  expect(await kept(s.id)).toEqual([]);
  await deleteUser(seller.id);
});

it('goes with the website, and with the account', async () => {
  const id = await site('one');
  await put(owner, id, { sections: text('two') });
  await request(app).delete(`/api/showrooms/${id}`).set(auth(owner)).expect(200);
  expect(await kept(id)).toEqual([]);

  const leaver = await createUser();
  const { businessId } = await createPublicBusiness(leaver.id);
  await confirmTopics(leaver, businessId);
  const { rows: [s] } = await pool.query(`INSERT INTO showrooms (owner_id, business_id, title, category, sections, status) VALUES ($1,$2,'L','Food',$3,'published') RETURNING id`, [leaver.id, businessId, text('one')]);
  await put(leaver, s.id, { sections: text('two') });
  expect(await kept(s.id)).toEqual(['one']);
  await anonymizeAccount(pool, leaver.id);
  expect(await kept(s.id)).toEqual([]);
  await deleteUser(leaver.id);
});

it('flag off: updates still work, nothing is kept, the history is closed', async () => {
  const id = await site('one');
  await put(owner, id, { sections: text('two') });
  process.env.FF_WEBSITE_HISTORY = 'false';
  expect((await put(owner, id, { sections: text('three') })).status).toBe(200);
  expect((await list(owner, id)).status).toBe(404);
  expect(await kept(id)).toEqual(['one']);
});
