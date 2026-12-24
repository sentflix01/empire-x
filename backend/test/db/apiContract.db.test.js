'use strict';

/**
 * Contract tests (audit NB-087, NB-182): real answers of the priority routes,
 * from a real Postgres, match docs/backend/openapi.json field by field. A
 * renamed, removed, retyped or undocumented field fails here. The schemas are
 * in scripts/api-schemas.js; run `npm run docs:api` after changing them.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');
const { contractDifferences } = require('../openapiContract');

function buildApp() {
  const app = express();
  app.use(require('cookie-parser')());
  app.use(express.json());
  app.use('/api/auth', require('../../routes/auth'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  app.use('/api/cart', require('../../routes/cart'));
  app.use('/api/coupons', require('../../routes/coupons'));
  app.use('/api/returns', require('../../routes/returns'));
  app.use('/api/messages', require('../../routes/messages'));
  app.use('/api/profile-partnerships', require('../../routes/profilePartnerships'));
  app.use('/api/subscriptions', require('../../routes/subscriptionsEtb'));
  app.use('/api/subscriptions', require('../../routes/subscriptions'));
  return app;
}

const PASSWORD = `violet-harbour-${tag()}`;
let app; let seller; let buyer; let shop;
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const contact = () => ({ buyer_name: 'Contract Buyer', buyer_phone: '+251911000555', buyer_email: `contract-${tag()}@example.test` });

/** The answer has the expected status and matches its documented schema. */
function matches(res, status) {
  expect({ status: res.status, body: res.status === status ? null : res.body }).toEqual({ status, body: null });
  expect(contractDifferences(res)).toEqual([]);
  return res.body;
}

beforeAll(async () => {
  app = buildApp();
  seller = await createUser();
  buyer = await createUser();
  shop = await createPublicBusiness(seller.id);
  await pool.query(
    `INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','Shop','0911000999')`,
    [shop.businessId],
  );
  const hash = await require('bcryptjs').hash(PASSWORD, 4);
  await pool.query('UPDATE users SET password_hash=$2 WHERE id=$1', [buyer.id, hash]);
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [seller.id]);
  await pool.query('DELETE FROM profile_partnerships WHERE business_owner_id=$1', [seller.id]);
  await pool.query('DELETE FROM products WHERE seller_id=$1', [seller.id]);
  for (const u of [seller, buyer]) await deleteUser(u.id);
});

describe('auth', () => {
  it('signs in, refreshes, reads the account and signs out', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: buyer.email, password: PASSWORD });
    matches(login, 200);
    matches(await request(app).post('/api/auth/login').send({ email: buyer.email, password: 'wrong-password-1' }), 401);
    matches(await request(app).post('/api/auth/refresh').set('Cookie', login.headers['set-cookie'] ?? []), 200);
    matches(await request(app).post('/api/auth/refresh'), 401);
    matches(await request(app).get('/api/auth/me').set(auth(buyer)), 200);
    matches(await request(app).get('/api/auth/me'), 401);
    matches(await request(app).post('/api/auth/forgot-password').send({ email: buyer.email }), 200);
    matches(await request(app).post('/api/auth/register').send({}), 422);
    matches(await request(app).post('/api/auth/logout').set(auth(await createThrowaway())), 200);
  });
});

const throwaways = [];
async function createThrowaway() { const u = await createUser(); throwaways.push(u); return u; }
afterAll(async () => { for (const u of throwaways) await deleteUser(u.id); });

describe('buying from a seller', () => {
  let order; let token;

  it('prices and places an order', async () => {
    matches(await request(app).get(`/api/direct-orders/checkout-info?product_id=${shop.productId}`), 200);
    matches(await request(app).post('/api/direct-orders/quote').send({ product_id: shop.productId, quantity: 2 }), 200);
    const placed = matches(await request(app).post('/api/direct-orders').set(auth(buyer)).send({ product_id: shop.productId, quantity: 2, ...contact() }), 201);
    order = placed.order; token = placed.access_token;
    matches(await request(app).post('/api/direct-orders').send({ product_id: shop.productId, quantity: 1 }), 422);
    matches(await request(app).post('/api/direct-orders/cart').set(auth(buyer)).send({ items: [{ product_id: shop.productId, quantity: 1 }], ...contact() }), 201);
  });

  it('opens the order, reports, rejects and confirms the payment', async () => {
    matches(await request(app).get(`/api/direct-orders/link/${token}`), 200);
    matches(await request(app).get('/api/direct-orders/link/not-a-real-token-at-all-000'), 404);
    matches(await request(app).get(`/api/direct-orders/${order.id}/items`).set(auth(buyer)), 200);
    matches(await request(app).post(`/api/direct-orders/link/${token}/report-payment`).send({ payment_reference: 'CT-1' }), 200);
    matches(await request(app).post(`/api/direct-orders/${order.id}/reject-payment`).set(auth(seller)), 200);
    matches(await request(app).post(`/api/direct-orders/${order.id}/report-payment`).set(auth(buyer)).send({ payment_reference: 'CT-2' }), 200);
    matches(await request(app).post(`/api/direct-orders/${order.id}/confirm-payment`).set(auth(seller)), 200);
    matches(await request(app).post(`/api/direct-orders/${order.id}/confirm-payment`).set(auth(seller)), 409);
  });

  it('asks for a return and the seller decides', async () => {
    await pool.query("UPDATE orders SET status='completed' WHERE id=$1", [order.id]);
    const asked = matches(await request(app).post('/api/returns').set(auth(buyer)).send({ order_id: order.id, reason: 'Wrong item', details: 'Contract test' }), 201);
    matches(await request(app).post('/api/returns').set(auth(buyer)).send({ order_id: order.id, reason: 'Again' }), 409);
    matches(await request(app).get('/api/returns').set(auth(buyer)), 200);
    matches(await request(app).get('/api/returns/seller').set(auth(seller)), 200);
    matches(await request(app).put(`/api/returns/${asked.id}/approve`).set(auth(seller)).send({}), 200);
  });
});

