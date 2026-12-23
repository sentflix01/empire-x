'use strict';

/**
 * What each subscription level really gets (owner request 23 Dec 2026), against
 * real Postgres and the real routes: one account per level, one test per
 * promised service. A level gets what its plan lists, and a lower level is
 * refused by the server, not only by the screens.
 */
const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const { pool, createUser, accessToken, deleteUser, tag } = require('./helpers');
const { publishCheck, acknowledge } = require('../../lib/publishAcknowledgements');

const LEVELS = ['free', 'premium', 'pro', 'ended'];
const people = {};
let app; let buyer;

function buildApp() {
  const a = express();
  a.use(express.json({ limit: '10mb' }));
  a.use(cookieParser());
  a.use((req, _res, next) => { req.realOnly = true; next(); });
  a.use('/api/showrooms', require('../../routes/showrooms'));
  a.use('/api/products', require('../../routes/products'));
  a.use('/api/locations', require('../../routes/locations'));
  a.use('/api/saves', require('../../routes/saves'));
  a.use('/api/direct-orders', require('../../routes/directOrders'));
  a.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  return a;
}
const as = (who) => ({ Authorization: `Bearer ${accessToken(who.id)}` });
const list = (...types) => types.map((type) => ({ type, title: `${type} title` }));
const FREE_TYPES = ['hero', 'about', 'items', 'gallery', 'services', 'contact', 'social', 'pricing', 'team', 'faq', 'features', 'stats', 'payment_info', 'hours', 'menu', 'offer', 'delivery', 'certifications', 'brands', 'event_schedule', 'feed_ticker', 'catering', 'event_request', 'quote_request', 'school_application', 'parcel_tracking'];

