'use strict';

/**
 * Phone sign-up with Telegram and WhatsApp (DECISIONS 2027-01-01), real Postgres. Telegram and Meta are faked at
 * fetch(); tokens and webhook signatures are real. What must hold: only the browser that started gets in, only the
 * phone that was asked can answer, one wrong number ends it, one number is one account, and the number never opens an
 * account made with the other app.
 */
const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');

Object.assign(process.env, {
  FF_PHONE_SIGNUP_TELEGRAM: 'true', FF_PHONE_SIGNUP_WHATSAPP: 'true', FRONTEND_URL: 'http://localhost:3002',
  TELEGRAM_LOGIN_CLIENT_ID: '123456', TELEGRAM_LOGIN_CLIENT_SECRET: 'tg-secret',
  WHATSAPP_PHONE_NUMBER_ID: '555', WHATSAPP_DISPLAY_NUMBER: '+251 900 000 000', WHATSAPP_ACCESS_TOKEN: 'wa-token',
  WHATSAPP_APP_SECRET: 'wa-secret', WHATSAPP_VERIFY_TOKEN: 'wa-verify',
});
const mail = [];
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendOtpEmail: jest.fn() }));
require('../../utils/mailer').sendOtpEmail.mockImplementation(async (to, code) => { mail.push({ to, code }); });

const { pool, createUser, deleteUser, accessToken } = require('./helpers');
const textLimits = require('../../middleware/textLimits');
const { TERMS_VERSION } = require('../../lib/legalVersions');

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
let telegramClaims; let tokenRequest; let asked = []; let metaFails = false;
global.fetch = jest.fn(async (url, opts) => {
  const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
  if (url.endsWith('/jwks.json')) return json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] });
  if (url.endsWith('/token')) {
    tokenRequest = opts;
    const { key = privateKey, ...claims } = telegramClaims;
    return json({ id_token: jwt.sign(claims, key, { algorithm: 'RS256', keyid: 'k1', expiresIn: 600, issuer: 'https://oauth.telegram.org' }) });
  }
  if (url.startsWith('https://graph.facebook.com/')) {
    if (metaFails) return json({ error: { code: 1 } }, 500);
    asked.push(JSON.parse(opts.body));
    return json({ messages: [{ id: 'wamid' }] });
  }
  throw new Error(`unexpected fetch ${url}`);
});

let app; const made = [];
const number = () => `+2519${crypto.randomInt(10_000_000, 99_999_999)}`;
const post = (agent, path, body = {}) => agent.post(`/api/auth/phone${path}`).send(body);
const finish = async (agent, signup_token, date_of_birth = '1990-05-05') => {
  const res = await post(agent, '/complete', { signup_token, date_of_birth, accepted_terms_version: TERMS_VERSION });
  if (res.body.access_token) made.push(jwt.decode(res.body.access_token).sub);
  return res;
};

async function telegram(agent, claims, change = (q) => q) {
  telegramClaims = { aud: 123456, sub: 'tg-1', name: 'Abebe', phone_number_verified: true, ...claims };
  const { body } = await post(agent, '/telegram/start').expect(200);
  const url = new URL(body.url);
  return Object.assign(await post(agent, '/telegram/callback', change({ code: 'c', state: url.searchParams.get('state') })), { sentTo: url });
}

const webhook = (messages, { secret = 'wa-secret', phoneNumberId = '555' } = {}) => {
  const body = JSON.stringify({ entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: phoneNumberId }, messages } }] }] });
  return request(app).post('/api/webhooks/whatsapp').set('Content-Type', 'application/json')
    .set('X-Hub-Signature-256', `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`).send(body);
};
const say = (from, text, opts) => webhook([{ from: from?.slice(1), type: 'text', text: { body: text } }], opts);
const tap = (from, id) => webhook([{ from: from.slice(1), type: 'interactive', interactive: { type: 'button_reply', button_reply: { id } } }]);
const button = (n, wanted = true) => asked.at(-1).interactive.action.buttons.find((b) => (b.reply.title === String(n)) === wanted).reply.id;
const status = (agent) => post(agent, '/whatsapp/status');

/** The whole WhatsApp journey up to its last answer. */
async function whatsapp(agent, phone) {
  const { body } = await post(agent, '/whatsapp/start').expect(201);
  await say(phone, body.message).expect(200);
  await tap(phone, button(body.match_number)).expect(200);
  return status(agent);
}

