'use strict';

/**
 * QA pass 2 smaller fixes (D-6, DECISIONS 2026-12-25), real Postgres:
 * - a gift redemption retried with the same Idempotency-Key takes the amount once;
 * - a cash-on-delivery order checks product options and the business, and expires unconfirmed;
 * - only the buyer changes the buyer's contact details;
 * - the two Stripe webhook endpoints keep separate event records;
 * - each appeal-code try is counted before the code is compared.
 * The coupon-guess limit for quotes (lib/couponGuessLimit.ts) is covered by __tests__/couponGuessLimit.test.ts.
 */
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendCustomEmail: jest.fn().mockResolvedValue(undefined), sendOrderConfirmation: jest.fn().mockResolvedValue(undefined) }));

const crypto = require('crypto');
const request = require('supertest');
const express = require('express');
const { sendCustomEmail } = require('../../utils/mailer');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { expireStaleDirectOrders } = require('../../routes/directOrders');
const { verifyCode } = require('../../lib/appeals');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId', require('../../routes/giftCards'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  app.use('/api/orders', require('../../routes/orders'));
  return app;
}
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });

let app; let owner; let buyer; let biz;

beforeAll(async () => {
  app = buildApp();
  [owner, buyer] = await Promise.all([createUser(), createUser()]);
  biz = await createPublicBusiness(owner.id);
});

afterAll(async () => {
  await pool.query('DELETE FROM notifications WHERE user_id = ANY($1)', [[owner.id, buyer.id]]);
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  for (const u of [owner, buyer]) await deleteUser(u.id);
});

