'use strict';

/**
 * QA pass 3 fixes, T-1 to T-9 (note/2026-12-24-qa-pass, "Pass 3"; DECISIONS 2026-12-27), real Postgres:
 * - T-1: the sign-up code works only for accounts that are not verified yet, with an hourly resend cap, and an
 *   unknown email answers like a wrong code;
 * - T-4: each sign-in code try is counted before the code is compared (the two-factor step: mfa.db.test.js);
 * - T-2, T-3, T-9: hashtags, search and trending follow the author's "who sees my posts" and blocks;
 * - T-7: people suggestions never show an email and leave out blocked, unnamed and "not in search" people;
 * - T-8: the profile list needs user_id or user_ids (admins excepted);
 * - T-6: a comment removed by moderators cannot be edited or reacted to.
 * T-5 (saved socket sessions) is covered by __tests__/socketSavedSessions.test.ts.
 */
jest.mock('../../utils/mailer', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));

const crypto = require('crypto');
const request = require('supertest');
const express = require('express');
const { sendOtpEmail } = require('../../utils/mailer');
const { pool, createUser, accessToken, deleteUser, tag } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('../../routes/auth'));
  app.use('/api/hashtags', require('../../routes/hashtags'));
  app.use('/api/search', require('../../routes/search'));
  app.use('/api/trending', require('../../routes/trending'));
  app.use('/api/suggestions', require('../../routes/suggestions'));
  app.use('/api/profiles', require('../../routes/profiles'));
  app.use('/api/posts', require('../../routes/posts'));
  return app;
}
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const hash = (code) => crypto.createHash('sha256').update(code + (process.env.OTP_SALT ?? '')).digest('hex');
const plant = (userId, code) => pool.query(
  "UPDATE users SET otp_code = $2, otp_expires = NOW() + INTERVAL '10 minutes' WHERE id = $1", [userId, hash(code)]);
const setVisibility = (userId, v) => pool.query('UPDATE user_profiles SET profile_visibility = $2 WHERE user_id = $1', [userId, v]);

let app; let viewer; let publicAuthor; let privateAuthor; let blocker; const users = [];
const word = `qa3word${tag().replace(/[^a-z0-9]/gi, '').toLowerCase()}`;
const post = {};

beforeAll(async () => {
  app = buildApp();
  [viewer, publicAuthor, privateAuthor, blocker] = await Promise.all([createUser(), createUser(), createUser(), createUser()]);
  users.push(viewer, publicAuthor, privateAuthor, blocker);
  await setVisibility(privateAuthor.id, 'private');
  await pool.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [blocker.id, viewer.id]);
  const { rows: [h] } = await pool.query('INSERT INTO hashtags (name, post_count) VALUES ($1, 3) RETURNING id', [word]);
  for (const [key, author] of [['public', publicAuthor], ['private', privateAuthor], ['blocker', blocker]]) {
    const { rows: [p] } = await pool.query(
      `INSERT INTO posts (author_id, content, post_type, like_count) VALUES ($1, $2, 'text', 1000000) RETURNING id`,
      [author.id, `${key} post about ${word} #${word}`]);
    await pool.query('INSERT INTO post_hashtags (post_id, hashtag_id) VALUES ($1, $2)', [p.id, h.id]);
    post[key] = p.id;
  }
});

afterAll(async () => {
  await pool.query('DELETE FROM hashtags WHERE name = $1', [word]);
  await pool.query("DELETE FROM auth_security_state WHERE key LIKE 'otp_%qa3%' OR key LIKE 'login_code_%qa3%'");
  for (const u of users) await deleteUser(u.id);
});

const ids = (list) => (list ?? []).map((p) => p.id);

