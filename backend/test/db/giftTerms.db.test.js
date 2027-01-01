'use strict';

/**
 * Gift terms are saved on the order (owner decision 2026-12-25, QA pass 2 D-3; migrate139, lib/giftCodes.ts
 * issueGiftCode), real Postgres: the code is issued with the value, visits and validity the buyer saw when they
 * ordered, even when the owner edits or withdraws the offer before confirming the payment.
 */
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId', require('../../routes/giftCards'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });

let app; let owner; let spa;

const offer = async (body) => {
  const res = await request(app).post(`/api/businesses/${spa}/gift-offers`).set(auth(owner)).send(body);
  expect(res.status).toBe(201);
  return res.body.offer.id;
};
const edit = (id, body) => request(app).put(`/api/businesses/${spa}/gift-offers/${id}`).set(auth(owner)).send(body);
const order = async (offerId, n) => {
  const res = await request(app).post('/api/direct-orders/gifts')
    .send({ offer_id: offerId, buyer_name: `Buyer ${n}`, buyer_phone: `+25191100${600 + n}`, buyer_email: `terms-${n}-${Date.now()}@example.test` });
  expect(res.status).toBe(201);
  return res.body.order.id;
};
const confirm = async (orderId) => {
  const res = await request(app).post(`/api/direct-orders/${orderId}/confirm-payment`).set(auth(owner));
  expect(res.status).toBe(200);
  expect(res.body.gift_code_issued).toBe(true);
  const { rows: [code] } = await pool.query(
    `SELECT name, kind, balance::float8 AS balance, visits_left, ROUND(EXTRACT(EPOCH FROM expires_at - NOW()) / 86400) AS days
       FROM gift_codes WHERE order_id=$1`, [orderId]);
  return code;
};

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  ({ businessId: spa } = await createPublicBusiness(owner.id));
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

describe('the code keeps the terms of the order', () => {
  it('a gift card keeps its value, name and validity when the offer is edited before the payment is confirmed', async () => {
    const id = await offer({ kind: 'gift_card', name: 'Gift card 500', price: 500, value: 500, valid_days: 365 });
    const o = await order(id, 1);
    expect((await edit(id, { name: 'Gift card 100', value: 100, valid_days: 30 })).status).toBe(200);
    expect(await confirm(o)).toMatchObject({ name: 'Gift card 500', kind: 'gift_card', balance: 500, days: '365' });
  });

  it('a package keeps its visits', async () => {
    const id = await offer({ kind: 'package', name: '5 visits', price: 2000, visits: 5, valid_days: 180 });
    const o = await order(id, 2);
    expect((await edit(id, { visits: 2, valid_days: 30 })).status).toBe(200);
    expect(await confirm(o)).toMatchObject({ kind: 'package', visits_left: 5, days: '180' });
  });

  it('a code is still issued with the saved terms after the offer is withdrawn', async () => {
    const id = await offer({ kind: 'gift_card', name: 'Gift card 800', price: 800, value: 800, valid_days: 90 });
    const o = await order(id, 3);
    expect((await request(app).delete(`/api/businesses/${spa}/gift-offers/${id}`).set(auth(owner))).status).toBeLessThan(300);
    expect(await confirm(o)).toMatchObject({ balance: 800, days: '90' });
  });
});
