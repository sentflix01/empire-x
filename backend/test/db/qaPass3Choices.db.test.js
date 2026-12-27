'use strict';

/**
 * QA pass 3, the owner's four choices (T-21 to T-24, "Accept all four", DECISIONS 2026-12-27), real Postgres:
 * - T-21: blocked either way, a profile answers "not found" and is left out of lookups;
 * - T-22: I can remove a follower (the counts follow), and list my followers;
 * - T-23: only admins pin in a group or channel; both people pin in a direct chat; at most 3 pins (T-14);
 * - T-24: an account with no password confirms two-factor changes with an emailed code.
 */
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../utils/mailer', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));

const request = require('supertest');
const express = require('express');
const { sendOtpEmail } = require('../../utils/mailer');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const { hotp, base32Decode, totpStep } = require('../../lib/totp');

const codeAt = (secret) => hotp(base32Decode(secret), totpStep());

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/profiles', require('../../routes/profiles'));
  app.use('/api/social', require('../../routes/social'));
  app.use('/api/messages', require('../../routes/messages'));
  app.use('/api/auth/mfa', require('../../routes/mfa'));
  return app;
}
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
let app; const users = [];
const make = async () => { const u = await createUser(); users.push(u); return u; };

beforeAll(() => { app = buildApp(); process.env.FF_TWO_FACTOR_AUTH = 'true'; });
afterAll(async () => {
  delete process.env.FF_TWO_FACTOR_AUTH;
  await pool.query("DELETE FROM auth_security_state WHERE key LIKE 'mfa_%'");
  for (const u of users) await deleteUser(u.id);
});

describe('T-21: profiles between blocked people', () => {
  it('are not found either way, and drop out of lookups; others still see them', async () => {
    const [a, b, c] = [await make(), await make(), await make()];
    await pool.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [a.id, b.id]);
    const { rows: [pa] } = await pool.query('SELECT id FROM user_profiles WHERE user_id = $1', [a.id]);
    await request(app).get(`/api/profiles/by-user/${a.id}`).set(auth(b)).expect(404);
    await request(app).get(`/api/profiles/by-user/${b.id}`).set(auth(a)).expect(404);
    await request(app).get(`/api/profiles/${pa.id}`).set(auth(b)).expect(404);
    const list = await request(app).get('/api/profiles').query({ user_ids: `${a.id},${c.id}` }).set(auth(b)).expect(200);
    expect(list.body.map((p) => p.user_id)).toEqual([c.id]);
    await request(app).get(`/api/profiles/by-user/${a.id}`).set(auth(c)).expect(200);
    await request(app).get(`/api/profiles/by-user/${a.id}`).set(auth(a)).expect(200);
  });
});

describe('T-22: removing a follower', () => {
  it('lists my followers and removes one, with the counts', async () => {
    const [me, fan] = [await make(), await make()];
    await request(app).post(`/api/profiles/follow/${me.id}`).set(auth(fan)).expect(200);
    const listed = await request(app).get('/api/social/people').query({ kind: 'followers' }).set(auth(me)).expect(200);
    expect(listed.body.map((p) => p.user_id)).toEqual([fan.id]);
    await request(app).delete(`/api/social/followers/${fan.id}`).set(auth(me)).expect(204);
    const { rows } = await pool.query('SELECT 1 FROM follows WHERE follower_id = $1 AND followed_id = $2', [fan.id, me.id]);
    expect(rows).toHaveLength(0);
    const { rows: counts } = await pool.query(
      'SELECT user_id, follower_count, following_count FROM user_profiles WHERE user_id = ANY($1)', [[me.id, fan.id]]);
    expect(counts.find((r) => r.user_id === me.id).follower_count).toBe(0);
    expect(counts.find((r) => r.user_id === fan.id).following_count).toBe(0);
    // Only the person followed can remove: someone else asking changes nothing (and answers the same).
    await request(app).post(`/api/profiles/follow/${me.id}`).set(auth(fan)).expect(200);
    await request(app).delete(`/api/social/followers/${fan.id}`).set(auth(await make())).expect(204);
    const { rows: still } = await pool.query('SELECT 1 FROM follows WHERE follower_id = $1 AND followed_id = $2', [fan.id, me.id]);
    expect(still).toHaveLength(1);
  });
});

