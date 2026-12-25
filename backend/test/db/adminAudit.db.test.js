'use strict';

/**
 * Admin actions are audited, and admin deletions are soft removals (owner decision 2026-12-25, QA pass 2 D-4), real
 * Postgres: verification approve and reject, review hide and show, an admin deleting someone else's post, comment,
 * chat message or group, and feature flag changes each write one audit_logs row. A person deleting their own content
 * is unchanged: a hard delete with no audit row.
 */
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const audits = async (action, entityId) => (await pool.query(
  'SELECT actor_id, metadata FROM audit_logs WHERE action = $1 AND entity_id = $2', [action, String(entityId)])).rows;

let app; let admin; let alice; let bob; let owner; let bizId; let users;

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/posts', require('../../routes/posts'));
  app.use('/api/messages', require('../../routes/messages'));
  app.use('/api/verification', require('../../routes/verification'));
  app.use('/api/flags', require('../../routes/flags'));
  app.use('/api/businesses/:businessId/reviews', require('../../routes/businessReviews'));
  [admin, alice, bob, owner] = await Promise.all([createUser(), createUser(), createUser(), createUser()]);
  users = [admin, alice, bob, owner];
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
});

afterAll(async () => {
  const ids = users.map((u) => u.id);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  await pool.query("DELETE FROM conversations WHERE participant_ids LIKE ANY(SELECT '%' || id || '%' FROM unnest($1::text[]) AS id)", [ids]);
  await pool.query('DELETE FROM posts WHERE author_id = ANY($1::uuid[])', [ids]);
  for (const id of ids) await deleteUser(id);
});

describe('verification', () => {
  it('approve and reject each write one audit row, and approve verifies the profile', async () => {
    const a = await one("INSERT INTO verification_requests (user_id, verification_type, selfie_url, id_document_url) VALUES ($1, 'personal', 'local://audit-test', 'local://audit-test') RETURNING id", [alice.id]);
    const b = await one("INSERT INTO verification_requests (user_id, verification_type, selfie_url, id_document_url) VALUES ($1, 'personal', 'local://audit-test', 'local://audit-test') RETURNING id", [bob.id]);
    expect((await request(app).put(`/api/verification/${a.id}/approve`).set(auth(admin)).send({ note: 'ok' })).status).toBe(200);
    expect((await request(app).put(`/api/verification/${b.id}/reject`).set(auth(admin)).send({ note: 'blurry' })).status).toBe(200);
    const approved = await audits('verification.approve', a.id);
    expect(approved).toHaveLength(1);
    expect(approved[0]).toMatchObject({ actor_id: admin.id, metadata: { user_id: alice.id, note: 'ok' } });
    expect(await audits('verification.reject', b.id)).toHaveLength(1);
    expect((await one('SELECT is_verified FROM users WHERE id = $1', [alice.id])).is_verified).toBe(true);
  });
});

describe('reviews', () => {
  it('hide and show are audited once each; the same status again is not a change', async () => {
    const r = await one('INSERT INTO business_reviews (business_id, reviewer_id, rating, comment) VALUES ($1, $2, 2, $3) RETURNING id', [bizId, alice.id, 'meh']);
    const put = (status) => request(app).put(`/api/businesses/${bizId}/reviews/${r.id}/status`).set(auth(admin)).send({ status });
    expect((await put('hidden')).status).toBe(200);
    expect((await put('hidden')).status).toBe(200);
    expect((await put('visible')).status).toBe(200);
    expect(await audits('review.hide', r.id)).toHaveLength(1);
    expect(await audits('review.show', r.id)).toHaveLength(1);
  });
});

describe('an admin deleting someone else\'s content', () => {
  it('soft-removes a post and a comment, with an audit row each', async () => {
    const post = await one('INSERT INTO posts (author_id, content) VALUES ($1, $2) RETURNING id', [alice.id, 'alice post']);
    const comment = await one('INSERT INTO comments (post_id, author_id, content) VALUES ($1, $2, $3) RETURNING id', [post.id, bob.id, 'bob comment']);
    expect((await request(app).delete(`/api/posts/${post.id}/comments/${comment.id}`).set(auth(admin))).status).toBe(200);
    expect((await one('SELECT removed_at FROM comments WHERE id = $1', [comment.id])).removed_at).not.toBeNull();
    expect(await audits('comment.remove', comment.id)).toHaveLength(1);
    expect((await request(app).delete(`/api/posts/${post.id}`).set(auth(admin)).send({ reason: 'spam' })).status).toBe(200);
    expect((await one('SELECT removed_at, removal_reason FROM posts WHERE id = $1', [post.id]))).toMatchObject({ removal_reason: 'spam' });
    const rows = await audits('post.remove', post.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].metadata).toMatchObject({ reason: 'spam', owner_id: alice.id });
  });

  it('soft-removes a chat message and audits deleting a group', async () => {
    const group = await request(app).post('/api/messages/conversations').set(auth(alice)).send({ name: 'Audit group', participant_ids: [bob.id] });
    expect(group.status).toBeLessThan(300);
    const sent = await request(app).post(`/api/messages/conversations/${group.body.id}/messages`).set(auth(bob)).send({ content: 'hello' });
    expect(sent.status).toBeLessThan(300);
    const msgId = sent.body.id ?? sent.body.message?.id;
    expect((await request(app).delete(`/api/messages/messages/${msgId}`).set(auth(admin))).status).toBe(200);
    expect((await one('SELECT removed_at FROM messages WHERE id = $1', [msgId])).removed_at).not.toBeNull();
    expect(await audits('message.remove', msgId)).toHaveLength(1);
    expect((await request(app).delete(`/api/messages/conversations/${group.body.id}`).set(auth(admin))).status).toBe(200);
    expect(await audits('conversation.delete', group.body.id)).toHaveLength(1);
  });

  it('a person deleting their own post is still a hard delete with no audit row', async () => {
    const post = await one('INSERT INTO posts (author_id, content) VALUES ($1, $2) RETURNING id', [alice.id, 'mine']);
    expect((await request(app).delete(`/api/posts/${post.id}`).set(auth(alice))).status).toBe(200);
    expect(await one('SELECT id FROM posts WHERE id = $1', [post.id])).toBeUndefined();
    expect(await audits('post.remove', post.id)).toHaveLength(0);
  });
});

describe('feature flags', () => {
  it('a saved change is audited; without Redis (the local stack) it is refused and not audited', async () => {
    const res = await request(app).put('/api/flags/audit_test_flag').set(auth(admin)).send({ enabled: true, rollout: 10 });
    const rows = await audits('flag.set', 'audit_test_flag');
    if (res.status === 503) expect(rows).toHaveLength(0);
    else {
      expect(res.status).toBe(200);
      expect(rows.length).toBeGreaterThanOrEqual(1);
      expect(rows[0].metadata).toMatchObject({ enabled: true, rollout: 10 });
    }
  });
});
