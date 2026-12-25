'use strict';

/**
 * Hospitality & Tourism audit (note/2026-12-04-hospitality-tourism-audit,
 * migrate109), real Postgres:
 * - F-002 tours: departure dates with seats; booking seats at price × people,
 *   held 48 h; never more than the seats (including in parallel); full dates refused.
 * - F-003 fixed start times: a day tour offers only its set times.
 * - F-004 "Check a date": a venue request with the date, guests and kind of event.
 * - F-005 rentals by day: a vehicle on the rooms calendar, priced per day.
 * The guest booking limiter allows 10 per file: keep under it.
 */
const request = require('supertest');
const express = require('express');
const crypto = require('crypto');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { today, addDays } = require('../../lib/roomAvailability');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId/rooms', require('../../routes/businessRooms'));
  app.use('/api/businesses/:businessId/tours', require('../../routes/businessTours'));
  app.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
// Each n is a different customer: its own phone, as the per-customer hold limit counts by phone (lib/bookingHolds.ts).
const guest = (n) => ({ buyer_name: `Traveller ${n}`, buyer_phone: `+2519110${String(n).padStart(2, '0')}333`, buyer_email: `traveller-${n}-${Date.now()}@example.test` });
const day = (n) => addDays(today(), n);

let app; let owner; let other; let bizId; let tour; let dep;

beforeAll(async () => {
  app = buildApp();
  [owner, other] = await Promise.all([createUser(), createUser()]);
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  for (const u of [owner, other]) await deleteUser(u.id);
});

