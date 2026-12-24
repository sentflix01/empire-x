'use strict';

/**
 * Deleting an account hides its business from everyone else and deletes the
 * payment details, keys, connections and newsletter addresses behind it
 * (DECISIONS 2026-12-23, part 2), against a real Postgres. Every place that
 * shows businesses is asked before and after; a second seller must not change.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');
const { buildWorkspaceContext } = require('../../lib/aiWorkspaceContext');

const WORD = `zebu${tag().replace(/[^a-z0-9]/gi, '')}`;
const LAT = 9.0123; const LON = 38.7456;
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const count = async (table, column, id) => (await pool.query(`SELECT COUNT(*)::int AS n FROM ${table} WHERE ${column} = $1`, [id])).rows[0].n;

let app; let viewer; let gone; let other; let earlier; let orderId;

async function seller() {
  const user = await createUser();
  const shop = await createPublicBusiness(user.id);
  const { businessId, siteId, productId } = shop;
  await pool.query(
    `UPDATE businesses SET business_name = $2, latitude = $3, longitude = $4, pickup_address = 'House 12',
            business_address = 'Bole', public_contact_fields = '{business_address}' WHERE id = $1`,
    [businessId, `${WORD} shop`, LAT, LON],
  );
  await pool.query('UPDATE products SET title = $2 WHERE id = $1', [productId, `${WORD} cup`]);
  await pool.query("INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1, 'bank', 'Test Bank', 'Test Name', '0000')", [businessId]);
  await pool.query("INSERT INTO business_api_keys (business_id, name, key_hash, key_prefix) VALUES ($1, 'k', $2, 'nb_')", [businessId, tag()]);
  await pool.query("INSERT INTO business_webhooks (business_id, url, secret) VALUES ($1, 'https://hooks.example.test', 's')", [businessId]);
  const { rows: [source] } = await pool.query("INSERT INTO external_data_sources (showroom_id, section_key, url) VALUES ($1, 'menu', 'https://data.example.test') RETURNING id", [siteId]);
  await pool.query("INSERT INTO external_health_records (showroom_id, section_key, source_id, success) VALUES ($1, 'menu', $2, TRUE)", [siteId, source.id]);
  await pool.query("INSERT INTO waiting_list_entries (showroom_id, name, phone, contact_key) VALUES ($1, 'Visitor', '0911223344', 'p:911223344')", [siteId]);
  await pool.query('INSERT INTO showroom_newsletter_signups (showroom_id, email) VALUES ($1, $2)', [siteId, 'visitor@example.test']);
  await pool.query("INSERT INTO loyalty_cards (business_id, user_id, needed, reward) VALUES ($1, $2, 9, 'Free coffee')", [businessId, viewer.id]);
  await pool.query(`WITH o AS (INSERT INTO orders (seller_id, business_id, buyer_id, product_title, total_price, status) VALUES ($1, $2, $3, 'Membership', 10, 'completed') RETURNING id)
    INSERT INTO memberships (order_id, business_id, user_id, plan_name, months) SELECT id, $2, $3, 'Gold', 1 FROM o`, [user.id, businessId, viewer.id]);
  return { user, ...shop };
}

/** Where a business can be seen: each answers "is this one there?". */
const get = (path, user) => { const r = request(app).get(path); return user ? r.set(auth(user)) : r; };
const has = (list, s) => (list ?? []).some((row) => row.id === s.businessId || row.owner_id === s.user.id);
const PLACES = {
  'business page, guest': async (s) => (await get(`/api/businesses/${s.businessId}`)).status === 200,
  'business page, signed in': async (s) => (await get(`/api/businesses/${s.businessId}`, viewer)).status === 200,
  'payment details': async (s) => (await get(`/api/businesses/${s.businessId}/checkout-info`)).status === 200,
  "the owner's businesses": async (s) => has((await get(`/api/businesses?owner_id=${s.user.id}`, viewer)).body, s),
  'business list, several owners': async (s) => has((await get(`/api/businesses?owner_ids=${s.user.id},${viewer.id}`)).body, s),
  search: async (s) => has((await get(`/api/search?q=${WORD}&type=businesses`, viewer)).body.businesses, s),
  map: async (s) => has((await get(`/api/maps/nearby?lat=${LAT}&lon=${LON}&type=businesses&radius=1&limit=200`, viewer)).body.businesses, s),
  'link preview': async (s) => (await get(`/api/share-preview/business/${s.user.id}`)).status === 200,
  sitemap: async (s) => has((await get('/api/share-preview/sitemap/businesses')).body, s),
  website: async (s) => (await get(`/api/showrooms/${s.siteId}`)).status === 200,
  reviews: async (s) => (await get(`/api/businesses/${s.businessId}/reviews`)).status === 200,
  'AI assistant': async (s) => JSON.stringify(await buildWorkspaceContext({ userId: viewer.id, message: `find ${WORD} shop`, realOnly: false })).includes(s.user.id),
  'new chat': async (s) => (await request(app).post('/api/messages/conversations/business').set(auth(viewer)).send({ business_id: s.businessId })).status === 201,
};
const look = async (s) => Object.fromEntries(await Promise.all(Object.entries(PLACES).map(async ([name, seen]) => [name, await seen(s)])));
const everywhere = (value) => Object.fromEntries(Object.keys(PLACES).map((name) => [name, value]));

