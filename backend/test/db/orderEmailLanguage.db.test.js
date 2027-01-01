'use strict';

/**
 * Every email to a customer comes in the language they ordered in, against a real Postgres (migrate148;
 * lib/orderEmails.ts). The app sends X-App-Language with the order; later emails read orders.buyer_language.
 */
jest.mock('../../utils/mailer', () => ({ sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));

const fs = require('node:fs');
const path = require('node:path');
const request = require('supertest');
const express = require('express');
const { sendCustomEmail } = require('../../utils/mailer');
const { sendAppointmentReminders } = require('../../lib/appointmentReminders');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const day = new Date(Date.now() + 3 * 3600_000 + 5 * 86400_000).toISOString().slice(0, 10);
const at = (hhmm) => new Date(`${day}T${hhmm}:00+03:00`).toISOString();

let app; let owner; let salon; let service;

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  owner = await createUser();
  ({ businessId: salon } = await createPublicBusiness(owner.id));
  service = (await request(app).post(`/api/businesses/${salon}/services`).set(auth(owner)).send({ name: 'ሹሩባ', duration_minutes: 60 })).body.service.id;
  await request(app).put(`/api/businesses/${salon}/availability`).set(auth(owner)).send({ parallel: 3, rules: [{ weekday: new Date(`${day}T00:00:00Z`).getUTCDay(), from: '09:00', to: '13:00' }] });
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

const book = (email, startsAt, language) => {
  const call = request(app).post('/api/direct-orders/appointments');
  if (language) call.set('X-App-Language', language);
  return call.send({ service_id: service, starts_at: startsAt, buyer_name: 'ሰላም', buyer_phone: `+25191155${startsAt.slice(11, 13)}00`, buyer_email: email });
};
async function mails(email, n) {
  const sent = () => sendCustomEmail.mock.calls.filter(([to]) => to === email);
  for (let i = 0; i < 40 && sent().length < n; i += 1) await new Promise((r) => setTimeout(r, 50));
  return sent();
}

it('a guest who books in Amharic gets the booking, the price and the reminder in Amharic', async () => {
  const email = `am-${Date.now()}@example.test`;
  const res = await book(email, at('09:00'), 'am');
  expect(res.status).toBe(201);
  const [[, subject, html]] = await mails(email, 1);
  expect(subject).toMatch(/^ቀጠሮዎ፦ ሹሩባ · \S+ \d+ \S+ 09:00$/);
  expect(html).toContain('ደቂቃ ውስጥ ይክፈቱ');
  const code = html.match(/\?confirm=([\w-]+)/)[1];
  expect((await request(app).post(`/api/direct-orders/link/${res.body.access_token}/confirm-contact`).send({ code })).status).toBe(200);

  expect((await request(app).post(`/api/direct-orders/${res.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 1500 })).status).toBe(200);
  const priced = (await mails(email, 2))[1];
  expect(priced[1]).toMatch(/^ዋጋው ተረጋግጧል፦/);
  expect(priced[2]).toContain('1,500 ETB');

  await sendAppointmentReminders(new Date(new Date(at('09:00')).getTime() - 23 * 3600_000));
  const reminder = (await mails(email, 3))[2];
  expect(reminder[1]).toMatch(/^ማስታወሻ፦ ሹሩባ/);
  expect(reminder[2]).toContain('09:00');
});

it('without a language, or with another one, the emails are in English', async () => {
  for (const [i, language] of [undefined, 'fr'].entries()) {
    const email = `en-${i}-${Date.now()}@example.test`;
    const res = await book(email, at(i ? '11:00' : '10:00'), language);
    expect((await pool.query('SELECT buyer_language FROM orders WHERE id=$1', [res.body.order.id])).rows[0].buyer_language).toBeNull();
    expect((await mails(email, 1))[0][1]).toMatch(/^Your booking:/);
  }
});

it('every kind of order keeps the language', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../routes/directOrders.ts'), 'utf8');
  const inserts = source.match(/INSERT INTO orders \([^)]+\)/g);
  expect(inserts.length).toBeGreaterThanOrEqual(18);
  for (const insert of inserts) expect(insert).toContain('buyer_language');
});