describe('tours with departure dates (F-002)', () => {
  it('only the owner adds tours and dates; bad input is refused', async () => {
    const body = { name: '4-day Simien trek', days: 4, price_per_person: 18000, included: 'Guide, park fees' };
    expect((await request(app).post(`/api/businesses/${bizId}/tours`).set(auth(other)).send(body)).status).toBe(403);
    expect((await request(app).post(`/api/businesses/${bizId}/tours`).set(auth(owner)).send({ ...body, days: 0 })).status).toBe(422);
    expect((await request(app).post(`/api/businesses/${bizId}/tours`).set(auth(owner)).send({ ...body, price_per_person: 0 })).status).toBe(422);
    const res = await request(app).post(`/api/businesses/${bizId}/tours`).set(auth(owner)).send(body);
    expect(res.status).toBe(201);
    tour = res.body.tour;
    expect(tour).toMatchObject({ days: 4, price_per_person: 18000, departures: [] });

    const url = `/api/businesses/${bizId}/tours/${tour.id}/departures`;
    expect((await request(app).post(url).set(auth(owner)).send({ start_date: day(-1), seats: 10 })).status).toBe(422);
    // Today is too late: travellers book from the day before (review 2026-12-04).
    expect((await request(app).post(url).set(auth(owner)).send({ start_date: day(0), seats: 10 })).status).toBe(422);
    expect((await request(app).post(url).set(auth(owner)).send({ start_date: day(20), seats: 0 })).status).toBe(422);
    const d = await request(app).post(url).set(auth(owner)).send({ start_date: day(20), seats: 5 });
    expect(d.status).toBe(201);
    dep = d.body.departure;
    expect(dep).toMatchObject({ start_date: day(20), seats: 5, booked: 0, seats_left: 5 });
    expect((await request(app).post(url).set(auth(owner)).send({ start_date: day(20), seats: 5 })).status).toBe(409);
  });

  it('visitors see seats left only', async () => {
    const res = await request(app).get(`/api/businesses/${bizId}/tours`);
    expect(res.status).toBe(200);
    expect(res.body.tours[0].departures).toEqual([{ id: dep.id, start_date: day(20), seats_left: 5 }]);
  });

  it('books seats at price × people, held 48 hours', async () => {
    const res = await request(app).post('/api/direct-orders/tour-bookings').send({ ...guest(1), departure_id: dep.id, people: 2 });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ status: 'requested', product_type: 'tour', guest_count: 2, tour_departure_id: dep.id });
    expect(Number(res.body.order.total_price)).toBe(36000);
    const hours = (new Date(res.body.order.payment_expires_at) - Date.now()) / 3600_000;
    expect(hours).toBeGreaterThan(47);
    expect(hours).toBeLessThanOrEqual(48);
  });

  it('never sells more than the seats, even in parallel', async () => {
    const tries = await Promise.all([1, 2].map((n) => request(app).post('/api/direct-orders/tour-bookings').send({ ...guest(10 + n), departure_id: dep.id, people: 2 })));
    expect(tries.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(tries.find((r) => r.status === 409).body).toMatchObject({ code: 'SEATS_UNAVAILABLE', seats_left: 1 });
    const owners = await request(app).get(`/api/businesses/${bizId}/tours`).set(auth(owner));
    expect(owners.body.tours[0].departures[0]).toMatchObject({ booked: 4, seats_left: 1 });
  });

  it('seats cannot drop below those booked; a declined request frees its seats', async () => {
    const url = `/api/businesses/${bizId}/tours/${tour.id}/departures/${dep.id}`;
    expect((await request(app).put(url).set(auth(owner)).send({ seats: 3 })).status).toBe(422);
    await pool.query(`UPDATE orders SET status='cancelled' WHERE tour_departure_id=$1 AND guest_count=2 AND buyer_name='Traveller 1'`, [dep.id]);
    const res = await request(app).get(`/api/businesses/${bizId}/tours`);
    expect(res.body.tours[0].departures[0].seats_left).toBe(3);
  });

  it('an unanswered request closes after its hold, frees the seats and says so (review 2026-12-04)', async () => {
    const { expireStaleDirectOrders } = require('../../routes/directOrders');
    const { rows: [held] } = await pool.query(
      // The guest confirmed it from their email, so the business was told and hears that it closed.
      `UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute', unconfirmed_until = NULL
        WHERE tour_departure_id=$1 AND status='requested' RETURNING id, product_title`, [dep.id]);
    expect(await expireStaleDirectOrders()).toBeGreaterThanOrEqual(1);
    const { rows: [row] } = await pool.query('SELECT status FROM orders WHERE id=$1', [held.id]);
    expect(row.status).toBe('expired');
    let notes = [];
    for (let i = 0; i < 20 && !notes.length; i += 1) { // notifications are sent after the update, without waiting
      ({ rows: notes } = await pool.query('SELECT title, body FROM notifications WHERE user_id=$1 AND title=$2', [owner.id, `Request closed: ${held.product_title}`]));
      if (!notes.length) await new Promise((r) => setTimeout(r, 50));
    }
    expect(notes[0].body).toMatch(/not confirmed within 48 hours, so the seats are free again/);
    const res = await request(app).get(`/api/businesses/${bizId}/tours`);
    expect(res.body.tours[0].departures[0].seats_left).toBe(5);
  });

  it('a departure with bookings is closed, not deleted', async () => {
    const del = await request(app).delete(`/api/businesses/${bizId}/tours/${tour.id}/departures/${dep.id}`).set(auth(owner));
    expect(del.body).toEqual({ deleted: false, hidden: true });
    expect((await request(app).post('/api/direct-orders/tour-bookings').send({ ...guest(20), departure_id: dep.id, people: 1 })).status).toBe(404);
  });
});

