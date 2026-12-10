'use strict';

/**
 * Agriculture & Farming audit (note/2026-12-10-agriculture-farming-audit, migrate103), real Postgres:
 * - F-002 an item sold by the kg takes 2.5 kg and stores the amount and unit;
 * - F-003 a minimum order is applied; F-004 sold out and pre-orders;
 * - F-005 every day for two weeks: the owner prices one delivery, the total counts all;
 * - F-006, F-009 export lots and "Ask before buying" items are not requested with Buy.
 * The guest request limiter allows 10 per file: keep under it.
 */
const request = require('supertest');
const express = require('express');
const crypto = require('crypto');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const guest = (n) => ({ buyer_name: `Farmer ${n}`, buyer_phone: '+251911000555', buyer_email: `farm-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);

let app; let owner; let siteId;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  const { businessId } = await createPublicBusiness(owner.id);
  await pool.query(`UPDATE businesses SET business_main_category = 'Agriculture & Farming', business_type = 'Vegetable Farm' WHERE id = $1`, [businessId]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','Farm','0911000555')`, [businessId]);
  const items = [
    { name: 'Tomatoes', price: '45 ETB per kg', unit: 'kg' },
    { name: 'Day-old chicks', price: '95 ETB', unit: 'piece', minOrder: 50, availability: 'preorder', availableFrom: addisDay(20) },
    { name: 'Avocados', price: '60 ETB per kg', unit: 'kg', availability: 'soldout' },
    { name: 'Insecticide 1 L', price: '1,250 ETB', askFirst: true, registrationNo: 'PRS/0000' },
    { name: 'Yirgacheffe G1 washed', price: 'Get Quote', exportLot: true, grade: 'Grade 1', process: 'Washed' },
    { name: 'Fresh milk', price: '85 ETB per litre', unit: 'litre', repeatable: true },
  ];
  const { rows } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Farm','Agriculture & Farming','published',$3,$4) RETURNING id`,
    [owner.id, businessId, `agr-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify([{ type: 'items', items }])],
  );
  siteId = rows[0].id;
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

const ask = (item_title, extra, n) => request(app).post('/api/direct-orders/requests').send({ showroom_id: siteId, item_title, ...guest(n), ...extra });

describe('selling by weight (F-002, F-003, F-004)', () => {
  it('2.5 kg of tomatoes is stored with its unit; 3 decimals are refused', async () => {
    const ok = await ask('Tomatoes', { amount: 2.5, order_method: 'pickup', order_day: addisDay(2) }, 1);
    expect(ok.status).toBe(201);
    expect(ok.body.order).toMatchObject({ amount: 2.5, unit: 'kg', quantity: 3 });
    expect(ok.body.order.job_details).toMatchObject({ amount: 2.5, unit: 'kg', order_method: 'pickup', order_day: addisDay(2) });
    expect((await ask('Tomatoes', { amount: 2.555 }, 2)).status).toBe(422);
  });

  it('a pre-order below the minimum is refused; at the minimum it is stored for its date', async () => {
    const low = await ask('Day-old chicks', { amount: 5 }, 3);
    expect(low.status).toBe(422);
    expect(low.body.error).toMatch(/minimum order is 50 pieces/);
    const ok = await ask('Day-old chicks', { amount: 50, order_day: addisDay(21) }, 4);
    expect(ok.status).toBe(201);
    expect(ok.body.order.job_details).toMatchObject({ preorder_from: addisDay(20), order_day: addisDay(21) });
  });

  it('sold out, ask-first and export lots cannot be requested with Buy', async () => {
    expect((await ask('Avocados', { amount: 1 }, 5)).body.code).toBe('SOLD_OUT');
    expect((await ask('Insecticide 1 L', { quantity: 1 }, 6)).body.code).toBe('ASK_FIRST');
    expect((await ask('Yirgacheffe G1 washed', { quantity: 1 }, 7)).body.code).toBe('EXPORT_LOT');
  });
});

describe('repeat orders (F-005)', () => {
  it('2 litres every day for 2 weeks: the owner prices one litre and the total counts 14 deliveries', async () => {
    const r = await ask('Fresh milk', { amount: 2, order_method: 'delivery', order_day: addisDay(1), repeat: { every: 'day', weeks: 2 } }, 8);
    expect(r.status).toBe(201);
    expect(r.body.order).toMatchObject({ amount: 2, unit: 'litre', deliveries: 14 });
    const priced = await request(app).post(`/api/direct-orders/${r.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 85 });
    expect(priced.status).toBe(200);
    expect(Number(priced.body.order.total_price)).toBe(85 * 2 * 14);
    expect((await ask('Tomatoes', { amount: 1, order_day: addisDay(1), repeat: { every: 'week', weeks: 2 } }, 9)).status).toBe(422);
  });
});
