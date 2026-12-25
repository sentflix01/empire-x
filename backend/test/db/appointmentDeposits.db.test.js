'use strict';

/**
 * Deposits and paying at the visit, against a real Postgres (Beauty & Personal
 * Care audit F-004; migrate106; flag appointment_deposits). The platform never
 * holds money: a deposit is paid to the business and confirmed by the owner.
 * - No deposit: the booking is confirmed and paid at the visit; the guest can cancel.
 * - A deposit: the time is held a few hours (never past an hour before the
 *   visit); unpaid, the expiry job releases it; confirmed, the booking stays.
 * - Flag off: the full price is awaited, as before.
 */
jest.mock('../../utils/mailer', () => ({ sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const { sendCustomEmail } = require('../../utils/mailer');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}
const { expireStaleDirectOrders } = require('../../routes/directOrders');
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
// Each n is a different customer: its own phone, as the per-customer hold limit counts by phone (lib/bookingHolds.ts).
const guest = (n, extra = {}) => ({ buyer_name: `Client ${n}`, buyer_phone: `+2519110${String(n).padStart(2, '0')}999`, buyer_email: `dep-${n}-${Date.now()}@example.test`, ...extra });

const day = new Date(Date.now() + 3 * 3600_000 + 5 * 86400_000).toISOString().slice(0, 10);
const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
const at = (hhmm) => new Date(`${day}T${hhmm}:00+03:00`).toISOString();

let app; let owner; let salon; let nails; let lashes; let quote;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  ({ businessId: salon } = await createPublicBusiness(owner.id));
  const svc = (body) => request(app).post(`/api/businesses/${salon}/services`).set(auth(owner)).send(body);
  nails = (await svc({ name: 'Gel manicure', duration_minutes: 60, price: 900 })).body.service.id;
  const l = await svc({ name: 'Lash full set', duration_minutes: 60, price: 1800, deposit_amount: 400, deposit_hold_hours: 2 });
  expect(l.status).toBe(201);
  expect(l.body.service).toMatchObject({ deposit_amount: 400, deposit_hold_hours: 2 });
  lashes = l.body.service.id;
  quote = (await svc({ name: 'Bridal trial', duration_minutes: 60 })).body.service.id;
  await request(app).put(`/api/businesses/${salon}/availability`).set(auth(owner)).send({ parallel: 3, rules: [{ weekday, from: '09:00', to: '13:00' }] });
});

