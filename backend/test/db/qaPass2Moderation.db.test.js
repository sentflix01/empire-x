'use strict';

/**
 * QA pass of 24 Dec 2026, moderation and evidence: regression tests for the
 * fixes in lib/moderation.ts, lib/appeals.ts, routes/admin.ts, routes/posts.ts,
 * routes/businessReviews.ts and routes/messages.ts. Real Postgres and the real
 * routes; admin alerts, push and stored-file deletion are simulated.
 * Each test failed before its fix.
 */
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../lib/alerts', () => ({
  ...jest.requireActual('../../lib/alerts'),
  notifyAllAdmins: jest.fn().mockResolvedValue({ admins: 1, telegram: 1, email: 0, failed: 0 }),
}));
jest.mock('../../lib/storedFiles', () => ({
  deleteStoredFiles: jest.fn(async (refs) => ({ deleted: refs.filter(Boolean).length, external: 0, failed: 0 })),
}));

const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const migrate97 = require('../../db/migrate97');
const migrate100 = require('../../db/migrate100');
const { createReport, URGENT_REPORTS_PER_DAY } = require('../../lib/moderation');
const { SECOND_ADMIN_ONLY_REASONS } = require('../../lib/appeals');

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const exists = async (table, id) => (await pool.query(`SELECT 1 FROM ${table} WHERE id = $1`, [id])).rows.length === 1;
const targets = [];
const newPost = async (by, content = 'QA post') => {
  const { id } = await one('INSERT INTO posts (author_id, content) VALUES ($1, $2) RETURNING id', [by.id, content]);
  targets.push(id);
  return id;
};
const holdOn = (type, id) => targets.push(id) && pool.query(
  "INSERT INTO evidence_holds (target_type, target_id, reason, hold_until) VALUES ($1, $2, 'child_safety', NOW() + INTERVAL '1 year')", [type, id],
);

let app; let admin; let otherAdmin; let author; let reporter; let owner; let bizId; let users;

