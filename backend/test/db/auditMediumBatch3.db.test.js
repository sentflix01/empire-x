'use strict';

/**
 * 2026-12-18 audit, Medium batch 3 (abuse of uploads and outbound requests),
 * against a real Postgres. Each test fails on the code before the fix.
 *  - NB-576: account deletion deletes only files the person uploaded.
 *  - NB-532: stories take only the person's own uploads; reactions are one emoji.
 *  - NB-529: push subscriptions only on browser push services, at most 10.
 *  - NB-509: poll votes cast at the same moment all count.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-batch3-'));
process.env.UPLOAD_DIR = path.relative(process.cwd(), UPLOAD_DIR);
process.env.API_URL = 'http://api.batch3.test';
delete process.env.SUPABASE_URL;
delete process.env.R2_ACCOUNT_ID;

const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const { collectUserFileRefs } = require('../../lib/accountData');
const { deleteStoredFiles } = require('../../lib/storedFiles');

const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a5a3d1d90000000049454e44ae426082', 'hex');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/upload', require('../../routes/upload'));
  app.use('/api/stories', require('../../routes/stories'));
  app.use('/api/push', require('../../routes/push'));
  app.use('/api/polls', require('../../routes/polls'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const fileOf = (url) => path.join(UPLOAD_DIR, decodeURIComponent(url.split('/uploads/')[1].split('?')[0]));

let app;
const users = [];
async function newUser() { const u = await createUser(); users.push(u); return u; }
async function upload(user) {
  const res = await request(app).post('/api/upload').set(auth(user)).attach('file', png, { filename: 'p.png', contentType: 'image/png' });
  expect(res.status).toBe(200);
  return res.body.url;
}

beforeAll(() => { app = buildApp(); });
afterAll(async () => {
  for (const u of users) await deleteUser(u.id);
  fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
});

describe('NB-576 account deletion deletes only the person\'s own uploads', () => {
  test('a photo someone else uploaded survives when a referencing account is deleted', async () => {
    const victim = await newUser(); const attacker = await newUser();
    const victimUrl = await upload(victim);
    const attackerUrl = await upload(attacker);
    expect((await one('SELECT owner_id FROM uploaded_files WHERE url = $1', [victimUrl])).owner_id).toBe(victim.id);
    await pool.query('UPDATE user_profiles SET avatar_url = $2 WHERE user_id = $1', [victim.id, victimUrl]);
    // The attacker points a post at the victim's photo, and one at their own.
    await pool.query('INSERT INTO posts (author_id, content, image_url) VALUES ($1, $2, $3), ($1, $4, $5)',
      [attacker.id, 'look', victimUrl, 'mine', attackerUrl]);

    const refs = await collectUserFileRefs(pool, attacker.id);
    expect(refs).toEqual(expect.arrayContaining([victimUrl, attackerUrl]));
    // As in the deletion routes: the account's content goes first. A post still there counts as kept evidence.
    await pool.query('DELETE FROM posts WHERE author_id = $1', [attacker.id]);
    const report = await deleteStoredFiles(refs, { ownerId: attacker.id });

    expect(fs.existsSync(fileOf(victimUrl))).toBe(true);
    expect(fs.existsSync(fileOf(attackerUrl))).toBe(false);
    expect(report.deleted).toBe(1);
    // The deleted file's ledger row goes with it; the victim's stays.
    expect((await pool.query('SELECT 1 FROM uploaded_files WHERE url = $1', [attackerUrl])).rows).toHaveLength(0);
    expect((await pool.query('SELECT 1 FROM uploaded_files WHERE url = $1', [victimUrl])).rows).toHaveLength(1);
  });

  test('moderation purge deletes a file only when the content author uploaded it', async () => {
    const owner = await newUser(); const author = await newUser();
    const ownersFile = await upload(owner);
    const authorsFile = await upload(author);
    await deleteStoredFiles([ownersFile, authorsFile], { owners: new Map([[ownersFile, author.id], [authorsFile, author.id]]) });
    expect(fs.existsSync(fileOf(ownersFile))).toBe(true);
    expect(fs.existsSync(fileOf(authorsFile))).toBe(false);
  });

  test('migrate120 attributes an earlier file to the only account using it, not a shared one', async () => {
    const a = await newUser(); const b = await newUser();
    const solo = `http://api.batch3.test/uploads/solo-${Date.now()}.png`;
    const shared = `http://api.batch3.test/uploads/shared-${Date.now()}.png`;
    await pool.query('UPDATE user_profiles SET avatar_url = $2, cover_url = $3 WHERE user_id = $1', [a.id, solo, shared]);
    await pool.query('INSERT INTO posts (author_id, content, image_url) VALUES ($1, $2, $3)', [b.id, 'shared', shared]);
    await require('../../db/migrate120')(pool);
    expect(await one('SELECT owner_id, source FROM uploaded_files WHERE url = $1', [solo])).toEqual({ owner_id: a.id, source: 'backfill' });
    expect((await pool.query('SELECT 1 FROM uploaded_files WHERE url = $1', [shared])).rows).toHaveLength(0);
  });
});

describe('NB-532 stories take only the person\'s own uploads', () => {
  test('refuses off-platform and other people\'s media, takes the type from the upload', async () => {
    const me = await newUser(); const other = await newUser();
    const otherUrl = await upload(other);
    const mine = await upload(me);
    for (const media_url of ['https://tracker.example.com/pixel.gif', otherUrl]) {
      const res = await request(app).post('/api/stories').set(auth(me)).send({ media_url, media_type: 'image' });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('STORY_MEDIA_NOT_UPLOADED');
    }
    expect((await request(app).post('/api/stories').set(auth(me)).send({ media_url: mine, media_type: 'audio' })).status).toBe(400);
    const ok = await request(app).post('/api/stories').set(auth(me)).send({ media_url: mine, media_type: 'video' });
    expect(ok.status).toBe(201);
    expect(ok.body.media_type).toBe('image');

    const viewer = await newUser();
    const bad = await request(app).post(`/api/stories/${ok.body.id}/reactions`).set(auth(viewer)).send({ emoji: '<img src=x>' });
    expect(bad.status).toBe(400);
    expect((await request(app).post(`/api/stories/${ok.body.id}/reactions`).set(auth(viewer)).send({ emoji: '🔥' })).status).toBe(201);
  });
});

describe('NB-529 push subscriptions', () => {
  const keys = { p256dh: `B${'A'.repeat(86)}`, auth: 'A'.repeat(22) };
  test('only browser push services, valid keys, at most 10 per account', async () => {
    const me = await newUser();
    for (const endpoint of ['https://169.254.169.254/latest', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.test/x', 'https://evil.test/x']) {
      const res = await request(app).post('/api/push/subscribe').set(auth(me)).send({ endpoint, keys });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('PUSH_ENDPOINT_NOT_ALLOWED');
    }
    const badKeys = await request(app).post('/api/push/subscribe').set(auth(me))
      .send({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'p', auth: 'a' } });
    expect(badKeys.body.code).toBe('PUSH_KEYS_INVALID');
    const base = `${me.id}-${Date.now()}`;
    for (let i = 0; i < 12; i++) {
      const endpoint = i % 2 ? `https://updates.push.services.mozilla.com/wpush/v2/${base}-${i}` : `https://fcm.googleapis.com/fcm/send/${base}-${i}`;
      await request(app).post('/api/push/subscribe').set(auth(me)).send({ endpoint, keys }).expect(201);
    }
    const { rows } = await pool.query('SELECT endpoint FROM push_subscriptions WHERE user_id = $1', [me.id]);
    expect(rows).toHaveLength(10);
    expect(rows.map((r) => r.endpoint)).not.toContain(`https://fcm.googleapis.com/fcm/send/${base}-0`);
  });
});

describe('NB-509 poll votes at the same moment', () => {
  test('every vote counts and a repeated vote is 409, not 500', async () => {
    const author = await newUser();
    const voters = [];
    for (let i = 0; i < 8; i++) voters.push(await newUser());
    const poll = await one(
      `INSERT INTO posts (author_id, content, post_type, poll_options) VALUES ($1, 'Pick', 'poll', $2) RETURNING id`,
      [author.id, JSON.stringify([{ id: 'a', text: 'A', vote_count: 0 }, { id: 'b', text: 'B', vote_count: 0 }])],
    );
    const results = await Promise.all(voters.map((v, i) =>
      request(app).post(`/api/polls/${poll.id}/vote`).set(auth(v)).send({ option_id: i % 2 ? 'b' : 'a' })));
    expect(results.map((r) => r.status)).toEqual(voters.map(() => 200));
    const stored = JSON.parse((await one('SELECT poll_options FROM posts WHERE id = $1', [poll.id])).poll_options);
    expect(stored.map((o) => o.vote_count)).toEqual([4, 4]);

    const twice = await Promise.all([0, 1].map(() =>
      request(app).post(`/api/polls/${poll.id}/vote`).set(auth(author)).send({ option_id: 'a' })));
    expect(twice.map((r) => r.status).sort()).toEqual([200, 409]);
    const res = await request(app).get(`/api/polls/${poll.id}/results`).set(auth(author));
    expect(res.body.total_votes).toBe(9);
    expect(res.body.poll_options.reduce((n, o) => n + o.vote_count, 0)).toBe(9);
  });
});
