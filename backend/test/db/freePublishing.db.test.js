'use strict';

/**
 * The Free level publishes one small website (owner decision 22 Dec 2026),
 * against real Postgres: what is allowed, what is refused and why, that a
 * visitor sees the site, and that a lapsed paid site never stays online
 * through an earlier Free period.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser, tag } = require('./helpers');
const { publishCheck, acknowledge } = require('../../lib/publishAcknowledgements');
const { getBusinessSubscriptionAccess } = require('../../lib/businessSubscriptionPolicy');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.realOnly = true; next(); }); // as visitors of the real app
  app.use('/api/showrooms', require('../../routes/showrooms'));
  app.use('/api/products', require('../../routes/products'));
  app.use('/api/businesses', require('../../routes/businesses'));
  return app;
}

let app; let owner; let first; let second;
const auth = () => ({ Authorization: `Bearer ${accessToken(owner.id)}` });
const list = (...types) => types.map((type) => ({ type, title: `${type} title` }));
const SMALL = list('hero', 'about', 'contact');

async function business() {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category) VALUES ($1, $2, 'shop') RETURNING id`, [owner.id, `Free ${tag()}`]);
  return b.id;
}
async function publish(businessId, sections, siteId) {
  const check = await publishCheck(pool, businessId, sections, owner.id);
  await acknowledge(pool, businessId, owner.id, check.topics.map((t) => t.id));
  const body = { title: `Site ${tag()}`, category: 'Business & Commerce', status: 'published', business_id: businessId, sections: JSON.stringify(sections) };
  return siteId
    ? request(app).put(`/api/showrooms/${siteId}`).set(auth()).send({ status: 'published', sections: body.sections })
    : request(app).post('/api/showrooms').set(auth()).send(body);
}

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  first = await business();
  second = await business();
});
afterAll(() => deleteUser(owner.id));

let site;

it('publishes a small website without a plan, and visitors see it and the business', async () => {
  const res = await publish(first, SMALL);
  expect(res.status).toBe(201);
  site = res.body;
  expect(site).toMatchObject({ status: 'published', expires_at: null });
  expect((await request(app).get(`/api/showrooms/slug/${site.slug}`)).status).toBe(200);
  expect((await request(app).get(`/api/showrooms/${site.id}`)).status).toBe(200);
  expect((await request(app).get(`/api/businesses/${first}`)).status).toBe(200);
  expect(await getBusinessSubscriptionAccess(first)).toMatchObject({ tier: 'freemium', paid: false, freeSite: true, hiddenFromPublic: false });
});

it('lets the owner edit it, but not grow it past Free', async () => {
  expect((await publish(first, list('hero', 'items'), site.id)).status).toBe(200);
  const grown = await publish(first, list('hero', 'portfolio'), site.id);
  expect(grown.status).toBe(402);
  expect(grown.body).toMatchObject({ requiredTier: 'premium', reason: 'sections' });
  // The type decides, not how many there are.
  expect((await publish(first, list('hero', 'about', 'items', 'gallery', 'services', 'contact'), site.id)).status).toBe(200);
  expect((await publish(first, list('hero', 'offer'), site.id)).body).toMatchObject({ requiredTier: 'premium', reason: 'sections' });
  expect((await publish(first, list('hero', 'items'), site.id)).status).toBe(200);
});

it('refuses a second website, and a second Free business of the same account, keeping the drafts', async () => {
  const again = await publish(first, SMALL);
  expect(again.status).toBe(409); // no plan has a second one
  expect(again.body).toMatchObject({ error: 'website_limit', message: expect.stringMatching(/one published website/) });
  const other = await publish(second, SMALL);
  expect(other.status).toBe(402);
  expect(other.body.reason).toBe('account');
  const { rows } = await pool.query('SELECT status FROM showrooms WHERE id = ANY($1)', [[again.body.draftId, other.body.draftId]]);
  expect(rows.map((r) => r.status)).toEqual(['draft', 'draft']);
  expect((await getBusinessSubscriptionAccess(second)).hiddenFromPublic).toBe(true);
});

it('holds 50 products, counting drafts, one at a time and in a batch', async () => {
  await pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status)
     SELECT $1, $2, 'P' || n, 10, 'ETB', 1, CASE WHEN n % 2 = 0 THEN 'draft' ELSE 'active' END FROM generate_series(1, 49) n`, [owner.id, first]);
  const batch = (n) => request(app).post('/api/products/scan-batch').set(auth())
    .send({ business_id: first, items: Array.from({ length: n }, (_, i) => ({ title: `B${i}`, price: 5 })) });
  const tooMany = await batch(2);
  expect(tooMany.status).toBe(403);
  expect(tooMany.body.error).toBe('product_limit');
  expect((await batch(1)).status).toBe(201);
  const one = await request(app).post('/api/products').set(auth()).send({ title: 'One more', price: 5, stock: 1, business_id: first });
  expect(one.status).toBe(403);
  expect(one.body.error).toBe('product_limit');
  // Nor by moving a product over from another business.
  const { rows: [other] } = await pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock) VALUES ($1, $2, 'Elsewhere', 10, 'ETB', 1) RETURNING id`, [owner.id, second]);
  const moved = await request(app).put(`/api/products/${other.id}`).set(auth()).send({ business_id: first });
  expect(moved.status).toBe(403);
  expect(moved.body.error).toBe('product_limit');
  expect((await request(app).put(`/api/products/${other.id}`).set(auth()).send({ title: 'Renamed', business_id: second })).status).toBe(200);
});

it('a paid plan lifts the limits, and an earlier Free period does not keep a lapsed bigger site online', async () => {
  await pool.query(`UPDATE business_subscriptions SET tier = 'premium', status = 'active', current_period_end = NOW() + INTERVAL '30 days' WHERE business_id = $1`, [first]);
  expect((await publish(first, list('hero', 'portfolio'), site.id)).status).toBe(200);
  expect(await getBusinessSubscriptionAccess(first)).toMatchObject({ tier: 'premium', paid: true, freeSite: false });

  await pool.query(`UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '2 days' WHERE business_id = $1`, [first]);
  expect((await getBusinessSubscriptionAccess(first)).hiddenFromPublic).toBe(true);
  expect((await request(app).get(`/api/showrooms/slug/${site.slug}`)).status).toBe(404);
  // Its owner still opens it, marked as hidden; another signed-in person does not (audit PB-10).
  const own = await request(app).get(`/api/showrooms/slug/${site.slug}`).set(auth());
  expect(own.status).toBe(200);
  expect(own.body.hidden_from_customers).toBe(true);
  const stranger = await createUser();
  try {
    expect((await request(app).get(`/api/showrooms/slug/${site.slug}`).set({ Authorization: `Bearer ${accessToken(stranger.id)}` })).status).toBe(404);
  } finally { await deleteUser(stranger.id); }
  // Making it small again brings it back on Free; a 51st product would not fit.
  const back = await publish(first, SMALL, site.id);
  expect(back.status).toBe(200);
  expect((await request(app).get(`/api/showrooms/slug/${site.slug}`)).status).toBe(200);
});
