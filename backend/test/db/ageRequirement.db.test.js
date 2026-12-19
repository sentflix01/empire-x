'use strict';

/**
 * Minimum age 18, real Postgres (decision 2026-12-09 "App batch", part 1;
 * audit NB-011, NB-201): email and Google signup refuse under 18 without
 * creating an account and store only the birth year; accounts made before the
 * check are gated until they confirm; an under-18 answer restricts the
 * account, which can still be deleted. migrate99 is idempotent and marks the
 * seeded demo personas confirmed.
 */
// Covers the age check, not the Google sign-in nonce (NB-330, auditMediumBatch5.db.test.js).
process.env.GOOGLE_NONCE_REQUIRED = 'false';
const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const { pool, createUser, accessToken, deleteUser, tag } = require('./helpers');
const migrate99 = require('../../db/migrate99');

const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })),
}));
jest.mock('../../utils/mailer', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));

const { TERMS_VERSION } = require('../../lib/legalVersions');
const { requireAuth } = require('../../middleware/auth');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', require('../../routes/auth'));
  app.get('/api/orders', requireAuth, (_req, res) => res.json({ ok: true }));
  return app;
}

/** Today in Ethiopia (UTC+3), shifted by whole years and days, as YYYY-MM-DD. */
function ethiopiaDate(yearsAgo, plusDays = 0) {
  const local = new Date(Date.now() + 3 * 3600 * 1000);
  return new Date(Date.UTC(local.getUTCFullYear() - yearsAgo, local.getUTCMonth(), local.getUTCDate() + plusDays))
    .toISOString().slice(0, 10);
}
const ADULT_DOB = '1991-07-23';
const UNDER_18_DOB = ethiopiaDate(18, 1);
const auth = (id) => ({ Authorization: `Bearer ${accessToken(id)}` });
const userByEmail = async (email) => (await pool.query('SELECT * FROM users WHERE email = $1', [email])).rows[0];

let app;
const created = [];
beforeAll(async () => {
  await migrate99(pool);
  process.env.GOOGLE_CLIENT_ID = 'db-test-client';
  app = buildApp();
});
afterAll(async () => {
  for (const id of created) await deleteUser(id);
  await pool.query("DELETE FROM users WHERE email LIKE 'agetest-%@example.test'");
  await pool.query("DELETE FROM auth_security_state WHERE key LIKE 'age_refused:%'").catch(() => undefined);
});

describe('migrate99', () => {
  it('is idempotent and adds the columns', async () => {
    await migrate99(pool);
    const { rows } = await pool.query(
      `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_name = 'users' AND column_name IN ('birth_year','age_confirmed_at','terms_version_accepted','terms_accepted_at')
        ORDER BY column_name`,
    );
    expect(rows.map((r) => r.column_name)).toEqual(['age_confirmed_at', 'birth_year', 'terms_accepted_at', 'terms_version_accepted']);
    // There is no column that could hold a full date of birth.
    const dob = await pool.query(`SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name ~ '(birth_date|date_of_birth|dob)'`);
    expect(dob.rows).toHaveLength(0);
  });

  it('marks demo and seed personas confirmed and leaves real accounts to confirm', async () => {
    const t = tag();
    const { rows } = await pool.query(
      `INSERT INTO users (email, full_name, is_verified, is_demo, is_seed) VALUES
         ($1, 'Demo', TRUE, TRUE, FALSE), ($2, 'Seed', TRUE, FALSE, TRUE), ($3, 'Real', TRUE, FALSE, FALSE)
       RETURNING id, email`,
      [`agetest-demo-${t}@example.test`, `agetest-seed-${t}@example.test`, `agetest-real-${t}@example.test`],
    );
    await migrate99(pool);
    const after = await pool.query('SELECT email, age_confirmed_at, birth_year FROM users WHERE id = ANY($1) ORDER BY full_name', [rows.map((r) => r.id)]);
    const byName = Object.fromEntries(after.rows.map((r) => [r.email.split('-')[1], r]));
    expect(byName.demo.age_confirmed_at).not.toBeNull();
    expect(byName.seed.age_confirmed_at).not.toBeNull();
    expect(byName.real.age_confirmed_at).toBeNull();
    expect(byName.demo.birth_year).toBeNull();
  });

  it('refuses an impossible birth year', async () => {
    const user = await createUser(); created.push(user.id);
    await expect(pool.query('UPDATE users SET birth_year = 1800 WHERE id = $1', [user.id])).rejects.toThrow(/users_birth_year_range/);
  });
});

describe('email signup', () => {
  const register = (email, extra) => request(app).post('/api/auth/register')
    .send({ email, password: 'violet-harbour-tram-91', accepted_terms_version: TERMS_VERSION, ...extra });

  it('refuses under 18 and creates no account', async () => {
    const email = `agetest-young-${tag()}@example.test`;
    const res = await register(email, { date_of_birth: UNDER_18_DOB });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('AGE_REQUIREMENT');
    expect(await userByEmail(email)).toBeUndefined();
  });

  it('creates an adult account with the birth year, confirmation time and Terms version only', async () => {
    const email = `agetest-adult-${tag()}@example.test`;
    const res = await register(email, { date_of_birth: ADULT_DOB });
    expect(res.status).toBe(201);
    const row = await userByEmail(email);
    expect(row).toMatchObject({ birth_year: 1991, terms_version_accepted: TERMS_VERSION });
    expect(row.age_confirmed_at).toBeInstanceOf(Date);
    expect(row.terms_accepted_at).toBeInstanceOf(Date);
    // Neither the full date nor its day and month are anywhere in the row.
    const text = JSON.stringify(row);
    expect(text).not.toContain(ADULT_DOB);
    expect(text).not.toMatch(/07-23|23\/07/);
  });
});

