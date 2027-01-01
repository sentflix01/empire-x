'use strict';

/**
 * A seller's order emails come in the language their account uses, against a real Postgres (migrate151;
 * lib/sellerEmails.ts). The app saves it with PUT /api/auth/language.
 */
jest.mock('../../utils/mailer', () => ({ sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const express = require('express');
const { sendCustomEmail } = require('../../utils/mailer');
const { alertPaymentReported } = require('../../lib/paymentReportAlerts');
const { exportAccountData } = require('../../lib/accountData');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const day = new Date(Date.now() + 3 * 3600_000 + 5 * 86400_000).toISOString().slice(0, 10);

let app; let owner; let buyer; let service; let email;

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/auth', require('../../routes/auth'));
  app.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  owner = await createUser();
  buyer = await createUser();
  email = (await pool.query('SELECT email FROM users WHERE id=$1', [owner.id])).rows[0].email;
  const { businessId } = await createPublicBusiness(owner.id);
  service = (await request(app).post(`/api/businesses/${businessId}/services`).set(auth(owner)).send({ name: 'ሹሩባ', duration_minutes: 60 })).body.service.id;
  await request(app).put(`/api/businesses/${businessId}/availability`).set(auth(owner)).send({ parallel: 3, rules: [{ weekday: new Date(`${day}T00:00:00Z`).getUTCDay(), from: '09:00', to: '13:00' }] });
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await deleteUser(buyer.id);
  await deleteUser(owner.id);
});

const save = (language) => request(app).put('/api/auth/language').set(auth(owner)).send({ language });
async function book(hhmm) {
  sendCustomEmail.mockClear();
  // The buyer orders in English: the seller's email follows the seller.
  const res = await request(app).post('/api/direct-orders/appointments').set(auth(buyer)).set('X-App-Language', 'en')
    .send({ service_id: service, starts_at: new Date(`${day}T${hhmm}:00+03:00`).toISOString(), buyer_name: 'ሰላም', buyer_phone: '+251911550000', buyer_email: 'buyer@example.test' });
  expect(res.status).toBe(201);
  return { order: res.body.order, mail: await sellerMail() };
}
async function sellerMail() {
  const sent = () => sendCustomEmail.mock.calls.find(([to]) => to === email);
  for (let i = 0; i < 40 && !sent(); i += 1) await new Promise((r) => setTimeout(r, 50));
  return sent();
}

it('writes to the seller in English until their account has a language, then in theirs', async () => {
  expect((await book('09:00')).mail[1]).toMatch(/^New booking: ሹሩባ/);

  expect((await save('am')).body).toEqual({ language: 'am' });
  const { order, mail } = await book('10:00');
  expect(mail[1]).toMatch(/^አዲስ ቀጠሮ፦ ሹሩባ · \S+ \d+ \S+ 10:00$/);
  expect(mail[2]).toContain('<div lang="am">');

  sendCustomEmail.mockClear();
  const { rows: [row] } = await pool.query('SELECT * FROM orders WHERE id=$1', [order.id]);
  await alertPaymentReported(row);
  expect((await sellerMail())[1]).toMatch(/^ክፍያ መፈጸሙ ተገልጿል፦ ሹሩባ/);

  await save('en');
  expect((await book('11:00')).mail[1]).toMatch(/^New booking:/);
});

it('takes only the two languages, and only from someone signed in', async () => {
  await save('am');
  for (const bad of ['fr', '', null, { a: 1 }]) expect((await save(bad)).status).toBe(422);
  expect((await request(app).put('/api/auth/language').send({ language: 'en' })).status).toBe(401);
  expect((await request(app).get('/api/auth/me').set(auth(owner))).body.language).toBe('am');
  expect((await exportAccountData(owner.id)).account.language).toBe('am');
});