describe('T-1: the sign-up code is only for accounts that are not verified', () => {
  let verified; let pending;
  beforeAll(async () => {
    verified = await createUser(); pending = await createUser(); users.push(verified, pending);
    await pool.query('UPDATE users SET is_verified = FALSE WHERE id = $1', [pending.id]);
  });

  it('sends no code to a verified account, and its planted code does not sign in', async () => {
    sendOtpEmail.mockClear();
    await request(app).post('/api/auth/resend-otp').send({ email: verified.email }).expect(200);
    await new Promise((r) => setTimeout(r, 50));
    expect(sendOtpEmail).not.toHaveBeenCalled();
    await plant(verified.id, '424242'); // e.g. a sign-in code from /login-code
    const res = await request(app).post('/api/auth/verify-otp').send({ email: verified.email, otpCode: '424242' });
    expect(res.status).toBe(422);
    expect(res.body.access_token).toBeUndefined();
  });

  it('answers an unknown email exactly like a wrong code', async () => {
    const unknown = await request(app).post('/api/auth/verify-otp').send({ email: 'nobody-qa3@example.test', otpCode: '111111' });
    await plant(pending.id, '222222');
    const wrong = await request(app).post('/api/auth/verify-otp').send({ email: pending.email, otpCode: '111111' });
    expect([unknown.status, wrong.status]).toEqual([422, 422]);
    expect(unknown.body.error).toBe(wrong.body.error);
  });

  it('still verifies a new account, and resends at most 5 codes an hour', async () => {
    await plant(pending.id, '333333');
    const ok = await request(app).post('/api/auth/verify-otp').send({ email: pending.email, otpCode: '333333' });
    expect(ok.status).toBe(200);
    const fresh = await createUser(); users.push(fresh);
    await pool.query('UPDATE users SET is_verified = FALSE WHERE id = $1', [fresh.id]);
    sendOtpEmail.mockClear();
    for (let i = 0; i < 7; i += 1) await request(app).post('/api/auth/resend-otp').send({ email: fresh.email }).expect(200);
    // The route answers first and works after (so the reply never shows whether an account exists): wait until all
    // 7 tries are counted and the sends have settled, however slow the machine.
    const end = Date.now() + 10000;
    for (;;) {
      const { rows } = await pool.query('SELECT count FROM auth_security_state WHERE key = $1', [`otp_issued:${fresh.email}`]);
      if ((Number(rows[0]?.count) >= 7 && sendOtpEmail.mock.calls.length >= 5) || Date.now() > end) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    await new Promise((r) => setTimeout(r, 300));
    expect(sendOtpEmail).toHaveBeenCalledTimes(5);
    await pool.query('DELETE FROM auth_security_state WHERE key = $1', [`otp_issued:${fresh.email}`]);
  });
});

describe('T-4: sign-in code tries are counted before the comparison', () => {
  it('refuses even the right code once the tries for it are used up', async () => {
    const person = await createUser(); users.push(person);
    await plant(person.id, '515151');
    await pool.query(
      `INSERT INTO auth_security_state (key, count, expires_at) VALUES ($1, 5, NOW() + INTERVAL '10 minutes')
       ON CONFLICT (key) DO UPDATE SET count = 5`, [`login_code_attempts:${person.email}`]);
    const res = await request(app).post('/api/auth/login-code/verify').send({ email: person.email, code: '515151' });
    expect(res.status).toBe(401);
    await pool.query('DELETE FROM auth_security_state WHERE key LIKE $1', [`%${person.email}`]);
  });
});

describe('T-2: hashtag pages', () => {
  it('shows a guest no personal posts', async () => {
    const res = await request(app).get(`/api/hashtags/${word}`).expect(200);
    expect(ids(res.body.posts)).toEqual([]);
    const list = await request(app).get(`/api/hashtags/${word}/posts`).expect(200);
    expect(ids(list.body)).toEqual([]);
  });

  it('shows a member public posts only, without private authors or people who blocked them', async () => {
    for (const path of [`/api/hashtags/${word}`, `/api/hashtags/${word}/posts`]) {
      const res = await request(app).get(path).set(auth(viewer)).expect(200);
      const found = ids(res.body.posts ?? res.body);
      expect(found).toContain(post.public);
      expect(found).not.toContain(post.private);
      expect(found).not.toContain(post.blocker);
    }
  });

  it('still shows a private author their own post', async () => {
    const res = await request(app).get(`/api/hashtags/${word}`).set(auth(privateAuthor)).expect(200);
    expect(ids(res.body.posts)).toContain(post.private);
  });
});

describe('T-3: search', () => {
  it('finds only the posts the member may see', async () => {
    const res = await request(app).get('/api/search').query({ q: word, type: 'posts' }).set(auth(viewer)).expect(200);
    const found = ids(res.body.posts);
    expect(found).toContain(post.public);
    expect(found).not.toContain(post.private);
    expect(found).not.toContain(post.blocker);
  });
});

describe('T-9: trending', () => {
  it('lists no posts from private profiles to members', async () => {
    const res = await request(app).get('/api/trending').set(auth(viewer)).expect(200);
    const found = ids(res.body.trending_posts);
    expect(found).not.toContain(post.private);
    expect(found).toContain(post.public);
  });
});

describe('T-7: people suggestions', () => {
  it('never shows an email, and leaves out unnamed, hidden and blocking people', async () => {
    const unnamed = await createUser(); const hidden = await createUser(); users.push(unnamed, hidden);
    await pool.query('UPDATE users SET full_name = NULL WHERE id = $1', [unnamed.id]);
    // As after sign-up without a name: no profile yet, so the old query fell back to the email.
    await pool.query('DELETE FROM user_profiles WHERE user_id = $1', [unnamed.id]);
    await pool.query('UPDATE user_profiles SET searchable = FALSE WHERE user_id = $1', [hidden.id]);
    const res = await request(app).get('/api/suggestions/people').set(auth(viewer)).expect(200);
    const found = res.body.map((r) => r.user_id);
    for (const u of [unnamed, hidden, blocker]) expect(found).not.toContain(u.id);
    for (const r of res.body) expect(String(r.display_name)).not.toMatch(/@/);
  });
});

describe('T-8: the profile list', () => {
  it('needs user_id or user_ids from anyone but an admin', async () => {
    await request(app).get('/api/profiles').query({ limit: 500 }).set(auth(viewer)).expect(422);
    await request(app).get('/api/profiles').expect(422);
    const one = await request(app).get('/api/profiles').query({ user_id: publicAuthor.id }).set(auth(viewer)).expect(200);
    expect(one.body.map((p) => p.user_id)).toEqual([publicAuthor.id]);
  });
});

describe('T-6: removed comments', () => {
  it('cannot be edited or reacted to', async () => {
    const { rows: [c] } = await pool.query(
      `INSERT INTO comments (post_id, author_id, content, removed_at) VALUES ($1, $2, 'evidence', NOW()) RETURNING id`,
      [post.public, viewer.id]);
    await request(app).put(`/api/posts/${post.public}/comments/${c.id}`).set(auth(viewer)).send({ content: 'harmless' }).expect(404);
    await request(app).put(`/api/posts/${post.public}/comments/${c.id}/reaction`).set(auth(viewer)).send({ reaction: '👍' }).expect(404);
    const { rows: [after] } = await pool.query('SELECT content FROM comments WHERE id = $1', [c.id]);
    expect(after.content).toBe('evidence');
  });
});
