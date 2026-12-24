'use strict';

/**
 * 2026-12-18 audit, Medium batch 5 (sign-in and integration safety), against a
 * real Postgres. Each test fails on the code before the fix.
 *  - NB-375: sign-in answers do not show whether an account exists; a lock
 *            from one network does not lock the owner out everywhere.
 *  - NB-330: a Google ID token is accepted only with a one-time nonce this
 *            server issued.
 *  - NB-530: a Telegram chat is linked only through the bot, never by a typed id.
 *  - NB-531: live location goes to the business the owner chose.
 * NB-499 (email shown as a name) is the same bug as NB-525, covered in
 * auditMediumBatch2.db.test.js.
 */
process.env.TELEGRAM_BOT_TOKEN = 'test-bot-token';
process.env.TELEGRAM_BOT_USERNAME = 'example_test_bot';
process.env.TELEGRAM_WEBHOOK_SECRET = 'test-webhook-secret-0123456789';
process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
delete process.env.GOOGLE_NONCE_REQUIRED;

const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })),
}));
jest.mock('../../utils/mailer', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  sendCustomEmail: jest.fn().mockResolvedValue(undefined),
  sendOrderConfirmation: jest.fn().mockResolvedValue(undefined),
  escapeHtml: (s) => s,
  safeSubject: (s) => s,
}));

const sentToTelegram = [];
global.fetch = jest.fn(async (_url, opts) => { sentToTelegram.push(JSON.parse(opts.body)); return { ok: true, status: 200 }; });

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const { pool, createUser, accessToken, deleteUser, tag } = require('./helpers');
const mailer = require('../../utils/mailer');

function buildApp() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', require('../../routes/auth'));
  app.use('/api/telegram', require('../../routes/telegram'));
  app.use('/api/locations', require('../../routes/locations'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

let app;
const users = [];
const addresses = [];
async function newUser() { const u = await createUser(); users.push(u); addresses.push(u.email); return u; }
const PASSWORD = 'Correct-horse-9';
async function withPassword(user) {
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(PASSWORD, 4), user.id]);
}
const login = (email, password, ip) =>
  request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email, password });

beforeAll(() => { app = buildApp(); });
afterAll(async () => {
  const keys = addresses.flatMap((a) => [`lockout:${a}%`, `failed_login:${a}%`, `otp_attempts:${a}%`]);
  for (const k of keys) await pool.query('DELETE FROM auth_security_state WHERE key LIKE $1', [k]);
  for (const u of users) await deleteUser(u.id);
});