afterAll(async () => {
  delete process.env.FF_APPOINTMENT_DEPOSITS;
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

const book = (n, service, startsAt) => request(app).post('/api/direct-orders/appointments').send(guest(n, { service_id: service, starts_at: startsAt }));
const free = async (service) => (await request(app).get(`/api/businesses/${salon}/services/${service}/slots`).query({ date: day })).body.slots.map((s) => s.starts_at);

describe('owner settings', () => {
  it('refuses a deposit above the price or an odd hold', async () => {
    const svc = (body) => request(app).post(`/api/businesses/${salon}/services`).set(auth(owner)).send({ name: 'X', duration_minutes: 30, ...body });
    expect((await svc({ price: 500, deposit_amount: 600 })).status).toBe(422);
    expect((await svc({ price: 500, deposit_amount: 100, deposit_hold_hours: 48 })).status).toBe(422);
    // A deposit above an already saved price is refused by the database check too.
    expect((await request(app).put(`/api/businesses/${salon}/services/${nails}`).set(auth(owner)).send({ deposit_amount: 5000 })).status).toBe(422);
  });
});

describe('booking terms', () => {
  it('no deposit: confirmed, paid at the visit, held until the visit, and the guest can cancel', async () => {
    const res = await book(1, nails, at('09:00'));
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ status: 'confirmed', deposit_amount: null });
    expect(new Date(res.body.order.payment_expires_at).getTime()).toBeGreaterThan(new Date(at('09:00')).getTime());
    const cancel = await request(app).post(`/api/direct-orders/link/${res.body.access_token}/cancel`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.order.status).toBe('cancelled');
  });

  it('a deposit: awaiting payment of the deposit, held for the owner\'s hours only', async () => {
    const before = Date.now();
    const res = await book(2, lashes, at('10:00'));
    expect(res.status).toBe(201);
    expect(res.body.order.status).toBe('awaiting_payment');
    expect(Number(res.body.order.deposit_amount)).toBe(400);
    expect(Number(res.body.order.total_price)).toBe(1800);
    const hold = new Date(res.body.order.payment_expires_at).getTime() - before;
    expect(hold).toBeGreaterThan(1.9 * 3600_000);
    expect(hold).toBeLessThan(2.1 * 3600_000);
    expect(await free(lashes)).not.toContain(at('10:00'));
  });

  it('an unpaid deposit releases the time when the hold ends', async () => {
    const res = await book(3, lashes, at('11:00'));
    // The guest confirmed it from their email, so the business was told and the guest hears that it closed.
    await pool.query(`UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute', unconfirmed_until = NULL WHERE id=$1`, [res.body.order.id]);
    // Already free for visitors once the hold has passed, before the job runs.
    expect(await free(lashes)).toContain(at('11:00'));
    sendCustomEmail.mockClear();
    await expireStaleDirectOrders();
    const { rows: [o] } = await pool.query('SELECT status FROM orders WHERE id=$1', [res.body.order.id]);
    expect(o.status).toBe('expired');
    // The client is told the time was released (not "not marked attended").
    await new Promise((r) => setTimeout(r, 100));
    expect(sendCustomEmail.mock.calls.some(([, subject]) => /^Booking released/.test(subject))).toBe(true);
  });

  it('a booking paid at the visit closes a day after its time when nobody marks it', async () => {
    const res = await book(7, nails, at('11:00'));
    expect(res.body.order.status).toBe('confirmed');
    // Not yet: the hold runs until a day after the visit.
    await expireStaleDirectOrders();
    expect((await pool.query('SELECT status FROM orders WHERE id=$1', [res.body.order.id])).rows[0].status).toBe('confirmed');
    await pool.query(`UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute' WHERE id=$1`, [res.body.order.id]);
    await expireStaleDirectOrders();
    expect((await pool.query('SELECT status FROM orders WHERE id=$1', [res.body.order.id])).rows[0].status).toBe('expired');
  });

  it('a confirmed deposit keeps the booking', async () => {
    const res = await book(4, lashes, at('12:00'));
    const conf = await request(app).post(`/api/direct-orders/${res.body.order.id}/confirm-payment`).set(auth(owner));
    expect(conf.status).toBe(200);
    expect(conf.body.order.status).toBe('paid');
    await pool.query(`UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute' WHERE id=$1`, [res.body.order.id]);
    await expireStaleDirectOrders();
    expect(await free(lashes)).not.toContain(at('12:00'));
  });

  it('price on request is still a request; once priced it is confirmed and held until the visit', async () => {
    const res = await book(5, quote, at('09:00'));
    expect(res.body.order.status).toBe('requested');
    const priced = await request(app).post(`/api/direct-orders/${res.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 2500 });
    expect(priced.status).toBe(200);
    expect(priced.body.order.status).toBe('confirmed');
    expect(Number(priced.body.order.total_price)).toBe(2500);
    // Held until a day after the visit, not 7 days from now.
    expect(new Date(priced.body.order.payment_expires_at).getTime()).toBe(new Date(at('09:00')).getTime() + 24 * 3600_000);
  });

  it('with the flag off, the full price is awaited as before and no deposit is shown', async () => {
    process.env.FF_APPOINTMENT_DEPOSITS = 'false';
    try {
      const res = await book(6, lashes, at('09:00'));
      expect(res.body.order).toMatchObject({ status: 'awaiting_payment', deposit_amount: null });
      const list = await request(app).get(`/api/businesses/${salon}/services`);
      expect(list.body.services.find((s) => s.id === lashes).deposit_amount).toBeNull();
    } finally {
      delete process.env.FF_APPOINTMENT_DEPOSITS;
    }
  });
});
