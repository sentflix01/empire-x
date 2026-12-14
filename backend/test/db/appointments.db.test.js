'use strict';

/**
 * Appointment booking against a real Postgres (Health & Medical audit F-003,
 * F-006; migrate105): services and hours, free slots, guest booking, no double
 * booking under concurrency, parallel bookings and group capacity, closed
 * times, cancel by private link, attended and no-show, and reminders sent once.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const guest = (n, extra = {}) => ({ buyer_name: `Patient ${n}`, buyer_phone: '+251911000777', buyer_email: `patient-${n}-${Date.now()}@example.test`, ...extra });

/** A date 3 days ahead in Addis Ababa time, and its weekday (0 = Sunday). */
const day = new Date(Date.now() + 3 * 3600_000 + 3 * 86400_000).toISOString().slice(0, 10);
const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
const at = (hhmm) => new Date(`${day}T${hhmm}:00+03:00`).toISOString();

let app; let owner; let other; let clinic; let consult; let yoga;

beforeAll(async () => {
  app = buildApp();
  [owner, other] = await Promise.all([createUser(), createUser()]);
  ({ businessId: clinic } = await createPublicBusiness(owner.id));
  const s1 = await request(app).post(`/api/businesses/${clinic}/services`).set(auth(owner)).send({ name: 'General consultation', duration_minutes: 30, price: 800 });
  expect(s1.status).toBe(201);
  consult = s1.body.service.id;
  const s2 = await request(app).post(`/api/businesses/${clinic}/services`).set(auth(owner)).send({ name: 'Yoga class', duration_minutes: 60, price: 300, capacity: 3 });
  yoga = s2.body.service.id;
  const hours = await request(app).put(`/api/businesses/${clinic}/availability`).set(auth(owner))
    .send({ parallel: 1, rules: [{ weekday, from: '09:00', to: '11:00' }] });
  expect(hours.status).toBe(200);
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  for (const u of [owner, other]) await deleteUser(u.id);
});

const slots = (service, party) => request(app).get(`/api/businesses/${clinic}/services/${service}/slots`).query({ date: day, ...(party ? { party } : {}) });
const book = (n, startsAt, extra = {}) => request(app).post('/api/direct-orders/appointments').send(guest(n, { service_id: consult, starts_at: startsAt, ...extra }));

describe('setting up', () => {
  it('only the owner manages services and hours; bad input is refused', async () => {
    expect((await request(app).post(`/api/businesses/${clinic}/services`).set(auth(other)).send({ name: 'X', duration_minutes: 30 })).status).toBe(403);
    expect((await request(app).post(`/api/businesses/${clinic}/services`).set(auth(owner)).send({ name: 'X', duration_minutes: 2 })).status).toBe(422);
    expect((await request(app).put(`/api/businesses/${clinic}/availability`).set(auth(owner)).send({ rules: [{ weekday: 1, from: '12:00', to: '09:00' }] })).status).toBe(422);
    const list = await request(app).get(`/api/businesses/${clinic}/services`);
    expect(list.body.services.map((s) => s.name)).toEqual(['General consultation', 'Yoga class']);
  });

  it('lists free times inside the hours, every 30 minutes for a 30-minute service', async () => {
    const res = await slots(consult);
    expect(res.status).toBe(200);
    expect(res.body.slots.map((s) => s.starts_at)).toEqual([at('09:00'), at('09:30'), at('10:00'), at('10:30')]);
    expect((await request(app).get(`/api/businesses/${clinic}/services/${consult}/slots`).query({ date: '2020-01-01' })).status).toBe(422);
  });
});

