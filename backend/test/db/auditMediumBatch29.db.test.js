'use strict';

/**
 * 2026-12-18 audit, Medium batch 29, against a real Postgres (NB-116).
 * Stories can be reported, hidden, removed, appealed and purged like posts:
 * a reported or decided story outlives its 24 hours for moderators only, its
 * owner cannot delete the evidence, and a warned owner can still find the
 * decision to appeal it.
 */
const request = require('supertest');
const express = require('express');

jest.mock('../../lib/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../lib/alerts', () => ({ ...jest.requireActual('../../lib/alerts'), notifyAllAdmins: jest.fn().mockResolvedValue({}) }));

const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const migrate127 = require('../../db/migrate127');

const app = express();
app.use(express.json());
app.use('/api/stories', require('../../routes/stories'));
app.use('/api/moderation', require('../../routes/moderation'));
app.use('/api/appeals', require('../../routes/appeals'));
const { deleteExpiredStories } = require('../../db/cleanupStories');
const { purgeRemovedContent } = require('../../lib/moderationRetention');
const { anonymizeAccount } = require('../../lib/accountData');

const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const stored = (id) => one('SELECT * FROM stories WHERE id = $1', [id]);

let admin; let owner; let viewer;
const ids = [];
const storyIds = [];

async function newUser() { const u = await createUser(); ids.push(u.id); return u; }
async function story(caption = 'A story') {
  const row = await one(
    'INSERT INTO stories (user_id, media_url, caption) VALUES ($1, $2, $3) RETURNING id', [owner.id, 'https://media.example.test/s.jpg', caption],
  );
  storyIds.push(row.id);
  return row.id;
}
const expire = (id) => pool.query("UPDATE stories SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1", [id]);
const report = async (id, reason = 'nudity', by = viewer) => {
  const res = await request(app).post('/api/moderation/report').set(auth(by)).send({ target_type: 'story', target_id: id, reason });
  expect(res.status).toBe(201);
  return res.body.report.id;
};
const act = (reportId, action, reason = 'Breaks the guidelines') =>
  request(app).post(`/api/moderation/reports/${reportId}/action`).set(auth(admin)).send({ action, reason });
const listed = async (id) => {
  const all = (await request(app).get('/api/stories').set(auth(viewer))).body;
  const own = (await request(app).get(`/api/stories/user/${owner.id}`).set(auth(viewer))).body;
  expect(all.some((s) => s.id === id)).toBe(own.some((s) => s.id === id));
  return all.some((s) => s.id === id);
};

beforeAll(async () => {
  await migrate127(pool);
  await migrate127(pool); // idempotent
  [admin, owner, viewer] = [await newUser(), await newUser(), await newUser()];
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
});
afterAll(async () => {
  await pool.query("DELETE FROM appeals WHERE decision_id IN (SELECT id FROM moderation_decisions WHERE target_type = 'story')");
  for (const table of ['moderation_decisions', 'evidence_holds', 'reports']) await pool.query(`DELETE FROM ${table} WHERE target_type = 'story' AND target_id = ANY($1::uuid[])`, [storyIds]);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  await pool.query('DELETE FROM stories WHERE id = ANY($1::uuid[])', [storyIds]);
  for (const id of ids) await deleteUser(id);
});

