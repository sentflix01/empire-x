'use strict';

/**
 * Agriculture & Farming audit (note/2026-12-10-agriculture-farming-audit), real Postgres:
 * - F-008 animals for sale: questions and viewings are enquiries with no price;
 * - F-009 "Ask before buying" products take a question;
 * - F-006 a sample or an offer for an export lot, and export quote fields;
 * - F-007, F-010, F-011 a vet's farm visit, a soil test and ploughing by the hectare.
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
const guest = (n) => ({ buyer_name: `Buyer ${n}`, buyer_phone: '+251911000444', buyer_email: `agr-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
const addisAt = (n, hhmm) => new Date(`${addisDay(n)}T${hhmm}:00+03:00`).toISOString();

let app; const owners = [];
async function business(type) {
  const owner = await createUser();
  owners.push(owner);
  const { businessId } = await createPublicBusiness(owner.id);
  await pool.query(`UPDATE businesses SET business_main_category = 'Agriculture & Farming', business_type = $2 WHERE id = $1`, [businessId, type]);
  return { owner, businessId };
}
async function site(type, sections) {
  const b = await business(type);
  const { rows } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Farm','Agriculture & Farming','published',$3,$4) RETURNING id`,
    [b.owner.id, b.businessId, `agr-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify(sections)],
  );
  return { ...b, siteId: rows[0].id };
}
async function bookable(type, name) {
  const b = await business(type);
  const week = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, from: '07:00', to: '19:00' }));
  expect((await request(app).put(`/api/businesses/${b.businessId}/availability`).set(auth(b.owner)).send({ rules: week })).status).toBe(200);
  const s = await request(app).post(`/api/businesses/${b.businessId}/services`).set(auth(b.owner)).send({ name, duration_minutes: 60, price: 1000 });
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

describe('animals for sale and ask-first products (F-008, F-009)', () => {
  it('a viewing of a listed ram is an enquiry with no price; an unlisted one is refused', async () => {
    const s = await site('Goat & Sheep', [
      { type: 'animals', animals: [{ name: 'Borana ram', breed: 'Borana', age: '2 years', sex: 'Male', weight: '40 kg', price: '18,000 ETB' }] },
      { type: 'items', items: [{ name: 'Mineral lick', price: '300 ETB', askFirst: true }] },
    ]);
    const view = await request(app).post('/api/direct-orders/animal-enquiry')
      .send({ showroom_id: s.siteId, animal: 'Borana ram', kind: 'viewing', preferred_date: addisDay(3), ...guest(1) });
    expect(view.status).toBe(201);
    expect(view.body.order).toMatchObject({ product_type: 'enquiry', product_title: 'Viewing: Borana ram', listed_price_text: '18,000 ETB' });
    expect(Number(view.body.order.total_price)).toBe(0);
    const price = await request(app).post(`/api/direct-orders/${view.body.order.id}/set-price`).set(auth(s.owner)).send({ unit_price: 100 });
    expect(price.status).toBe(409);
    expect((await request(app).post('/api/direct-orders/animal-enquiry').send({ showroom_id: s.siteId, animal: 'Boer goat', kind: 'question', message: 'Age?', ...guest(2) })).status).toBe(404);
    const q = await request(app).post('/api/direct-orders/item-enquiry').send({ showroom_id: s.siteId, item: 'Mineral lick', message: 'Is it for goats?', ...guest(3) });
    expect(q.status).toBe(201);
    expect(q.body.order.product_title).toBe('Question: Mineral lick');
  });
});

describe('export lots (F-006)', () => {
  it('a sample of a listed lot needs a destination; stored as a quote with the export fields', async () => {
    const s = await site('Coffee Farm', [{ type: 'items', items: [{ name: 'Guji G1 natural', price: 'Get Quote', exportLot: true }] }]);
    const base = { showroom_id: s.siteId, lot: 'Guji G1 natural', kind: 'sample', amount: 300, unit: 'kg' };
    expect((await request(app).post('/api/direct-orders/lot-request').send({ ...base, ...guest(4) })).status).toBe(422);
    const ok = await request(app).post('/api/direct-orders/lot-request').send({ ...base, destination_country: 'Germany', port: 'Hamburg', incoterm: 'FOB', ...guest(5) });
    expect(ok.status).toBe(201);
    expect(ok.body.order).toMatchObject({ product_type: 'quote', product_title: 'Sample: Guji G1 natural' });
    expect(ok.body.order.job_details).toMatchObject({ lot_request: 'sample', destination_country: 'Germany', incoterm: 'FOB', amount: 300, unit: 'kg' });
    const quote = await request(app).post('/api/direct-orders/quote-request').send({
      showroom_id: s.siteId, service: 'Container', details: 'One container', amount: 320, unit: 'bag (60 kg)', destination_country: 'Japan', incoterm: 'CIF', ...guest(6),
    });
    expect(quote.status).toBe(201);
    expect(quote.body.order.job_details).toMatchObject({ amount: 320, unit: 'bag (60 kg)', destination_country: 'Japan' });
  });
});

describe('farm visits and field work (F-007, F-010, F-011)', () => {
  it('a vet visit needs the animals, the problem and the farm; a soil test the crop', async () => {
    const v = await bookable('Veterinary Services', 'Farm visit');
    const visit = (extra, n) => request(app).post('/api/direct-orders/appointments').send({ service_id: v.service.id, starts_at: addisAt(3, '10:00'), ...guest(n), ...extra });
    expect((await visit({ animal: 'Cattle', problem: 'Calving' }, 7)).status).toBe(422);
    const ok = await visit({ animal: 'Cattle', animals_count: 2, problem: 'Cow not eating', area: 'Bishoftu', landmark: 'near the lake', urgent: true }, 8);
    expect(ok.status).toBe(201);
    expect(ok.body.order.job_details).toEqual({ animal: 'Cattle', animals_count: 2, problem: 'Cow not eating', area: 'Bishoftu', landmark: 'near the lake', urgent: true });
    const soil = await bookable('Soil Testing', 'Soil test');
    const test = await request(app).post('/api/direct-orders/appointments').send({ service_id: soil.service.id, starts_at: addisAt(4, '09:00'), crop: 'Wheat', hectares: 2.5, ...guest(9) });
    expect(test.status).toBe(201);
    expect(test.body.order.job_details).toMatchObject({ crop: 'Wheat', hectares: 2.5 });
  });

  it('ploughing asks the hectares and where the farm is', async () => {
    const s = await site('Farm Machinery', []);
    const r = await request(app).post('/api/direct-orders/quote-request').send({
      showroom_id: s.siteId, service: 'Ploughing', details: 'Before the rains', hectares: 4, crop: 'Teff', area: 'Asella', ...guest(10),
    });
    expect(r.status).toBe(201);
    expect(r.body.order.job_details).toEqual({ hectares: 4, crop: 'Teff', area: 'Asella' });
  });
});