describe('booking', () => {
  it('lets a guest book a free time and never twice: two at once get one booking', async () => {
    const [a, b] = await Promise.all([book(1, at('09:00')), book(2, at('09:00'))]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const won = a.status === 201 ? a : b;
    // No deposit asked: booked and paid at the visit (Beauty audit F-004, appointment_deposits on).
    expect(won.body.order).toMatchObject({ product_type: 'appointment', status: 'confirmed', party_size: 1 });
    expect(Number(won.body.order.total_price)).toBe(800);
    expect(won.body.access_token).toBeTruthy();
    // With one chair, the yoga class at 09:00 is taken too.
    expect((await slots(yoga)).body.slots.map((s) => s.starts_at)).not.toContain(at('09:00'));
    expect((await slots(consult)).body.slots.map((s) => s.starts_at)).not.toContain(at('09:00'));
  });

  it('refuses a time that is not a free slot, and booking your own business', async () => {
    expect((await book(3, at('09:10'))).status).toBe(409);
    const own = await request(app).post('/api/direct-orders/appointments').set(auth(owner)).send(guest(4, { service_id: consult, starts_at: at('10:00') }));
    expect(own.status).toBe(422);
  });

  it('a group class takes several people at one time and one chair', async () => {
    await request(app).put(`/api/businesses/${clinic}/availability`).set(auth(owner)).send({ parallel: 2, rules: [{ weekday, from: '09:00', to: '11:00' }] });
    const y1 = await request(app).post('/api/direct-orders/appointments').send(guest(5, { service_id: yoga, starts_at: at('10:00'), party_size: 2 }));
    expect(y1.status).toBe(201);
    expect((await slots(yoga, 1)).body.slots.map((s) => s.starts_at)).toContain(at('10:00'));
    expect((await slots(yoga, 2)).body.slots.map((s) => s.starts_at)).not.toContain(at('10:00'));
    // Second chair: a consultation still fits at 10:00.
    expect((await slots(consult)).body.slots.map((s) => s.starts_at)).toContain(at('10:00'));
  });

  it('closed times remove slots', async () => {
    const block = await request(app).post(`/api/businesses/${clinic}/availability/blocks`).set(auth(owner)).send({ starts_at: at('10:30'), ends_at: at('11:00') });
    expect(block.status).toBe(201);
    expect((await slots(consult)).body.slots.map((s) => s.starts_at)).not.toContain(at('10:30'));
  });

  it('the guest cancels by private link and the time frees up', async () => {
    const res = await book(6, at('09:30'));
    expect(res.status).toBe(201);
    const cancel = await request(app).post(`/api/direct-orders/link/${res.body.access_token}/cancel`);
    expect(cancel.body.order.status).toBe('cancelled');
    expect((await slots(consult)).body.slots.map((s) => s.starts_at)).toContain(at('09:30'));
  });

  it('shows the booking in the owner calendar with no health fields', async () => {
    const cal = await request(app).get(`/api/businesses/${clinic}/appointments`).set(auth(owner)).query({ from: day, to: day });
    expect(cal.status).toBe(200);
    expect(cal.body.appointments.length).toBeGreaterThanOrEqual(2);
    expect(Object.keys(cal.body.appointments[0]).sort()).toEqual(['buyer_name', 'buyer_phone', 'currency', 'deposit_amount', 'ends_at', 'id', 'no_show', 'notes', 'party_size', 'service_name', 'staff_name', 'starts_at', 'status', 'total_price']);
    expect((await request(app).get(`/api/businesses/${clinic}/appointments`).set(auth(other))).status).toBe(403);
  });
});

describe('after the time', () => {
  it('attended completes the booking; no-show cancels it', async () => {
    const res = await book(7, at('10:00'));
    const id = res.body.order.id;
    expect((await request(app).post(`/api/direct-orders/${id}/attended`).set(auth(owner))).status).toBe(409); // not started yet
    await pool.query(`UPDATE orders SET starts_at=NOW() - INTERVAL '1 hour', ends_at=NOW() - INTERVAL '30 minutes' WHERE id=$1`, [id]);
    const done = await request(app).post(`/api/direct-orders/${id}/attended`).set(auth(owner));
    expect(done.body.order.status).toBe('completed');
    const other2 = await book(8, at('09:30'));
    await pool.query(`UPDATE orders SET starts_at=NOW() - INTERVAL '1 hour', ends_at=NOW() - INTERVAL '30 minutes' WHERE id=$1`, [other2.body.order.id]);
    const ns = await request(app).post(`/api/direct-orders/${other2.body.order.id}/no-show`).set(auth(owner));
    expect(ns.body.order).toMatchObject({ status: 'cancelled', no_show: true });
  });

  it('sends one reminder about a day before, never twice', async () => {
    const { sendAppointmentReminders } = require('../../lib/appointmentReminders');
    const free = (await slots(consult)).body.slots[0].starts_at;
    const res = await book(9, free);
    const id = res.body.order.id;
    await pool.query(`UPDATE orders SET starts_at=NOW() + INTERVAL '20 hours', ends_at=NOW() + INTERVAL '21 hours' WHERE id=$1`, [id]);
    expect(await sendAppointmentReminders()).toBeGreaterThanOrEqual(1);
    const { rows: [row] } = await pool.query('SELECT reminder_sent_at FROM orders WHERE id=$1', [id]);
    expect(row.reminder_sent_at).not.toBeNull();
    const again = await sendAppointmentReminders();
    const { rows: [row2] } = await pool.query('SELECT reminder_sent_at FROM orders WHERE id=$1', [id]);
    expect(row2.reminder_sent_at.getTime()).toBe(row.reminder_sent_at.getTime());
    expect(again).toBe(0);
  });
});
