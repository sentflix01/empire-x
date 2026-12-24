'use strict';

/**
 * 2026-12-18 audit, Medium batch 6 (money safety), against a real Postgres.
 * Each test fails on the code before the fix.
 *  - NB-315: a wallet withdrawal needs a fresh "confirm it's you" and valid payout details.
 *  - NB-575: changing where buyers pay needs the same, and the owner is emailed.
 *  - NB-552: an admin changing someone else's order follows a transition table,
 *            gives a reason and is audit-logged.
 *  - NB-551: pending cash-on-delivery orders are capped and expire, giving the stock back.
 */
const mockSent = [];
jest.mock('../../utils/mailer', () => ({
  ...jest.requireActual('../../utils/mailer'),
  sendOtpEmail: jest.fn(async (to, code) => { mockSent.push({ to, code }); }),
  sendCustomEmail: jest.fn(async (to, subject, html) => { mockSent.push({ to, subject, html }); }),
  sendOrderConfirmation: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../routes/telegram', () => {
  const router = require('express').Router();
  router.notifyUser = jest.fn().mockResolvedValue(undefined);
  return router;
});
jest.mock('../../lib/telegram', () => ({ notifyUser: jest.fn().mockResolvedValue(undefined), sendToChat: jest.fn().mockResolvedValue(true) }));
jest.mock('../../lib/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../routes/push', () => {
  const router = require('express').Router();
  router.sendPushToUser = jest.fn().mockResolvedValue(undefined);
  return router;
});

const bcrypt = require('bcryptjs');
const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { invalidateUserCache } = require('../../middleware/auth');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', require('../../routes/auth'));
  app.use('/api/wallet', require('../../routes/wallet'));
  app.use('/api/businesses', require('../../routes/businesses'));
  app.use('/api/orders', require('../../routes/orders'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

let app;
const users = [];
async function newUser() { const u = await createUser(); users.push(u); return u; }
const PASSWORD = 'Correct-horse-9';
async function withPassword(user) {
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(PASSWORD, 4), user.id]);
}
async function stepUpToken(user) {
  const res = await request(app).post('/api/auth/step-up').set(auth(user)).send({ password: PASSWORD }).expect(200);
  return res.body.step_up_token;
}

beforeAll(() => { app = buildApp(); });
afterAll(async () => {
  for (const u of users) {
    await pool.query("DELETE FROM auth_security_state WHERE key LIKE $1", [`step_up%:${u.id}`]);
    await pool.query('DELETE FROM orders WHERE buyer_id = $1 OR seller_id = $1', [u.id]);
    await deleteUser(u.id);
  }
});

describe('step-up: confirm it is you', () => {
  it('uses the password when there is one, and locks after five wrong answers', async () => {
    const member = await newUser(); await withPassword(member);
    expect((await request(app).get('/api/auth/step-up').set(auth(member))).body.method).toBe('password');
    for (let i = 0; i < 5; i += 1) {
      expect((await request(app).post('/api/auth/step-up').set(auth(member)).send({ password: 'wrong' })).status).toBe(401);
    }
    const locked = await request(app).post('/api/auth/step-up').set(auth(member)).send({ password: PASSWORD });
    expect(locked.status).toBe(429);
  });

  it('emails a single-use code to an account with no password', async () => {
    const member = await newUser();
    expect((await request(app).get('/api/auth/step-up').set(auth(member))).body.method).toBe('email_code');
    mockSent.length = 0;
    await request(app).post('/api/auth/step-up/email-code').set(auth(member)).send({}).expect(200);
    const { code } = mockSent.find((m) => m.to === member.email);
    const ok = await request(app).post('/api/auth/step-up').set(auth(member)).send({ code }).expect(200);
    expect(ok.body.step_up_token).toEqual(expect.any(String));
    expect((await request(app).post('/api/auth/step-up').set(auth(member)).send({ code })).status).toBe(401);
  });
});

describe('NB-315: wallet withdrawals', () => {
  it('needs a confirmation from the same account and real payout details', async () => {
    const member = await newUser(); await withPassword(member);
    await pool.query('INSERT INTO wallets (user_id, balance) VALUES ($1, 1000)', [member.id]);
    const body = { amount: 200, bank_name: 'Commercial Bank of Ethiopia', account_number: '1000 2345 6789' };

    const bare = await request(app).post('/api/wallet/withdraw').set(auth(member)).send(body);
    expect(bare.status).toBe(403);
    expect(bare.body.code).toBe('STEP_UP_REQUIRED');

    const other = await newUser(); await withPassword(other);
    const borrowed = await request(app).post('/api/wallet/withdraw').set(auth(member)).set('X-Step-Up-Token', await stepUpToken(other)).send(body);
    expect(borrowed.status).toBe(403);

    const token = await stepUpToken(member);
    expect((await request(app).post('/api/wallet/withdraw').set(auth(member)).set('X-Step-Up-Token', token)
      .send({ ...body, account_number: 'abc' })).status).toBe(422);
    expect(Number((await one('SELECT balance FROM wallets WHERE user_id = $1', [member.id])).balance)).toBe(1000);

    mockSent.length = 0;
    await request(app).post('/api/wallet/withdraw').set(auth(member)).set('X-Step-Up-Token', token).send(body).expect(200);
    expect(Number((await one('SELECT balance FROM wallets WHERE user_id = $1', [member.id])).balance)).toBe(800);
    const notice = mockSent.find((m) => m.to === member.email);
    expect(notice.html).toContain('••••6789');
    expect(notice.html).not.toContain('100023456789');
  });
});

describe('NB-575: payment accounts', () => {
  it('needs a confirmation to change where buyers pay, and emails the owner a masked number', async () => {
    const owner = await newUser(); await withPassword(owner);
    const { businessId } = await createPublicBusiness(owner.id);
    const account = { method: 'bank', provider_name: 'CBE', account_name: 'DB Test', account_number: '1000987654321' };

    expect((await request(app).post(`/api/businesses/${businessId}/payment-accounts`).set(auth(owner)).send(account)).status).toBe(403);
    expect(await one('SELECT 1 FROM business_payment_accounts WHERE business_id = $1', [businessId])).toBeUndefined();

    mockSent.length = 0;
    const token = await stepUpToken(owner);
    const created = await request(app).post(`/api/businesses/${businessId}/payment-accounts`).set(auth(owner)).set('X-Step-Up-Token', token).send(account).expect(201);
    await new Promise((r) => setTimeout(r, 100));
    const notice = mockSent.find((m) => m.to === owner.email);
    expect(notice.html).toContain('4321');
    expect(notice.html).not.toContain('1000987654321');

    expect((await request(app).delete(`/api/businesses/${businessId}/payment-accounts/${created.body.id}`).set(auth(owner))).status).toBe(403);
    await request(app).delete(`/api/businesses/${businessId}/payment-accounts/${created.body.id}`).set(auth(owner)).set('X-Step-Up-Token', token).expect(200);
  });
});

describe('NB-552: admin changes to someone else\'s order', () => {
  it('follow the admin transitions, need a reason and are audit-logged', async () => {
    const admin = await newUser();
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
    invalidateUserCache(admin.id);
    const seller = await newUser(); const buyer = await newUser();
    const { productId, businessId } = await createPublicBusiness(seller.id);
    const { id: orderId } = await one(
      `INSERT INTO orders (product_id, seller_id, business_id, buyer_id, product_title, quantity, unit_price, total_price, status, currency, payment_provider)
       VALUES ($1, $2, $3, $4, 'Coffee', 1, 250, 250, 'pending', 'ETB', 'cod') RETURNING id`, [productId, seller.id, businessId, buyer.id],
    );
    const put = (body) => request(app).put(`/api/orders/${orderId}`).set(auth(admin)).send(body);

    expect((await put({ status: 'paid', reason: 'Seller says the buyer paid in cash' })).status).toBe(403);
    expect((await put({ status: 'completed', reason: 'Closing it out for them' })).status).toBe(403);
    expect((await put({ status: 'disputed' })).status).toBe(422);
    expect((await one('SELECT status FROM orders WHERE id = $1', [orderId])).status).toBe('pending');

    await put({ status: 'disputed', reason: 'Buyer reports no reply from the seller' }).expect(200);
    const entry = await one("SELECT metadata FROM audit_logs WHERE action = 'order.admin_override' AND entity_id = $1", [orderId]);
    expect(entry.metadata).toMatchObject({ reason: 'Buyer reports no reply from the seller', before: { status: 'pending' }, after: { status: 'disputed' } });
  });
});

describe('NB-551: cash-on-delivery orders', () => {
  it('caps pending orders per product, and expired ones give the stock back', async () => {
    const seller = await newUser(); const buyer = await newUser();
    const { productId } = await createPublicBusiness(seller.id);
    const order = () => request(app).post('/api/orders').set(auth(buyer)).send({ product_id: productId, quantity: 2 });

    const first = await order().expect(201);
    await order().expect(201);
    await order().expect(201);
    const fourth = await order();
    expect(fourth.status).toBe(429);
    expect(fourth.body.code).toBe('TOO_MANY_PENDING_ORDERS');
    expect(Number((await one('SELECT stock FROM products WHERE id = $1', [productId])).stock)).toBe(4);
    expect((await one('SELECT payment_expires_at FROM orders WHERE id = $1', [first.body.id])).payment_expires_at).not.toBeNull();

    await pool.query("UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1", [first.body.id]);
    const { expireStaleCodOrders } = require('../../routes/orders');
    expect(await expireStaleCodOrders()).toBeGreaterThanOrEqual(1);
    expect((await one('SELECT status FROM orders WHERE id = $1', [first.body.id])).status).toBe('expired');
    expect(Number((await one('SELECT stock FROM products WHERE id = $1', [productId])).stock)).toBe(6);
  });
});
