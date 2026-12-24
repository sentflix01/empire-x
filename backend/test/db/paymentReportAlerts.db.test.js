'use strict';

/**
 * A buyer who says "I paid" must reach the seller outside the app, real
 * Postgres: push and email on the report, one reminder in the last day, and a
 * clear message when a reported order closes. Only the seller confirms money;
 * none of this changes an order's status by itself.
 */
jest.mock('../../lib/push', () => ({ ...jest.requireActual('../../lib/push'), sendPushToUser: jest.fn(async () => undefined) }));
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendCustomEmail: jest.fn(async () => undefined) }));

const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { sendPushToUser } = require('../../lib/push');
const { sendCustomEmail } = require('../../utils/mailer');
const { runDirectOrderExpiry } = require('../../lib/directOrderExpiry');

let app; let seller; let biz; let n = 0;
const settle = () => new Promise((r) => setTimeout(r, 150));
const mailsTo = (email) => sendCustomEmail.mock.calls.filter(([to]) => to === email);
const place = async () => {
  n += 1;
  const res = await request(app).post('/api/direct-orders').send({
    product_id: biz.productId, quantity: 1, buyer_name: 'Report <b>Buyer</b>', buyer_phone: '+251911000556', buyer_email: `report-${n}@example.test`,
  });
  expect(res.status).toBe(201);
  await settle();
  jest.clearAllMocks();
  return { id: res.body.order.id, token: res.body.access_token, email: `report-${n}@example.test` };
};
const report = async (o, reference = 'TX-1') => {
  const res = await request(app).post(`/api/direct-orders/link/${o.token}/report-payment`).send({ payment_reference: reference });
  expect(res.status).toBe(200);
  await settle();
};
const closesIn = (id, interval) => pool.query('UPDATE orders SET payment_expires_at = NOW() + $2::interval WHERE id = $1', [id, interval]);
const status = async (id) => (await pool.query('SELECT status FROM orders WHERE id = $1', [id])).rows[0].status;

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  seller = await createUser();
  biz = await createPublicBusiness(seller.id);
  await pool.query(
    `INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number)
     VALUES ($1, 'mobile_money', 'telebirr', 'DB Test', '0911000777')`, [biz.businessId],
  );
});

afterAll(async () => {
  await pool.query('DELETE FROM notifications WHERE user_id = $1', [seller.id]);
  await pool.query('DELETE FROM orders WHERE seller_id = $1', [seller.id]);
  await deleteUser(seller.id);
});

it('sends the seller a push and an email when the buyer reports a payment', async () => {
  const o = await place();
  await report(o, 'TX<script>');
  expect(sendPushToUser).toHaveBeenCalledTimes(1);
  expect(sendPushToUser.mock.calls[0][0]).toBe(seller.id);
  const [[, subject, html]] = mailsTo(seller.email);
  expect(subject).toContain('Payment reported');
  expect(html).toContain('TX&lt;script&gt;');
  expect(html).not.toContain('<b>Buyer</b>');
  expect(await status(o.id)).toBe('payment_reported');
});

it('does not repeat them when the buyer reports again, but does after the seller said "not received"', async () => {
  const o = await place();
  await report(o);
  await report(o, 'TX-2');
  expect(mailsTo(seller.email)).toHaveLength(1);
  expect(sendPushToUser).toHaveBeenCalledTimes(1);
  const rejected = await request(app).post(`/api/direct-orders/${o.id}/reject-payment`).set({ Authorization: `Bearer ${accessToken(seller.id)}` });
  expect(rejected.status).toBe(200);
  await report(o, 'TX-3');
  expect(mailsTo(seller.email)).toHaveLength(2);
});

it('reminds the seller once, in the last day, and only about reported payments', async () => {
  const soon = await place(); const later = await place(); const silent = await place();
  await report(soon); await report(later);
  await closesIn(soon.id, '20 hours'); await closesIn(silent.id, '20 hours');
  jest.clearAllMocks();
  await runDirectOrderExpiry(); await settle();
  expect(mailsTo(seller.email)).toHaveLength(1);
  expect(mailsTo(seller.email)[0][1]).toContain('closes soon');
  expect(sendPushToUser).toHaveBeenCalledTimes(1);
  await runDirectOrderExpiry(); await settle();
  expect(mailsTo(seller.email)).toHaveLength(1);
  expect(await status(soon.id)).toBe('payment_reported');
});

it('does not remind minutes after a report that arrived in the last day: that alert already gives the closing time', async () => {
  const o = await place();
  await closesIn(o.id, '5 hours');
  await report(o);
  expect(mailsTo(seller.email)[0][2]).toContain('closes by itself');
  jest.clearAllMocks();
  await runDirectOrderExpiry(); await settle();
  expect(mailsTo(seller.email)).toHaveLength(0);
});

it('tells both sides plainly when a reported order closes, and stays quiet to the seller by email when nobody paid', async () => {
  const paid = await place(); const unpaid = await place();
  await report(paid);
  await closesIn(paid.id, '-1 minute'); await closesIn(unpaid.id, '-1 minute');
  jest.clearAllMocks();
  await runDirectOrderExpiry(); await settle();
  expect(await status(paid.id)).toBe('expired');
  expect(mailsTo(seller.email)).toHaveLength(1);
  expect(mailsTo(seller.email)[0][2]).toContain('said they paid');
  expect(sendPushToUser).toHaveBeenCalledTimes(1);
  expect(mailsTo(paid.email)[0][2]).toContain('contact the seller');
  expect(mailsTo(unpaid.email)[0][2]).not.toContain('contact the seller');
});
