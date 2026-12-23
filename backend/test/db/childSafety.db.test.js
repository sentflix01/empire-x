'use strict';

/**
 * Child-safety reports, moderation decisions, removed-content retention and
 * account deletion against a real Postgres (DECISIONS 2026-12-09 "App batch",
 * decisions 2 and 8; audit NB-026, NB-201):
 * - `child_safety` / `underage` reports sort first, hide the target at once
 *   (posts and chat messages), place a 1-year evidence hold and page every
 *   admin once per target, with no content in the alert;
 * - a reporter's sixth child-safety report in a day changes nothing on its own;
 * - an admin confirms the removal (the hold stays) or restores the content;
 * - every action writes one moderation_decisions row;
 * - the purge deletes removed content after 180 days or a closed appeal,
 *   never while a hold or an appeal keeps it;
 * - deleting an account keeps removed, reported or held content until then.
 */
const request = require('supertest');
const express = require('express');

jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../lib/alerts', () => ({
  ...jest.requireActual('../../lib/alerts'),
  notifyAllAdmins: jest.fn().mockResolvedValue({ admins: 1, telegram: 1, email: 0, failed: 0 }),
}));
jest.mock('../../lib/storedFiles', () => ({
  deleteStoredFiles: jest.fn(async (refs) => ({ deleted: refs.filter(Boolean).length, external: 0, failed: 0 })),
}));

