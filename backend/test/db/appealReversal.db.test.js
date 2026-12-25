'use strict';

/**
 * Appeal reversals undo only their own decision (owner decision 2026-12-25, QA pass 2 D-5; migrate140,
 * lib/appeals.ts liftBan and decideAppeal, lib/moderationRetention.ts), real Postgres:
 * - a reversed ban decision lifts that ban, but not an admin's separate direct ban;
 * - a reversed warn that also removed content held for review gives the content back;
 * - a purge never deletes a file that an active evidence hold still keeps.
 * Alerts, push and stored-file deletion are simulated.
 */
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../lib/alerts', () => ({
  notifyAllAdmins: jest.fn().mockResolvedValue({ admins: 1, telegram: 1, email: 0, failed: 0 }),
}));
jest.mock('../../lib/storedFiles', () => ({
  deleteStoredFiles: jest.fn(async (refs) => ({ deleted: refs.filter(Boolean).length, external: 0, failed: 0 })),
}));
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const { deleteStoredFiles } = require('../../lib/storedFiles');
const { PENDING_REVIEW, actOnReport, createReport } = require('../../lib/moderation');
const { decideAppeal, submitAppeal } = require('../../lib/appeals');
const { purgeRemovedContent } = require('../../lib/moderationRetention');

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const STATEMENT = 'This was a misunderstanding, please look again at it.';

let app; let admin; let reviewer; let reporter; let users;
const posts = [];

async function newPost(author, content, extra = {}) {
  const { id } = await one(
    'INSERT INTO posts (author_id, content, image_url) VALUES ($1, $2, $3) RETURNING id', [author.id, content, extra.image_url ?? null]);
  posts.push(id);
  return id;
}
/** Reports the post and acts on the report; returns the decision id. */
async function decide(postId, action) {
  const { report } = await createReport(reporter.id, { targetId: postId, targetType: 'post', reason: 'spam', details: null });
  const result = await actOnReport(String(report.id), action, 'Breaks the rules', { id: admin.id, email: null });
  return result.decision_id;
}
async function reverse(decisionId, appellant) {
  const appeal = await submitAppeal({ id: appellant.id, email: appellant.email, is_banned: true, via: 'session' }, decisionId, STATEMENT);
  return decideAppeal(String(appeal.id), 'reversed', 'Looked again: no breach.', { id: reviewer.id, email: null });
}

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/admin', require('../../routes/admin'));
  [admin, reviewer, reporter] = await Promise.all([createUser(), createUser(), createUser()]);
  users = [admin, reviewer, reporter];
  await pool.query("UPDATE users SET role = 'admin' WHERE id = ANY($1::uuid[])", [[admin.id, reviewer.id]]);
});

afterAll(async () => {
  const ids = users.map((u) => u.id);
  await pool.query('DELETE FROM evidence_holds WHERE target_id = ANY($1::uuid[])', [posts]);
  await pool.query('DELETE FROM appeals WHERE appellant_user_id = ANY($1::uuid[])', [ids]);
  await pool.query('UPDATE users SET ban_decision_id = NULL WHERE id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM moderation_decisions WHERE target_id = ANY($1::uuid[])', [posts]);
  await pool.query('DELETE FROM reports WHERE reporter_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  await pool.query('DELETE FROM posts WHERE id = ANY($1::uuid[])', [posts]);
  for (const id of ids) await deleteUser(id);
});

describe('a reversed ban lifts only its own ban', () => {
  it('a ban from a report is lifted when its appeal is reversed', async () => {
    const author = await createUser(); users.push(author);
    const decisionId = await decide(await newPost(author, 'reported post'), 'ban');
    expect((await one('SELECT ban_decision_id FROM users WHERE id = $1', [author.id])).ban_decision_id).toBe(decisionId);
    const result = await reverse(decisionId, author);
    expect(result.ban_lifted).toBe(true);
    expect((await one('SELECT is_banned, ban_decision_id FROM users WHERE id = $1', [author.id]))).toEqual({ is_banned: false, ban_decision_id: null });
  });

  it('an admin\'s separate direct ban stays when the report ban is reversed', async () => {
    const author = await createUser(); users.push(author);
    const decisionId = await decide(await newPost(author, 'another reported post'), 'ban');
    expect((await request(app).post(`/api/admin/users/${author.id}/ban`).set(auth(admin)).send({ reason: 'Fraud found separately' })).status).toBe(200);
    expect((await one('SELECT ban_decision_id FROM users WHERE id = $1', [author.id])).ban_decision_id).toBeNull();
    const result = await reverse(decisionId, author);
    expect(result.ban_lifted).toBe(false);
    expect((await one('SELECT is_banned, ban_reason FROM users WHERE id = $1', [author.id]))).toEqual({ is_banned: true, ban_reason: 'Fraud found separately' });
  });
});

describe('a reversed warn gives back the content it removed', () => {
  it('content hidden for review and removed by a warn is restored on reversal', async () => {
    const author = await createUser(); users.push(author);
    const postId = await newPost(author, 'held for review');
    await pool.query('UPDATE posts SET removed_at = NOW(), removal_reason = $2 WHERE id = $1', [postId, PENDING_REVIEW]);
    const decisionId = await decide(postId, 'warn');
    expect((await one('SELECT removed_at FROM posts WHERE id = $1', [postId])).removed_at).not.toBeNull();
    const result = await reverse(decisionId, author);
    expect(result.restored).toBe(true);
    expect((await one('SELECT removed_at FROM posts WHERE id = $1', [postId])).removed_at).toBeNull();
  });
});

describe('the purge keeps files that held evidence uses', () => {
  it('a removed post due for purge does not take a file an active hold keeps', async () => {
    const author = await createUser(); users.push(author);
    const shared = `private:posts/held-${Date.now()}.jpg`;
    const due = await newPost(author, 'removed long ago', { image_url: shared });
    await pool.query(`UPDATE posts SET removed_at = NOW() - INTERVAL '200 days', removed_by = $2, removal_reason = 'spam' WHERE id = $1`, [due, admin.id]);
    await pool.query(
      `INSERT INTO moderation_decisions (target_type, target_id, action, reason, decided_by, decided_at, purge_after)
       VALUES ('post', $1, 'remove_content', 'spam', $2, NOW() - INTERVAL '200 days', NOW() - INTERVAL '20 days')`, [due, admin.id]);
    // A held item elsewhere (its row may already be gone) keeps the same file in its snapshot.
    const heldTarget = await newPost(author, 'held copy');
    await pool.query(
      `INSERT INTO evidence_holds (target_type, target_id, reason, hold_until, file_refs) VALUES ('post', $1, 'child_safety', NOW() + INTERVAL '30 days', $2)`,
      [heldTarget, [shared]]);
    await pool.query('DELETE FROM posts WHERE id = $1', [heldTarget]);
    deleteStoredFiles.mockClear();
    await purgeRemovedContent(pool);
    expect(await one('SELECT id FROM posts WHERE id = $1', [due])).toBeUndefined();
    expect(deleteStoredFiles.mock.calls.flat(2)).not.toContain(shared);
  });
});
