'use strict';

/**
 * Coupon reservation (owner decision 2026-12-25, QA pass 2 D-2; lib/checkoutPricing.ts reserveCouponUse), real
 * Postgres: an open order holds one use of its coupon from the moment it is placed, so a code with a usage limit
 * cannot be spent by more unpaid orders than its limit. A cancelled or expired order gives the use back; the use
 * is counted in usage_count once, when the seller confirms the payment.
 * The guest request limiter allows 10 order requests per file: this file makes 9.
 */
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const buyer = (extra = {}) => ({ buyer_name: 'Guest Buyer', buyer_phone: '+251911000474', buyer_email: `coupon-${tag()}@example.test`, ...extra });

let app; let seller; let shop; let teff;

const order = (code) => request(app).post('/api/direct-orders').send(buyer({ product_id: teff, quantity: 1, coupon_code: code, delivery_method: 'pickup' }));
const coupon = (code, limit) => pool.query(
  `INSERT INTO coupons (seller_id, code, discount_type, discount_value, usage_limit) VALUES ($1,$2,'fixed',50,$3)`, [seller.id, code, limit]);
const used = async (code) => (await pool.query('SELECT usage_count FROM coupons WHERE seller_id=$1 AND code=$2', [seller.id, code])).rows[0].usage_count;

beforeAll(async () => {
  app = buildApp();
  seller = await createUser();
  shop = await createPublicBusiness(seller.id);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','Shop','0911000999')`, [shop.businessId]);
  const { rows: [p] } = await pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category) VALUES ($1,$2,$3,900,'ETB',50,'active','general') RETURNING id`,
    [seller.id, shop.businessId, `Teff ${tag()}`]);
  teff = p.id;
  await coupon('ONCE1', 1);
  await coupon('TWICE2', 2);
  await coupon('LAST1', 1);
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [seller.id]);
  await pool.query('DELETE FROM products WHERE seller_id=$1', [seller.id]);
  await deleteUser(seller.id);
});

describe('an open order reserves its coupon', () => {
  let first;

  it('a single-use code works for one unpaid order, not a second', async () => {
    first = await order('ONCE1');
    expect(first.status).toBe(201);
    const second = await order('ONCE1');
    expect(second.status).toBe(422);
    expect(second.body.code).toBe('COUPON_USED_UP');
  });

  it('a cancelled order gives the use back', async () => {
    await pool.query(`UPDATE orders SET status='cancelled' WHERE id=$1`, [first.body.order.id]);
    expect((await order('ONCE1')).status).toBe(201);
  });

  it('orders placed at the same moment never use a code more than its limit', async () => {
    const tries = await Promise.all([1, 2, 3, 4].map(() => order('TWICE2')));
    expect(tries.filter((r) => r.status === 201)).toHaveLength(2);
    expect(tries.filter((r) => r.status === 422 && r.body.code === 'COUPON_USED_UP')).toHaveLength(2);
  });

  it('the use is counted once when the seller confirms the payment, and stays used', async () => {
    const res = await order('LAST1');
    expect(res.status).toBe(201);
    expect((await request(app).post(`/api/direct-orders/${res.body.order.id}/confirm-payment`).set(auth(seller))).status).toBe(200);
    expect(await used('LAST1')).toBe(1);
    expect((await order('LAST1')).status).toBe(422);
  });
});
