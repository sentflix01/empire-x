'use strict';

/**
 * Transport & Logistics audit (note/2026-12-09-transport-logistics-audit, migrate101), real Postgres:
 * - F-002 ride bookings at a trip business need pick-up, drop-off and passengers;
 *   a flight number is checked; the details are stored with the booking.
 * - Parallel rides: the business's "at the same time" setting lets two
 *   bookings share a time.
 * - F-006 car-service bookings may carry the vehicle type and plate.
 * - F-003 courier and moving quotes need from and to; a move needs what is moved.
 * The guest request limiter allows 10 per file: this file sends exactly 10.
 */
const request = require('supertest');
const express = require('express');
const crypto = require('crypto');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const guest = (n) => ({ buyer_name: `Rider ${n}`, buyer_phone: '+251911000777', buyer_email: `rider-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
const addisAt = (n, hhmm) => new Date(`${addisDay(n)}T${hhmm}:00+03:00`).toISOString();

let app; const owners = [];
async function business(type) {
  const owner = await createUser();
  owners.push(owner);
  const { businessId } = await createPublicBusiness(owner.id);
  await pool.query(`UPDATE businesses SET business_main_category = 'Transport & Logistics', business_type = $2 WHERE id = $1`, [businessId, type]);
  return { owner, businessId };
}
async function site(owner, businessId, sections) {
  const { rows } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Site','Transport & Logistics','published',$3,$4) RETURNING id`,
    [owner.id, businessId, `trn-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify(sections)],
  );
  return rows[0].id;
}
async function bookable(type, name) {
  const b = await business(type);
  const week = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, from: '06:00', to: '22:00' }));
  expect((await request(app).put(`/api/businesses/${b.businessId}/availability`).set(auth(b.owner)).send({ rules: week })).status).toBe(200);
  const s = await request(app).post(`/api/businesses/${b.businessId}/services`).set(auth(b.owner)).send({ name, duration_minutes: 60, price: 1200 });
  expect(s.status).toBe(201);
  return { ...b, service: s.body.service };
}

beforeAll(() => { app = buildApp(); });
afterAll(async () => {
  for (const o of owners) {
    await pool.query('DELETE FROM orders WHERE seller_id=$1', [o.id]);
    await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [o.id]);
    await deleteUser(o.id);
  }
});

describe('ride bookings (F-002)', () => {
  let shuttle;
  beforeAll(async () => {
    shuttle = await bookable('Airport Shuttle', 'Airport transfer');
    // Two vehicles: two rides can start at the same time.
    await pool.query('UPDATE businesses SET appointment_parallel = 2 WHERE id = $1', [shuttle.businessId]);
  });
  const ride = (extra, n) => request(app).post('/api/direct-orders/appointments')
    .send({ service_id: shuttle.service.id, starts_at: addisAt(3, '09:00'), ...guest(n), ...extra });

  it('needs where from, where to and passengers; a flight number is checked', async () => {
    const r = await ride({ dropoff: 'Kazanchis', passengers: 2 }, 1);
    expect(r.status).toBe(422);
    expect(r.body.error).toMatch(/pick you up/);
    expect((await ride({ pickup: 'Bole airport', dropoff: 'Kazanchis', passengers: 2, flight: 'not a flight' }, 2)).status).toBe(422);
  });

  it('stores the trip with the booking, and a second vehicle takes the same time', async () => {
    const a = await ride({ pickup: ' Bole airport, terminal 2 ', dropoff: 'Kazanchis', passengers: 2, bags: 3, flight: 'et302' }, 3);
    expect(a.status).toBe(201);
    expect(a.body.order.transport_details).toEqual({ pickup: 'Bole airport, terminal 2', dropoff: 'Kazanchis', passengers: 2, bags: 3, flight: 'ET302' });
    const b = await ride({ pickup: 'Sarbet', dropoff: 'Bole airport', passengers: 1 }, 4);
    expect(b.status).toBe(201);
    expect(b.body.order.transport_details.bags).toBe(0);
    // Both vehicles are out: a third ride at that time is refused.
    expect((await ride({ pickup: 'Piassa', dropoff: 'Bole airport', passengers: 1 }, 10)).status).toBe(409);
  });
});

describe('car-service bookings (F-006)', () => {
  it('may carry the vehicle type and plate; a type outside the list is refused', async () => {
    const wash = await bookable('Car Wash', 'Full wash');
    const at = addisAt(4, '10:00');
    expect((await request(app).post('/api/direct-orders/appointments').send({ service_id: wash.service.id, starts_at: at, vehicle_type: 'Spaceship', ...guest(5) })).status).toBe(422);
    const ok = await request(app).post('/api/direct-orders/appointments').send({ service_id: wash.service.id, starts_at: at, vehicle_type: 'SUV or pick-up', plate: 'aa 3-b12345', ...guest(6) });
    expect(ok.status).toBe(201);
    expect(ok.body.order.transport_details).toEqual({ vehicle_type: 'SUV or pick-up', plate: 'AA 3-B12345' });
  });
});

describe('courier and moving quotes (F-003)', () => {
  it('a courier quote needs from and to, and keeps the weight', async () => {
    const c = await business('Courier Service');
    const siteId = await site(c.owner, c.businessId, [{ type: 'quote_request', quoteServices: 'Parcel to the regions' }]);
    const base = { showroom_id: siteId, service: 'Parcel to the regions', details: 'Two boxes' };
    expect((await request(app).post('/api/direct-orders/quote-request').send({ ...base, to_place: 'Hawassa', ...guest(7) })).status).toBe(422);
    const ok = await request(app).post('/api/direct-orders/quote-request').send({ ...base, from_place: 'Bole', to_place: 'Hawassa', weight_kg: '12.25', size: '2 boxes, 40 cm', ...guest(8) });
    expect(ok.status).toBe(201);
    expect(ok.body.order.transport_details).toEqual({ from_place: 'Bole', to_place: 'Hawassa', weight_kg: 12.3, size: '2 boxes, 40 cm' });
  });

  it('a moving quote keeps home size, floors and lifts', async () => {
    const m = await business('Moving Service');
    const siteId = await site(m.owner, m.businessId, [{ type: 'quote_request', quoteServices: 'House move' }]);
    const ok = await request(app).post('/api/direct-orders/quote-request').send({
      showroom_id: siteId, service: 'House move', details: 'Fridge and beds', from_place: 'Bole', to_place: 'CMC',
      home_size: '2 rooms', floor_from: 3, floor_to: 0, lift_from: false, lift_to: true, ...guest(9) });
    expect(ok.status).toBe(201);
    expect(ok.body.order.transport_details).toEqual({ from_place: 'Bole', to_place: 'CMC', home_size: '2 rooms', floor_from: 3, floor_to: 0, lift_from: false, lift_to: true });
  });
});
