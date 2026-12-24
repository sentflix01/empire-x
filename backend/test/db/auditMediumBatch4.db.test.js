'use strict';

/**
 * 2026-12-18 audit, Medium batch 4 (moderation cannot be bypassed), against a
 * real Postgres. Each test fails on the code before the fix.
 *  - NB-505: admin powers on someone else's data need two-factor sign-in, and are audit-logged.
 *  - NB-506: removed or reported comments stay as moderators found them; deleting a post
 *            or comment does not delete a kept comment under it.
 *  - NB-507: post edits, comments and comment edits get the content check.
 *  - NB-550: a reported message, or a chat holding one, cannot be deleted for everyone.
 */
jest.mock('../../lib/clef', () => {
  const actual = jest.requireActual('../../lib/clef');
  return {
    ...actual,
    classify: jest.fn(async (text) => (/BLOCKWORD/.test(text) ? { verdict: 'block' } : /FLAGWORD/.test(text) ? { verdict: 'flag' } : null)),
    decide: jest.fn((result) => (result ? result.verdict : 'allow')),
  };
});

const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/posts', require('../../routes/posts'));
  app.use('/api/messages', require('../../routes/messages'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

let app;
const users = [];
async function newUser() { const u = await createUser(); users.push(u); return u; }
const newPost = async (author, content = 'hello') =>
  (await one('INSERT INTO posts (author_id, content) VALUES ($1, $2) RETURNING id', [author.id, content])).id;
const newComment = async (postId, author, { parentId = null, removed = false } = {}) => (await one(
  `INSERT INTO comments (post_id, author_id, content, parent_id, removed_at, removal_reason)
   VALUES ($1, $2, 'a comment', $3, ${removed ? 'NOW()' : 'NULL'}, ${removed ? "'harassment'" : 'NULL'}) RETURNING id`,
  [postId, author.id, parentId],
)).id;
const report = (type, id, reporter) => pool.query(
  "INSERT INTO reports (reporter_id, target_type, target_id, reason, status) VALUES ($1, $2, $3, 'harassment', 'pending')",
  [reporter.id, type, id],
);

const savedMfaEnv = process.env.ADMIN_MFA_REQUIRED;
beforeAll(() => { app = buildApp(); process.env.ADMIN_MFA_REQUIRED = 'true'; });
afterAll(async () => {
  if (savedMfaEnv === undefined) delete process.env.ADMIN_MFA_REQUIRED; else process.env.ADMIN_MFA_REQUIRED = savedMfaEnv;
  const ids = users.map((u) => u.id);
  await pool.query('DELETE FROM reports WHERE reporter_id = ANY($1::uuid[])', [ids]);
  await pool.query("DELETE FROM audit_logs WHERE actor_id = ANY($1::text[]) AND action = 'admin.override'", [ids]);
  for (const id of ids) await deleteUser(id);
});

describe('NB-505 admin overrides', () => {
  test('an admin without two-factor cannot edit someone else\'s post; with it the edit is logged', async () => {
    const author = await newUser(); const admin = await newUser();
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
    const postId = await newPost(author);
    const refused = await request(app).put(`/api/posts/${postId}`).set(auth(admin)).send({ content: 'changed by admin' });
    expect(refused.status).toBe(403);
    expect((await one('SELECT content FROM posts WHERE id = $1', [postId])).content).toBe('hello');

    await pool.query("INSERT INTO user_mfa (user_id, totp_secret_enc, enabled_at) VALUES ($1, 'x', NOW())", [admin.id]);
    await require('../../middleware/auth').invalidateUserCache(admin.id); // as turning on two-factor does
    const ok = await request(app).put(`/api/posts/${postId}`).set(auth(admin)).send({ content: 'changed by admin' });
    expect(ok.status).toBe(200);
    await new Promise((r) => setTimeout(r, 100)); // the audit entry is written without delaying the answer
    const entry = await one("SELECT entity_id, metadata FROM audit_logs WHERE actor_id = $1 AND action = 'admin.override'", [admin.id]);
    expect(entry.entity_id).toBe(postId);
    expect(entry.metadata.owner_ids).toEqual([author.id]);
  });
});

describe('NB-506 kept comments', () => {
  test('a removed comment cannot be edited; a reported one answers 409', async () => {
    const author = await newUser(); const reporter = await newUser();
    const postId = await newPost(author);
    const removed = await newComment(postId, author, { removed: true });
    expect((await request(app).put(`/api/posts/${postId}/comments/${removed}`).set(auth(author)).send({ content: 'rewritten' })).status).toBe(404);
    const reported = await newComment(postId, author);
    await report('comment', reported, reporter);
    const res = await request(app).put(`/api/posts/${postId}/comments/${reported}`).set(auth(author)).send({ content: 'rewritten' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('UNDER_REVIEW');
    expect((await request(app).delete(`/api/posts/${postId}/comments/${reported}`).set(auth(author))).status).toBe(409);
    expect((await one('SELECT content FROM comments WHERE id = $1', [reported])).content).toBe('a comment');
  });

  test('deleting a post with a removed comment hides the post and keeps the comment', async () => {
    const author = await newUser(); const commenter = await newUser();
    const postId = await newPost(author, 'my post');
    const kept = await newComment(postId, commenter, { removed: true });
    const plain = await newComment(postId, commenter);
    expect((await request(app).delete(`/api/posts/${postId}`).set(auth(author))).status).toBe(200);
    const post = await one('SELECT content, removed_at, removal_reason FROM posts WHERE id = $1', [postId]);
    expect(post).toMatchObject({ content: '', removal_reason: 'author_deleted' });
    expect(post.removed_at).not.toBeNull();
    expect(await one('SELECT id FROM comments WHERE id = $1', [kept])).toBeTruthy();
    expect(await one('SELECT id FROM comments WHERE id = $1', [plain])).toBeTruthy(); // stays until the purge
    expect((await request(app).get(`/api/posts/${postId}`).set(auth(author))).status).toBe(404);
  });

  test('deleting a comment with a removed reply keeps the reply and deletes the other replies', async () => {
    const author = await newUser(); const other = await newUser();
    const postId = await newPost(author);
    const parent = await newComment(postId, author);
    const keptReply = await newComment(postId, other, { parentId: parent, removed: true });
    const plainReply = await newComment(postId, other, { parentId: parent });
    const res = await request(app).delete(`/api/posts/${postId}/comments/${parent}`).set(auth(author));
    expect(res.status).toBe(200);
    expect(await one('SELECT content, removal_reason FROM comments WHERE id = $1', [parent])).toEqual({ content: '', removal_reason: 'author_deleted' });
    expect(await one('SELECT id FROM comments WHERE id = $1', [keptReply])).toBeTruthy();
    expect(await one('SELECT id FROM comments WHERE id = $1', [plainReply])).toBeUndefined();
  });
});

describe('NB-507 content check on every text write', () => {
  test('post edit, comment and comment edit are checked; flagged comments are reported', async () => {
    const author = await newUser();
    const postId = await newPost(author, 'harmless');
    expect((await request(app).put(`/api/posts/${postId}`).set(auth(author)).send({ content: 'now BLOCKWORD' })).status).toBe(400);
    expect((await one('SELECT content FROM posts WHERE id = $1', [postId])).content).toBe('harmless');
    expect((await request(app).post(`/api/posts/${postId}/comments`).set(auth(author)).send({ content: 'BLOCKWORD here' })).status).toBe(400);
    const okComment = await request(app).post(`/api/posts/${postId}/comments`).set(auth(author)).send({ content: 'fine' });
    expect(okComment.status).toBe(201);
    expect((await request(app).put(`/api/posts/${postId}/comments/${okComment.body.id}`).set(auth(author)).send({ content: 'BLOCKWORD' })).status).toBe(400);
    const flagged = await request(app).post(`/api/posts/${postId}/comments`).set(auth(author)).send({ content: 'hmm FLAGWORD' });
    expect(flagged.status).toBe(201);
    expect(await one("SELECT is_automated FROM reports WHERE target_type = 'comment' AND target_id = $1", [flagged.body.id])).toEqual({ is_automated: true });
    await pool.query("DELETE FROM reports WHERE target_type = 'comment' AND target_id = $1", [flagged.body.id]);
  });
});

describe('NB-550 reported messages', () => {
  test('a reported message and its group cannot be deleted for everyone; delete-for-me still works', async () => {
    const owner = await newUser(); const member = await newUser();
    const conv = await one("INSERT INTO conversations (type, participant_ids, created_by) VALUES ('group', $1, $2) RETURNING id",
      [JSON.stringify([owner.id, member.id]), owner.id]).catch(async () =>
      one("INSERT INTO conversations (type, participant_ids) VALUES ('group', $1) RETURNING id", [JSON.stringify([owner.id, member.id])]));
    await pool.query("INSERT INTO conversation_participants (conversation_id, user_id, role) VALUES ($1, $2, 'admin'), ($1, $3, 'member')",
      [conv.id, owner.id, member.id]);
    const msg = await one('INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING id', [conv.id, owner.id, 'rude']);
    await report('message', msg.id, member);

    const del = await request(app).delete(`/api/messages/${msg.id}`).set(auth(owner));
    expect(del.status).toBe(409);
    expect(await one('SELECT id FROM messages WHERE id = $1', [msg.id])).toBeTruthy();
    expect((await request(app).delete(`/api/messages/conversations/${conv.id}`).set(auth(owner))).status).toBe(409);
    expect(await one('SELECT id FROM conversations WHERE id = $1', [conv.id])).toBeTruthy();
    expect((await request(app).delete(`/api/messages/${msg.id}/for-me`).set(auth(owner))).status).toBe(200);
  });
});