describe('T-23: pins', () => {
  const send = async (u, convId, content) => (await request(app).post(`/api/messages/conversations/${convId}/messages`).set(auth(u)).send({ content })).body;
  const pin = (u, id) => request(app).post(`/api/messages/messages/${id}/pin`).set(auth(u));
  const unpin = (u, id) => request(app).delete(`/api/messages/messages/${id}/pin`).set(auth(u));

  it('in a group, only admins pin and unpin, up to 3', async () => {
    const [admin, member] = [await make(), await make()];
    const group = await request(app).post('/api/messages/conversations').set(auth(admin)).send({ name: 'Pins', participant_ids: [member.id] });
    expect(group.status).toBe(201);
    const ids = [];
    for (let i = 0; i < 4; i += 1) ids.push((await send(admin, group.body.id, `m${i}`)).id);
    expect((await pin(member, ids[0])).status).toBe(403);
    for (const id of ids.slice(0, 3)) expect((await pin(admin, id)).status).toBe(201);
    const fourth = await pin(admin, ids[3]);
    expect(fourth.status).toBe(409);
    expect(fourth.body.code).toBe('PIN_LIMIT');
    expect((await pin(admin, ids[0])).status).toBe(201); // pinning one already pinned is not a fourth
    expect((await unpin(member, ids[0])).status).toBe(403);
    expect((await unpin(admin, ids[0])).status).toBe(200);
  });

  it('in a direct chat, both people pin', async () => {
    const [a, b] = [await make(), await make()];
    const dm = (await request(app).post('/api/messages/conversations/find-or-create').set(auth(a)).send({ target_user_id: b.id })).body;
    await pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2), ($2, $1) ON CONFLICT DO NOTHING', [a.id, b.id]);
    const m = await send(a, dm.id, 'hello');
    expect((await pin(b, m.id)).status).toBe(201);
  });
});

describe('T-24: two-factor for an account with no password', () => {
  it('needs a code emailed to the account; the code works once', async () => {
    const g = await make();
    await pool.query("UPDATE users SET password_hash = NULL, provider = 'google' WHERE id = $1", [g.id]);
    const bare = await request(app).post('/api/auth/mfa/setup').set(auth(g)).send({});
    expect(bare.status).toBe(401);
    expect(bare.body.code).toBe('EMAIL_CODE_INVALID');
    sendOtpEmail.mockClear();
    await request(app).post('/api/auth/mfa/email-code').set(auth(g)).expect(200);
    const code = sendOtpEmail.mock.calls[0][1];
    expect(code).toMatch(/^\d{6}$/);
    const { rows: stored } = await pool.query('SELECT key FROM auth_security_state WHERE key LIKE $1', [`mfa_email_code:${g.id}:%`]);
    expect(stored).toHaveLength(1);
    expect(stored[0].key).not.toContain(code); // only a hash is kept
    const wrong = String((Number(code) + 1) % 1000000).padStart(6, '0');
    expect((await request(app).post('/api/auth/mfa/setup').set(auth(g)).send({ email_code: wrong })).status).toBe(401);
    const ok = await request(app).post('/api/auth/mfa/setup').set(auth(g)).send({ email_code: code });
    expect(ok.status).toBe(200);
    expect(ok.body.secret).toBeTruthy();
    expect((await request(app).post('/api/auth/mfa/setup').set(auth(g)).send({ email_code: code })).status).toBe(401);
  });

  const googleWithMfa = async () => {
    const g = await make();
    await pool.query("UPDATE users SET password_hash = NULL, provider = 'google' WHERE id = $1", [g.id]);
    const mail = async () => {
      sendOtpEmail.mockClear();
      await request(app).post('/api/auth/mfa/email-code').set(auth(g)).expect(200);
      return sendOtpEmail.mock.calls[0][1];
    };
    const setup = await request(app).post('/api/auth/mfa/setup').set(auth(g)).send({ email_code: await mail() }).expect(200);
    const on = await request(app).post('/api/auth/mfa/enable').set(auth(g)).send({ code: codeAt(setup.body.secret) }).expect(200);
    return { g, mail, recovery: on.body.recovery_codes };
  };

  it('turns it off with an emailed code and a recovery code; a wrong second code keeps the emailed one', async () => {
    const { g, mail, recovery } = await googleWithMfa();
    const emailed = await mail();
    expect((await request(app).post('/api/auth/mfa/disable').set(auth(g)).send({ code: recovery[0] })).status).toBe(401);
    expect((await request(app).post('/api/auth/mfa/disable').set(auth(g)).send({ email_code: emailed, code: 'zzzz-zzzz-zzzz' })).status).toBe(400);
    await request(app).post('/api/auth/mfa/disable').set(auth(g)).send({ email_code: emailed, code: recovery[0] }).expect(200);
    const { rows } = await pool.query('SELECT enabled_at FROM user_mfa WHERE user_id = $1 AND enabled_at IS NOT NULL', [g.id]);
    expect(rows).toHaveLength(0);
  });

  it('stops turn-off tries after 5 in 15 minutes, even with the right codes', async () => {
    const { g, mail, recovery } = await googleWithMfa();
    for (let i = 0; i < 5; i += 1) await request(app).post('/api/auth/mfa/disable').set(auth(g)).send({ code: '000000' });
    const sixth = await request(app).post('/api/auth/mfa/disable').set(auth(g)).send({ email_code: await mail(), code: recovery[0] });
    expect(sixth.status).toBe(429);
    expect(sixth.body.code).toBe('MFA_LOCKED');
  });

  it('refuses an emailed code to an account that has a password', async () => {
    const p = await make();
    await pool.query("UPDATE users SET password_hash = 'x' WHERE id = $1", [p.id]);
    expect((await request(app).post('/api/auth/mfa/email-code').set(auth(p))).status).toBe(409);
  });
});