const CONNECTIONS = [
  ['business_payment_accounts', 'business_id', 'businessId'], ['business_api_keys', 'business_id', 'businessId'],
  ['business_webhooks', 'business_id', 'businessId'], ['external_data_sources', 'showroom_id', 'siteId'],
  ['external_health_records', 'showroom_id', 'siteId'], ['showroom_newsletter_signups', 'showroom_id', 'siteId'], ['waiting_list_entries', 'showroom_id', 'siteId'],
  ['loyalty_cards', 'business_id', 'businessId'], ['memberships', 'business_id', 'businessId'],
];
const connections = async (s) => Object.fromEntries(await Promise.all(CONNECTIONS.map(async ([t, c, k]) => [t, await count(t, c, s[k])])));

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/auth', require('../../routes/auth'));
  app.use('/api/businesses', require('../../routes/businesses'));
  app.use('/api/businesses/:businessId/reviews', require('../../routes/businessReviews'));
  app.use('/api/search', require('../../routes/search'));
  app.use('/api/maps', require('../../routes/maps'));
  app.use('/api/share-preview', require('../../routes/sharePreview'));
  app.use('/api/showrooms', require('../../routes/showrooms'));
  app.use('/api/messages', require('../../routes/messages'));
  app.use('/api/orders', require('../../routes/orders'));
  viewer = await createUser();
  [gone, other, earlier] = [await seller(), await seller(), await seller()];
  orderId = (await pool.query(
    `INSERT INTO orders (buyer_id, seller_id, business_id, product_id, product_title, total_price, status)
     VALUES ($1, $2, $3, $4, 'Cup', 250, 'completed') RETURNING id`, [viewer.id, gone.user.id, gone.businessId, gone.productId])).rows[0].id;
});
afterAll(async () => {
  const ids = [viewer, gone?.user, other?.user, earlier?.user].filter(Boolean).map((u) => u.id);
  await pool.query('DELETE FROM orders WHERE buyer_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM conversations WHERE business_id = ANY($1::uuid[])', [[gone?.businessId, other?.businessId, earlier?.businessId]]);
  await pool.query('DELETE FROM products WHERE seller_id = ANY($1::uuid[])', [ids]);
  for (const id of ids) await deleteUser(id);
});

test('the business disappears everywhere, its connections are deleted, and orders stay', async () => {
  expect(await look(gone)).toEqual(everywhere(true));
  expect(Object.values(await connections(gone))).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);

  const res = await request(app).delete('/api/auth/me').set(auth(gone.user)).send({ confirm: 'DELETE' });
  expect(res.body).toEqual({ success: true });

  expect(await look(gone)).toEqual(everywhere(false));
  expect(Object.values(await connections(gone))).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const { rows: [row] } = await pool.query(
    'SELECT latitude, longitude, pickup_address, business_address, business_contact_email, business_contact_phone FROM businesses WHERE id = $1', [gone.businessId]);
  expect(Object.values(row)).toEqual([null, null, null, null, null, null]);

  // The buyer's order still says who sold it.
  const orders = (await get('/api/orders', viewer)).body;
  const order = (Array.isArray(orders) ? orders : orders.orders).find((o) => o.id === orderId);
  expect(order.business_name).toBe(`${WORD} shop`);

  // Another seller keeps everything.
  expect(await look(other)).toEqual(everywhere(true));
  expect(Object.values(await connections(other))).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
});

test('the business of an account deleted before this rule is hidden too, and its data is not touched', async () => {
  // Such accounts still have their map position and connections.
  await pool.query('UPDATE users SET deleted_at = NOW(), is_banned = TRUE WHERE id = $1', [earlier.user.id]);
  expect(await look(earlier)).toEqual(everywhere(false));
  expect(Object.values(await connections(earlier))).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
});

test('nobody can send an order request to a deleted seller', async () => {
  for (const target of [{ business_id: gone.businessId }, { seller_id: gone.user.id }]) {
    const res = await request(express().use(express.json()).use('/', require('../../routes/directOrders')))
      .post('/requests').set(auth(viewer)).send({ ...target, item_title: 'Cup', quantity: 1, buyer_name: 'A', buyer_phone: '0911000000', buyer_email: 'a@example.test' });
    expect(res.status).toBe(404);
    expect(res.body.error ?? res.body.message).toMatch(/not available/i);
  }
});