beforeAll(async () => {
  await migrate97(pool);
  await migrate100(pool);
  app = express();
  app.use(express.json());
  app.use('/api/posts', require('../../routes/posts'));
  app.use('/api/messages', require('../../routes/messages'));
  app.use('/api/moderation', require('../../routes/moderation'));
  app.use('/api/admin', require('../../routes/admin'));
  app.use('/api/businesses/:businessId/reviews', require('../../routes/businessReviews'));
  [admin, otherAdmin, author, reporter, owner] = await Promise.all([createUser(), createUser(), createUser(), createUser(), createUser()]);
  users = [admin, otherAdmin, author, reporter, owner];
  await pool.query("UPDATE users SET role = 'admin' WHERE id = ANY($1::uuid[])", [[admin.id, otherAdmin.id]]);
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
});
afterAll(async () => {
  const ids = users.map((u) => u.id);
  await pool.query('DELETE FROM evidence_holds WHERE target_id = ANY($1::uuid[])', [targets]);
  await pool.query("DELETE FROM app_settings WHERE key LIKE 'alert_dispatch:urgent_report:%'");
  await pool.query('DELETE FROM reports WHERE reporter_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  await pool.query('DELETE FROM orders WHERE seller_id = $1', [owner.id]);
  await pool.query("DELETE FROM conversations WHERE participant_ids LIKE ANY(SELECT '%' || id || '%' FROM unnest($1::text[]) AS id)", [ids]);
  for (const id of ids) await deleteUser(id);
});

describe('admins', () => {
  it('an admin cannot decide a report about their own post, not even dismiss it', async () => {
    const postId = await newPost(admin, 'my own post');
    const filed = await request(app).post('/api/moderation/report').set(auth(reporter)).send({ target_id: postId, target_type: 'post', reason: 'spam' });
    expect(filed.status).toBe(201);
    const res = await request(app).post(`/api/moderation/reports/${filed.body.report.id}/action`).set(auth(admin)).send({ action: 'dismiss' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('SELF_ACTION');
    expect((await one('SELECT status FROM reports WHERE id = $1', [filed.body.report.id])).status).not.toBe('dismissed');
  });

  it('an admin cannot ban another admin', async () => {
    const res = await request(app).post(`/api/admin/users/${otherAdmin.id}/ban`).set(auth(admin)).send({ reason: 'QA test' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('TARGET_IS_ADMIN');
    expect((await one('SELECT is_banned FROM users WHERE id = $1', [otherAdmin.id])).is_banned).toBe(false);
  });

  it('decisions on underage reports always go to a second admin', () => {
    expect(SECOND_ADMIN_ONLY_REASONS).toEqual(expect.arrayContaining(['child_safety', 'underage']));
  });
});

describe('content under an active evidence hold cannot be deleted (EVIDENCE_HOLD)', () => {
  it('a post', async () => {
    const postId = await newPost(author);
    await holdOn('post', postId);
    const res = await request(app).delete(`/api/posts/${postId}`).set(auth(author));
    expect(res.status).toBe(423);
    expect(res.body.code).toBe('EVIDENCE_HOLD');
    expect(await exists('posts', postId)).toBe(true);
  });

  it('a comment', async () => {
    const postId = await newPost(author);
    const { id: commentId } = await one('INSERT INTO comments (post_id, author_id, content) VALUES ($1, $2, $3) RETURNING id', [postId, reporter.id, 'QA comment']);
    await holdOn('comment', commentId);
    const res = await request(app).delete(`/api/posts/${postId}/comments/${commentId}`).set(auth(reporter));
    expect(res.status).toBe(423);
    expect(res.body.code).toBe('EVIDENCE_HOLD');
    expect(await exists('comments', commentId)).toBe(true);
  });

  it('a group chat holding a held message', async () => {
    const group = await request(app).post('/api/messages/conversations').set(auth(author)).send({ name: 'QA group', participant_ids: [reporter.id] });
    expect(group.status).toBeLessThan(300);
    const sent = await request(app).post(`/api/messages/conversations/${group.body.id}/messages`).set(auth(reporter)).send({ content: 'held message' });
    expect(sent.status).toBeLessThan(300);
    const { id: messageId } = await one('SELECT id FROM messages WHERE conversation_id = $1 LIMIT 1', [group.body.id]);
    await holdOn('message', messageId);
    const res = await request(app).delete(`/api/messages/conversations/${group.body.id}`).set(auth(author));
    expect(res.status).toBe(423);
    expect(res.body.code).toBe('EVIDENCE_HOLD');
    expect(await exists('conversations', group.body.id)).toBe(true);
    expect(await exists('messages', messageId)).toBe(true);
  });

  it('a business review', async () => {
    const { id: reviewId } = await one(
      'INSERT INTO business_reviews (business_id, reviewer_id, rating, comment) VALUES ($1, $2, 2, $3) RETURNING id', [bizId, author.id, 'held review'],
    );
    await holdOn('business_review', reviewId);
    const res = await request(app).delete(`/api/businesses/${bizId}/reviews/${reviewId}`).set(auth(author));
    expect(res.status).toBe(423);
    expect(res.body.code).toBe('EVIDENCE_HOLD');
    expect(await exists('business_reviews', reviewId)).toBe(true);
  });
});

describe('business reviews', () => {
  it('a reviewer cannot delete or rewrite a review a moderator hid (REVIEW_HIDDEN)', async () => {
    await pool.query(
      `INSERT INTO orders (buyer_id, seller_id, business_id, product_title, quantity, unit_price, total_price, currency, status, payment_provider)
       VALUES ($1, $2, $3, 'Room night', 1, 100, 100, 'ETB', 'completed', 'direct')`, [reporter.id, owner.id, bizId],
    );
    const { id: reviewId } = await one(
      "INSERT INTO business_reviews (business_id, reviewer_id, rating, comment, status) VALUES ($1, $2, 1, 'reported words', 'hidden') RETURNING id", [bizId, reporter.id],
    );
    const del = await request(app).delete(`/api/businesses/${bizId}/reviews/${reviewId}`).set(auth(reporter));
    expect(del.status).toBe(409);
    expect(del.body.code).toBe('REVIEW_HIDDEN');
    const edit = await request(app).post(`/api/businesses/${bizId}/reviews`).set(auth(reporter)).send({ rating: 5, comment: 'all better now' });
    expect(edit.status).toBe(409);
    expect(edit.body.code).toBe('REVIEW_HIDDEN');
    expect(await one('SELECT rating, comment, status FROM business_reviews WHERE id = $1', [reviewId])).toEqual({ rating: 1, comment: 'reported words', status: 'hidden' });
  });
});

describe('urgent reports', () => {
  it('parallel child-safety reports by one reporter place at most the daily limit of holds', async () => {
    const heavy = await createUser();
    users.push(heavy);
    const posts = [];
    for (let i = 0; i < URGENT_REPORTS_PER_DAY + 5; i += 1) posts.push(await newPost(author, `parallel ${i}`));
    const results = await Promise.all(posts.map((targetId) => createReport(heavy.id, { targetId, targetType: 'post', reason: 'child_safety', details: null })));
    expect(results.filter((r) => r.held)).toHaveLength(URGENT_REPORTS_PER_DAY);
    const { n } = await one("SELECT COUNT(*)::int AS n FROM evidence_holds WHERE target_type = 'post' AND target_id = ANY($1::uuid[])", [posts]);
    expect(n).toBe(URGENT_REPORTS_PER_DAY);
  });
});