async function newBusiness(ownerId, tier, days) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category) VALUES ($1, $2, 'shop') RETURNING id`, [ownerId, `Level ${tag()}`]);
  if (tier) await pool.query(
    `INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end)
     VALUES ($1, $2, 'active', NOW() - INTERVAL '40 days', NOW() + $3 * INTERVAL '1 day')`, [b.id, tier, days]);
  return b.id;
}
async function send(owner, businessId, sections, siteId) {
  const check = await publishCheck(pool, businessId, sections, owner.id);
  await acknowledge(pool, businessId, owner.id, check.topics.map((t) => t.id));
  const body = { status: 'published', business_id: businessId, sections: JSON.stringify(sections) };
  return siteId
    ? request(app).put(`/api/showrooms/${siteId}`).set(as(owner)).send({ status: 'published', sections: body.sections })
    : request(app).post('/api/showrooms').set(as(owner)).send({ ...body, title: `Site ${tag()}`, category: 'Business & Commerce' });
}
const unpublishAll = (businessId) => pool.query(`UPDATE showrooms SET status = 'draft' WHERE business_id = $1`, [businessId]);
async function eachLevel(run) {
  const out = {};
  for (const level of LEVELS) out[level] = await run(people[level]);
  return out;
}
/** Publishes `sections` as the business's only site, then puts it back to a small one. */
const publishStatus = (sections) => eachLevel(async (p) => {
  await unpublishAll(p.business);
  const res = await send(p.owner, p.business, sections);
  await unpublishAll(p.business);
  return res.status;
});

beforeAll(async () => {
  app = buildApp();
  buyer = await createUser();
  for (const [level, tier, days] of [['free', null, 0], ['premium', 'premium', 30], ['pro', 'pro', 30], ['ended', 'premium', -2]]) {
    const owner = await createUser();
    people[level] = { owner, business: await newBusiness(owner.id, tier, days) };
  }
});
afterAll(async () => {
  for (const { owner } of Object.values(people)) await deleteUser(owner.id);
  await deleteUser(buyer.id);
});

describe('website', () => {
  it('sections: 5 basic on Free, 25 on Premium, more on Pro', async () => {
    expect(await publishStatus(list(...FREE_TYPES.slice(0, 6)))).toEqual({ free: 402, premium: 201, pro: 201, ended: 402 });
    expect(await publishStatus(list(...FREE_TYPES))).toEqual({ free: 402, premium: 402, pro: 201, ended: 402 });
  });

  it('section types: booking and the product catalogue from Premium, live location on Pro', async () => {
    expect(await publishStatus(list('hero', 'booking'))).toEqual({ free: 402, premium: 201, pro: 201, ended: 402 });
    expect(await publishStatus(list('hero', 'inventory_catalog'))).toEqual({ free: 402, premium: 201, pro: 201, ended: 402 });
    expect(await publishStatus(list('hero', 'live_location_tracking'))).toEqual({ free: 402, premium: 402, pro: 201, ended: 402 });
  });

  it('number of websites: 1 on Free, 3 on Premium, no limit on Pro; a live one can still be edited', async () => {
    const small = list('hero', 'about');
    const online = {};
    for (const level of ['free', 'premium', 'pro']) {
      const { owner, business } = people[level];
      await unpublishAll(business);
      const answers = [];
      for (let i = 0; i < 5; i++) answers.push(await send(owner, business, small));
      online[level] = answers.filter((r) => r.status === 201).length;
      const refused = answers.find((r) => r.status !== 201);
      if (level === 'premium') expect(refused.body).toMatchObject({ error: 'subscription_required', reason: 'websites', requiredTier: 'pro' });
      expect((await send(owner, business, list('hero', 'contact'), answers[0].body.id)).status).toBe(200);
    }
    expect(online).toEqual({ free: 1, premium: 3, pro: 5 });
  });

  it('a live website cannot be moved to a business whose level does not cover it', async () => {
    const { owner, business } = people.premium;
    await unpublishAll(business);
    const site = await send(owner, business, list('hero', 'booking'));
    const other = await newBusiness(owner.id, null, 0);
    const moved = await request(app).put(`/api/showrooms/${site.body.id}`).set(as(owner)).send({ business_id: other });
    expect(moved.status).toBe(402);
    await unpublishAll(business);
    await pool.query('DELETE FROM businesses WHERE id = $1', [other]);
  });

  it('after moving from Pro to Premium, visitors no longer see the Pro sections and the owner keeps them', async () => {
    const { owner, business } = people.pro;
    await unpublishAll(business);
    const { body: site } = await send(owner, business, list('hero', 'awards', 'booking'));
    await pool.query(`UPDATE business_subscriptions SET tier = 'premium' WHERE business_id = $1`, [business]);
    const types = (res) => (typeof res.body.sections === 'string' ? JSON.parse(res.body.sections) : res.body.sections).map((s) => s.type);
    expect(types(await request(app).get(`/api/showrooms/slug/${site.slug}`))).toEqual(['hero', 'booking']);
    expect(types(await request(app).get(`/api/showrooms/${site.id}`))).toEqual(['hero', 'booking']);
    const listed = (await request(app).get('/api/showrooms').query({ owner_id: owner.id })).body.find((s) => s.id === site.id);
    expect(types({ body: listed })).toEqual(['hero', 'booking']);
    expect(types(await request(app).get(`/api/showrooms/${site.id}`).set(as(owner)))).toEqual(['hero', 'awards', 'booking']);
    await pool.query(`UPDATE business_subscriptions SET tier = 'pro' WHERE business_id = $1`, [business]);
    expect(types(await request(app).get(`/api/showrooms/slug/${site.slug}`))).toEqual(['hero', 'awards', 'booking']);
  });
});

describe('products', () => {
  const add = (p) => request(app).post('/api/products').set(as(p.owner)).send({ title: `P ${tag()}`, price: 5, stock: 1, business_id: p.business });
  const fill = (p, n) => pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status)
     SELECT $1, $2, 'Fill ' || n, 10, 'ETB', 1, 'draft' FROM generate_series(1, $3::int) n`, [p.owner.id, p.business, n]);
  const clear = (p) => pool.query('DELETE FROM products WHERE business_id = $1', [p.business]);

  it('50 on Free, 10,000 on Premium, no limit on Pro', async () => {
    await send(people.free.owner, people.free.business, list('hero', 'about'));
    await fill(people.free, 49);
    expect([(await add(people.free)).status, (await add(people.free)).status]).toEqual([201, 403]);
    await fill(people.premium, 9_999);
    expect((await add(people.premium)).status).toBe(201);
    const over = await add(people.premium);
    expect(over.status).toBe(403);
    expect(over.body).toMatchObject({ error: 'product_limit', limit: 10_000, requiredTier: 'pro' });
    const batch = await request(app).post('/api/products/bulk-import').set(as(people.premium.owner)).send([{ title: 'One more', price: 5 }]);
    expect(batch.status).toBe(403);
    expect(batch.body.error).toBe('product_limit');
    await fill(people.pro, 10_001);
    expect((await add(people.pro)).status).toBe(201);
    for (const level of ['free', 'premium', 'pro']) await clear(people[level]);
  });

  it('bulk import: from Premium', async () => {
    const res = await eachLevel(async (p) => (await request(app).post('/api/products/bulk-import').set(as(p.owner)).send([{ title: `Bulk ${tag()}`, price: 5 }])).status);
    expect(res).toEqual({ free: 403, premium: 200, pro: 200, ended: 403 });
  });

  it('bulk import checks the business it writes to, for an owner with several', async () => {
    const owner = await createUser();
    people.several = { owner };
    const free = await newBusiness(owner.id, null, 0);
    const paid = await newBusiness(owner.id, 'premium', 30);
    const into = (id) => request(app).post('/api/products/bulk-import').query(id ? { business_id: id } : {}).set(as(owner)).send([{ title: `Bulk ${tag()}`, price: 5 }]);
    expect((await into(free)).status).toBe(403);
    expect((await into(paid)).status).toBe(200);
    expect((await into(null)).status).toBe(200);
    expect((await into(people.pro.business)).status).toBe(403); // someone else's
    const { rows } = await pool.query('SELECT business_id, COUNT(*)::int AS n FROM products WHERE seller_id = $1 GROUP BY 1', [owner.id]);
    expect(rows).toEqual([{ business_id: paid, n: 2 }]);
  });
});