beforeAll(() => {
  app = express();
  app.use('/api/webhooks/whatsapp', express.raw({ type: 'application/json' }));
  app.use(express.json());
  app.use(textLimits); // as in index.ts: raw webhook bytes must pass it
  app.use('/api/auth', require('../../routes/auth'));
  app.use('/api/auth/mfa', require('../../routes/mfa'));
  app.use('/api/auth/phone', require('../../routes/phoneAuth'));
  app.use('/api/webhooks/whatsapp', require('../../routes/whatsappWebhook'));
});
beforeEach(() => { asked = []; metaFails = false; });
afterAll(async () => {
  for (const id of made) await deleteUser(id);
  await pool.query("DELETE FROM auth_security_state WHERE key LIKE 'wa_%'");
  await pool.query('DELETE FROM phone_auth_attempts');
});

describe('Telegram', () => {
  it('signs up a new number, then signs the same person in', async () => {
    const agent = request.agent(app); const phone = number();
    const first = await telegram(agent, { sub: 'tg-new', phone_number: phone.slice(1) });
    expect(first.sentTo.origin + first.sentTo.pathname).toBe('https://oauth.telegram.org/auth');
    expect(first.sentTo.searchParams.get('scope')).toBe('openid profile phone');
    const sent = new URLSearchParams(tokenRequest.body);
    expect(crypto.createHash('sha256').update(sent.get('code_verifier')).digest('base64url')).toBe(first.sentTo.searchParams.get('code_challenge'));
    expect(first.body).toMatchObject({ signup_required: true, phone });
    expect(first.body.access_token).toBeUndefined();

    const done = await finish(agent, first.body.signup_token);
    expect(done.status).toBe(201);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${done.body.access_token}`).expect(200);
    expect(me.body).toMatchObject({ email: null, full_name: 'Abebe', sign_in_phone: phone, needs_age_confirmation: false });
    expect((await telegram(request.agent(app), { sub: 'tg-new', phone_number: phone.slice(1) })).body.access_token).toBeTruthy();
    expect((await finish(agent, first.body.signup_token)).body.code).toBe('ACCOUNT_EXISTS');
  });

  it('follows a number changed in Telegram, and frees the old one', async () => {
    const agent = request.agent(app); const [old, next] = [number(), number()];
    await finish(agent, (await telegram(agent, { sub: 'tg-move', phone_number: old.slice(1) })).body.signup_token);
    expect((await telegram(agent, { sub: 'tg-move', phone_number: next.slice(1) })).body.access_token).toBeTruthy();
    const { rows } = await pool.query("SELECT phone_e164 FROM user_phones WHERE telegram_sub = 'tg-move'");
    expect(rows[0].phone_e164).toBe(next);
  });

  it('refuses another browser, a wrong state and a used start', async () => {
    const phone_number = number().slice(1);
    expect((await telegram(request.agent(app), { phone_number }, (q) => ({ ...q, state: 'other' }))).body.code).toBe('TELEGRAM_LOGIN_EXPIRED');
    const agent = request.agent(app);
    const ok = await telegram(agent, { sub: 'tg-once', phone_number });
    expect(ok.status).toBe(200);
    const state = ok.sentTo.searchParams.get('state');
    expect((await post(agent, '/telegram/callback', { code: 'c', state })).body.code).toBe('TELEGRAM_LOGIN_EXPIRED');
    expect((await post(request.agent(app), '/telegram/callback', { code: 'c', state })).body.code).toBe('TELEGRAM_LOGIN_EXPIRED');
  });

  it('refuses a token for another site, from another signer, or without a number', async () => {
    const phone_number = number().slice(1);
    expect((await telegram(request.agent(app), { phone_number, aud: 999 })).body.code).toBe('TELEGRAM_NOT_VERIFIED');
    const key = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
    expect((await telegram(request.agent(app), { phone_number, key })).body.code).toBe('TELEGRAM_NOT_VERIFIED');
    expect((await telegram(request.agent(app), {})).body.code).toBe('PHONE_NOT_SHARED');
    expect((await telegram(request.agent(app), { phone_number, phone_number_verified: false })).body.code).toBe('PHONE_NOT_SHARED');
  });
});

describe('WhatsApp', () => {
  it('signs up, then signs in, without sending any code', async () => {
    const agent = request.agent(app); const phone = number();
    const first = await whatsapp(agent, phone);
    expect(first.body).toMatchObject({ signup_required: true, phone });
    expect(asked).toHaveLength(1);
    expect(asked[0].interactive.body.text).not.toMatch(/\d/);
    expect((await finish(agent, first.body.signup_token)).status).toBe(201);
    expect((await status(agent)).body).toEqual({ status: 'expired' }); // handed over once
    expect((await whatsapp(request.agent(app), phone)).body.access_token).toBeTruthy();
  });

  it('waits for the tap, and a wrong number ends it', async () => {
    const agent = request.agent(app); const phone = number();
    const { body } = await post(agent, '/whatsapp/start');
    expect((await status(agent)).body.status).toBe('waiting');
    await say(phone, body.message);
    expect((await status(agent)).body.status).toBe('asked');
    await tap(phone, button(body.match_number, false));
    await tap(phone, button(body.match_number));
    expect((await status(agent)).body).toEqual({ status: 'refused' });
  });

  it('lets only the phone that was asked answer, and only the first sender claim a message', async () => {
    const agent = request.agent(app); const [phone, stranger] = [number(), number()];
    const { body } = await post(agent, '/whatsapp/start');
    await say(phone, body.message);
    await say(stranger, body.message);
    await say(phone, body.message); // Meta's retry
    expect(asked).toHaveLength(1);
    await tap(stranger, button(body.match_number));
    expect((await status(agent)).body.status).toBe('asked');
  });

  it('gives nothing to a browser that did not start it', async () => {
    const agent = request.agent(app); const phone = number();
    const { body, headers } = await post(agent, '/whatsapp/start');
    await say(phone, body.message); await tap(phone, button(body.match_number));
    const id = decodeURIComponent(headers['set-cookie'][0]).match(/whatsapp_login=([^.]+)/)[1];
    const forged = await request(app).post('/api/auth/phone/whatsapp/status').set('Cookie', `whatsapp_login=${id}.${'a'.repeat(43)}`).send({});
    expect(forged.body).toEqual({ status: 'expired' });
    expect((await status(agent)).body.signup_required).toBe(true);
  });

  it('refuses unsigned deliveries, and ignores other numbers and other messages', async () => {
    const agent = request.agent(app); const phone = number();
    const { body } = await post(agent, '/whatsapp/start');
    await say(phone, body.message, { secret: 'wrong' }).expect(401);
    await say(phone, body.message, { phoneNumberId: '999' }).expect(200);
    await say(phone, 'hello').expect(200);
    expect(asked).toHaveLength(0);
    expect((await status(agent)).body.status).toBe('waiting');
  });

  it('says so when WhatsApp hides the number, and lets a failed reply be tried again', async () => {
    const hidden = request.agent(app);
    await webhook([{ from_user_id: 'ET.1', type: 'text', text: { body: (await post(hidden, '/whatsapp/start')).body.message } }]).expect(200);
    expect((await status(hidden)).body).toEqual({ status: 'no_number' });

    const agent = request.agent(app); const phone = number();
    const { body } = await post(agent, '/whatsapp/start');
    metaFails = true; await say(phone, body.message).expect(200);
    expect((await status(agent)).body.status).toBe('waiting');
    metaFails = false; await say(phone, body.message).expect(200);
    expect((await status(agent)).body.status).toBe('asked');
  });

  it('asks one phone at most 3 times an hour, and stops before the free replies run out', async () => {
    const phone = number(); let last;
    for (let i = 0; i < 4; i += 1) {
      last = request.agent(app);
      await say(phone, (await post(last, '/whatsapp/start')).body.message);
    }
    expect(asked).toHaveLength(3);
    expect((await status(last)).body).toEqual({ status: 'limited' });
    // The last part of the month is kept for numbers that have an account.
    const used = await require('../../lib/authSecurityStore').getValue(`wa_replies:${new Date().toISOString().slice(0, 7)}`);
    process.env.WHATSAPP_MONTHLY_REPLY_LIMIT = String(used + 1);
    const stranger = request.agent(app);
    await say(number(), (await post(stranger, '/whatsapp/start')).body.message);
    expect((await status(stranger)).body).toEqual({ status: 'limited' });
    const known = number(); const owner = await createUser(); made.push(owner.id);
    await pool.query("INSERT INTO user_phones (user_id, phone_e164, verified_via) VALUES ($1, $2, 'whatsapp')", [owner.id, known]);
    expect((await whatsapp(request.agent(app), known)).body.access_token).toBeTruthy();

    process.env.WHATSAPP_MONTHLY_REPLY_LIMIT = '1';
    expect((await request(app).get('/api/auth/phone/options')).body).toEqual({ telegram: true, whatsapp: false });
    expect((await post(request.agent(app), '/whatsapp/start')).status).toBe(503);
    delete process.env.WHATSAPP_MONTHLY_REPLY_LIMIT;
  });

  it("answers Meta's address check only with the right token", async () => {
    const ask = (token) => request(app).get('/api/webhooks/whatsapp').query({ 'hub.mode': 'subscribe', 'hub.verify_token': token, 'hub.challenge': '12345' });
    expect((await ask('wa-verify')).text).toBe('12345');
    expect((await ask('guess')).status).toBe(403);
  });
});

describe('accounts', () => {
  it('never opens an account made with the other app', async () => {
    const agent = request.agent(app); const phone = number();
    await finish(agent, (await whatsapp(agent, phone)).body.signup_token);
    const res = await telegram(request.agent(app), { sub: 'tg-old-owner', phone_number: phone.slice(1) });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'PHONE_USES_OTHER_APP', channel: 'whatsapp' });
  });

  it('makes no account under 18', async () => {
    const agent = request.agent(app); const phone = number();
    const res = await finish(agent, (await whatsapp(agent, phone)).body.signup_token, `${new Date().getUTCFullYear() - 10}-01-01`);
    expect(res.body.code).toBe('AGE_REQUIREMENT');
    expect((await pool.query('SELECT 1 FROM user_phones WHERE phone_e164 = $1', [phone])).rowCount).toBe(0);
  });

  it('refuses a suspended person but lets them appeal', async () => {
    const agent = request.agent(app); const phone = number();
    await finish(agent, (await whatsapp(agent, phone)).body.signup_token);
    await pool.query("UPDATE users SET is_banned = TRUE, ban_reason = 'spam' WHERE id = $1", [made.at(-1)]);
    const res = await whatsapp(request.agent(app), phone);
    expect(res.status).toBe(403);
    expect(require('../../lib/appeals').readAppealToken(res.body.appeal_token)).toBe(made.at(-1));
  });

  it('adds an email once, with the right code, and then it can sign in', async () => {
    const agent = request.agent(app);
    await finish(agent, (await whatsapp(agent, number())).body.signup_token);
    const auth = { Authorization: `Bearer ${accessToken(made.at(-1))}` };
    const email = `phone-${crypto.randomUUID()}@example.test`;
    expect((await request(app).post('/api/auth/mfa/email-code').set(auth)).body.code).toBe('EMAIL_REQUIRED');
    const other = await createUser(); made.push(other.id);
    expect((await post(agent, '/add-email', { email: other.email }).set(auth)).body.code).toBe('EMAIL_TAKEN');
    await pool.query("UPDATE user_phones SET last_used_at = NOW() - INTERVAL '1 hour' WHERE user_id = $1", [made.at(-2)]);
    expect((await post(agent, '/add-email', { email }).set(auth)).body.code).toBe('SIGN_IN_AGAIN'); // an old session is not enough
    await pool.query('UPDATE user_phones SET last_used_at = NOW() WHERE user_id = $1', [made.at(-2)]);
    await post(agent, '/add-email', { email }).set(auth).expect(200);
    const { code } = mail.at(-1);
    expect((await post(agent, '/add-email/verify', { email, code: code === '111111' ? '222222' : '111111' }).set(auth)).status).toBe(400);
    expect((await post(agent, '/add-email/verify', { email: 'else@example.test', code }).set(auth)).status).toBe(400);
    await post(agent, '/add-email/verify', { email, code }).set(auth).expect(200);
    expect((await post(agent, '/add-email', { email: 'b@example.test' }).set(auth)).body.code).toBe('EMAIL_ALREADY_SET');
    const before = mail.length;
    await request(app).post('/api/auth/login-code').send({ email }).expect(200);
    expect(mail.length).toBe(before + 1);
  });

  it('is downloaded and deleted with the account, which frees the number', async () => {
    const agent = request.agent(app); const phone = number();
    await finish(agent, (await whatsapp(agent, phone)).body.signup_token);
    const auth = { Authorization: `Bearer ${accessToken(made.at(-1))}` };
    expect((await request(app).get('/api/auth/me/export').set(auth)).body.user_phones[0].phone_e164).toBe(phone);
    await request(app).delete('/api/auth/me').set(auth).send({ confirm: 'DELETE' }).expect(200);
    expect((await whatsapp(request.agent(app), phone)).body.signup_required).toBe(true);
  });

  it('only accounts made with a phone may have no email', async () => {
    await expect(pool.query("INSERT INTO users (email, provider) VALUES (NULL, 'local')")).rejects.toThrow(/users_email_or_phone/);
  });

  it('offers nothing while the flags are off', async () => {
    process.env.FF_PHONE_SIGNUP_TELEGRAM = 'false'; process.env.FF_PHONE_SIGNUP_WHATSAPP = 'false';
    expect((await request(app).get('/api/auth/phone/options')).body).toEqual({ telegram: false, whatsapp: false });
    expect((await post(request.agent(app), '/telegram/start')).status).toBe(503);
    expect((await post(request.agent(app), '/whatsapp/start')).status).toBe(503);
  });
});
