'use strict';

/**
 * Food & Beverage against a real Postgres (audit F-005, F-006; migrate107),
 * builder A: table reservations and catering requests. Split from
 * menuOrders.db.test.js so each file stays under the guest rate limit.
 * - A basket of dishes from a published menu becomes one order with lines,
 *   priced by the server from the menu (never the browser), with pickup or a
 *   delivery area and a ready time inside the opening hours.
 * - A table booking is free and confirmed, for a party.
 * - A catering request carries the event date and guests and is priced by the owner.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { readyTimes } = require('../../lib/menuOrders');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const guest = (n, extra = {}) => ({ buyer_name: `Diner ${n}`, buyer_phone: '+251911000666', buyer_email: `diner-${n}-${Date.now()}@example.test`, ...extra });
const allWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => ({ day, open: true, from: '00:00', to: '23:45' }));

let app; let owner; let other; let biz; let site; let closedSite; let product; let zone;

beforeAll(async () => {
  app = buildApp();
  [owner, other] = await Promise.all([createUser(), createUser()]);
  ({ businessId: biz } = await createPublicBusiness(owner.id));
  await pool.query('UPDATE businesses SET order_prep_minutes=20 WHERE id=$1', [biz]);
  const { rows: [p] } = await pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, status, stock) VALUES ($1,$2,'Coffee beans 500 g',300,'ETB','active',50) RETURNING id`, [owner.id, biz]);
  product = p.id;
  ({ rows: [zone] } = await pool.query(`INSERT INTO business_delivery_zones (business_id, name, fee, sort_order) VALUES ($1,'Piassa',60,0) RETURNING id`, [biz]));
  const sections = [
    { type: 'hero', title: 'Habesha Kitchen' },
    { type: 'menu', menuTitle: 'Menu', dishes: [
      { category: 'Mains', name: 'Special kitfo', price: '420 ETB' },
      { category: 'Fasting', name: 'Shiro', price: '180 ETB', tags: ['Fasting (vegan)'] },
      { category: 'Cakes', name: 'Birthday cake', price: 'From 1,200 ETB' },
      { category: 'Shop', name: 'Coffee beans', price: '999 ETB', product_id: product },
    ] },
    { type: 'hours', openingHours: allWeek },
    { type: 'catering', cateringTitle: 'Ask for a quote' },
  ];
  ({ rows: [site] } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Habesha','Food & Beverage','published',$3,$4) RETURNING id`,
    [owner.id, biz, `habesha-${Date.now()}`, JSON.stringify(sections)]));
  const closed = sections.map((s) => (s.type === 'hours' ? { type: 'hours', openingHours: allWeek.map((d) => ({ ...d, open: false })) } : s));
  ({ rows: [closedSite] } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Closed','Food & Beverage','published',$3,$4) RETURNING id`,
    [owner.id, biz, `closed-${Date.now()}`, JSON.stringify(closed)]));
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  for (const u of [owner, other]) await deleteUser(u.id);
});

describe('table reservations', () => {
  it('a free booking for a party is confirmed with nothing to pay', async () => {
    const svc = await request(app).post(`/api/businesses/${biz}/services`).set(auth(owner)).send({ name: 'Table reservation', duration_minutes: 90, capacity: 20, is_free: true, price: 100 });
    expect(svc.status).toBe(201);
    expect(svc.body.service).toMatchObject({ is_free: true, price: null, capacity: 20 });
    const day = new Date(Date.now() + 3 * 3600_000 + 2 * 86400_000).toISOString().slice(0, 10);
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    await request(app).put(`/api/businesses/${biz}/availability`).set(auth(owner)).send({ parallel: 10, rules: [{ weekday, from: '18:00', to: '22:00' }] });
    const at = new Date(`${day}T19:00:00+03:00`).toISOString();
    const res = await request(app).post('/api/direct-orders/appointments').send(guest(4, { service_id: svc.body.service.id, starts_at: at, party_size: 4 }));
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ status: 'confirmed', party_size: 4 });
    expect(Number(res.body.order.total_price)).toBe(0);
    // 20 seats: 16 left at 19:00, so a party of 18 cannot book then.
    const big = await request(app).get(`/api/businesses/${biz}/services/${svc.body.service.id}/slots`).query({ date: day, party: 18 });
    expect(big.body.slots.map((s) => s.starts_at)).not.toContain(at);
  });
});

describe('catering requests', () => {
  it('sends a request with the date and guests; the owner prices it', async () => {
    const date = new Date(Date.now() + 3 * 3600_000 + 30 * 86400_000).toISOString().slice(0, 10);
    const res = await request(app).post('/api/direct-orders/catering').send(guest(5, { showroom_id: site.id, event_date: date, guest_count: 120, details: 'Wedding buffet' }));
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ product_type: 'catering', status: 'requested', guest_count: 120 });
    expect(res.body.order.product_title).toMatch(/ · 120 guests$/);
    // One guest reads "1 guest" (300-type run, owner check).
    const one = await request(app).post('/api/direct-orders/catering').send(guest(7, { showroom_id: site.id, event_date: date, guest_count: 1, details: 'Tasting' }));
    expect(one.status).toBe(201);
    expect(one.body.order.product_title).toMatch(/ · 1 guest$/);
    // Pricing a request needs a payment account, so the guest knows how to pay.
    await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','Habesha','0911000666')`, [biz]);
    const priced = await request(app).post(`/api/direct-orders/${res.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 48000 });
    expect(priced.status).toBe(200);
    expect(priced.body.order.status).toBe('awaiting_payment');
  });

  it('refuses a past date, no guests, or a site without a catering section', async () => {
    const ok = new Date(Date.now() + 3 * 3600_000 + 60 * 86400_000).toISOString().slice(0, 10);
    const send = (b) => request(app).post('/api/direct-orders/catering').send(guest(6, { showroom_id: site.id, event_date: ok, guest_count: 50, details: 'Lunch', ...b }));
    expect((await send({ event_date: '2020-01-01' })).status).toBe(422);
    expect((await send({ guest_count: 0 })).status).toBe(422);
    const { rows: [noCatering] } = await pool.query(
      `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Plain','Food & Beverage','published',$3,'[]') RETURNING id`,
      [owner.id, biz, `plain-${Date.now()}`]);
    expect((await send({ showroom_id: noCatering.id })).status).toBe(404);
  });
});

describe('menu orders with catalogue products (review 2026-11-29)', () => {
  const { expireStaleDirectOrders } = require('../../routes/directOrders');
  const times = async () => (await request(app).get('/api/direct-orders/menu/times').query({ showroom_id: site.id })).body.times;

  it('a dish sold as a product holds its stock, refuses more than is left, and gives it back when the order closes', async () => {
    await pool.query('UPDATE products SET stock=2 WHERE id=$1', [product]);
    const [readyAt] = await times();
    const res = await request(app).post('/api/direct-orders/menu').send(guest(7, { showroom_id: site.id, items: [{ dish: 'Coffee beans', quantity: 2 }], delivery_method: 'pickup', ready_at: readyAt }));
    expect(res.status).toBe(201);
    expect((await pool.query('SELECT stock FROM products WHERE id=$1', [product])).rows[0].stock).toBe(0);
    const again = await request(app).post('/api/direct-orders/menu').send(guest(8, { showroom_id: site.id, items: [{ dish: 'Coffee beans', quantity: 1 }], delivery_method: 'pickup', ready_at: readyAt }));
    expect(again.status).toBe(422);
    // Not marked paid a few hours after its ready time: closed, and the stock comes back.
    await pool.query(`UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute' WHERE id=$1`, [res.body.order.id]);
    await expireStaleDirectOrders();
    expect((await pool.query('SELECT status FROM orders WHERE id=$1', [res.body.order.id])).rows[0].status).toBe('expired');
    expect((await pool.query('SELECT stock FROM products WHERE id=$1', [product])).rows[0].stock).toBe(2);
  });
});
