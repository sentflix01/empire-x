'use strict';

/**
 * What each subscription level really gets (owner request 23 Dec 2026), against
 * real Postgres and the real routes: one account per level, one test per
 * promised service. A level gets what its plan lists, and a lower level is
 * refused by the server, not only by the screens.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser, tag } = require('./helpers');
const { publishCheck, acknowledge } = require('../../lib/publishAcknowledgements');

const LEVELS = ['free', 'premium', 'pro', 'ended'];
const people = {};
let app; let buyer;

function buildApp() {
  const a = express();
  a.use(express.json({ limit: '10mb' }));
  a.use((req, _res, next) => { req.realOnly = true; next(); });
  a.use('/api/showrooms', require('../../routes/showrooms'));
  a.use('/api/products', require('../../routes/products'));
  a.use('/api/locations', require('../../routes/locations'));
  a.use('/api/saves', require('../../routes/saves'));
  a.use('/api/direct-orders', require('../../routes/directOrders'));
  a.use('/api/coupons', require('../../routes/coupons'));
  a.use('/api/subscriptions', require('../../routes/subscriptions'));
  a.use('/api/orders', require('../../routes/orders'));
  a.use('/api/businesses/:businessId/rooms', require('../../routes/businessRooms'));
  a.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  return a;
}
const as = (who) => ({ Authorization: `Bearer ${accessToken(who.id)}` });
const list = (...types) => types.map((type) => ({ type, title: `${type} title` }));
const { BUILDER_SECTION_TIERS: TYPES } = require('../../lib/builderSectionRequirements');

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
  it('section types: every basic one on Free, the Premium ones from Premium, the rest on Pro', async () => {
    expect(await publishStatus(list(...TYPES.freemium))).toEqual({ free: 201, premium: 201, pro: 201, ended: 201 });
    expect(await publishStatus(list(...TYPES.freemium, 'offer'))).toEqual({ free: 402, premium: 201, pro: 201, ended: 402 });
    expect(await publishStatus(list(...TYPES.freemium, ...TYPES.premium.slice(0, 15)))).toEqual({ free: 402, premium: 201, pro: 201, ended: 402 });
    for (const type of ['rooms', 'parcel_tracking', 'live_location_tracking']) {
      expect(await publishStatus(list('hero', type))).toEqual({ free: 402, premium: 402, pro: 201, ended: 402 });
    }
  });

  it('a section from before 23 Dec 2026 stays on that website only', async () => {
    const { owner, business } = people.free;
    await unpublishAll(business);
    const { body: site } = await send(owner, business, list('hero', 'about'));
    // What migrate133 writes; a client cannot.
    expect((await request(app).put(`/api/showrooms/${site.id}`).set(as(owner)).send({ kept_sections: ['offer'] })).body.kept_sections ?? null).toBeNull();
    expect((await send(owner, business, list('hero', 'offer'), site.id)).status).toBe(402);
    await pool.query(`UPDATE showrooms SET kept_sections = '{offer}' WHERE id = $1`, [site.id]);
    expect((await send(owner, business, list('hero', 'offer'), site.id)).status).toBe(200);
    const seen = (await request(app).get(`/api/showrooms/slug/${site.slug}`)).body.sections;
    expect(JSON.stringify(seen)).toContain('offer');
    expect((await send(owner, business, list('hero', 'offer', 'catering'), site.id)).status).toBe(402);
    await unpublishAll(business);
    expect((await send(owner, business, list('hero', 'offer'))).status).toBe(402); // another website
  });

  it('one published website per business on every level; the live one can still be edited', async () => {
    for (const level of ['free', 'premium', 'pro']) {
      const { owner, business } = people[level];
      await unpublishAll(business);
      const first = await send(owner, business, list('hero', 'about'));
      expect(first.status).toBe(201);
      const second = await send(owner, business, list('hero', 'about'));
      expect(second.status).toBe(409);
      expect(second.body).toMatchObject({ error: 'website_limit' });
      expect((await send(owner, business, list('hero', 'contact'), first.body.id)).status).toBe(200);
    }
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

  it('section style: colours, grid and list on every level; a photo background and slides from Premium', async () => {
    const page = (style) => [{ type: 'hero', title: 'T' }, { type: 'about', aboutTitle: 'A', ...style }];
    const photo = { bg: 'photo', bgPhoto: 'https://cdn.example.com/a.jpg' };
    expect(await publishStatus(page({ bg: 'sand', look: 'list' }))).toEqual({ free: 201, premium: 201, pro: 201, ended: 201 });
    expect(await publishStatus(page(photo))).toEqual({ free: 402, premium: 201, pro: 201, ended: 402 });
    expect(await publishStatus(page({ look: 'slides' }))).toEqual({ free: 402, premium: 201, pro: 201, ended: 402 });
    const refused = await send(people.free.owner, people.free.business, page(photo));
    expect(refused.body).toMatchObject({ error: 'subscription_required', requiredTier: 'premium', message: expect.stringMatching(/^Using a section more than once, a photo behind a section/) });

    // When Premium ends the website stays online; visitors see the section without the photo, and the photo stays saved.
    const { fitsFree } = require('../../lib/freeSite');
    const { owner, business } = people.premium;
    const { body: site } = await send(owner, business, page({ ...photo, look: 'slides' }));
    expect(await fitsFree(business)).toBe(true);
    await pool.query(`UPDATE business_subscriptions SET tier = 'freemium', free_site_since = NOW() WHERE business_id = $1`, [business]);
    const about = (res) => (typeof res.body.sections === 'string' ? JSON.parse(res.body.sections) : res.body.sections)[1];
    const seen = await request(app).get(`/api/showrooms/slug/${site.slug}`);
    const own = await request(app).get(`/api/showrooms/${site.id}`).set(as(owner));
    await pool.query(`UPDATE business_subscriptions SET tier = 'premium', free_site_since = NULL WHERE business_id = $1`, [business]);
    await unpublishAll(business);
    expect(about(seen)).toEqual({ type: 'about', aboutTitle: 'A' });
    expect(about(own)).toMatchObject({ ...photo, look: 'slides' });
  });

  it('the same section twice: from Premium; on Free visitors see the first and the owner keeps both', async () => {
    const page = [{ type: 'hero', title: 'T' }, { type: 'gallery', galleryTitle: 'One' }, { type: 'gallery', copy: 2, galleryTitle: 'Two' }];
    expect(await publishStatus(page)).toEqual({ free: 402, premium: 201, pro: 201, ended: 402 });
    const { fitsFree } = require('../../lib/freeSite');
    const { owner, business } = people.premium;
    const { body: site } = await send(owner, business, page);
    expect(await fitsFree(business)).toBe(true);
    const titles = (res) => (typeof res.body.sections === 'string' ? JSON.parse(res.body.sections) : res.body.sections).map((s) => s.galleryTitle).filter(Boolean);
    expect(titles(await request(app).get(`/api/showrooms/slug/${site.slug}`))).toEqual(['One', 'Two']);
    await pool.query(`UPDATE business_subscriptions SET tier = 'freemium', free_site_since = NOW() WHERE business_id = $1`, [business]);
    const seen = titles(await request(app).get(`/api/showrooms/slug/${site.slug}`));
    const own = titles(await request(app).get(`/api/showrooms/${site.id}`).set(as(owner)));
    await pool.query(`UPDATE business_subscriptions SET tier = 'premium', free_site_since = NULL WHERE business_id = $1`, [business]);
    await unpublishAll(business);
    expect([seen, own]).toEqual([['One'], ['One', 'Two']]);
  });

  it('several pages: only on Pro; after Pro visitors see one page and the owner keeps the pages', async () => {
    const page = [{ type: 'hero', title: 'T' }, { type: 'about', aboutTitle: 'A', page: 'about' }];
    expect(await publishStatus(page)).toEqual({ free: 402, premium: 402, pro: 201, ended: 402 });
    const refused = await send(people.premium.owner, people.premium.business, page);
    expect(refused.body).toMatchObject({ requiredTier: 'pro', reason: 'sections', cause: 'pages', message: expect.stringMatching(/several pages/) });
    const { owner, business } = people.pro;
    const { body: site } = await send(owner, business, page);
    const pages = (res) => (typeof res.body.sections === 'string' ? JSON.parse(res.body.sections) : res.body.sections).map((s) => s.page ?? 'home');
    expect(pages(await request(app).get(`/api/showrooms/slug/${site.slug}`))).toEqual(['home', 'about']);
    await pool.query(`UPDATE business_subscriptions SET tier = 'premium' WHERE business_id = $1`, [business]);
    const seen = pages(await request(app).get(`/api/showrooms/slug/${site.slug}`));
    const own = pages(await request(app).get(`/api/showrooms/${site.id}`).set(as(owner)));
    await pool.query(`UPDATE business_subscriptions SET tier = 'pro' WHERE business_id = $1`, [business]);
    await unpublishAll(business);
    expect([seen, own]).toEqual([['home', 'home'], ['home', 'about']]);
  });

  it('after moving from Pro to Premium, visitors no longer see the Pro sections and the owner keeps them', async () => {
    const { owner, business } = people.pro;
    await unpublishAll(business);
    const { body: site } = await send(owner, business, list('hero', 'rooms', 'booking'));
    await pool.query(`UPDATE business_subscriptions SET tier = 'premium' WHERE business_id = $1`, [business]);
    const types = (res) => (typeof res.body.sections === 'string' ? JSON.parse(res.body.sections) : res.body.sections).map((s) => s.type);
    expect(types(await request(app).get(`/api/showrooms/slug/${site.slug}`))).toEqual(['hero', 'booking']);
    expect(types(await request(app).get(`/api/showrooms/${site.id}`))).toEqual(['hero', 'booking']);
    const listed = (await request(app).get('/api/showrooms').query({ owner_id: owner.id })).body.find((s) => s.id === site.id);
    expect(types({ body: listed })).toEqual(['hero', 'booking']);
    expect(types(await request(app).get(`/api/showrooms/${site.id}`).set(as(owner)))).toEqual(['hero', 'rooms', 'booking']);
    await pool.query(`UPDATE business_subscriptions SET tier = 'pro' WHERE business_id = $1`, [business]);
    expect(types(await request(app).get(`/api/showrooms/slug/${site.slug}`))).toEqual(['hero', 'rooms', 'booking']);
  });
});

describe('products', () => {
  const add = (p) => request(app).post('/api/products').set(as(p.owner)).send({ title: `P ${tag()}`, price: 5, stock: 1, business_id: p.business });
  const fill = (p, n) => pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status)
     SELECT $1, $2, 'Fill ' || n, 10, 'ETB', 1, 'draft' FROM generate_series(1, $3::int) n`, [p.owner.id, p.business, n]);
  const clear = (p) => pool.query('DELETE FROM products WHERE business_id = $1', [p.business]);

  it('50 on Free, 10,000 on Premium, 20,000 on Pro', async () => {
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
    await fill(people.pro, 19_999);
    expect((await add(people.pro)).status).toBe(201);
    const full = await add(people.pro);
    expect(full.status).toBe(403);
    expect(full.body).toMatchObject({ error: 'product_limit', limit: 20_000, requiredTier: 'enterprise' });
    for (const level of ['free', 'premium', 'pro']) await clear(people[level]);
  });

  it('services count with products', async () => {
    const p = people.free;
    await unpublishAll(p.business);
    await send(p.owner, p.business, list('hero', 'services'));
    await fill(p, 49);
    const service = () => request(app).post(`/api/businesses/${p.business}/services`).set(as(p.owner)).send({ name: `S ${tag()}`, duration_minutes: 30, price: 100 });
    expect([(await service()).status, (await service()).status, (await add(p)).status]).toEqual([201, 403, 403]);
    expect((await request(app).get('/api/subscriptions/my').query({ businessId: p.business }).set(as(p.owner))).body.item_count).toBe(50);
    await pool.query('DELETE FROM appointment_services WHERE business_id = $1', [p.business]);
    await clear(p);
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

  const openTo = (run) => eachLevel(async (p) => (await run(p)).status);

  it('coupons: from Premium; staff and deposits: Pro', async () => {
    expect(await openTo((p) => request(app).post('/api/coupons').set(as(p.owner)).send({ code: `C${tag().replace(/[^a-z0-9]/gi, '').slice(0, 10)}`, discount_type: 'percentage', discount_value: 10 })))
      .toEqual({ free: 403, premium: 201, pro: 201, ended: 403 });
    expect(await openTo((p) => request(app).post(`/api/businesses/${p.business}/staff`).set(as(p.owner)).send({ display_name: 'Hana', service_ids: [] })))
      .toEqual({ free: 403, premium: 403, pro: 201, ended: 403 });
    expect(await openTo((p) => request(app).post(`/api/businesses/${p.business}/services`).set(as(p.owner)).send({ name: 'Bridal', duration_minutes: 60, price: 900, deposit_amount: 200 })))
      .toEqual({ free: 403, premium: 403, pro: 201, ended: 403 });
  });

  it('tools a business had before stay open until its date, and only then close', async () => {
    const { owner, business } = people.free;
    const answers = async () => {
      const { body } = await request(app).get('/api/subscriptions/features').query({ business_id: business }).set(as(owner));
      return [body.features.coupons, body.features.staff_booking, body.features.live_location_tracking];
    };
    expect(await answers()).toEqual([false, false, false]);
    const other = await createUser();
    people.earlier = { owner: other, business: await newBusiness(other.id, null, 0) };
    await pool.query(`UPDATE businesses SET earlier_features_until = NOW() + INTERVAL '5 days' WHERE id = $1`, [people.earlier.business]);
    const { body } = await request(app).get('/api/subscriptions/features').query({ business_id: people.earlier.business }).set(as(other));
    expect(body.features).toMatchObject({ coupons: true, staff_booking: true, live_location_tracking: false });
  });

  it('the answer about tools is only for the owner', async () => {
    const res = await request(app).get('/api/subscriptions/features').query({ business_id: people.pro.business }).set(as(buyer));
    expect(res.status).not.toBe(200);
    expect((await request(app).get('/api/subscriptions/features')).status).toBe(401);
  });

  it('rooms by the night: visitors can book on Pro only', async () => {
    const shown = {};
    for (const level of LEVELS) {
      const { owner, business } = people[level];
      const made = await request(app).post(`/api/businesses/${business}/rooms`).set(as(owner)).send({ kind: 'room', name: 'Twin', price_per_night: 1000, max_guests: 2, units: 1 });
      expect(made.status).toBe(201);
      const from = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10); const to = new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10);
      const sent = await request(app).post('/api/direct-orders/bookings').send({ room_type_id: made.body.room.id, check_in: from, check_out: to, rooms: 1, guests: 1,
        buyer_name: 'Test Buyer', buyer_phone: '+251911000000', buyer_email: 'buyer@example.com' });
      shown[level] = sent.status;
    }
    expect(shown).toEqual({ free: 404, premium: 404, pro: 201, ended: 404 });
  });

  it('the report can be downloaded on Pro; charts are from Premium', async () => {
    expect(await eachLevel(async (p) => { const { body } = await request(app).get('/api/orders/sales-summary').query({ business_id: p.business }).set(as(p.owner)); return [body.full, body.report]; }))
      .toEqual({ free: [false, false], premium: [true, false], pro: [true, true], ended: [false, false] });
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
