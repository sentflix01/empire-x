'use strict';

/**
 * Food & Beverage against a real Postgres (audit F-002, F-004, F-005, F-006;
 * migrate107). Builder A.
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

const firstTime = async (showroomId = site.id) => (await request(app).get('/api/direct-orders/menu/times').query({ showroom_id: showroomId })).body.times?.[0];
const order = (body) => request(app).post('/api/direct-orders/menu').send(guest(1, { showroom_id: site.id, ...body }));

describe('menu basket', () => {
  it('offers ready times after the preparation time', async () => {
    const res = await request(app).get('/api/direct-orders/menu/times').query({ showroom_id: site.id });
    expect(res.body.prep_minutes).toBe(20);
    expect(new Date(res.body.times[0]).getTime()).toBeGreaterThanOrEqual(Date.now() + 19 * 60_000);
    expect(res.body.times).toEqual(readyTimes(allWeek, 20).slice(0, res.body.times.length));
  });

  it('prices several dishes from the menu, never from the browser, with a delivery fee', async () => {
    const q = await request(app).post('/api/direct-orders/menu/quote').send({
      showroom_id: site.id, delivery_method: 'delivery', delivery_zone_id: zone.id,
      items: [{ dish: 'Special kitfo', quantity: 2, price: 1 }, { dish: 'shiro', quantity: 1 }, { dish: 'Coffee beans', quantity: 1 }],
    });
    expect(q.status).toBe(200);
    // 2×420 + 180 + 300 (the product's price, not the 999 typed on the menu) = 1320; + 60 delivery.
    expect(q.body).toMatchObject({ subtotal: 1320, delivery_fee: 60, total: 1380 });
  });

  it('places one order with lines and the ready time; the guest pays the business directly', async () => {
    const readyAt = await firstTime();
    const res = await order({ items: [{ dish: 'Special kitfo', quantity: 1 }, { dish: 'Shiro', quantity: 2 }], delivery_method: 'pickup', ready_at: readyAt });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ product_type: 'menu', status: 'awaiting_payment', item_count: 2, delivery_method: 'pickup' });
    expect(Number(res.body.order.total_price)).toBe(780);
    expect(new Date(res.body.order.ready_at).toISOString()).toBe(readyAt);
    const { rows } = await pool.query('SELECT title, quantity, unit_price::float8 AS unit_price FROM order_items WHERE order_id=$1 ORDER BY title', [res.body.order.id]);
    expect(rows).toEqual([{ title: 'Shiro', quantity: 2, unit_price: 180 }, { title: 'Special kitfo', quantity: 1, unit_price: 420 }]);
  });

  it('refuses a dish not on the menu, a "From" price, a missing or closed time, and no delivery choice', async () => {
    const readyAt = await firstTime();
    expect((await order({ items: [{ dish: 'Pizza' }], delivery_method: 'pickup', ready_at: readyAt })).body.code).toBe('NOT_ON_MENU');
    expect((await order({ items: [{ dish: 'Birthday cake' }], delivery_method: 'pickup', ready_at: readyAt })).body.code).toBe('PRICE_ON_REQUEST');
    expect((await order({ items: [{ dish: 'Shiro' }], delivery_method: 'pickup' })).body.code).toBe('READY_TIME_REQUIRED');
    expect((await order({ items: [{ dish: 'Shiro' }], delivery_method: 'pickup', ready_at: '2020-01-01T10:00:00.000Z' })).body.code).toBe('READY_TIME_INVALID');
    expect((await order({ items: [{ dish: 'Shiro' }], ready_at: readyAt })).body.code).toBe('DELIVERY_REQUIRED');
    const closed = await request(app).post('/api/direct-orders/menu').send(guest(2, { showroom_id: closedSite.id, items: [{ dish: 'Shiro' }], delivery_method: 'pickup' }));
    expect(closed.body.code).toBe('CLOSED');
  });

  it('a delivery order needs an address; the owner cannot order from their own menu', async () => {
    const readyAt = await firstTime();
    expect((await order({ items: [{ dish: 'Shiro' }], delivery_method: 'delivery', delivery_zone_id: zone.id, ready_at: readyAt })).status).toBe(422);
    const own = await request(app).post('/api/direct-orders/menu').set(auth(owner)).send(guest(3, { showroom_id: site.id, items: [{ dish: 'Shiro' }], delivery_method: 'pickup', ready_at: readyAt }));
    expect(own.status).toBe(422);
  });

  it('with the flag off, menu orders are refused', async () => {
    process.env.FF_MENU_ORDERING = 'false';
    try { expect((await order({ items: [{ dish: 'Shiro' }] })).status).toBe(503); } finally { delete process.env.FF_MENU_ORDERING; }
  });
});
