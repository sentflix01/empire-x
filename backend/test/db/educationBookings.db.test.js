'use strict';

/**
 * Education audit (note/2026-12-09-education-audit, migrate100), real Postgres:
 * - F-004 "Apply for a place": a parent applies for a child with consent, only
 *   for a program and start the school lists; no price; declining says "no
 *   place offered".
 * - F-005 lesson bookings say who they are for; a child needs the parent's consent.
 * - Weekly lessons (owner decision 4): the same time for several weeks, all
 *   or nothing, only when the service allows it.
 * The guest request limiter allows 10 per file: keep under it.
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
const guest = (n) => ({ buyer_name: `Parent ${n}`, buyer_phone: '+251911000666', buyer_email: `parent-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
/** A time ('09:30') in Addis Ababa on day n, as an ISO instant. Lessons start every 45 minutes from 08:00. */
const addisAt = (n, hhmm) => new Date(`${addisDay(n)}T${hhmm}:00+03:00`).toISOString();

let app; let owner; let bizId; let siteId; let lesson; let oneOff;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  const { rows } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Little Stars','Education','published',$3,$4) RETURNING id`,
    [owner.id, bizId, `stars-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify([
      { type: 'hero', title: 'Little Stars' },
      { type: 'school_application', programs: 'Nursery (age 3–4), KG 1–2 (age 4–6)', terms: 'September 2027, January 2027' }])],
  );
  siteId = rows[0].id;
  const week = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, from: '08:00', to: '18:00' }));
  expect((await request(app).put(`/api/businesses/${bizId}/availability`).set(auth(owner)).send({ rules: week })).status).toBe(200);
  const s1 = await request(app).post(`/api/businesses/${bizId}/services`).set(auth(owner)).send({ name: 'Piano lesson', duration_minutes: 45, price: 800, weekly_max_weeks: 8 });
  expect(s1.status).toBe(201);
  expect(s1.body.service.weekly_max_weeks).toBe(8);
  lesson = s1.body.service;
  oneOff = (await request(app).post(`/api/businesses/${bizId}/services`).set(auth(owner)).send({ name: 'Placement test', duration_minutes: 30, is_free: true })).body.service;
  expect((await request(app).post(`/api/businesses/${bizId}/services`).set(auth(owner)).send({ name: 'X', duration_minutes: 30, price: 1, weekly_max_weeks: 30 })).status).toBe(422);
  // Up to 12 weeks: bookings open 90 days ahead (sixth review, 9 Dec 2026).
  expect((await request(app).post(`/api/businesses/${bizId}/services`).set(auth(owner)).send({ name: 'X', duration_minutes: 30, price: 1, weekly_max_weeks: 13 })).status).toBe(422);
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

describe('Apply for a place (F-004)', () => {
  const child = { showroom_id: '', program: 'Nursery (age 3–4)', child_first_name: 'Liya', child_birth_date: '', start_term: 'September 2027' };
  beforeAll(() => { child.showroom_id = siteId; child.child_birth_date = `${Number(addisDay(0).slice(0, 4)) - 3}-03-15`; });

  it('needs the parent\'s consent and a program the school lists', async () => {
    expect((await request(app).post('/api/direct-orders/school-application').send({ ...child, ...guest(1) })).status).toBe(422);
    expect((await request(app).post('/api/direct-orders/school-application').send({ ...child, program: 'Grade 12', guardian_consent: true, ...guest(2) })).status).toBe(422);
  });

  it('stores an application with no price that the school answers or declines', async () => {
    const res = await request(app).post('/api/direct-orders/school-application').send({ ...child, guardian_consent: true, ...guest(3) });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ product_type: 'admission', status: 'requested', product_title: 'Application: Nursery (age 3–4)',
      learner_name: 'Liya', learner_birth_date: child.child_birth_date, start_term: 'September 2027', unit_price: null });
    expect(res.body.order.guardian_consent_at).toBeTruthy();
    const priced = await request(app).post(`/api/direct-orders/${res.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 100 });
    expect(priced.status).toBe(409);
    const declined = await request(app).post(`/api/direct-orders/${res.body.order.id}/decline-request`).set(auth(owner));
    expect(declined.body.order.status).toBe('cancelled');
  });
});

describe('lessons for a child, and weekly lessons (F-005, decision 4)', () => {
  it('a booking for a child needs the parent\'s consent', async () => {
    const res = await request(app).post('/api/direct-orders/appointments').send({ service_id: oneOff.id, starts_at: addisAt(3, '09:00'), for_child: true, learner_name: 'Abel', ...guest(4) });
    expect(res.status).toBe(422);
  });

  it('books the same time for three weeks, each its own lesson in one series', async () => {
    const res = await request(app).post('/api/direct-orders/appointments')
      .send({ service_id: lesson.id, starts_at: addisAt(3, '09:30'), weeks: 3, for_child: true, learner_name: 'Abel', learner_age: '7', guardian_consent: true, ...guest(5) });
    expect([res.status, res.body.error]).toEqual([201, undefined]);
    expect(res.body.series).toHaveLength(3);
    const { rows } = await pool.query(
      `SELECT series_id, learner_name, to_char(starts_at AT TIME ZONE 'Africa/Addis_Ababa', 'YYYY-MM-DD HH24:MI') AS at, product_title FROM orders WHERE series_id = $1 ORDER BY starts_at`,
      [res.body.order.series_id]);
    expect(rows.map((r) => r.at)).toEqual([`${addisDay(3)} 09:30`, `${addisDay(10)} 09:30`, `${addisDay(17)} 09:30`]);
    expect(rows.every((r) => r.learner_name === 'Abel')).toBe(true);
    expect(rows[2].product_title).toMatch(/week 3 of 3/);
  });

  it('books nothing when one of the weeks is taken', async () => {
    expect((await request(app).post('/api/direct-orders/appointments').send({ service_id: lesson.id, starts_at: addisAt(11, '14:00'), ...guest(6) })).status).toBe(201);
    const res = await request(app).post('/api/direct-orders/appointments').send({ service_id: lesson.id, starts_at: addisAt(4, '14:00'), weeks: 2, ...guest(7) });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/^Week 2 /);
    const { rows: [n] } = await pool.query(`SELECT COUNT(*)::int AS n FROM orders WHERE appointment_service_id=$1 AND starts_at = $2`, [lesson.id, addisAt(4, '14:00')]);
    expect(n.n).toBe(0);
  });

  it('refuses a series that would run past the 90 days bookings open, saying how many weeks fit', async () => {
    const res = await request(app).post('/api/direct-orders/appointments').send({ service_id: lesson.id, starts_at: addisAt(80, '09:30'), weeks: 3, ...guest(9) });
    expect(res.status).toBe(422);
    expect(res.body.error).toMatch(/choose up to 2 weeks/);
  });

  it('refuses weeks on a service booked one time at a time', async () => {
    const res = await request(app).post('/api/direct-orders/appointments').send({ service_id: oneOff.id, starts_at: addisAt(5, '09:00'), weeks: 2, ...guest(8) });
    expect(res.status).toBe(422);
  });
});
