'use strict';

/**
 * Trust & safety loop against a real Postgres (audit NB-004, NB-005, NB-008,
 * NB-010, NB-036/NB-060, NB-061): classifier flags reach the queue, admins act
 * on reports (content removed but kept, owner warned or banned, reporter told),
 * a ban locks the account on its next request, every change is audit-logged,
 * and deleting a user keeps the other party's order.
 */
const request = require('supertest');
const express = require('express');

let clefDecision = 'pass';
jest.mock('../../lib/clef', () => ({
  classify: jest.fn(async () => ({ spam: false, policy: 'test', policyConfidence: 0.6 })),
  decide: jest.fn(() => clefDecision),
  isConfigured: () => true,
}));
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));

const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const migrate97 = require('../../db/migrate97');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/posts', require('../../routes/posts'));
  app.use('/api/products', require('../../routes/products'));
  app.use('/api/moderation', require('../../routes/moderation'));
  app.use('/api/admin', require('../../routes/admin'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const auditRows = async (action, entityId) => (await pool.query(
  'SELECT * FROM audit_logs WHERE action = $1 AND entity_id = $2', [action, entityId],
)).rows;

let app; let admin; let author; let reporter; const extraUsers = [];

beforeAll(async () => {
  await migrate97(pool);
  app = buildApp();
  admin = await createUser();
  author = await createUser();
  reporter = await createUser();
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
});
afterAll(async () => {
  const ids = [admin, author, reporter, ...extraUsers].map((u) => u.id);
  await pool.query('DELETE FROM orders WHERE buyer_id = ANY($1::uuid[]) OR seller_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM reports WHERE reporter_id = ANY($1::uuid[]) OR target_id IN (SELECT id FROM posts WHERE author_id = ANY($1::uuid[]))', [ids]);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  for (const id of ids) await deleteUser(id);
});
afterEach(() => { clefDecision = 'pass'; });

describe('migrate97', () => {
  it('is idempotent and allows only automated reports without a reporter', async () => {
    await migrate97(pool);
    const col = await one(`SELECT is_nullable FROM information_schema.columns WHERE table_name='reports' AND column_name='reporter_id'`);
    expect(col.is_nullable).toBe('YES');
    await expect(pool.query(
      `INSERT INTO reports (reporter_id, target_id, target_type, reason) VALUES (NULL, gen_random_uuid(), 'post', 'spam')`,
    )).rejects.toThrow(/reports_reporter_check/);
  });
});

describe('auto-flagged post (NB-008)', () => {
  it('creates the post and an automated report pointing at it, with no reporter', async () => {
    clefDecision = 'flag';
    const res = await request(app).post('/api/posts').set(auth(author)).send({ content: 'borderline post for review' });
    expect(res.status).toBe(201);
    const report = await one("SELECT * FROM reports WHERE target_type = 'post' AND target_id = $1", [res.body.id]);
    expect(report).toBeDefined();
    expect(report.reason).toBe('auto_flagged');
    expect(report.is_automated).toBe(true);
    expect(report.reporter_id).toBeNull();
    expect(report.status).toBe('pending');
  });
});

describe('report queue and actions (NB-010, NB-036, NB-060)', () => {
  async function newPost(content) {
    const res = await request(app).post('/api/posts').set(auth(author)).send({ content });
    expect(res.status).toBe(201);
    return res.body.id;
  }
  async function report(targetId, reason, by = reporter, targetType = 'post') {
    const res = await request(app).post('/api/moderation/report').set(auth(by)).send({ target_id: targetId, target_type: targetType, reason });
    expect(res.status).toBe(201);
    return res.body.report.id;
  }

  it('lists open reports most severe first, with the target preview, owner and link', async () => {
    const spamPost = await newPost('buy cheap followers');
    const violentPost = await newPost('threatening content sample');
    const spamReport = await report(spamPost, 'spam');
    const violenceReport = await report(violentPost, 'violence');

    const res = await request(app).get('/api/moderation/reports?status=pending&limit=100').set(auth(admin));
    expect(res.status).toBe(200);
    const ids = res.body.map((r) => r.id);
    expect(ids.indexOf(violenceReport)).toBeLessThan(ids.indexOf(spamReport));
    const row = res.body.find((r) => r.id === violenceReport);
    expect(row.target_preview).toBe('threatening content sample');
    expect(row.target_owner_id).toBe(author.id);
    expect(row.target_link).toBe(`/feed?post=${violentPost}`);
    expect(row.reporter_email).toBe(reporter.email);
  });

  it('removes the content: hidden from the feed but kept, report resolved, audit row, both people notified', async () => {
    const postId = await newPost('content to be removed');
    const reportId = await report(postId, 'hate');

    const res = await request(app).post(`/api/moderation/reports/${reportId}/action`).set(auth(admin))
      .send({ action: 'remove_content', reason: 'Hate speech' });
    expect(res.status).toBe(200);

    const post = await one('SELECT removed_at, removed_by, removal_reason FROM posts WHERE id = $1', [postId]);
    expect(post.removed_at).not.toBeNull();
    expect(post.removed_by).toBe(admin.id);
    expect(post.removal_reason).toBe('Hate speech');
    expect((await request(app).get(`/api/posts/${postId}`).set(auth(reporter))).status).toBe(404);
    const feed = await request(app).get(`/api/posts?author_id=${author.id}`).set(auth(reporter));
    expect(feed.body.posts.map((p) => p.id)).not.toContain(postId);

    const closed = await one('SELECT * FROM reports WHERE id = $1', [reportId]);
    expect(closed.status).toBe('resolved');
    expect(closed.resolution_action).toBe('remove_content');
    expect(closed.resolved_by).toBe(admin.id);
    expect(closed.resolution_note).toBe('Hate speech');

    const audit = await auditRows('moderation.remove_content', postId);
    expect(audit).toHaveLength(1);
    expect(audit[0].actor_id).toBe(admin.id);
    expect(audit[0].metadata.report_id).toBe(reportId);

    const notes = (await pool.query("SELECT user_id, title FROM notifications WHERE type = 'moderation' AND user_id = ANY($1::uuid[])", [[author.id, reporter.id]])).rows;
    expect(notes.some((n) => n.user_id === author.id && /removed/.test(n.title))).toBe(true);
    expect(notes.some((n) => n.user_id === reporter.id)).toBe(true);
  });

  it('refuses an action without a reason, and a second action on a closed report', async () => {
    const postId = await newPost('another reported post');
    const reportId = await report(postId, 'spam');
    const noReason = await request(app).post(`/api/moderation/reports/${reportId}/action`).set(auth(admin)).send({ action: 'warn' });
    expect(noReason.status).toBe(422);
    const ok = await request(app).post(`/api/moderation/reports/${reportId}/action`).set(auth(admin)).send({ action: 'warn', reason: 'Spam' });
    expect(ok.status).toBe(200);
    const again = await request(app).post(`/api/moderation/reports/${reportId}/action`).set(auth(admin)).send({ action: 'dismiss' });
    expect(again.status).toBe(409);
  });

  it('validates the plain status change and records who closed it', async () => {
    const postId = await newPost('status only');
    const reportId = await report(postId, 'other');
    const bad = await request(app).put(`/api/moderation/reports/${reportId}`).set(auth(admin)).send({ status: 'bogus' });
    expect(bad.status).toBe(400);
    const res = await request(app).put(`/api/moderation/reports/${reportId}`).set(auth(admin)).send({ status: 'dismissed', resolution_note: 'Not a breach' });
    expect(res.status).toBe(200);
    expect(res.body.resolved_by).toBe(admin.id);
    expect(res.body.resolution_note).toBe('Not a breach');
    expect(await auditRows('report.dismissed', reportId)).toHaveLength(1);
  });

  it('no longer serves the duplicate admin report routes', async () => {
    expect((await request(app).get('/api/admin/reports').set(auth(admin))).status).toBe(404);
  });
});

describe('ban (NB-061)', () => {
  it('a report action bans the owner; their next authenticated request gets 403; unban is audited', async () => {
    const offender = await createUser(); extraUsers.push(offender);
    const res = await request(app).post('/api/posts').set(auth(offender)).send({ content: 'scam offer' });
    const reportId = (await request(app).post('/api/moderation/report').set(auth(reporter))
      .send({ target_id: res.body.id, target_type: 'post', reason: 'scam' })).body.report.id;

    const ban = await request(app).post(`/api/moderation/reports/${reportId}/action`).set(auth(admin)).send({ action: 'ban', reason: 'Fraud' });
    expect(ban.status).toBe(200);

    const next = await request(app).post('/api/posts').set(auth(offender)).send({ content: 'still here?' });
    expect(next.status).toBe(403);
    expect(next.body.code).toBe('ACCOUNT_SUSPENDED');
    expect(await auditRows('moderation.ban', res.body.id)).toHaveLength(1);

    const unban = await request(app).post(`/api/admin/users/${offender.id}/unban`).set(auth(admin));
    expect(unban.status).toBe(200);
    expect(await auditRows('user.unban', offender.id)).toHaveLength(1);
  });

  it('the admin ban button also locks the account and is audited', async () => {
    const target = await createUser(); extraUsers.push(target);
    const ban = await request(app).post(`/api/admin/users/${target.id}/ban`).set(auth(admin)).send({ reason: 'Abuse' });
    expect(ban.status).toBe(200);
    expect((await request(app).post('/api/posts').set(auth(target)).send({ content: 'x' })).status).toBe(403);
    const audit = await auditRows('user.ban', target.id);
    expect(audit[0].metadata.reason).toBe('Abuse');
  });
});

describe('admin removal of posts and products (NB-005)', () => {
  it('soft-removes a product with a reason: off sale, kept, seller cannot relist it', async () => {
    const seller = await createUser(); extraUsers.push(seller);
    const product = await one(
      `INSERT INTO products (seller_id, title, price, status) VALUES ($1, 'Fake watch', 100, 'active') RETURNING id`, [seller.id],
    );
    expect((await request(app).delete(`/api/admin/products/${product.id}`).set(auth(admin))).status).toBe(422);
    const res = await request(app).delete(`/api/admin/products/${product.id}`).set(auth(admin)).send({ reason: 'Counterfeit' });
    expect(res.status).toBe(200);
    const row = await one('SELECT status, removed_at FROM products WHERE id = $1', [product.id]);
    expect(row.status).toBe('archived');
    expect(row.removed_at).not.toBeNull();
    const relist = await request(app).put(`/api/products/${product.id}`).set(auth(seller)).send({ status: 'active' });
    expect(relist.status).toBe(403);
    expect((await request(app).get(`/api/products/${product.id}`)).status).toBe(404);
    expect(await auditRows('product.remove', product.id)).toHaveLength(1);
  });
});

describe('admin delete user (NB-004)', () => {
  it('anonymizes the account and keeps the other party\'s order', async () => {
    const seller = await createUser(); extraUsers.push(seller);
    const buyer = await createUser(); extraUsers.push(buyer);
    const order = await one(
      `INSERT INTO orders (buyer_id, seller_id, product_title, total_price, status) VALUES ($1, $2, 'Coffee', 50, 'completed') RETURNING id`,
      [buyer.id, seller.id],
    );
    const res = await request(app).delete(`/api/admin/users/${seller.id}`).set(auth(admin));
    expect(res.status).toBe(200);

    expect(await one('SELECT id FROM orders WHERE id = $1', [order.id])).toBeDefined();
    const user = await one('SELECT email, deleted_at, is_banned FROM users WHERE id = $1', [seller.id]);
    expect(user.deleted_at).not.toBeNull();
    expect(user.is_banned).toBe(true);
    expect(user.email).toMatch(/@deleted\.invalid$/);
    expect(await auditRows('user.delete', seller.id)).toHaveLength(1);
  });

  it('refuses while the user has open orders, like self-delete', async () => {
    const seller = await createUser(); extraUsers.push(seller);
    const buyer = await createUser(); extraUsers.push(buyer);
    await pool.query(
      `INSERT INTO orders (buyer_id, seller_id, product_title, total_price, status) VALUES ($1, $2, 'Tea', 20, 'pending')`,
      [buyer.id, seller.id],
    );
    const res = await request(app).delete(`/api/admin/users/${seller.id}`).set(auth(admin));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('OPEN_ORDERS');
  });
});