describe('NB-375: sign-in does not show whether an account exists', () => {
  it('verify-otp gives an unknown address the same answer as a wrong code', async () => {
    const member = await newUser();
    await pool.query(
      "UPDATE users SET is_verified = FALSE, otp_code = $1, otp_expires = NOW() + INTERVAL '10 minutes' WHERE id = $2",
      [crypto.createHash('sha256').update('111111').digest('hex'), member.id],
    );
    const unknown = `nobody-${tag()}@example.test`; addresses.push(unknown);
    const wrong = await request(app).post('/api/auth/verify-otp').send({ email: member.email, otpCode: '222222' });
    const missing = await request(app).post('/api/auth/verify-otp').send({ email: unknown, otpCode: '222222' });
    expect(missing.status).toBe(wrong.status);
    expect(missing.body).toEqual(wrong.body);
  });

  it('locks an unknown address exactly like a real one', async () => {
    const member = await newUser(); await withPassword(member);
    const unknown = `nobody-${tag()}@example.test`; addresses.push(unknown);
    for (let i = 0; i < 5; i += 1) {
      expect((await login(member.email, 'wrong', '203.0.113.10')).status).toBe(401);
      expect((await login(unknown, 'wrong', '203.0.113.10')).status).toBe(401);
    }
    const real = await login(member.email, 'wrong', '203.0.113.10');
    const fake = await login(unknown, 'wrong', '203.0.113.10');
    expect(real.status).toBe(429);
    expect(fake.status).toBe(429);
    expect(fake.body).toEqual(real.body);
  });

  it('five failures from one network do not lock the owner out from another; twenty from anywhere do', async () => {
    const member = await newUser(); await withPassword(member);
    for (let i = 0; i < 5; i += 1) await login(member.email, 'wrong', '198.51.100.1');
    expect((await login(member.email, PASSWORD, '198.51.100.1')).status).toBe(429);
    const elsewhere = await login(member.email, PASSWORD, '192.0.2.200');
    expect(elsewhere.status).not.toBe(429);
    expect(elsewhere.status).not.toBe(401);

    mailer.sendCustomEmail.mockClear();
    for (const net of ['198.51.100.2', '198.51.100.3', '198.51.100.4', '198.51.100.5']) {
      for (let i = 0; i < 5; i += 1) await login(member.email, 'wrong', net);
    }
    expect((await login(member.email, PASSWORD, '192.0.2.201')).status).toBe(429);
    expect(mailer.sendCustomEmail).toHaveBeenCalledTimes(1);
    expect(mailer.sendCustomEmail.mock.calls[0][0]).toBe(member.email);
    expect(mailer.sendCustomEmail.mock.calls[0][2]).not.toMatch(/reset-password\?token/);
  });

  it('a suspended account answers a wrong password like any other', async () => {
    const member = await newUser(); await withPassword(member);
    await pool.query("UPDATE users SET is_banned = TRUE, ban_reason = 'test' WHERE id = $1", [member.id]);
    expect((await login(member.email, 'wrong', '203.0.113.50')).status).toBe(401);
    expect((await login(member.email, PASSWORD, '203.0.113.51')).status).toBe(403);
  });
});

describe('NB-330: Google sign-in needs a one-time nonce', () => {
  let member; let googleId;
  beforeAll(async () => {
    member = await newUser();
    googleId = `g-${tag()}`;
    await pool.query("UPDATE users SET provider = 'google', provider_id = $1 WHERE id = $2", [googleId, member.id]);
  });
  const tokenWith = (nonce) => mockVerifyIdToken.mockResolvedValueOnce({
    getPayload: () => ({ sub: googleId, email: member.email, email_verified: true, name: 'DB Test', ...(nonce ? { nonce } : {}) }),
  });
  const google = (body) => request(app).post('/api/auth/google').set('X-Forwarded-For', '203.0.113.90').send({ id_token: 'tok', ...body });

  it('refuses a token without a nonce, or with one this server did not issue', async () => {
    tokenWith(null);
    expect((await google({})).body.code).toBe('GOOGLE_NONCE_INVALID');
    tokenWith('made-up-nonce');
    expect((await google({ nonce: 'made-up-nonce' })).body.code).toBe('GOOGLE_NONCE_INVALID');
  });

  it('accepts an issued nonce once, and only when the token carries it', async () => {
    const issued = await request(app).post('/api/auth/google/nonce').send({}).expect(200);
    const { nonce } = issued.body;
    expect(issued.headers['cache-control']).toMatch(/no-store/);

    tokenWith('a-different-nonce');
    expect((await google({ nonce })).status).toBe(401);

    tokenWith(nonce);
    const ok = await google({ nonce });
    expect(ok.status).toBe(200);

    tokenWith(nonce);
    const replay = await google({ nonce });
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe('GOOGLE_NONCE_INVALID');
  });
});