const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const migrate97 = require('../../db/migrate97');
const migrate100 = require('../../db/migrate100');
const { notifyAllAdmins } = require('../../lib/alerts');
const { deleteStoredFiles } = require('../../lib/storedFiles');
const { urgentAlertText, URGENT_REPORTS_PER_DAY, PENDING_REVIEW } = require('../../lib/moderation');
const { purgeRemovedContent } = require('../../lib/moderationRetention');
const { anonymizeAccount } = require('../../lib/accountData');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/posts', require('../../routes/posts'));
  app.use('/api/messages', require('../../routes/messages'));
  app.use('/api/moderation', require('../../routes/moderation'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

let app; let admin; let author; let reporter; let friend; const extraUsers = [];

async function newPost(by, content, extra = {}) {
  const { rows: [row] } = await pool.query(
    'INSERT INTO posts (author_id, content, image_url) VALUES ($1, $2, $3) RETURNING id', [by.id, content, extra.image_url ?? null],
  );
  return row.id;
}
async function report(targetId, reason, by = reporter, targetType = 'post') {
  const res = await request(app).post('/api/moderation/report').set(auth(by)).send({ target_id: targetId, target_type: targetType, reason });
  expect(res.status).toBe(201);
  return res.body.report.id;
}
const act = (reportId, action, reason) => request(app).post(`/api/moderation/reports/${reportId}/action`).set(auth(admin)).send({ action, reason });
const hold = (type, id) => one('SELECT * FROM evidence_holds WHERE target_type = $1 AND target_id = $2 ORDER BY created_at DESC LIMIT 1', [type, id]);

beforeAll(async () => {
  await migrate97(pool);
  await migrate100(pool);
  app = buildApp();
  admin = await createUser();
  author = await createUser();
  reporter = await createUser();
  friend = await createUser();
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
});
afterAll(async () => {
  const ids = [admin, author, reporter, friend, ...extraUsers].map((u) => u.id);
  await pool.query("DELETE FROM app_settings WHERE key LIKE 'alert_dispatch:urgent_report:%'");
  await pool.query('DELETE FROM reports WHERE reporter_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  await pool.query("DELETE FROM conversations WHERE participant_ids LIKE ANY(SELECT '%' || id || '%' FROM unnest($1::text[]) AS id)", [ids]);
  for (const id of ids) await deleteUser(id);
});
beforeEach(() => { notifyAllAdmins.mockClear(); deleteStoredFiles.mockClear(); });

describe('migrate100', () => {
  it('is idempotent and checks new report reasons', async () => {
    await migrate100(pool);
    const postId = await newPost(author, 'reason check');
    await expect(pool.query(
      "INSERT INTO reports (reporter_id, target_id, target_type, reason) VALUES ($1, $2, 'post', 'made_up')", [reporter.id, postId],
    )).rejects.toThrow(/reports_reason_check/);
    const res = await request(app).post('/api/moderation/report').set(auth(reporter)).send({ target_id: postId, target_type: 'post', reason: 'made_up' });
    expect(res.status).toBe(400);
  });
});

describe('child-safety report on a post', () => {
  it('hides it at once, holds the evidence for a year, sorts first and pages admins once per target', async () => {
    const postId = await newPost(author, 'reported for child safety');
    const spamReport = await report(await newPost(author, 'plain spam'), 'spam');
    const first = await report(postId, 'child_safety');
    await report(postId, 'child_safety', friend);
    await report(postId, 'underage', friend);

    const post = await one('SELECT removed_at, removed_by, removal_reason FROM posts WHERE id = $1', [postId]);
    expect(post.removed_at).not.toBeNull();
    expect(post.removed_by).toBeNull();
    expect(post.removal_reason).toBe(PENDING_REVIEW);
    expect((await request(app).get(`/api/posts/${postId}`).set(auth(friend))).status).toBe(404);
    // The author cannot delete the evidence.
    expect((await request(app).delete(`/api/posts/${postId}`).set(auth(author))).status).toBe(404);
    expect(await one('SELECT 1 FROM posts WHERE id = $1', [postId])).toBeDefined();

    const h = await hold('post', postId);
    expect(h.released_at).toBeNull();
    expect(h.auto_hidden).toBe(true);
    expect(h.snapshot.row.content).toBe('reported for child safety');
    expect(h.snapshot.owner.email).toBe(author.email);
    const days = (new Date(h.hold_until) - new Date(h.created_at)) / 86400e3;
    expect(Math.round(days)).toBe(365);

    expect(notifyAllAdmins).toHaveBeenCalledTimes(1);
    const notice = notifyAllAdmins.mock.calls[0][1];
    expect(notice.text).toBe(urgentAlertText(first));
    expect(notice.text).not.toMatch(/reported for child safety/);
    expect(notice.text).not.toContain(author.email);
    expect((await one('SELECT alerted_at FROM reports WHERE id = $1', [first])).alerted_at).not.toBeNull();

    const queue = await request(app).get('/api/moderation/reports?status=pending&limit=100').set(auth(admin));
    const ids = queue.body.map((r) => r.id);
    expect(ids.indexOf(first)).toBeLessThan(ids.indexOf(spamReport));
    const row = queue.body.find((r) => r.id === first);
    expect(row).toMatchObject({ target_pending_review: true, target_held: true, target_removed: true });
  });

  it('cannot be closed with a plain status change while it waits for a decision', async () => {
    const postId = await newPost(author, 'waiting');
    const reportId = await report(postId, 'child_safety');
    const res = await request(app).put(`/api/moderation/reports/${reportId}`).set(auth(admin)).send({ status: 'dismissed' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DECISION_REQUIRED');
  });

  it('confirm removal keeps it hidden and held, and writes a decision with a purge date', async () => {
    const postId = await newPost(author, 'to be confirmed');
    const reportId = await report(postId, 'child_safety');
    const res = await act(reportId, 'remove_content', 'Child sexual abuse material');
    expect(res.status).toBe(200);
    expect(res.body.content_removed).toBe(true);

    const post = await one('SELECT removed_by, removal_reason FROM posts WHERE id = $1', [postId]);
    expect(post).toEqual({ removed_by: admin.id, removal_reason: 'Child sexual abuse material' });
    const h = await hold('post', postId);
    expect(h.released_at).toBeNull();
    expect(h.auto_hidden).toBe(false);

    const decision = await one('SELECT * FROM moderation_decisions WHERE id = $1', [res.body.decision_id]);
    expect(decision).toMatchObject({ report_id: reportId, target_type: 'post', target_id: postId, action: 'remove_content', decided_by: admin.id, appeal_pending: false });
    const days = (new Date(decision.purge_after) - new Date(decision.decided_at)) / 86400e3;
    expect(Math.round(days)).toBe(180);
    // The owner's statement of reasons links to their account standing page (appeals).
    const note = await one("SELECT link FROM notifications WHERE user_id = $1 AND type = 'moderation' AND title LIKE 'Your post was removed%' ORDER BY created_at DESC LIMIT 1", [author.id]);
    expect(note.link).toBe('/account/standing');
  });

  it('restore (dismiss) makes it visible again and releases the hold', async () => {
    const postId = await newPost(author, 'false alarm');
    const reportId = await report(postId, 'underage');
    const res = await act(reportId, 'dismiss');
    expect(res.status).toBe(200);
    expect(res.body.restored).toBe(true);
    expect((await one('SELECT removed_at FROM posts WHERE id = $1', [postId])).removed_at).toBeNull();
    expect((await request(app).get(`/api/posts/${postId}`).set(auth(friend))).status).toBe(200);
    const h = await hold('post', postId);
    expect(h.released_at).not.toBeNull();
    expect(h.released_by).toBe(admin.id);
    const decision = await one('SELECT action, purge_after FROM moderation_decisions WHERE id = $1', [res.body.decision_id]);
    expect(decision).toEqual({ action: 'dismiss', purge_after: null });
  });

  it('a reporter over the daily limit is queued but hides nothing and pages nobody', async () => {
    const heavy = await createUser(); extraUsers.push(heavy);
    for (let i = 0; i < URGENT_REPORTS_PER_DAY; i += 1) await report(await newPost(author, `limit ${i}`), 'child_safety', heavy);
    expect(notifyAllAdmins).toHaveBeenCalledTimes(URGENT_REPORTS_PER_DAY);
    const extra = await newPost(author, 'one too many');
    await report(extra, 'child_safety', heavy);
    expect(notifyAllAdmins).toHaveBeenCalledTimes(URGENT_REPORTS_PER_DAY);
    expect((await one('SELECT removed_at FROM posts WHERE id = $1', [extra])).removed_at).toBeNull();
    expect(await hold('post', extra)).toBeUndefined();
  });
});

describe('child-safety report on a chat message', () => {
  let convId;
  beforeAll(async () => {
    const res = await request(app).post('/api/messages/conversations/find-or-create').set(auth(author)).send({ target_user_id: friend.id });
    expect([200, 201]).toContain(res.status);
    convId = res.body.id;
  });
  const send = async (content, type = 'text') => {
    const res = await request(app).post(`/api/messages/conversations/${convId}/messages`).set(auth(author)).send({ content, type });
    expect(res.status).toBe(201);
    return res.body.id;
  };
  const visibleTo = async (user) => (await request(app).get(`/api/messages/conversations/${convId}/messages`).set(auth(user))).body.map((m) => m.id);

  it('hides the message for both people, blocks edit, delete and forward, and an admin can remove it for good', async () => {
    const keep = await send('hello there');
    const bad = await send('message reported for child safety');
    const reportId = await report(bad, 'child_safety', friend, 'message');

    expect(await visibleTo(friend)).toEqual(expect.arrayContaining([keep]));
    expect(await visibleTo(friend)).not.toContain(bad);
    expect(await visibleTo(author)).not.toContain(bad);
    expect((await request(app).put(`/api/messages/messages/${bad}`).set(auth(author)).send({ content: 'edited' })).status).toBe(404);
    expect((await request(app).delete(`/api/messages/messages/${bad}`).set(auth(author))).status).toBe(404);
    expect((await request(app).delete(`/api/messages/messages/${bad}`).set(auth(admin))).status).toBe(404);
    const search = await request(app).get('/api/messages/search?q=reported').set(auth(friend));
    expect(search.body.messages.map((m) => m.id)).not.toContain(bad);
    expect((await one('SELECT last_message FROM conversations WHERE id = $1', [convId])).last_message).toBe('hello there');

    const res = await act(reportId, 'remove_content', 'Grooming');
    expect(res.status).toBe(200);
    expect(await one('SELECT removed_by, removal_reason FROM messages WHERE id = $1', [bad])).toEqual({ removed_by: admin.id, removal_reason: 'Grooming' });
    expect((await hold('message', bad)).released_at).toBeNull();
  });

  it('an ordinary report lets an admin remove a message too (messages are removable now)', async () => {
    const spam = await send('buy followers now');
    const reportId = await report(spam, 'spam', friend, 'message');
    expect((await one('SELECT removed_at FROM messages WHERE id = $1', [spam])).removed_at).toBeNull();
    expect((await act(reportId, 'remove_content', 'Spam')).status).toBe(200);
    expect(await visibleTo(friend)).not.toContain(spam);
    expect(await hold('message', spam)).toBeUndefined();
  });
});

describe('purge of removed content (decision 8)', () => {
  const ago = (days) => `NOW() - INTERVAL '${days} days'`;
  async function removedPost(content, removedDaysAgo, extra = {}) {
    const id = await newPost(author, content, extra);
    await pool.query(`UPDATE posts SET removed_at = ${ago(removedDaysAgo)}, removed_by = $2, removal_reason = 'test' WHERE id = $1`, [id, admin.id]);
    return id;
  }
  async function decision(postId, decidedDaysAgo, fields = {}) {
    await pool.query(
      `INSERT INTO moderation_decisions (target_type, target_id, action, reason, decided_by, decided_at, purge_after, appeal_pending, appeal_closed_at)
       VALUES ('post', $1, 'remove_content', 'test', $2, ${ago(decidedDaysAgo)}, ${ago(decidedDaysAgo)} + INTERVAL '180 days', $3, $4)`,
      [postId, admin.id, fields.appeal_pending ?? false, fields.appeal_closed_at ?? null],
    );
  }
  const exists = async (id) => Boolean(await one('SELECT 1 FROM posts WHERE id = $1', [id]));

  it('keeps 179-day-old removals, purges 181-day-old ones with their files, and respects holds and appeals', async () => {
    const young = await removedPost('179 days', 179); await decision(young, 179);
    const old = await removedPost('181 days', 181, { image_url: 'private:posts/old.jpg' }); await decision(old, 181);
    const noDecision = await removedPost('admin button, 200 days', 200);
    const appealOpen = await removedPost('appeal open', 200); await decision(appealOpen, 200, { appeal_pending: true });
    // An appeal that ran past the 180 days: purged once it closed.
    const appealRecent = await removedPost('appeal closed yesterday', 200);
    await decision(appealRecent, 200, { appeal_closed_at: new Date(Date.now() - 86400e3).toISOString() });
    const held = await removedPost('held', 400); await decision(held, 400);
    await pool.query(
      `INSERT INTO evidence_holds (target_type, target_id, reason, hold_until) VALUES ('post', $1, 'child_safety', NOW() + INTERVAL '30 days')`, [held],
    );
    const pending = await newPost(author, 'pending review for ages');
    await pool.query('UPDATE posts SET removed_at = NOW() - INTERVAL \'300 days\', removal_reason = $2 WHERE id = $1', [pending, PENDING_REVIEW]);

    const result = await purgeRemovedContent(pool);
    expect(result.posts).toBeGreaterThanOrEqual(2);
    expect(await exists(young)).toBe(true);
    expect(await exists(old)).toBe(false);
    expect(await exists(noDecision)).toBe(false);
    expect(await exists(appealOpen)).toBe(true);
    expect(await exists(appealRecent)).toBe(false);
    expect(await exists(held)).toBe(true);
    expect(await exists(pending)).toBe(true);
    expect(deleteStoredFiles.mock.calls.flat(2)).toContain('private:posts/old.jpg');
    expect((await one('SELECT purged_at FROM moderation_decisions WHERE target_id = $1', [old])).purged_at).not.toBeNull();

    // The hold ends: the next run purges it.
    await pool.query("UPDATE evidence_holds SET hold_until = NOW() - INTERVAL '1 second' WHERE target_id = $1", [held]);
    await purgeRemovedContent(pool);
    expect(await exists(held)).toBe(false);
  });
});

describe('account deletion keeps evidence (decision 8)', () => {
  it('erases ordinary content at once, keeps removed, reported and held content until the purge', async () => {
    const leaving = await createUser(); extraUsers.push(leaving);
    const normal = await newPost(leaving, 'ordinary post', { image_url: 'private:posts/normal.jpg' });
    const removed = await newPost(leaving, 'removed post', { image_url: 'private:posts/removed.jpg' });
    await pool.query("UPDATE posts SET removed_at = NOW(), removed_by = $2, removal_reason = 'Scam' WHERE id = $1", [removed, admin.id]);
    const reported = await newPost(leaving, 'reported post');
    await report(reported, 'scam');
    const conv = (await request(app).post('/api/messages/conversations/find-or-create').set(auth(leaving)).send({ target_user_id: friend.id })).body.id;
    const heldMsg = (await request(app).post(`/api/messages/conversations/${conv}/messages`).set(auth(leaving)).send({ content: 'held message' })).body.id;
    const plainMsg = (await request(app).post(`/api/messages/conversations/${conv}/messages`).set(auth(leaving)).send({ content: 'plain message' })).body.id;
    await report(heldMsg, 'child_safety', friend, 'message');

    const client = await pool.connect();
    let refs;
    try {
      await client.query('BEGIN');
      await anonymizeAccount(client, leaving.id);
      refs = (await client.query('SELECT ref FROM account_erasure_files WHERE user_id = $1', [leaving.id])).rows.map((r) => r.ref);
      await client.query('COMMIT');
    } finally { client.release(); }

    expect(refs).toContain('private:posts/normal.jpg');
    expect(refs).not.toContain('private:posts/removed.jpg');
    const posts = (await pool.query('SELECT id, author_name FROM posts WHERE author_id = $1', [leaving.id])).rows;
    expect(posts.map((p) => p.id).sort()).toEqual([removed, reported].sort());
    expect(posts.every((p) => p.author_name === null)).toBe(true);
    const msgs = (await pool.query('SELECT id FROM messages WHERE sender_id = $1', [leaving.id])).rows.map((m) => m.id);
    expect(msgs).toEqual([heldMsg]);
    expect(msgs).not.toContain(plainMsg);

    // Once the report is dismissed, the purge erases the deleted account's leftover post.
    await pool.query("UPDATE reports SET status = 'dismissed' WHERE target_id = $1", [reported]);
    const result = await purgeRemovedContent(pool);
    expect(result.leftovers.posts).toBeGreaterThanOrEqual(1);
    expect(await one('SELECT 1 FROM posts WHERE id = $1', [reported])).toBeUndefined();
    expect(await one('SELECT 1 FROM posts WHERE id = $1', [removed])).toBeDefined();
    expect(await one('SELECT 1 FROM messages WHERE id = $1', [heldMsg])).toBeDefined();
  });
});