describe('cart and coupons', () => {
  it('adds, changes, lists and clears the cart', async () => {
    const line = matches(await request(app).post('/api/cart/add').set(auth(buyer)).send({ product_id: shop.productId, quantity: 1 }), 201);
    matches(await request(app).put(`/api/cart/${line.id}`).set(auth(buyer)).send({ quantity: 2 }), 200);
    matches(await request(app).put(`/api/cart/${line.id}`).set(auth(buyer)).send({ quantity: 0 }), 400);
    matches(await request(app).get('/api/cart').set(auth(buyer)), 200);
    matches(await request(app).delete(`/api/cart/${line.id}`).set(auth(buyer)), 200);
    matches(await request(app).delete('/api/cart').set(auth(buyer)), 200);
  });

  it('makes, checks, pauses and deletes a coupon', async () => {
    const code = `CT${tag()}`.toUpperCase();
    const made = matches(await request(app).post('/api/coupons').set(auth(seller)).send({ code, discount_type: 'percentage', discount_value: 10 }), 201);
    matches(await request(app).post('/api/coupons').set(auth(seller)).send({ code, discount_type: 'percentage', discount_value: 10 }), 409);
    matches(await request(app).get('/api/coupons/mine').set(auth(seller)), 200);
    matches(await request(app).post('/api/coupons/validate').send({ code, seller_id: seller.id, order_total: 500 }), 200);
    matches(await request(app).post('/api/coupons/use').set(auth(buyer)), 410);
    matches(await request(app).patch(`/api/coupons/${made.id}/toggle`).set(auth(seller)), 200);
    matches(await request(app).delete(`/api/coupons/${made.id}`).set(auth(seller)), 200);
  });
});

describe('messages', () => {
  it('opens a chat, sends, edits, lists, reads and deletes', async () => {
    const chat = matches(await request(app).post('/api/messages/conversations/find-or-create').set(auth(buyer)).send({ target_user_id: seller.id }), 201);
    matches(await request(app).post('/api/messages/conversations/find-or-create').set(auth(buyer)).send({ target_user_id: seller.id }), 200);
    const sent = matches(await request(app).post(`/api/messages/conversations/${chat.id}/messages`).set(auth(buyer)).send({ content: 'Hello from the contract test' }), 201);
    matches(await request(app).post(`/api/messages/conversations/${chat.id}/messages`).set(auth(buyer)).send({ content: '' }), 422);
    matches(await request(app).get(`/api/messages/conversations/${chat.id}/messages?limit=10`).set(auth(seller)), 200);
    matches(await request(app).get('/api/messages/conversations?box=requests').set(auth(seller)), 200);
    matches(await request(app).get('/api/messages/conversations').set(auth(buyer)), 200);
    matches(await request(app).get('/api/messages/unread-count').set(auth(seller)), 200);
    matches(await request(app).post(`/api/messages/conversations/${chat.id}/read`).set(auth(seller)), 200);
    matches(await request(app).put(`/api/messages/${sent.id}`).set(auth(buyer)).send({ content: 'Edited' }), 200);
    matches(await request(app).delete(`/api/messages/${sent.id}`).set(auth(buyer)), 200);
  });
});

describe('partnerships', () => {
  it('invites, accepts, lists and ends', async () => {
    const made = matches(await request(app).post('/api/profile-partnerships').set(auth(seller))
      .send({ business_id: shop.businessId, profile_owner_id: buyer.id, commission_rate: 5, product_ids: [shop.productId], ends_at: new Date(Date.now() + 30 * 86_400_000).toISOString() }), 201).partnership;
    matches(await request(app).get('/api/profile-partnerships/mine').set(auth(buyer)), 200);
    matches(await request(app).put(`/api/profile-partnerships/${made.id}/accept`).set(auth(buyer)), 200);
    matches(await request(app).get('/api/profile-partnerships/my-commissions').set(auth(buyer)), 200);
    matches(await request(app).get('/api/profile-partnerships/payouts').set(auth(seller)), 200);
    matches(await request(app).put(`/api/profile-partnerships/${made.id}/terminate`).set(auth(seller)), 200);
  });
});

describe('plans', () => {
  it('lists plans and shows my plan and payments', async () => {
    matches(await request(app).get('/api/subscriptions/plans'), 200);
    matches(await request(app).get(`/api/subscriptions/my?businessId=${shop.businessId}`).set(auth(seller)), 200);
    matches(await request(app).get(`/api/subscriptions/payments?businessId=${shop.businessId}`).set(auth(seller)), 200);
    matches(await request(app).post('/api/subscriptions/checkout').set(auth(seller)).send({ business_id: shop.businessId, plan: 'basic', months: 1 }), 503);
  });
});
