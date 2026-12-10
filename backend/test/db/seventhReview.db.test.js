'use strict';

/**
 * Seventh review, after Transport, Construction and Agriculture (2026-12-10,
 * note/2026-11-29-category-batches-review.md), real Postgres:
 * - cars, flats and animals for sale are enquiry-only: a plain request for one is refused;
 * - impossible days (2026-12-99) are refused;
 * - a total too large for the column is a 422, not a 500;
 * - the public tracking page hides a phone the owner hid;
 * - two taps at once give an order one tracking number (migrate104).
 */
const request = require('supertest');
const express = require('express');
const crypto = require('crypto');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const migrate104 = require('../../db/migrate104');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  app.use('/api/businesses/:businessId/deliveries', require('../../routes/businessDeliveries'));
  app.use('/api/track', require('../../routes/tracking'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const guest = (n) => ({ buyer_name: `Buyer ${n}`, buyer_phone: '+251911000666', buyer_email: `rev7-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);

let app; let owner; let bizId; let siteId;

beforeAll(async () => {
  await migrate104(pool);
  app = buildApp();
  owner = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','Farm','0911000666')`, [bizId]);
  const sections = [
    { type: 'items', items: [{ name: 'Teff', price: '120 ETB per kg', unit: 'kg' }, { name: 'Fresh milk', price: '85 ETB', unit: 'litre', repeatable: true }] },
    { type: 'vehicles_for_sale', vehicles: [{ name: 'Toyota Vitz 2015', price: '1,450,000 ETB' }] },
    { type: 'properties', units: [{ name: 'Block B 3-bed', price: '6,800,000 ETB' }] },
    { type: 'animals', animals: [{ name: 'Borana ram', price: '18,000 ETB' }] },
  ];
  const { rows } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Site','Agriculture & Farming','published',$3,$4) RETURNING id`,
    [owner.id, bizId, `rev7-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify(sections)],
  );
  siteId = rows[0].id;
});
afterAll(async () => {
  await pool.query('DELETE FROM parcel_trackings WHERE business_id=$1', [bizId]);
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

const ask = (item_title, extra, n) => request(app).post('/api/direct-orders/requests').send({ showroom_id: siteId, item_title, ...guest(n), ...extra });

describe('enquiry-only listings', () => {
  it('a car, a flat or an animal cannot be requested as a priced order', async () => {
    for (const [i, title] of ['Toyota Vitz 2015', 'Block B 3-bed', 'Borana ram'].entries()) {
      const r = await ask(title, { quantity: 1 }, i + 1);
      expect(r.status).not.toBe(201);
    }
  });
});

describe('days and totals', () => {
  it('an impossible day is refused; the first day of a repeat is kept', async () => {
    expect((await ask('Teff', { amount: 2, order_day: '2026-12-99' }, 4)).status).toBe(422);
    const r = await ask('Fresh milk', { amount: 1, order_day: addisDay(1), repeat: { every: 'week', weeks: 2 } }, 5);
    expect(r.status).toBe(201);
    expect(r.body.order.job_details).toMatchObject({ order_day: addisDay(1), deliveries: 2 });
  });

  it('a price that makes the total too large is a 422', async () => {
    const r = await ask('Teff', { amount: 100000 }, 6);
    expect(r.status).toBe(201);
    const priced = await request(app).post(`/api/direct-orders/${r.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 9_000_000 });
    expect(priced.status).toBe(422);
  });
});

describe('parcel tracking', () => {
  it('the public page hides a phone the owner hid', async () => {
    await pool.query(`UPDATE businesses SET business_contact_phone='+251911000777', public_contact_fields=ARRAY['business_contact_email'] WHERE id=$1`, [bizId]);
    const d = await request(app).post(`/api/businesses/${bizId}/deliveries`).set(auth(owner)).send({ label: 'Box' });
    expect(d.status).toBe(201);
    const t = await request(app).get(`/api/track/${d.body.delivery.ref}`);
    expect(t.status).toBe(200);
    expect(t.body.tracking.business.phone).toBeNull();
  });

  it('two taps at once on the same order give it one tracking number', async () => {
    const r = await ask('Teff', { amount: 1 }, 7);
    expect(r.status).toBe(201);
    const o = { id: r.body.order.id };
    const both = await Promise.all([1, 2].map(() => request(app).post(`/api/businesses/${bizId}/deliveries`).set(auth(owner)).send({ order_id: o.id })));
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});
