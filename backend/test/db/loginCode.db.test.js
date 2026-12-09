'use strict';

/**
 * Sign in with an emailed code (new-user audit NU-18): never reveals whether
 * an account exists, only verified Real accounts get a code, the code works
 * once, expires, 5 wrong tries cancel it, and two-step sign-in still applies.
 * Audit NB-042: wrong codes count per address across codes (10 an hour, then
 * the address is locked like after failed passwords), and at most 5 codes are
 * emailed per address per hour.
 */
const crypto = require('crypto');
const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const { pool, createUser, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', require('../../routes/auth'));
  return app;
}
const hash = (code) => crypto.createHash('sha256').update(code + (process.env.OTP_SALT ?? '')).digest('hex');
/** Puts a known code on the account, as the email would deliver it. */
const plant = (userId, code, minutes = 10) => pool.query(
  "UPDATE users SET otp_code = $2, otp_expires = NOW() + ($3 || ' minutes')::interval WHERE id = $1", [userId, hash(code), String(minutes)],
);

let app; let person; let unverified;
beforeAll(async () => {
  app = buildApp();
  person = await createUser();
  unverified = await createUser();
  await pool.query('UPDATE users SET is_verified = FALSE WHERE id = $1', [unverified.id]);
});
afterAll(async () => { await deleteUser(person.id); await deleteUser(unverified.id); });

const ask = (email) => request(app).post('/api/auth/login-code').send({ email });
const use = (email, code) => request(app).post('/api/auth/login-code/verify').send({ email, code });

describe('POST /api/auth/login-code', () => {
  it('answers the same whether or not the email has an account', async () => {
    const known = await ask(person.email);
    const unknown = await ask('nobody-here@example.test');
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body).toEqual(unknown.body);
  });

  it('issues a code only to a verified account', async () => {
    await pool.query('UPDATE users SET otp_code = NULL WHERE id = ANY($1)', [[person.id, unverified.id]]);
    await ask(person.email);
    await ask(unverified.email);
    const { rows } = await pool.query('SELECT id, otp_code FROM users WHERE id = ANY($1)', [[person.id, unverified.id]]);
    expect(rows.find((r) => r.id === person.id).otp_code).toMatch(/^[0-9a-f]{64}$/);
    expect(rows.find((r) => r.id === unverified.id).otp_code).toBeNull();
  });

  it('refuses a malformed email', async () => {
    expect((await ask('not-an-email')).status).toBe(422);
  });
});

describe('POST /api/auth/login-code/verify', () => {
  it('signs in with the right code, once', async () => {
    await plant(person.id, '482913');
    const ok = await use(person.email.toUpperCase(), '482913');
    expect(ok.status).toBe(200);
    expect(ok.body.access_token).toBeTruthy();
    expect((await use(person.email, '482913')).status).toBe(401);
  });

  it('refuses an expired code', async () => {
    await plant(person.id, '111222', -1);
    expect((await use(person.email, '111222')).status).toBe(401);
  });

  it('cancels the code after 5 wrong tries', async () => {
    await plant(person.id, '777888');
    for (let i = 0; i < 5; i++) expect((await use(person.email, String(100000 + i))).status).toBe(401);
    expect((await use(person.email, '777888')).status).toBe(401);
  });

  it('never signs in an unverified account or an unknown email', async () => {
    await plant(unverified.id, '333444');
    expect((await use(unverified.email, '333444')).status).toBe(401);
    expect((await use('nobody-here@example.test', '333444')).status).toBe(401);
  });

  it('refuses a code that is not 6 digits', async () => {
    expect((await use(person.email, '12ab')).status).toBe(422);
  });
});

describe('brute force across codes (NB-042)', () => {
  const extra = [];
  afterAll(async () => {
    for (const u of extra) await deleteUser(u.id);
    await pool.query("DELETE FROM auth_security_state WHERE key LIKE '%nobody-nb042%'");
  });
  const fresh = async () => { const u = await createUser(); extra.push(u); return u; };

  it('a new code does not reset the count: the 10th wrong code locks the address', async () => {
    const victim = await fresh();
    let wrong = 200000;
    for (const tries of [4, 4, 1]) {
      expect((await ask(victim.email)).status).toBe(200); // the attacker asks for a new code
      await plant(victim.id, '654321');
      for (let i = 0; i < tries; i++) expect((await use(victim.email, String(wrong++))).status).toBe(401);
    }
    // 9 wrong so far, spread over 3 codes; the 10th locks the address.
    await plant(victim.id, '654321');
    expect((await use(victim.email, String(wrong++))).status).toBe(401);
    const locked = await use(victim.email, '654321');
    expect(locked.status).toBe(429);
    expect(locked.body.access_token).toBeUndefined();
    // Password sign-in uses the same lockout.
    expect((await request(app).post('/api/auth/login').send({ email: victim.email, password: 'whatever-1A!' })).status).toBe(429);
    // The code being guessed was cancelled, and asking for a new one sends nothing while locked.
    const { rows } = await pool.query('SELECT otp_code FROM users WHERE id = $1', [victim.id]);
    expect(rows[0].otp_code).toBeNull();
    expect((await ask(victim.email)).body).toEqual({ sent: true });
    expect((await pool.query('SELECT otp_code FROM users WHERE id = $1', [victim.id])).rows[0].otp_code).toBeNull();
  });

  it('answers an unknown address the same way, lockout included', async () => {
    const email = 'nobody-nb042@example.test';
    for (let i = 0; i < 10; i++) expect((await use(email, String(300000 + i))).status).toBe(401);
    expect((await use(email, '300000')).status).toBe(429);
  });

  it('a successful sign-in clears the count', async () => {
    const person2 = await fresh();
    await plant(person2.id, '121212');
    for (let i = 0; i < 4; i++) await use(person2.email, String(400000 + i));
    expect((await use(person2.email, '121212')).status).toBe(200);
    const { rows } = await pool.query('SELECT 1 FROM auth_security_state WHERE key = $1', [`login_code_failures:${person2.email}`]);
    expect(rows).toHaveLength(0);
  });

  it('emails at most 5 codes per address per hour, with the same answer after that', async () => {
    const target = await fresh();
    const codeOf = async () => (await pool.query('SELECT otp_code FROM users WHERE id = $1', [target.id])).rows[0].otp_code;
    for (let i = 0; i < 5; i++) expect((await ask(target.email)).body).toEqual({ sent: true });
    const fifth = await codeOf();
    expect(fifth).toMatch(/^[0-9a-f]{64}$/);
    const sixth = await ask(target.email);
    expect(sixth.status).toBe(200);
    expect(sixth.body).toEqual({ sent: true });
    expect(await codeOf()).toBe(fifth); // no new code was issued
  });
});
