'use strict';

/**
 * Construction & Trade audit (note/2026-12-10-construction-trade-audit, migrate102), real Postgres:
 * - F-008 a machine is hired by the day with or without an operator, for at
 *   least its minimum days, delivered to the site only when offered.
 * - F-005 "Ask about this unit" and "Book a site visit" are enquiries with no
 *   price, only for units the site lists; the owner cannot price one.
 * The guest request limiter allows 10 per file: keep under it.
 */
const request = require('supertest');
const express = require('express');
const crypto = require('crypto');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId/rooms', require('../../routes/businessRooms'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const guest = (n) => ({ buyer_name: `Client ${n}`, buyer_phone: '+251911000666', buyer_email: `hire-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);

let app; let owner; let bizId; let machine;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  await pool.query(`UPDATE businesses SET business_main_category = 'Construction & Trade', business_type = 'Equipment Rental' WHERE id = $1`, [bizId]);
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

describe('equipment hire (F-008)', () => {
  it('the owner lists a machine with an operator price, a minimum hire and delivery; cars cannot have them', async () => {
    const add = await request(app).post(`/api/businesses/${bizId}/rooms`).set(auth(owner)).send({
      kind: 'equipment', name: 'Excavator 20 t', price_per_night: 28000, max_guests: 1, units: 1,
      driver_price_per_day: 4000, deposit_amount: 50000, min_days: 3, delivery_offered: true,
    });
    expect(add.status).toBe(201);
    machine = add.body.room;
    expect(machine).toMatchObject({ kind: 'equipment', min_days: 3, delivery_offered: true, driver_price_per_day: 4000 });
    const car = await request(app).post(`/api/businesses/${bizId}/rooms`).set(auth(owner))
      .send({ kind: 'vehicle', name: 'Pickup', price_per_night: 3000, max_guests: 2, units: 1, min_days: 2 });
    expect(car.status).toBe(422);
    expect((await request(app).get(`/api/businesses/${bizId}/rooms?kind=equipment`).set(auth(owner))).body.rooms).toHaveLength(1);
  });

  const hire = (days, extra, n) => request(app).post('/api/direct-orders/bookings')
    .send({ room_type_id: machine.id, check_in: addisDay(5), check_out: addisDay(5 + days), guests: 1, rooms: 1, ...guest(n), ...extra });

  it('refuses less than the minimum and a delivery without a site', async () => {
    const short = await hire(2, { with_operator: true }, 1);
    expect(short.status).toBe(422);
    expect(short.body.error).toMatch(/at least 3 days/);
    expect((await hire(3, { with_operator: true, deliver_to_site: true }, 2)).status).toBe(422);
  });

  it('with an operator adds the operator price; delivery and the deposit are stored', async () => {
    const ok = await hire(3, { with_operator: true, deliver_to_site: true, site_location: 'Ayat site 3' }, 3);
    expect(ok.status).toBe(201);
    expect(Number(ok.body.order.total_price)).toBe((28000 + 4000) * 3);
    expect(ok.body.order.product_title).toMatch(/with operator · 3 days/);
    expect(ok.body.order.job_details).toMatchObject({ with_operator: true, deposit: 50000, deliver_to_site: true, site_location: 'Ayat site 3' });
  });
});

describe('property enquiries (F-005)', () => {
  let siteId;
  beforeAll(async () => {
    const { rows } = await pool.query(
      `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Homes','Construction & Trade','published',$3,$4) RETURNING id`,
      [owner.id, bizId, `homes-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify([
        { type: 'properties', units: [{ name: 'Unit A2', unit_type: 'Apartment', size: '120 m²', price: '9,800,000 ETB' }] }])],
    );
    siteId = rows[0].id;
  });
  const ask = (extra, n) => request(app).post('/api/direct-orders/unit-enquiry').send({ showroom_id: siteId, unit: 'Unit A2', ...guest(n), ...extra });

  it('only for listed units; a visit needs a day ahead and a question needs words', async () => {
    expect((await ask({ unit: 'Penthouse Z', kind: 'question', message: 'Free?' }, 4)).status).toBe(404);
    expect((await ask({ kind: 'visit', preferred_date: addisDay(-1) }, 5)).status).toBe(422);
    expect((await ask({ kind: 'question' }, 6)).status).toBe(422);
  });

  it('a site visit is an enquiry with no price that the owner cannot price', async () => {
    const r = await ask({ kind: 'visit', preferred_date: addisDay(3), message: 'Morning please' }, 7);
    expect(r.status).toBe(201);
    expect(r.body.order).toMatchObject({ product_type: 'enquiry', status: 'requested', product_title: 'Site visit: Unit A2', listed_price_text: '9,800,000 ETB' });
    expect(Number(r.body.order.total_price)).toBe(0);
    expect(r.body.order.job_details).toEqual({ enquiry: 'visit', unit: 'Unit A2' });
    const price = await request(app).post(`/api/direct-orders/${r.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 100 });
    expect(price.status).toBe(409);
    const q = await ask({ kind: 'question', message: 'Is the title deed ready?' }, 8);
    expect(q.status).toBe(201);
    expect(q.body.order.product_title).toBe('Question: Unit A2');
  });
});