describe('selling tools', () => {
  it('live GPS location: Pro only', async () => {
    const res = await eachLevel(async (p) => (await request(app).post('/api/locations/update').set(as(p.owner)).send({ business_id: p.business, lat: 9.01, lng: 38.76 })).status);
    expect(res).toEqual({ free: 403, premium: 403, pro: 200, ended: 403 });
  });

  it('online booking: visitors can book from Premium; Free can prepare it but visitors cannot use it', async () => {
    // Ended plans are hidden from visitors altogether.
    await send(people.free.owner, people.free.business, list('hero', 'services'));
    const seen = {}; const booked = {};
    for (const level of LEVELS) {
      const { owner, business } = people[level];
      const made = await request(app).post(`/api/businesses/${business}/services`).set(as(owner)).send({ name: 'Haircut', duration_minutes: 30, price: 100 });
      expect(made.status).toBe(201);
      await request(app).put(`/api/businesses/${business}/availability`).set(as(owner))
        .send({ parallel: 1, rules: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, from: '09:00', to: '17:00' })) });
      const shown = await request(app).get(`/api/businesses/${business}/services`);
      seen[level] = shown.body.services?.length ?? 0;
      const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
      const order = await request(app).post('/api/direct-orders/appointments').send({
        service_id: made.body.service.id, starts_at: `${day}T10:00:00+03:00`, buyer_name: 'Test Buyer', buyer_phone: '+251911000000', buyer_email: 'buyer@example.com' });
      booked[level] = order.status;
    }
    expect(seen).toEqual({ free: 0, premium: 1, pro: 1, ended: 0 });
    expect(booked).toEqual({ free: 404, premium: 201, pro: 201, ended: 404 });
  });

  it('full analytics (saves of my products): from Premium', async () => {
    const res = await eachLevel(async (p) => {
      const { rows: [product] } = await pool.query(
        `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status) VALUES ($1, $2, 'Saved', 10, 'ETB', 1, 'active') RETURNING id`, [p.owner.id, p.business]);
      await pool.query(`INSERT INTO saves (user_id, target_id, target_type) VALUES ($1, $2, 'product')`, [buyer.id, product.id]);
      return (await request(app).get('/api/saves/my-products').set(as(p.owner))).body.length;
    });
    expect(res).toEqual({ free: 0, premium: 1, pro: 1, ended: 0 });
  });
});