describe('Google sign-up', () => {
  const googleSays = (sub, email) => mockVerifyIdToken.mockResolvedValueOnce({ getPayload: () => ({ sub, email, email_verified: true, name: 'G Person' }) });

  it('creates nothing until an adult date of birth is given', async () => {
    const sub = `g-${tag()}`; const email = `agetest-g-${tag()}@example.test`;
    googleSays(sub, email);
    const first = await request(app).post('/api/auth/google').send({ id_token: 'x' });
    expect(first.body.signup_required).toBe(true);
    expect(await userByEmail(email)).toBeUndefined();

    const young = await request(app).post('/api/auth/google/complete')
      .send({ signup_token: first.body.signup_token, date_of_birth: UNDER_18_DOB, accepted_terms_version: TERMS_VERSION });
    expect(young.status).toBe(422);
    expect(await userByEmail(email)).toBeUndefined();
  });

  it('creates the account for an adult, once', async () => {
    const sub = `g-${tag()}`; const email = `agetest-g-${tag()}@example.test`;
    googleSays(sub, email);
    const first = await request(app).post('/api/auth/google').send({ id_token: 'x' });
    const body = { signup_token: first.body.signup_token, date_of_birth: ADULT_DOB, accepted_terms_version: TERMS_VERSION };
    const done = await request(app).post('/api/auth/google/complete').send(body);
    expect(done.status).toBe(201);
    const row = await userByEmail(email);
    expect(row).toMatchObject({ provider: 'google', provider_id: sub, birth_year: 1991, is_verified: true });
    expect(row.age_confirmed_at).not.toBeNull();
    const again = await request(app).post('/api/auth/google/complete').send(body);
    expect(again.status).toBe(409);
    expect((await pool.query('SELECT COUNT(*)::int AS n FROM users WHERE email = $1', [email])).rows[0].n).toBe(1);
    // The new account is not gated.
    expect((await request(app).get('/api/orders').set(auth(row.id))).status).toBe(200);
  });
});

describe('accounts made before the age check', () => {
  it('are gated until they confirm, then continue', async () => {
    const user = await createUser({ ageConfirmed: false }); created.push(user.id);
    const gated = await request(app).get('/api/orders').set(auth(user.id));
    expect(gated.status).toBe(403);
    expect(gated.body.code).toBe('AGE_CONFIRMATION_REQUIRED');
    const me = await request(app).get('/api/auth/me').set(auth(user.id));
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ needs_age_confirmation: true, age_restricted: false });

    const ok = await request(app).post('/api/auth/confirm-age').set(auth(user.id))
      .send({ date_of_birth: ADULT_DOB, accepted_terms_version: TERMS_VERSION });
    expect(ok.status).toBe(200);
    const row = (await pool.query('SELECT birth_year, age_confirmed_at, terms_version_accepted FROM users WHERE id = $1', [user.id])).rows[0];
    expect(row).toMatchObject({ birth_year: 1991, terms_version_accepted: TERMS_VERSION });
    expect((await request(app).get('/api/orders').set(auth(user.id))).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(auth(user.id))).body.needs_age_confirmation).toBe(false);
  });

  it('an under-18 answer restricts the account; it can still be deleted', async () => {
    const user = await createUser({ ageConfirmed: false }); created.push(user.id);
    const young = await request(app).post('/api/auth/confirm-age').set(auth(user.id))
      .send({ date_of_birth: UNDER_18_DOB, accepted_terms_version: TERMS_VERSION });
    expect(young.status).toBe(403);
    expect(young.body.code).toBe('AGE_RESTRICTED');
    const row = (await pool.query('SELECT is_banned, ban_reason, birth_year, age_confirmed_at FROM users WHERE id = $1', [user.id])).rows[0];
    expect(row).toEqual({ is_banned: true, ban_reason: 'under_minimum_age', birth_year: null, age_confirmed_at: null });

    expect((await request(app).get('/api/orders').set(auth(user.id))).body.code).toBe('AGE_RESTRICTED');
    const retry = await request(app).post('/api/auth/confirm-age').set(auth(user.id))
      .send({ date_of_birth: ADULT_DOB, accepted_terms_version: TERMS_VERSION });
    expect(retry.status).toBe(403);
    expect((await request(app).get('/api/auth/me').set(auth(user.id))).body.age_restricted).toBe(true);

    const del = await request(app).delete('/api/auth/me').set(auth(user.id)).send({ confirm: 'DELETE' });
    expect(del.status).toBe(200);
    const gone = (await pool.query('SELECT deleted_at FROM users WHERE id = $1', [user.id])).rows[0];
    expect(gone.deleted_at).not.toBeNull();
  });
});
