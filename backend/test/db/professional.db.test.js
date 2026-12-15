'use strict';

/**
 * Professional Services audit (note/2026-12-05-professional-services-audit,
 * migrate110), real Postgres:
 * - F-002 quote requests: a guest asks for a quote with a budget range and a
 *   deadline; the owner prices it like any request.
 * - F-005 job applications: only for a listed job, https links only, no price;
 *   declining says "not taken forward"; unanswered ones close after 30 days.
 * - F-003 meeting modes: a consultation offers in person, phone or video and
 *   the client must choose one of them.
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
  app.use('/api/showrooms', require('../../routes/showrooms'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const guest = (n) => ({ buyer_name: `Client ${n}`, buyer_phone: '+251911000444', buyer_email: `client-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);

let app; let owner; let bizId; let siteId; let siteSlug;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','Test','0911000444')`, [bizId]);
  const { rows } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Recruiters','Professional Services','published',$3,$4) RETURNING id`,
    [owner.id, bizId, siteSlug = `talent-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify([
      { type: 'hero', title: 'TalentLink' },
      { type: 'services', services: [{ name: 'Recruitment', price: 'Get Quote' }] },
      { type: 'job_openings', jobs: [{ title: 'Accountant', type: 'Full-time' }] }])],
  );
  siteId = rows[0].id;
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

describe('the public site names its business type (F-003)', () => {
  it('so legal and financial sites can show the confidentiality note', async () => {
    await pool.query(`UPDATE businesses SET business_type='HR & Recruitment' WHERE id=$1`, [bizId]);
    const res = await request(app).get(`/api/showrooms/slug/${siteSlug}?count_view=false`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: siteId, business_type: 'HR & Recruitment' });
  });
});

describe('quote requests (F-002)', () => {
  it('a guest asks with a budget and deadline; the owner prices it', async () => {
    const body = { ...guest(1), showroom_id: siteId, service: 'Recruitment', details: 'Two accountants for a factory in Adama' };
    expect((await request(app).post('/api/direct-orders/quote-request').send({ ...body, details: '' })).status).toBe(422);
    expect((await request(app).post('/api/direct-orders/quote-request').send({ ...body, budget: 'A lot' })).status).toBe(422);
    const res = await request(app).post('/api/direct-orders/quote-request').send({ ...body, budget: '10,000 – 50,000 ETB', needed_by: addisDay(30) });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ status: 'requested', product_type: 'quote', product_title: 'Quote: Recruitment', budget_text: '10,000 – 50,000 ETB', needed_by: addisDay(30) });
    expect(res.body.access_token).toBeTruthy();
    const priced = await request(app).post(`/api/direct-orders/${res.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 30000 });
    expect(priced.status).toBe(200);
    expect(priced.body.order).toMatchObject({ status: 'awaiting_payment' });
    expect(Number(priced.body.order.total_price)).toBe(30000);
  });
});

describe('job applications (F-005)', () => {
  let appId;
  it('only for a listed job, with an https link; no price can be set', async () => {
    const body = { ...guest(2), showroom_id: siteId, job_title: 'accountant', note: 'Five years in manufacturing' };
    expect((await request(app).post('/api/direct-orders/job-application').send({ ...body, job_title: 'Pilot' })).status).toBe(404);
    expect((await request(app).post('/api/direct-orders/job-application').send({ ...body, link: 'http://example.test/me' })).status).toBe(422);
    const res = await request(app).post('/api/direct-orders/job-application').send({ ...body, link: 'https://example.test/me' });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ status: 'requested', product_type: 'application', product_title: 'Application: Accountant' });
    expect(res.body.order.notes).toBe('Five years in manufacturing\nLink: https://example.test/me');
    appId = res.body.order.id;
    expect((await request(app).post(`/api/direct-orders/${appId}/set-price`).set(auth(owner)).send({ unit_price: 100 })).status).toBe(409);
    const days = (new Date(res.body.order.payment_expires_at) - Date.now()) / 86400_000;
    expect(Math.round(days)).toBe(30);
  });

  it('an unanswered application closes and tells the owner', async () => {
    const { expireStaleDirectOrders } = require('../../routes/directOrders');
    await pool.query(`UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute' WHERE id=$1`, [appId]);
    await expireStaleDirectOrders();
    const { rows: [row] } = await pool.query('SELECT status FROM orders WHERE id=$1', [appId]);
    expect(row.status).toBe('expired');
    let notes = [];
    for (let i = 0; i < 20 && !notes.length; i += 1) {
      ({ rows: notes } = await pool.query(`SELECT body FROM notifications WHERE user_id=$1 AND title='Application closed: Application: Accountant'`, [owner.id]));
      if (!notes.length) await new Promise((r) => setTimeout(r, 50));
    }
    expect(notes[0].body).toBe('It got no answer within 30 days.');
  });

  it('declining says the application is not taken forward', async () => {
    const res = await request(app).post('/api/direct-orders/job-application').send({ ...guest(3), showroom_id: siteId, job_title: 'Accountant' });
    expect(res.status).toBe(201);
    const declined = await request(app).post(`/api/direct-orders/${res.body.order.id}/decline-request`).set(auth(owner));
    expect(declined.body.order.status).toBe('cancelled');
  });
});

describe('meeting modes (F-003)', () => {
  it('the client chooses one of the ways the consultation is offered', async () => {
    const date = new Date(Date.now() + 3 * 3600_000 + 3 * 86400_000).toISOString().slice(0, 10);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    await request(app).put(`/api/businesses/${bizId}/availability`).set(auth(owner)).send({ parallel: 1, rules: [{ weekday, from: '09:00', to: '12:00' }] });
    expect((await request(app).post(`/api/businesses/${bizId}/services`).set(auth(owner)).send({ name: 'X', duration_minutes: 45, meeting_modes: ['zoom'] })).status).toBe(422);
    const s = await request(app).post(`/api/businesses/${bizId}/services`).set(auth(owner))
      .send({ name: 'Initial consultation', duration_minutes: 45, price: 1500, meeting_modes: ['video', 'in_person'] });
    expect(s.status).toBe(201);
    expect(s.body.service.meeting_modes).toEqual(['in_person', 'video']);
    const startsAt = new Date(`${date}T09:00:00+03:00`).toISOString();
    const book = (extra) => request(app).post('/api/direct-orders/appointments').send({ ...guest(4), service_id: s.body.service.id, starts_at: startsAt, ...extra });
    expect((await book({})).status).toBe(422);
    expect((await book({ meeting_mode: 'phone' })).status).toBe(422);
    const ok = await book({ meeting_mode: 'video' });
    expect(ok.status).toBe(201);
    expect(ok.body.order).toMatchObject({ product_type: 'appointment', meeting_mode: 'video' });
  });
});
