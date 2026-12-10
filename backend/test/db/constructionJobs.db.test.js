'use strict';

/**
 * Construction & Trade audit (note/2026-12-10-construction-trade-audit, migrate102), real Postgres:
 * - F-006 a home visit at a trade business needs the area and the job; a
 *   cleaning visit also carries the kind of place and the rooms.
 * - F-002 a building quote needs the site; project budget bands reach over
 *   10,000,000 ETB and are refused for other types; a site visit day is checked.
 * - F-007 / F-009 solar and guard quotes carry their own fields.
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
const guest = (n) => ({ buyer_name: `Client ${n}`, buyer_phone: '+251911000999', buyer_email: `client-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
const addisAt = (n, hhmm) => new Date(`${addisDay(n)}T${hhmm}:00+03:00`).toISOString();

let app; const owners = [];
async function business(type) {
  const owner = await createUser();
  owners.push(owner);
  const { businessId } = await createPublicBusiness(owner.id);
  await pool.query(`UPDATE businesses SET business_main_category = 'Construction & Trade', business_type = $2 WHERE id = $1`, [businessId, type]);
  return { owner, businessId };
}
async function site(type) {
  const b = await business(type);
  const { rows } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Site','Construction & Trade','published',$3,'[]') RETURNING id`,
    [b.owner.id, b.businessId, `con-${crypto.randomBytes(4).toString('hex')}`],
  );
  return { ...b, siteId: rows[0].id };
}
async function bookable(type, name) {
  const b = await business(type);
  const week = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, from: '07:00', to: '19:00' }));
  expect((await request(app).put(`/api/businesses/${b.businessId}/availability`).set(auth(b.owner)).send({ rules: week })).status).toBe(200);
  const s = await request(app).post(`/api/businesses/${b.businessId}/services`).set(auth(b.owner)).send({ name, duration_minutes: 60, price: 800 });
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

describe('home visits (F-006)', () => {
  it('a plumber needs to know where and what; the details are stored', async () => {
    const p = await bookable('Plumbing & Electrical', 'Plumbing call-out');
    const visit = (extra, n) => request(app).post('/api/direct-orders/appointments')
      .send({ service_id: p.service.id, starts_at: addisAt(3, '10:00'), ...guest(n), ...extra });
    const r = await visit({ job: 'Leaking pipe' }, 1);
    expect(r.status).toBe(422);
    expect(r.body.error).toMatch(/area/);
    const ok = await visit({ area: 'Bole', landmark: 'behind Edna Mall', job: 'Leaking pipe under the sink', urgent: true }, 2);
    expect(ok.status).toBe(201);
    expect(ok.body.order.job_details).toEqual({ area: 'Bole', landmark: 'behind Edna Mall', job: 'Leaking pipe under the sink', urgent: true });
  });

  it('cleaning also asks the kind of place and the rooms', async () => {
    const c = await bookable('Cleaning Services', 'Deep clean');
    const visit = (extra, n) => request(app).post('/api/direct-orders/appointments')
      .send({ service_id: c.service.id, starts_at: addisAt(4, '09:00'), area: 'CMC', job: 'Move-out clean', ...guest(n), ...extra });
    expect((await visit({ rooms: 80 }, 3)).status).toBe(422);
    const ok = await visit({ place_kind: 'Home', rooms: 4 }, 4);
    expect(ok.status).toBe(201);
    expect(ok.body.order.job_details).toMatchObject({ place_kind: 'Home', rooms: 4 });
  });
});

describe('job quotes (F-002, F-007, F-009)', () => {
  it('a building quote needs the site and takes the project bands with a site visit', async () => {
    const b = await site('Construction Company');
    const base = { showroom_id: b.siteId, service: 'G+2 house', details: 'Three-bedroom villa' };
    expect((await request(app).post('/api/direct-orders/quote-request').send({ ...base, budget: 'Over 10,000,000 ETB', ...guest(5) })).status).toBe(422);
    const ok = await request(app).post('/api/direct-orders/quote-request').send({
      ...base, budget: 'Over 10,000,000 ETB', site_area: 'Ayat', size_m2: 320, floors: 2, plans: 'Drawings and building permit', site_visit_date: addisDay(7), ...guest(6),
    });
    expect(ok.status).toBe(201);
    expect(ok.body.order.budget_text).toBe('Over 10,000,000 ETB');
    expect(ok.body.order.job_details).toEqual({ site_area: 'Ayat', size_m2: 320, floors: 2, plans: 'Drawings and building permit', site_visit_date: addisDay(7) });
  });

  it('project bands are only for building types', async () => {
    const law = await site('Law Firm');
    const r = await request(app).post('/api/direct-orders/quote-request')
      .send({ showroom_id: law.siteId, service: 'Contract', details: 'Review', budget: 'Over 10,000,000 ETB', ...guest(7) });
    expect(r.status).toBe(422);
  });

  it('solar asks what to power; guards ask the site, how many and the shifts', async () => {
    const s = await site('Solar Energy');
    const solar = await request(app).post('/api/direct-orders/quote-request').send({
      showroom_id: s.siteId, service: 'Home solar', details: 'Power cuts every evening', site_area: 'Summit', loads: ['Lights and phones', 'Fridge'], backup_hours: 6, roof: 'Tin roof', ...guest(8),
    });
    expect(solar.status).toBe(201);
    expect(solar.body.order.job_details).toMatchObject({ loads: ['Lights and phones', 'Fridge'], backup_hours: 6, roof: 'Tin roof' });
    const g = await site('Security Services');
    const base = { showroom_id: g.siteId, service: 'Site guards', details: 'Building site', site_area: 'Lebu', site_kind: 'Construction site', guards: 3 };
    expect((await request(app).post('/api/direct-orders/quote-request').send({ ...base, ...guest(9) })).status).toBe(422);
    const ok = await request(app).post('/api/direct-orders/quote-request').send({ ...base, shifts: 'Day and night (24 h)', ...guest(10) });
    expect(ok.status).toBe(201);
    expect(ok.body.order.job_details).toEqual({ site_area: 'Lebu', site_kind: 'Construction site', guards: 3, shifts: 'Day and night (24 h)' });
  });
});