describe('rentals by day (F-005)', () => {
  it('a vehicle is listed apart from rooms and booked per day', async () => {
    const v = await request(app).post(`/api/businesses/${bizId}/rooms`).set(auth(owner)).send({ kind: 'vehicle', name: 'Land Cruiser with driver', price_per_night: 6500, max_guests: 7, units: 1 });
    expect(v.status).toBe(201);
    expect(v.body.room.kind).toBe('vehicle');
    expect((await request(app).post(`/api/businesses/${bizId}/rooms`).set(auth(owner)).send({ kind: 'boat', name: 'X', price_per_night: 1, max_guests: 1, units: 1 })).status).toBe(422);
    expect((await request(app).put(`/api/businesses/${bizId}/rooms/${v.body.room.id}`).set(auth(owner)).send({ kind: 'room' })).status).toBe(422);
    const list = await request(app).get(`/api/businesses/${bizId}/rooms`).query({ kind: 'vehicle' });
    expect(list.body.rooms.map((r) => r.id)).toEqual([v.body.room.id]);

    const res = await request(app).post('/api/direct-orders/bookings').send({ ...guest(30), room_type_id: v.body.room.id, check_in: day(5), check_out: day(8), guests: 3, rooms: 1 });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ product_type: 'rental', nights: 3 });
    expect(res.body.order.product_title).toMatch(/3 days$/);
    expect(Number(res.body.order.total_price)).toBe(19500);
    // The same car is not rented twice.
    const again = await request(app).post('/api/direct-orders/bookings').send({ ...guest(31), room_type_id: v.body.room.id, check_in: day(7), check_out: day(9), guests: 1, rooms: 1 });
    expect(again.status).toBe(409);
  });
});

describe('fixed start times (F-003)', () => {
  it('a day tour offers only its set times', async () => {
    const date = new Date(Date.now() + 3 * 3600_000 + 3 * 86400_000).toISOString().slice(0, 10);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    await request(app).put(`/api/businesses/${bizId}/availability`).set(auth(owner)).send({ parallel: 1, rules: [{ weekday, from: '07:00', to: '19:00' }] });
    expect((await request(app).post(`/api/businesses/${bizId}/services`).set(auth(owner)).send({ name: 'X', duration_minutes: 60, start_times: ['9am'] })).status).toBe(422);
    const s = await request(app).post(`/api/businesses/${bizId}/services`).set(auth(owner))
      .send({ name: 'Coffee farm morning', duration_minutes: 180, capacity: 12, price: 1500, start_times: ['14:00', '09:00', '18:00'] });
    expect(s.status).toBe(201);
    expect(s.body.service.start_times).toEqual(['09:00', '14:00', '18:00']);
    const slots = await request(app).get(`/api/businesses/${bizId}/services/${s.body.service.id}/slots`).query({ date, party: 3 });
    expect(slots.status).toBe(200);
    // 18:00 + 3 h runs past closing, so only two starts.
    expect(slots.body.slots.map((x) => x.starts_at)).toEqual([`${date}T06:00:00.000Z`, `${date}T11:00:00.000Z`]);
  });
});

describe('"Check a date" for venues (F-004)', () => {
  let siteId;
  beforeAll(async () => {
    const { rows } = await pool.query(
      `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Gardens','Hospitality & Tourism','published',$3,$4) RETURNING id`,
      [owner.id, bizId, `gardens-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify([{ type: 'hero', title: 'Gardens' }, { type: 'event_request', eventTitle: 'Check a date' }])],
    );
    siteId = rows[0].id;
  });

  it('needs the kind of event; stores the date and guests as a request the owner prices', async () => {
    const body = { ...guest(40), showroom_id: siteId, event_date: day(90), guest_count: 300 };
    expect((await request(app).post('/api/direct-orders/event-request').send(body)).status).toBe(422);
    expect((await request(app).post('/api/direct-orders/event-request').send({ ...body, event_type: 'Rave' })).status).toBe(422);
    const res = await request(app).post('/api/direct-orders/event-request').send({ ...body, event_type: 'Wedding' });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ status: 'requested', product_type: 'event', guest_count: 300 });
    expect(res.body.order.product_title).toMatch(/^Wedding · .* · 300 guests$/);
  });

  it('a site without the section takes no date requests', async () => {
    const { rows } = await pool.query(
      `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Plain','Hospitality & Tourism','published',$3,$4) RETURNING id`,
      [owner.id, bizId, `plain-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify([{ type: 'hero', title: 'Plain' }])],
    );
    expect((await request(app).post('/api/direct-orders/event-request').send({ ...guest(41), showroom_id: rows[0].id, event_date: day(90), guest_count: 10, event_type: 'Birthday' })).status).toBe(404);
  });
});