describe('gift redemption retries', () => {
  async function giftCode() {
    const offer = await request(app).post(`/api/businesses/${biz.businessId}/gift-offers`).set(auth(owner)).send({ kind: 'gift_card', name: 'Card 1000', price: 1000 });
    const email = `retry-${Date.now()}@example.test`;
    const order = await request(app).post('/api/direct-orders/gifts').send({ offer_id: offer.body.offer.id, buyer_name: 'Retry', buyer_phone: '+251911000321', buyer_email: email });
    expect((await request(app).post(`/api/direct-orders/${order.body.order.id}/confirm-payment`).set(auth(owner))).status).toBe(200);
    for (let i = 0; i < 20; i += 1) {
      const call = sendCustomEmail.mock.calls.find(([to, subject]) => to === email && /gift code/i.test(subject));
      if (call) return call[2].match(/[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}/)[0];
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error('no gift code email');
  }
  const redeem = (code, key, amount = 300) => {
    const req = request(app).post(`/api/businesses/${biz.businessId}/gift-codes/redeem`).set(auth(owner));
    if (key) req.set('Idempotency-Key', key);
    return req.send({ code, amount });
  };

  it('takes the amount once for one key, even when the retries arrive together', async () => {
    const code = await giftCode();
    const first = await redeem(code, 'counter-tap-0001');
    expect(first.status).toBe(200);
    expect(first.body.code.balance).toBe(700);
    const again = await redeem(code, 'counter-tap-0001');
    expect(again.status).toBe(200);
    expect(again.headers['idempotent-replayed']).toBe('true');
    expect(again.body.code.balance).toBe(700);
    const [a, b] = await Promise.all([redeem(code, 'counter-tap-0002'), redeem(code, 'counter-tap-0002')]);
    expect([a.status, b.status]).toEqual([200, 200]);
    const { rows: [left] } = await pool.query(
      `SELECT g.balance::float8 AS balance, (SELECT COUNT(*)::int FROM gift_redemptions r WHERE r.gift_code_id = g.id) AS uses
         FROM gift_codes g JOIN orders o ON o.id = g.order_id WHERE o.seller_id = $1 ORDER BY g.created_at DESC LIMIT 1`, [owner.id]);
    expect(left).toEqual({ balance: 400, uses: 2 });
  });

  it('a new key, or no key, is a new use', async () => {
    const code = await giftCode();
    expect((await redeem(code, null, 100)).body.code.balance).toBe(900);
    expect((await redeem(code, null, 100)).body.code.balance).toBe(800);
    expect((await redeem(code, 'bad key!', 100)).status).toBe(422);
  });
});

describe('cash-on-delivery orders', () => {
  const place = (productId, u = buyer) => request(app).post('/api/orders').set(auth(u)).send({ product_id: productId, quantity: 1, buyer_name: 'COD Buyer', buyer_phone: '+251911000778' });

  it('a product with options is refused, as is one from a business hidden because its plan lapsed', async () => {
    const { rows: [p] } = await pool.query(
      `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category) VALUES ($1,$2,'Shirt',300,'ETB',5,'active','fashion') RETURNING id`,
      [owner.id, biz.businessId]);
    await pool.query(`INSERT INTO product_variants (product_id, name, value, price, stock) VALUES ($1,'Size','XL',900,5)`, [p.id]);
    const withOptions = await place(p.id);
    expect(withOptions.status).toBe(422);
    expect(withOptions.body.code).toBe('OPTION_REQUIRED');
    const hidden = await createPublicBusiness(owner.id);
    await pool.query("UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '3 days' WHERE business_id = $1", [hidden.businessId]);
    expect((await place(hidden.productId)).status).toBe(404);
  });

  it('an order the seller does not confirm expires and frees its stock', async () => {
    const res = await place(biz.productId);
    expect(res.status).toBe(201);
    const { rows: [o] } = await pool.query('SELECT payment_expires_at > NOW() + INTERVAL \'6 days\' AS later FROM orders WHERE id=$1', [res.body.id]);
    expect(o.later).toBe(true);
    const before = Number((await pool.query('SELECT stock FROM products WHERE id=$1', [biz.productId])).rows[0].stock);
    await pool.query("UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute' WHERE id=$1", [res.body.id]);
    await expireStaleDirectOrders();
    const { rows: [after] } = await pool.query('SELECT status FROM orders WHERE id=$1', [res.body.id]);
    expect(after.status).toBe('expired');
    expect(Number((await pool.query('SELECT stock FROM products WHERE id=$1', [biz.productId])).rows[0].stock)).toBe(before + 1);
  });

  it('only the buyer changes the delivery address and contact details', async () => {
    const res = await place(biz.productId);
    const put = (u, body) => request(app).put(`/api/orders/${res.body.id}`).set(auth(u)).send(body);
    expect((await put(owner, { delivery_address: 'Somewhere else' })).status).toBe(403);
    expect((await put(owner, { buyer_phone: '+251900000000' })).status).toBe(403);
    expect((await put(owner, { notes: 'Packed' })).status).toBe(200);
    expect((await put(buyer, { delivery_address: 'Bole, Addis Ababa' })).status).toBe(200);
    const { rows: [o] } = await pool.query('SELECT delivery_address, buyer_phone FROM orders WHERE id=$1', [res.body.id]);
    expect(o).toEqual({ delivery_address: 'Bole, Addis Ababa', buyer_phone: '+251911000778' });
  });
});

describe('Stripe webhook event records', () => {
  const claim = (endpoint, id) => pool.query(
    `INSERT INTO webhook_events (id, type, endpoint) SELECT $1, 't', $2
      WHERE NOT EXISTS (SELECT 1 FROM webhook_events WHERE id = $1 AND endpoint = 'legacy')
     ON CONFLICT (id, endpoint) DO NOTHING RETURNING id`, [id, endpoint]);

  // The claim SQL the two routes run (routes/orders.ts, routes/subscriptions.ts; their text is checked in
  // __tests__/subscriptionWebhook.test.ts); this checks the table's per-endpoint key behind it (migrate141).
  it('the same event is claimed once per endpoint, and an old record counts for both', async () => {
    const id = `evt_d6_${Date.now()}`;
    expect((await claim('orders', id)).rows).toHaveLength(1);
    expect((await claim('orders', id)).rows).toHaveLength(0);
    expect((await claim('subscriptions', id)).rows).toHaveLength(1);
    const old = `${id}_old`;
    await pool.query("INSERT INTO webhook_events (id, type, endpoint) VALUES ($1, 't', 'legacy')", [old]);
    expect((await claim('orders', old)).rows).toHaveLength(0);
    expect((await claim('subscriptions', old)).rows).toHaveLength(0);
    await pool.query('DELETE FROM webhook_events WHERE id = ANY($1)', [[id, old]]);
  });
});

describe('appeal codes', () => {
  const hash = (code) => crypto.createHash('sha256').update(code + (process.env.OTP_SALT ?? '')).digest('hex');

  it('tries sent at once are each counted, so no more than five are ever compared', async () => {
    const u = await createUser();
    const { rows: [{ email }] } = await pool.query('SELECT email FROM users WHERE id=$1', [u.id]);
    await pool.query(`INSERT INTO appeal_codes (user_id, code_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '10 minutes')`, [u.id, hash('482913')]);
    // Eight wrong codes at the same moment, then the right one: the code is gone after five tries.
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => verifyCode(email, '000000')));
    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    await expect(verifyCode(email, '482913')).rejects.toMatchObject({ code: 'INVALID_CODE' });
    expect((await pool.query('SELECT 1 FROM appeal_codes WHERE user_id=$1', [u.id])).rows).toHaveLength(0);
    await pool.query('DELETE FROM auth_security_state WHERE key = $1', [`appeal_code_failures:${email}`]);
    await deleteUser(u.id);
  });

  it('a code that has used its five tries is not compared, even with the right code', async () => {
    // The state tries sent together reach before the last one deletes the code: the old check compared first.
    const u = await createUser();
    const { rows: [{ email }] } = await pool.query('SELECT email FROM users WHERE id=$1', [u.id]);
    await pool.query(`INSERT INTO appeal_codes (user_id, code_hash, expires_at, attempts) VALUES ($1, $2, NOW() + INTERVAL '10 minutes', 5)`, [u.id, hash('246801')]);
    await expect(verifyCode(email, '246801')).rejects.toMatchObject({ code: 'INVALID_CODE' });
    await pool.query('DELETE FROM auth_security_state WHERE key = $1', [`appeal_code_failures:${email}`]);
    await deleteUser(u.id);
  });

  it('the right code still works on the first try', async () => {
    const u = await createUser();
    const { rows: [{ email }] } = await pool.query('SELECT email FROM users WHERE id=$1', [u.id]);
    await pool.query(`INSERT INTO appeal_codes (user_id, code_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '10 minutes')`, [u.id, hash('135790')]);
    await expect(verifyCode(email, '000000')).rejects.toMatchObject({ code: 'INVALID_CODE' });
    const ok = await verifyCode(email, '135790');
    expect(ok.token).toEqual(expect.any(String));
    await deleteUser(u.id);
  });
});