describe('NB-116: stories can be reported', () => {
  it('the queue shows the owner, the caption and the photo', async () => {
    const id = await story('Look at this');
    const reportId = await report(id);
    const queue = await request(app).get('/api/moderation/reports?status=pending&limit=100').set(auth(admin));
    expect(queue.body.find((r) => r.id === reportId)).toMatchObject({
      target_owner_id: owner.id, target_preview: 'Look at this', target_media: 'https://media.example.test/s.jpg',
      target_missing: false, target_removed: false,
    });
    expect(await listed(id)).toBe(true); // an ordinary report hides nothing
  });

  it('keeps a reported story past its 24 hours for moderators only, and lets it go after a dismissal', async () => {
    const id = await story();
    const reportId = await report(id);
    await expire(id);
    await deleteExpiredStories();
    expect(await stored(id)).toBeDefined();
    expect(await listed(id)).toBe(false);
    const del = await request(app).delete(`/api/stories/${id}`).set(auth(owner));
    expect(del.status).toBe(409);
    expect(del.body.code).toBe('UNDER_REVIEW');

    expect((await act(reportId, 'dismiss')).status).toBe(200);
    await deleteExpiredStories();
    expect(await stored(id)).toBeUndefined();
  });

  it('removes a story everywhere, and an appeal brings it back', async () => {
    const id = await story();
    expect((await act(await report(id), 'remove_content')).status).toBe(200);
    expect(await listed(id)).toBe(false);
    expect((await request(app).post(`/api/stories/${id}/view`).set(auth(viewer))).status).toBe(404);
    expect((await request(app).delete(`/api/stories/${id}`).set(auth(owner))).status).toBe(404);
    const notice = await one("SELECT title FROM notifications WHERE user_id = $1 AND type = 'moderation' ORDER BY created_at DESC LIMIT 1", [owner.id]);
    expect(notice.title).toBe('Your story was removed');

    const { decideAppeal, loadAppellant, submitAppeal } = require('../../lib/appeals');
    const decision = await one("SELECT id FROM moderation_decisions WHERE target_type = 'story' AND target_id = $1", [id]);
    const appeal = await submitAppeal(await loadAppellant(owner.id), decision.id, 'This was my own holiday photo and breaks no rule.');
    const other = await newUser();
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [other.id]);
    const result = await decideAppeal(appeal.id, 'reversed', 'Our mistake', { id: other.id, email: null });
    expect(result.restored).toBe(true);
    expect(await listed(id)).toBe(true);
  });

  it('a child-safety report hides it at once and holds the evidence; dismissing restores it', async () => {
    const id = await story();
    const reportId = await report(id, 'child_safety');
    expect(await listed(id)).toBe(false);
    const hold = await one("SELECT file_refs, auto_hidden FROM evidence_holds WHERE target_type = 'story' AND target_id = $1 AND released_at IS NULL", [id]);
    expect(hold).toMatchObject({ file_refs: ['https://media.example.test/s.jpg'], auto_hidden: true });
    expect((await act(reportId, 'dismiss')).body.restored).toBe(true);
    expect(await listed(id)).toBe(true);
  });

  it('a warned owner still finds the decision after the story expired', async () => {
    const id = await story('Warned story');
    expect((await act(await report(id), 'warn')).status).toBe(200);
    await expire(id);
    await deleteExpiredStories();
    const { listMyDecisions } = require('../../lib/appeals');
    expect((await listMyDecisions(owner.id)).find((d) => d.target_preview === 'Warned story')).toMatchObject({ action: 'warn', can_appeal: true });
    // After the appeal window it goes with the next cleanup.
    await pool.query("UPDATE moderation_decisions SET decided_at = NOW() - INTERVAL '181 days' WHERE target_id = $1", [id]);
    await deleteExpiredStories();
    expect(await stored(id)).toBeUndefined();
  });

  it('purges a removed story after 180 days, not before', async () => {
    const id = await story();
    await act(await report(id), 'remove_content');
    await expire(id);
    await deleteExpiredStories();
    await purgeRemovedContent(pool);
    expect(await stored(id)).toBeDefined();
    await pool.query("UPDATE stories SET removed_at = NOW() - INTERVAL '181 days' WHERE id = $1", [id]);
    await pool.query("UPDATE moderation_decisions SET purge_after = NOW() - INTERVAL '1 day' WHERE target_id = $1", [id]);
    expect((await purgeRemovedContent(pool)).stories).toBe(1);
    expect(await stored(id)).toBeUndefined();
    expect((await one('SELECT purged_at FROM moderation_decisions WHERE target_id = $1', [id])).purged_at).not.toBeNull();
  });

  it('account deletion keeps a reported story for moderators and deletes the rest', async () => {
    const saved = owner;
    owner = await newUser();
    const [kept, gone] = [await story(), await story()];
    await report(kept);
    const refs = await anonymizeAccount(pool, owner.id);
    expect(await stored(kept)).toBeDefined();
    expect(await stored(gone)).toBeUndefined();
    expect(refs).toEqual(['https://media.example.test/s.jpg']); // only the deleted story's file
    owner = saved;
  });
});
