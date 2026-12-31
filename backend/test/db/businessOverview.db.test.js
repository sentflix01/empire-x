'use strict';

/**
 * My business (DECISIONS 2026-12-23), real Postgres: GET /api/businesses/mine/overview
 * counts what waits for the owner, per business, and each count opens exactly
 * those orders (GET /api/orders?todo=…) or products (GET /api/products/mine?stock=out).
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

let app; let seller; let other; let shopper; let shop; let salon; let theirs;
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const overview = async (u) => (await request(app).get('/api/businesses/mine/overview').set(auth(u)).expect(200)).body;
const orders = (u, query) => request(app).get('/api/orders').query({ seller_id: u.id, limit: 100, ...query }).set(auth(u));

/** Adds an order of `seller`; startsIn and holdFor are hours from now. */
async function order({ sellerId = seller.id, businessId = null, productId = null, status, type = 'product', startsIn = null, holdFor = null }) {
  const { rows: [r] } = await pool.query(
    `INSERT INTO orders (buyer_id, seller_id, business_id, product_id, product_title, product_type, quantity, total_price, currency, status, starts_at, payment_expires_at)
     VALUES ($1,$2,$3,$4,'Item',$5,1,10,'ETB',$6, NOW() + make_interval(hours => $7), NOW() + make_interval(hours => $8)) RETURNING id`,
    [shopper.id, sellerId, businessId, productId, type, status, startsIn, holdFor],
  );
  return r.id;
}

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/businesses', require('../../routes/businesses'));
  app.use('/api/orders', require('../../routes/orders'));
  app.use('/api/products', require('../../routes/products'));
  app.use('/api/auth', require('../../routes/auth'));
  seller = await createUser(); other = await createUser(); shopper = await createUser();
  shop = await createPublicBusiness(seller.id);
  salon = await createPublicBusiness(seller.id);
  theirs = await createPublicBusiness(other.id);

  await order({ businessId: shop.businessId, status: 'payment_reported' });
  await order({ productId: shop.productId, status: 'payment_reported' }); // an old order: its product says which business
  await order({ businessId: shop.businessId, status: 'requested' });
  for (const status of ['paid', 'confirmed', 'processing']) await order({ businessId: shop.businessId, status });
  // Nothing to do for these.
  for (const status of ['pending', 'awaiting_payment', 'shipped', 'delivered', 'completed', 'cancelled', 'expired', 'refunded']) await order({ businessId: shop.businessId, status });
  for (const type of ['gift', 'enrolment', 'admission']) await order({ businessId: shop.businessId, status: 'paid', type });
  // Bookings: to come, to come with a running hold; not past, not with a hold that ran out.
  await order({ businessId: salon.businessId, status: 'confirmed', type: 'appointment', startsIn: 24 });
  await order({ businessId: salon.businessId, status: 'awaiting_payment', type: 'appointment', startsIn: 24, holdFor: 2 });
  await order({ businessId: salon.businessId, status: 'paid', type: 'appointment', startsIn: -24 });
  await order({ businessId: salon.businessId, status: 'awaiting_payment', type: 'appointment', startsIn: 24, holdFor: -2 });
  await order({ status: 'paid' }); // no business
  await order({ sellerId: other.id, businessId: theirs.businessId, status: 'payment_reported' });
});

it('says which businesses have no place on the map', async () => {
  const on = async () => Object.fromEntries((await overview(seller)).businesses.map((b) => [b.id, b.on_map]));
  expect(await on()).toEqual({ [shop.businessId]: false, [salon.businessId]: false });
  await pool.query('UPDATE businesses SET latitude = 9.01, longitude = 38.75 WHERE id = $1', [salon.businessId]);
  expect(await on()).toEqual({ [shop.businessId]: false, [salon.businessId]: true });
});

afterAll(async () => {
  const ids = [seller.id, other.id, shopper.id];
  await pool.query('DELETE FROM orders WHERE seller_id = ANY($1::uuid[])', [ids]);
  for (const id of ids) await deleteUser(id);
});

const of = (body, b) => body.businesses.find((x) => x.id === b.businessId);

test('counts what waits, per business, and only for the owner', async () => {
  const body = await overview(seller);
  expect(body.businesses.map((b) => b.id).sort()).toEqual([shop.businessId, salon.businessId].sort());
  expect(of(body, shop).todo).toEqual({ payments: 2, requests: 1, to_complete: 3, bookings: 0 });
  expect(of(body, salon).todo).toEqual({ payments: 0, requests: 0, to_complete: 0, bookings: 2 });
  expect(body.other_orders).toEqual({ payments: 0, requests: 0, to_complete: 1, bookings: 0 });
  expect(await overview(shopper)).toMatchObject({ businesses: [], other_orders: { payments: 0 } });
  await request(app).get('/api/businesses/mine/overview').expect(401);
});

test('the number on the My business button equals the counts of the page, without bookings', async () => {
  const waiting = async (u) => (await request(app).get('/api/businesses/mine/waiting-count').set(auth(u)).expect(200)).body;
  const body = await overview(seller);
  const urgent = [...body.businesses.map((b) => b.todo), body.other_orders].reduce((n, t) => n + t.payments + t.requests + t.to_complete, 0);
  expect(urgent).toBe(7);
  expect(await waiting(seller)).toEqual({ count: 7 });
  expect(await waiting(other)).toEqual({ count: 1 });
  expect(await waiting(shopper)).toEqual({ count: 0 });
  await request(app).get('/api/businesses/mine/waiting-count').expect(401);
});