describe('NB-530: Telegram chats are linked through the bot', () => {
  const SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;
  const update = (text, chat) => ({ update_id: 1, message: { message_id: 1, text, chat } });
  const webhook = (body, secret = SECRET) => {
    const r = request(app).post('/api/telegram/webhook');
    if (secret) r.set('X-Telegram-Bot-Api-Secret-Token', secret);
    return r.send(body);
  };
  const tokenFrom = (url) => new URL(url).searchParams.get('start');

  it('no longer accepts a typed chat id', async () => {
    const member = await newUser();
    const res = await request(app).post('/api/telegram/connect').set(auth(member)).send({ chat_id: '123456789' });
    expect(res.status).toBe(410);
    expect((await one('SELECT telegram_chat_id FROM users WHERE id = $1', [member.id])).telegram_chat_id).toBeNull();
  });

  it('links the private chat that presses Start, once', async () => {
    const member = await newUser();
    const link = await request(app).post('/api/telegram/link').set(auth(member)).send({}).expect(200);
    expect(link.body.url).toMatch(/^https:\/\/t\.me\/example_test_bot\?start=[A-Za-z0-9_-]{16,64}$/);
    const token = tokenFrom(link.body.url);
    expect(await one('SELECT 1 FROM telegram_link_tokens WHERE token_hash = $1', [token])).toBeUndefined();

    expect((await webhook(update(`/start ${token}`, { id: 555001, type: 'private' }), null)).status).toBe(401);
    expect((await webhook(update(`/start ${token}`, { id: 555001, type: 'private' }), 'wrong-secret-wrong-secret!!')).status).toBe(401);

    await webhook(update(`/start ${token}`, { id: -100555, type: 'group' })).expect(200);
    expect((await request(app).get('/api/telegram/status').set(auth(member))).body.connected).toBe(false);

    await webhook(update(`/start ${token}`, { id: 555001, type: 'private' })).expect(200);
    const status = await request(app).get('/api/telegram/status').set(auth(member));
    expect(status.body).toMatchObject({ connected: true, notifications_enabled: true, needs_relink: false });

    await webhook(update(`/start ${token}`, { id: 555999, type: 'private' })).expect(200);
    expect((await one('SELECT telegram_chat_id FROM users WHERE id = $1', [member.id])).telegram_chat_id).toBe('555001');

    await webhook(update('/stop', { id: 555001, type: 'private' })).expect(200);
    expect((await request(app).get('/api/telegram/status').set(auth(member))).body.notifications_enabled).toBe(false);
  });

  it('never sends to a chat typed in before linking went through the bot', async () => {
    const member = await newUser();
    await pool.query('UPDATE users SET telegram_chat_id = $1, telegram_notifications = TRUE WHERE id = $2', ['777000', member.id]);
    sentToTelegram.length = 0;
    await require('../../routes/telegram').notifyUser(member.id, 'Private order details');
    expect(sentToTelegram).toEqual([]);
    const status = await request(app).get('/api/telegram/status').set(auth(member));
    expect(status.body).toMatchObject({ connected: false, needs_relink: true });
    expect((await request(app).put('/api/telegram/notifications').set(auth(member)).send({ enabled: true })).status).toBe(409);
  });
});

describe('NB-531: live location goes to the business the owner chose', () => {
  let owner; let first; let second; let strangers;
  const addBusiness = async (ownerId, tier) => {
    const { id } = await one(
      `INSERT INTO businesses (owner_id, business_name, business_category) VALUES ($1, $2, 'shop') RETURNING id`,
      [ownerId, `DB Test Fleet ${tag()}`],
    );
    await pool.query(
      `INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end)
       VALUES ($1, $2, 'active', NOW(), NOW() + INTERVAL '30 days')`, [id, tier],
    );
    return id;
  };
  beforeAll(async () => {
    owner = await newUser();
    first = await addBusiness(owner.id, 'freemium');
    second = await addBusiness(owner.id, 'pro');
    const other = await newUser();
    strangers = await addBusiness(other.id, 'pro');
  });
  const share = (body) => request(app).post('/api/locations/update').set(auth(owner)).send({ lat: 9.03, lng: 38.74, ...body });

  it('asks an owner of several businesses which one', async () => {
    const res = await share({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BUSINESS_ID_REQUIRED');
  });

  it('refuses another person\'s business, and checks the chosen business\'s own plan', async () => {
    expect((await share({ business_id: strangers })).status).toBe(404);
    expect((await share({ business_id: 'not-a-uuid' })).status).toBe(400);
    expect((await share({ business_id: first })).status).toBe(403);
    await share({ business_id: second }).expect(200);
    expect(await one('SELECT business_id FROM live_locations WHERE business_id = $1', [second])).toBeTruthy();
    expect(await one('SELECT business_id FROM live_locations WHERE business_id = $1', [first])).toBeUndefined();
  });
});
