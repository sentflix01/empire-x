'use strict';

/**
 * 2026-12-18 audit, Medium batch 8 (sign-in safety), against a real Postgres.
 * Each test fails on the code before the fix.
 *  - NB-079: a refresh token works once, even when two requests race; one
 *            reused later revokes every token of that sign-in; a sign-in
 *            lasts at most 30 days however often it is refreshed.
 *  - NB-078: sign-up answers an address that already has an account exactly
 *            like a new one, changes nothing, and emails the owner instead.
 */
const mockSent = [];
jest.mock('../../utils/mailer', () => ({
  ...jest.requireActual('../../utils/mailer'),
  sendOtpEmail: jest.fn(async (to) => { mockSent.push({ to, kind: 'otp' }); }),
  sendCustomEmail: jest.fn(async (to, subject) => { mockSent.push({ to, subject, kind: 'custom' }); }),
}));

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const { pool, createUser, deleteUser, tag } = require('./helpers');
const { TERMS_VERSION } = require('../../lib/legalVersions');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', require('../../routes/auth'));
  return app;
}

let app;
const users = [];
async function newUser() { const u = await createUser(); users.push(u); return u; }
const refreshFor = (userId, claims = {}, jti = crypto.randomUUID()) => jwt.sign(
  { sub: userId, type: 'refresh', demo: false, ...claims }, process.env.JWT_SECRET, { expiresIn: '7d', jwtid: jti },
);
const refresh = (token) => request(app).post('/api/auth/refresh').set('Cookie', `refresh_token=${token}`);
const cookieToken = (res) => {
  const raw = [].concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('refresh_token='));
  return raw ? raw.split(';')[0].slice('refresh_token='.length) : null;
};

beforeAll(() => { app = buildApp(); });
afterAll(async () => {
  for (const u of users) {
    await pool.query("DELETE FROM audit_logs WHERE actor_id = $1", [u.id]);
    await deleteUser(u.id);
  }
});

describe('NB-079: refresh token rotation', () => {
  it('two requests racing with one token: exactly one gets a new session', async () => {
    const user = await newUser();
    const token = refreshFor(user.id, { fam: crypto.randomUUID(), auth_time: Math.floor(Date.now() / 1000) });
    const results = await Promise.all([refresh(token), refresh(token), refresh(token)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 401, 401]);
  });

  it('keeps the sign-in session (family and sign-in time) through a rotation', async () => {
    const user = await newUser();
    const fam = crypto.randomUUID();
    const authTime = Math.floor(Date.now() / 1000) - 3600;
    const res = await refresh(refreshFor(user.id, { fam, auth_time: authTime })).expect(200);
    const next = jwt.decode(cookieToken(res));
    expect(next).toMatchObject({ fam, auth_time: authTime, type: 'refresh' });
  });

  it('a token reused after the grace window revokes every token of that sign-in, and is audit-logged', async () => {
    const user = await newUser();
    const fam = crypto.randomUUID();
    const jti = crypto.randomUUID();
    const stolen = refreshFor(user.id, { fam, auth_time: Math.floor(Date.now() / 1000) }, jti);
    const first = await refresh(stolen).expect(200);
    const successor = cookieToken(first);
    // Make the first use look two minutes old.
    await pool.query('UPDATE auth_security_state SET count = count - 120 WHERE key = $1', [`revoked:${jti}`]);

    await refresh(stolen).expect(401);
    // The legitimate holder's newer token from the same sign-in no longer works.
    await refresh(successor).expect(401);
    const { rows } = await pool.query("SELECT 1 FROM audit_logs WHERE action = 'auth.refresh_token_reused' AND actor_id = $1", [user.id]);
    expect(rows.length).toBe(1);
    // Another sign-in of the same person is not affected.
    await refresh(refreshFor(user.id, { fam: crypto.randomUUID(), auth_time: Math.floor(Date.now() / 1000) })).expect(200);
    await pool.query('DELETE FROM auth_security_state WHERE key = $1', [`revoked_family:${fam}`]);
  });

  it('a quick retry with the same token (a lost answer) is refused but does not end the session', async () => {
    const user = await newUser();
    const fam = crypto.randomUUID();
    const token = refreshFor(user.id, { fam, auth_time: Math.floor(Date.now() / 1000) });
    const first = await refresh(token).expect(200);
    await refresh(token).expect(401);
    await refresh(cookieToken(first)).expect(200);
  });

  it('a sign-in older than 30 days must sign in again, however often it was refreshed', async () => {
    const user = await newUser();
    const old = Math.floor(Date.now() / 1000) - 31 * 86_400;
    const res = await refresh(refreshFor(user.id, { fam: crypto.randomUUID(), auth_time: old }));
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_EXPIRED');
  });

  it('a new token never outlives the 30-day limit', async () => {
    const user = await newUser();
    const authTime = Math.floor(Date.now() / 1000) - 28 * 86_400;
    const res = await refresh(refreshFor(user.id, { fam: crypto.randomUUID(), auth_time: authTime })).expect(200);
    const next = jwt.decode(cookieToken(res));
    expect(next.exp).toBeLessThanOrEqual(authTime + 30 * 86_400 + 1);
  });
});

describe('NB-078: sign-up does not reveal existing accounts', () => {
  const body = (email) => ({ email, password: 'violet-harbour-tram-91', date_of_birth: '1990-05-01', accepted_terms_version: TERMS_VERSION });

  it('answers a verified address like a new one, changes nothing and emails the owner once an hour', async () => {
    const user = await newUser();
    const before = (await pool.query('SELECT password_hash, otp_code FROM users WHERE id = $1', [user.id])).rows[0];
    const fresh = `dbtest-new-${tag()}@example.test`;

    const existingRes = await request(app).post('/api/auth/register').send(body(user.email));
    const newRes = await request(app).post('/api/auth/register').send(body(fresh));
    expect(existingRes.status).toBe(201);
    expect(newRes.status).toBe(201);
    expect(existingRes.body).toEqual(newRes.body);

    const after = (await pool.query('SELECT password_hash, otp_code FROM users WHERE id = $1', [user.id])).rows[0];
    expect(after).toEqual(before);
    expect(mockSent.filter((m) => m.to === user.email)).toEqual([expect.objectContaining({ kind: 'custom', subject: expect.stringMatching(/tried to create/i) })]);

    await request(app).post('/api/auth/register').send(body(user.email)).expect(201);
    expect(mockSent.filter((m) => m.to === user.email).length).toBe(1);

    const { rows: [created] } = await pool.query('SELECT id FROM users WHERE email = $1', [fresh]);
    if (created) users.push({ id: created.id });
    await pool.query("DELETE FROM auth_security_state WHERE key = $1", [`register_notice:${user.email}`]);
  });

  it('answers a suspended account the same way', async () => {
    const user = await newUser();
    await pool.query('UPDATE users SET is_banned = TRUE WHERE id = $1', [user.id]);
    const res = await request(app).post('/api/auth/register').send(body(user.email));
    expect(res.status).toBe(201);
    expect(res.body.error).toBeUndefined();
    await pool.query("DELETE FROM auth_security_state WHERE key = $1", [`register_notice:${user.email}`]);
  });
});
