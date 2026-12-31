'use strict';

/**
 * GET /api/maps/nearby/offers (DECISIONS 2026-12-31 "Search the map for a product or service") against a real Postgres:
 * one result per business for products, services, rooms, vehicles, classes, tours and names; only what the viewer may
 * open; and no closer to a hidden address than about 1 km.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { searchPatterns } = require('../../lib/nearbyOffers');

const HERE = { lat: -54.6, lon: 3.4 }; // far from any seeded data
let app; const users = [];
const shop = async (name, { lat = HERE.lat, lon = HERE.lon, type = null, main = null, open = false, ...options } = {}) => {
  const owner = await createUser(); users.push(owner.id);
  const { businessId, productId, siteId } = await createPublicBusiness(owner.id, options);
  await pool.query('DELETE FROM products WHERE id=$1', [productId]);
  await pool.query(`UPDATE businesses SET business_name=$2, latitude=$3, longitude=$4, business_type=$5, business_main_category=$6, public_contact_fields=$7 WHERE id=$1`,
    [businessId, name, lat, lon, type, main, open ? ['business_address'] : []]);
  return { id: businessId, owner: owner.id, siteId };
};
const product = (s, title, price, extra = {}) => pool.query(
  `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category) VALUES ($1,$2,$3,$4,'ETB',5,$5,'item')`,
  [s.owner, extra.loose ? null : s.id, title, price, extra.status ?? 'active']);
const find = async (q, { as, ...params } = {}) => {
  const req = request(app).get('/api/maps/nearby/offers').query({ q, ...HERE, radius_km: 10, ...params });
  const res = await (as ? req.set('Authorization', `Bearer ${accessToken(as)}`) : req);
  expect(res.status).toBe(200);
  return res.body;
};
const names = async (...args) => (await find(...args)).businesses.map((b) => b.business_name);

beforeAll(() => { app = express(); app.use('/api/maps', require('../../routes/maps')); });
afterEach(async () => { for (const id of users.splice(0)) await deleteUser(id); });
afterAll(async () => { await require('../../db/pool').closeAllPools(); await pool.end(); });

it('turns words into safe patterns', () => {
  expect(searchPatterns('Coffee near me')).toEqual(['coffee']);
  expect(searchPatterns('cars')).toEqual(['\\mcar(s|es)?\\M']);
  expect(searchPatterns('dresses berries')).toEqual(['dress', '\\mberr(y|ies)']);
  expect(searchPatterns('ቡና')).toEqual(['ቡና']);
  expect(searchPatterns('c++ 50%')).toEqual(['\\mc(s|es)?\\M', '50']);
  expect(searchPatterns('near me')).toEqual([]);
});

it('gives one result per business, nearest first, with the lowest price', async () => {
  const far = await shop('Far', { lat: HERE.lat + 0.05 });
  const near = await shop('Near');
  await shop('Tailor');
  await product(far, 'Coffee beans', 300);
  for (const [title, price] of [['Coffee', 90], ['Iced coffee', 80], ['Coffee cake', 120], ['Coffee mug', 200], ['Tea', 5]]) await product(near, title, price);
  const { businesses } = await find('coffee');
  expect(businesses.map((b) => b.business_name)).toEqual(['Near', 'Far']);
  expect(businesses[0]).toMatchObject({ offer_count: 4, from_price: '80.00', from_currency: 'ETB', distance_km: 0.5, site_id: near.siteId });
  expect(businesses[0].offers.map((o) => o.name)).toEqual(['Iced coffee', 'Coffee', 'Coffee cake']);
});

it('finds services, rooms, vehicles, classes, tours and names', async () => {
  const s = await shop('Selam', { type: 'Hotel & Guesthouse', main: 'Beauty & Personal Care' });
  await pool.query(`INSERT INTO appointment_services (business_id, name, duration_minutes, price) VALUES ($1,'Haircut',30,150), ($1,'Beard trim',15,NULL)`, [s.id]);
  await pool.query(`INSERT INTO room_types (business_id, name, price_per_night, kind) VALUES ($1,'Deluxe double',2500,'room'), ($1,'Corolla',3000,'vehicle')`, [s.id]);
  await pool.query(`INSERT INTO classes (business_id, name, starts_on, price, is_free, capacity) VALUES ($1,'Amharic for beginners',CURRENT_DATE+5,NULL,TRUE,10), ($1,'Old pottery',CURRENT_DATE-5,100,FALSE,10)`, [s.id]);
  await pool.query(`INSERT INTO tours (business_id, name, price_per_person) VALUES ($1,'Entoto morning',900)`, [s.id]);
  const first = async (q) => { const b = (await find(q)).businesses[0]; return b ? b.offers[0] ?? 'name' : null; };
  expect(await first('haircuts')).toMatchObject({ kind: 'service', name: 'Haircut', price: '150.00' });
  expect(await first('beard')).toMatchObject({ kind: 'service', price: null });
  expect(await first('hotel room')).toMatchObject({ kind: 'room', name: 'Deluxe double' });
  expect(await first('car rental')).toMatchObject({ kind: 'vehicle', name: 'Corolla' });
  expect(await first('amharic class')).toMatchObject({ kind: 'class', free: true });
  expect((await find('amharic')).businesses[0].from_price).toBe('0');
  expect(await first('entoto tour')).toMatchObject({ kind: 'tour', name: 'Entoto morning' });
  expect(await first('selam')).toBe('name');
  expect(await first('pottery')).toBeNull(); // already started
  expect(await first('haircut pizza')).toBeNull();
});

it('a short word is a whole word: "car" is not "Care", "tour" is not "Tourism"', async () => {
  await shop('Lily', { main: 'Beauty & Personal Care' });
  await shop('Inn', { main: 'Hospitality & Tourism' });
  expect(await names('car')).toEqual([]);
  expect(await names('tour')).toEqual([]);
  expect(await names('beauty')).toEqual(['Lily']);
});

it('leaves out hidden, private (to guests), inactive and far away', async () => {
  const lapsed = await shop('Lapsed'); const priv = await shop('Private', { visibility: 'private' }); const off = await shop('Off'); const away = await shop('Away', { lat: HERE.lat + 1 });
  for (const s of [lapsed, priv, away]) await product(s, 'Coffee', 50);
  await product(off, 'Coffee', 50, { status: 'draft' });
  await pool.query(`UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '3 days' WHERE business_id=$1`, [lapsed.id]);
  expect(await names('coffee')).toEqual([]);
  expect(await names('coffee', { as: off.owner })).toEqual(['Private']);
  expect(await names('')).toEqual(['Off']); // no words: every business nearby the viewer may open
});

it('shows a hidden address only within about 1 km, an open one exactly', async () => {
  await shop('Hidden', { lat: -54.6049, lon: 3.4049 });
  await shop('Open', { lat: -54.6049, lon: 3.4049, open: true });
  const by = Object.fromEntries((await find('')).businesses.map((b) => [b.business_name, b]));
  expect(by.Hidden).toMatchObject({ latitude: -54.6, longitude: 3.4, exact: false });
  expect(by.Open.exact).toBe(true);
  expect(Number(by.Open.latitude)).toBeCloseTo(-54.6049);
  expect(by.Hidden).not.toHaveProperty('address_public');
});

it('lists matching businesses without a place, only for a search', async () => {
  const s = await shop('Nowhere Qahwa', { lat: null, lon: null });
  await product(s, 'Zebib qahwa', 70);
  const { businesses, unplaced } = await find('zebib');
  expect(businesses).toEqual([]);
  expect(unplaced).toEqual([expect.objectContaining({ business_name: 'Nowhere Qahwa', latitude: null, distance_km: null, exact: false, from_price: '70.00' })]);
  expect((await find('')).unplaced).toEqual([]);
});

it('a product without a business belongs to its seller\'s only business', async () => {
  const s = await shop('Solo');
  await product(s, 'Honey jar', 400, { loose: true });
  expect(await names('honey')).toEqual(['Solo']);
});

it('refuses bad input', async () => {
  const get = (query) => request(app).get('/api/maps/nearby/offers').query(query);
  for (const bad of [{}, { lat: '', lon: '' }, { lat: 91, lon: 0 }, { ...HERE, q: 'x'.repeat(121) }]) expect((await get(bad)).status).toBe(400);
  expect((await get({ ...HERE, q: "'; DROP TABLE x; -- ([" })).status).toBe(200);
});