test('every count opens exactly the orders it counted', async () => {
  const body = await overview(seller);
  for (const b of [shop, salon]) {
    for (const [todo, count] of Object.entries(of(body, b).todo)) {
      const res = await orders(seller, { todo, business_id: b.businessId }).expect(200);
      expect([todo, res.body.orders.length]).toEqual([todo, count]);
    }
  }
});

test('todo=waiting lists exactly the orders the My business number counts', async () => {
  const { body } = await request(app).get('/api/businesses/mine/waiting-count').set(auth(seller)).expect(200);
  const res = await orders(seller, { todo: 'waiting' }).expect(200);
  expect(body.count).toBeGreaterThan(0);
  expect(res.body.orders).toHaveLength(body.count);
  expect((await orders(seller, { todo: 'waiting', business_id: theirs.businessId })).body.orders).toEqual([]);
});

test('the filters never reach another seller, and refuse wrong values', async () => {
  // Asking with someone else's seller or business id gives none of their orders.
  const res = await request(app).get('/api/orders').query({ seller_id: other.id, todo: 'payments', business_id: theirs.businessId }).set(auth(seller)).expect(200);
  expect(res.body.orders).toEqual([]);
  expect((await orders(seller, { business_id: theirs.businessId })).body.orders).toEqual([]);
  await orders(seller, { todo: 'everything' }).expect(422);
  await orders(seller, { todo: ['payments', 'requests'] }).expect(422);
  await orders(seller, { business_id: 'x' }).expect(422);
});

test('says whether customers can see the website', async () => {
  const state = async () => { const b = of(await overview(seller), salon); return [b.website_state, b.plan.active]; };
  expect(of(await overview(seller), salon).live).toBe(true);
  expect(await state()).toEqual(['live', true]);
  await pool.query("UPDATE businesses SET visibility = 'private' WHERE id = $1", [salon.businessId]);
  expect(await state()).toEqual(['members_only', true]);
  await pool.query("UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '2 hours' WHERE business_id = $1", [salon.businessId]);
  expect(await state()).toEqual(['members_only', false]); // the day of grace
  await pool.query("UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '2 days' WHERE business_id = $1", [salon.businessId]);
  expect(await state()).toEqual(['hidden', false]);
  expect(of(await overview(seller), salon).live).toBe(false);
  // The Free level keeps one small website online without a paid period.
  await pool.query("UPDATE business_subscriptions SET tier = 'freemium', free_site_since = NOW() WHERE business_id = $1", [salon.businessId]);
  expect(await state()).toEqual(['members_only', false]);
  await pool.query("UPDATE businesses SET visibility = 'public' WHERE id = $1", [salon.businessId]);
  expect(await state()).toEqual(['live', false]);
  await pool.query("UPDATE showrooms SET status = 'draft' WHERE id = $1", [salon.siteId]);
  expect(await state()).toEqual(['draft', false]);
  // A draft with no link to its business is found by its name.
  await pool.query("UPDATE showrooms SET business_id = NULL, title = (SELECT ' ' || UPPER(business_name) FROM businesses WHERE id = $2) WHERE id = $1", [salon.siteId, salon.businessId]);
  expect(await state()).toEqual(['draft', false]);
  // Taken down by moderation: never "no website yet", which would offer to make a new one.
  await pool.query("UPDATE showrooms SET status = 'archived', removed_at = NOW(), status_before_removal = 'draft' WHERE id = $1", [salon.siteId]);
  expect(await state()).toEqual(['taken_down', false]);
  await pool.query('DELETE FROM showrooms WHERE id = $1', [salon.siteId]);
  expect(await state()).toEqual(['no_website', false]);
});

test('names the kinds of section on the website', async () => {
  await pool.query('UPDATE showrooms SET sections = $2 WHERE id = $1', [shop.siteId, JSON.stringify([{ type: 'hero' }, { type: 'rooms' }, { type: 'rooms' }, null])]);
  expect(of(await overview(seller), shop).website.section_types).toEqual(['hero', 'rooms']);
  await pool.query("UPDATE showrooms SET sections = 'not json' WHERE id = $1", [shop.siteId]);
  expect(of(await overview(seller), shop).website.section_types).toEqual([]);
});

test('products: the number equals the whole product list', async () => {
  const { body } = await request(app).get('/api/products/mine').set(auth(seller)).expect(200);
  expect(body.products.length).toBeGreaterThan(0);
  expect((await overview(seller)).products).toBe(body.products.length);
  expect((await overview(shopper)).products).toBe(0);
});

test('out of stock: the count and the product list agree', async () => {
  const mine = (query) => request(app).get('/api/products/mine').query(query).set(auth(seller));
  await pool.query('UPDATE products SET stock = 0 WHERE id = $1', [shop.productId]);
  const body = await overview(seller);
  expect([of(body, shop).out_of_stock, of(body, salon).out_of_stock]).toEqual([1, 0]);
  expect((await mine({ stock: 'out', business_id: shop.businessId })).body.products.map((p) => p.id)).toEqual([shop.productId]);
  expect((await mine({ stock: 'out', business_id: salon.businessId })).body.products).toEqual([]);
  expect((await mine({})).body.products).toHaveLength(2);
  expect((await mine({ business_id: theirs.businessId })).body.products).toEqual([]);
  await mine({ business_id: 'x' }).expect(422);
});

test('GET /api/auth/me says whether the person owns a business', async () => {
  const me = async (u) => (await request(app).get('/api/auth/me').set(auth(u)).expect(200)).body.has_business;
  expect([await me(seller), await me(shopper)]).toEqual([true, false]);
});
