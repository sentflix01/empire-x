'use strict';

/**
 * Limits on free holds by guests (QA pass 2 D-1, DECISIONS 2026-12-25, lib/bookingHolds.ts), real Postgres:
 * - one customer (same email, phone or account) has at most 3 open unpaid bookings and 10 places at a business;
 * - a guest who is not signed in confirms the booking from the emailed link; until then it holds its place for
 *   30 minutes only, and the business is told once it is confirmed;
 * - when the confirmation email cannot be sent, the booking is held without the email check.
 * Tours stand for all four capacity bookings (rooms, tours, classes, appointments use the same helper).
 * The guest request limiter allows 10 booking requests per file: this file makes exactly 10.
 */
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const express = require('express');
const { sendCustomEmail } = require('../../utils/mailer');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { today, addDays } = require('../../lib/roomAvailability');
const { HOLD_LIMITS } = require('../../lib/bookingHolds');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId/tours', require('../../routes/businessTours'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const stamp = Date.now();
const person = (name, phone) => ({ buyer_name: name, buyer_phone: phone, buyer_email: `${name.toLowerCase()}-${stamp}@example.test` });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let app; let owner; let buyer; let bizId; let dep;

const book = (who, people, headers = {}) => request(app).post('/api/direct-orders/tour-bookings').set(headers).send({ ...who, departure_id: dep.id, people });
const seatsLeft = async () => (await request(app).get(`/api/businesses/${bizId}/tours`)).body.tours[0].departures[0].seats_left;
const row = async (id) => (await pool.query('SELECT status, unconfirmed_until, contact_code_hash FROM orders WHERE id = $1', [id])).rows[0];
const ownerNotes = async (title) => (await pool.query('SELECT title FROM notifications WHERE user_id = $1 AND title LIKE $2', [owner.id, `${title}%`])).rows;
/** The code in the link emailed to this guest. */
async function emailedCode(email) {
  for (let i = 0; i < 20; i += 1) {
    const call = sendCustomEmail.mock.calls.find(([to, , html]) => to === email && /confirm=/.test(html));
    if (call) return /confirm=([A-Za-z0-9_-]+)/.exec(call[2])[1];
    await wait(25);
  }
  return null;
}

beforeAll(async () => {
  app = buildApp();
  [owner, buyer] = await Promise.all([createUser(), createUser()]);
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  const tour = await request(app).post(`/api/businesses/${bizId}/tours`).set(auth(owner))
    .send({ name: 'Entoto day walk', days: 1, price_per_person: 1500, included: 'Guide' });
  dep = (await request(app).post(`/api/businesses/${bizId}/tours/${tour.body.tour.id}/departures`).set(auth(owner))
    .send({ start_date: addDays(today(), 15), seats: 40 })).body.departure;
});

afterAll(async () => {
  await pool.query('DELETE FROM notifications WHERE user_id = ANY($1)', [[owner.id, buyer.id]]);
  await pool.query('DELETE FROM orders WHERE seller_id = $1', [owner.id]);
  for (const u of [owner, buyer]) await deleteUser(u.id);
});

describe('per-customer limits', () => {
  const ana = person('Ana', '+251911223344');

  it(`a ${HOLD_LIMITS.holds + 1}th open booking by the same customer is refused (429 HOLD_LIMIT)`, async () => {
    for (let i = 0; i < HOLD_LIMITS.holds; i += 1) expect((await book(ana, 1)).status).toBe(201);
    const fourth = await book(ana, 1);
    expect(fourth.status).toBe(429);
    expect(fourth.body).toMatchObject({ code: 'HOLD_LIMIT' });
  });

  it('the same phone written another way, with another email, is the same customer', async () => {
    const res = await book({ ...person('Ana2', '0911 22 33 44') }, 1);
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('HOLD_LIMIT');
  });

  it(`one request for more than ${HOLD_LIMITS.places} places is refused`, async () => {
    const res = await book(person('Group', '+251911555000'), HOLD_LIMITS.places + 1);
    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/contact the business/);
  });
});

describe('guests confirm from the emailed link', () => {
  it('an unconfirmed booking frees its seats after 30 minutes and can no longer be confirmed', async () => {
    const bea = person('Bea', '+251911600001');
    const before = await seatsLeft();
    const res = await book(bea, 2);
    expect(res.status).toBe(201);
    expect(res.body.order.unconfirmed_until).toBeTruthy();
    expect(res.body.order_url).not.toMatch(/confirm=/);
    expect(await seatsLeft()).toBe(before - 2);
    const code = await emailedCode(bea.buyer_email);
    expect(code).toBeTruthy();
    await pool.query(`UPDATE orders SET unconfirmed_until = NOW() - INTERVAL '1 minute' WHERE id = $1`, [res.body.order.id]);
    expect(await seatsLeft()).toBe(before);
    const late = await request(app).post(`/api/direct-orders/link/${res.body.access_token}/confirm-contact`).send({ code });
    expect(late.status).toBe(409);
    expect(late.body.code).toBe('HOLD_LAPSED');
  });

  it('only the emailed code confirms; then the business is told', async () => {
    const cal = person('Cal', '+251911600002');
    const res = await book(cal, 1);
    expect(res.status).toBe(201);
    const token = res.body.access_token;
    await wait(100);
    expect(await ownerNotes('New tour booking')).toHaveLength(0); // not told before the guest confirms
    expect((await request(app).post(`/api/direct-orders/link/${token}/confirm-contact`).send({ code: 'x'.repeat(24) })).status).toBe(400);
    await request(app).get(`/api/direct-orders/link/${token}`); // opening the page itself confirms nothing
    expect((await row(res.body.order.id)).unconfirmed_until).not.toBeNull();
    const ok = await request(app).post(`/api/direct-orders/link/${token}/confirm-contact`).send({ code: await emailedCode(cal.buyer_email) });
    expect(ok.status).toBe(200);
    const stored = await row(res.body.order.id);
    expect(stored.unconfirmed_until).toBeNull();
    expect(stored.contact_code_hash).toBeNull();
    let notes = [];
    for (let i = 0; i < 20 && !notes.length; i += 1) { notes = await ownerNotes('New booking'); if (!notes.length) await wait(25); }
    expect(notes).toHaveLength(1);
  });

  it('a signed-in customer is not asked to confirm, and the business is told at once', async () => {
    const res = await book(person('Dan', '+251911600003'), 1, auth(buyer));
    expect(res.status).toBe(201);
    expect(res.body.order.unconfirmed_until).toBeNull();
    let notes = [];
    for (let i = 0; i < 20 && !notes.length; i += 1) { notes = await ownerNotes('New tour booking'); if (!notes.length) await wait(25); }
    expect(notes.length).toBeGreaterThanOrEqual(1);
  });

  it('when the confirmation email cannot be sent, the booking is held without the email check', async () => {
    sendCustomEmail.mockImplementation(async (to) => { if (String(to).startsWith('eve-')) throw new Error('daily quota used'); });
    const res = await book(person('Eve', '+251911600004'), 1);
    expect(res.status).toBe(201);
    let stored = await row(res.body.order.id);
    for (let i = 0; i < 20 && stored.unconfirmed_until; i += 1) { await wait(25); stored = await row(res.body.order.id); }
    expect(stored.unconfirmed_until).toBeNull();
    sendCustomEmail.mockImplementation(async () => undefined);
  });
});
