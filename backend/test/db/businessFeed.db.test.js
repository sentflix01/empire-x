'use strict';

/**
 * The Business feed endpoint: nearest first, friend tags, the same visibility
 * rules as the business and site lists, rounded distances. Real Postgres.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/feed', require('../../routes/feed'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const HERE = { lat: 9.03, lon: 38.75 };

let app; let viewer; let near; let far; let nopin; let hidden; let unpaidOwner; let siteLess;
let siteLessBiz; let nearBiz; let farBiz; let nopinBiz; let privateBiz; let unpaidBiz;

async function follow(a, b) {
  await pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [a.id, b.id]);
}

async function allItems(query, headers = {}) {
  const items = [];
  let offset = 0;
  for (let i = 0; i < 40 && offset !== null; i++) {
    const res = await request(app).get('/api/feed/businesses').query({ ...query, limit: 30, offset }).set(headers);
    expect(res.status).toBe(200);
    items.push(...res.body.items);
    offset = res.body.next_offset;
  }
  return items;
}
const bizIdOf = (item) => (item.type === 'business' ? item.record.id : item.record.business_id);

beforeAll(async () => {
  app = buildApp();
  [viewer, near, far, nopin, hidden, unpaidOwner, siteLess] = await Promise.all([createUser(), createUser(), createUser(), createUser(), createUser(), createUser(), createUser()]);
  ({ businessId: siteLessBiz } = await createPublicBusiness(siteLess.id));
  await pool.query('DELETE FROM showrooms WHERE business_id=$1', [siteLessBiz]);
  await pool.query('UPDATE businesses SET latitude=9.031, longitude=38.751 WHERE id=$1', [siteLessBiz]);
  ({ businessId: nearBiz } = await createPublicBusiness(near.id));
  ({ businessId: farBiz } = await createPublicBusiness(far.id));
  ({ businessId: nopinBiz } = await createPublicBusiness(nopin.id));
  ({ businessId: privateBiz } = await createPublicBusiness(hidden.id, { visibility: 'private' }));
  const { rows: [u] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, visibility, latitude, longitude) VALUES ($1, $2, 'shop', 'public', 9.031, 38.751) RETURNING id`,
    [unpaidOwner.id, `DB Test Unpaid ${tag()}`],
  );
  unpaidBiz = u.id;
  await pool.query('UPDATE businesses SET latitude=9.031, longitude=38.751 WHERE id=$1', [nearBiz]); // ~0.15 km
  await pool.query('UPDATE businesses SET latitude=9.05, longitude=38.80 WHERE id=$1', [farBiz]); // ~5.8 km
  await pool.query('UPDATE businesses SET latitude=9.031, longitude=38.751 WHERE id=$1', [privateBiz]);
  await follow(viewer, near); await follow(near, viewer); // friends
  await follow(viewer, far); // following only
});

afterAll(async () => {
  for (const u of [viewer, near, far, nopin, hidden, unpaidOwner, siteLess]) await deleteUser(u.id);
});

describe('GET /api/feed/businesses', () => {
  it('needs a point to sort by distance', async () => {
    const res = await request(app).get('/api/feed/businesses').query({ sort: 'nearest' });
    expect(res.status).toBe(400);
  });

  it('puts the nearest business first and those without a pin after the ones with one', async () => {
    const items = await allItems({ sort: 'nearest', ...HERE }, auth(viewer));
    const ids = items.map(bizIdOf);
    const iNear = ids.indexOf(nearBiz), iFar = ids.indexOf(farBiz), iNopin = ids.indexOf(nopinBiz);
    expect(iNear).toBeGreaterThanOrEqual(0);
    expect(iNear).toBeLessThan(iFar);
    expect(iFar).toBeLessThan(iNopin);
    // Each business shows once, as its site; the distance comes from the business's pin.
    const nearItem = items.find((i) => bizIdOf(i) === nearBiz);
    expect(nearItem.distance_km).toBe(0.5);
    expect(items.find((i) => bizIdOf(i) === farBiz).distance_km % 0.5).toBe(0);
    expect(items.find((i) => bizIdOf(i) === nopinBiz).distance_km).toBeNull();
  });

  it('keeps to the distance the viewer chose', async () => {
    const ids = (await allItems({ sort: 'nearest', radius_km: 2, ...HERE }, auth(viewer))).map(bizIdOf);
    expect(ids).toContain(nearBiz);
    expect(ids).not.toContain(farBiz); // ~5.8 km
    expect(ids).not.toContain(nopinBiz); // no pin, so no distance
    expect((await allItems({ sort: 'nearest', radius_km: 10, ...HERE }, auth(viewer))).map(bizIdOf)).toContain(farBiz);
    for (const radius_km of [0, 101, 'far']) {
      expect((await request(app).get('/api/feed/businesses').query({ sort: 'nearest', radius_km, ...HERE })).status).toBe(400);
    }
  });

  it('never sends the exact pin of a private address', async () => {
    const items = await allItems({ sort: 'nearest', ...HERE }, auth(viewer));
    // A business without a site is sent as a business record; its pin is rounded.
    const pinItem = items.find((i) => i.type === 'business' && i.record.id === siteLessBiz);
    expect(Number(pinItem.record.latitude)).toBe(9.03);
  });

  it('tags friends (mutual follows) and people the viewer follows', async () => {
    const items = await allItems({ sort: 'recent' }, auth(viewer));
    expect(items.find((i) => bizIdOf(i) === nearBiz).relationship).toBe('friend');
    expect(items.find((i) => bizIdOf(i) === farBiz).relationship).toBe('following');
    expect(items.find((i) => bizIdOf(i) === nopinBiz).relationship).toBeNull();
  });

  it('sends owner details in one map', async () => {
    const res = await request(app).get('/api/feed/businesses').query({ sort: 'nearest', ...HERE, limit: 30 }).set(auth(viewer));
    const first = res.body.items[0];
    expect(res.body.owners[first.record.owner_id]).toBeTruthy();
  });

  it('keeps unpaid businesses out, and private ones out for guests', async () => {
    const guest = (await allItems({ sort: 'recent' })).map(bizIdOf);
    expect(guest).toContain(nearBiz);
    expect(guest).not.toContain(privateBiz);
    expect(guest).not.toContain(unpaidBiz);
    const member = (await allItems({ sort: 'recent' }, auth(viewer))).map(bizIdOf);
    expect(member).toContain(privateBiz);
    expect(member).not.toContain(unpaidBiz);
  });

  it('shows a business with its own site once, as the site, even when the titles differ', async () => {
    // The helper's site is "DB Test Site …" for the business "DB Test Shop …".
    // A second, business-profile card would carry the template's sample sections.
    const items = (await allItems({ sort: 'recent' }, auth(viewer))).filter((i) => bizIdOf(i) === nearBiz);
    expect(items).toHaveLength(1);
    expect(items[0].type).toBe('showroom');
  });

  it('gives guests no relationship tags', async () => {
    const items = await allItems({ sort: 'recent' });
    expect(items.every((i) => i.relationship === null)).toBe(true);
  });
});

// Audit NB-014: nearest first used to consider only the newest 300 businesses
// and 300 sites, so a near business stopped showing once 300 newer ones existed.
describe('GET /api/feed/businesses nearest first with many newer businesses', () => {
  let crowd;
  beforeAll(async () => {
    crowd = await createUser();
    // 320 paid public businesses with published sites, all newer and ~52 km away.
    const { rows } = await pool.query(
      `INSERT INTO businesses (owner_id, business_name, business_category, visibility, latitude, longitude, created_at)
       SELECT $1, 'DB Test Crowd ' || g || ' ' || $2, 'shop', 'public', 9.5, 38.75, NOW() + (g || ' seconds')::interval
       FROM generate_series(1, 320) g RETURNING id`,
      [crowd.id, tag()],
    );
    const ids = rows.map((r) => r.id);
    await pool.query(
      `INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end)
       SELECT id, 'premium', 'active', NOW(), NOW() + INTERVAL '30 days' FROM unnest($1::uuid[]) id`,
      [ids],
    );
    await pool.query(
      `INSERT INTO showrooms (owner_id, business_id, title, category, sections, status, slug, created_at)
       SELECT $1, id, 'DB Test Crowd Site ' || n, 'Business & Commerce', '[{"type":"hero"}]', 'published',
              'db-test-crowd-' || $2 || '-' || n, NOW() + (n || ' seconds')::interval
       FROM unnest($3::uuid[]) WITH ORDINALITY AS t(id, n)`,
      [crowd.id, tag(), ids],
    );
  });
  afterAll(async () => { await deleteUser(crowd.id); });

  it('still finds the nearest business first', async () => {
    const res = await request(app).get('/api/feed/businesses').query({ sort: 'nearest', ...HERE, limit: 10 }).set(auth(viewer));
    expect(res.status).toBe(200);
    const ids = res.body.items.map(bizIdOf);
    expect(ids).toContain(nearBiz);
    expect(res.body.items[0].distance_km).toBe(0.5);
  });

  it('applies the radius in the query, so near businesses are all found', async () => {
    const ids = (await allItems({ sort: 'nearest', radius_km: 10, ...HERE }, auth(viewer))).map(bizIdOf);
    expect(ids).toEqual(expect.arrayContaining([nearBiz, farBiz, siteLessBiz]));
    expect(ids).toHaveLength(new Set(ids).size);
  });
});

describe('GET /api/feed/businesses sends only what a card draws (audit NB-511)', () => {
  let owner; let bizId;
  const big = 'x'.repeat(60000);
  beforeAll(async () => {
    owner = await createUser();
    ({ businessId: bizId } = await createPublicBusiness(owner.id));
    await pool.query('UPDATE businesses SET latitude=9.0301, longitude=38.7501 WHERE id=$1', [bizId]);
    const sections = [
      { type: 'hero', title: 'Welcome' },
      { type: 'contact', location: 'Bole' },
      { type: 'products', title: 'Shop' },
      { type: 'faq', body: big },
      { type: 'team', body: big },
      { type: 'testimonials', body: big },
    ];
    await pool.query(
      `UPDATE showrooms SET sections=$2, spotlight_mode=NULL, removal_reason='old note', view_count=7 WHERE business_id=$1`,
      [bizId, JSON.stringify(sections)],
    );
  });
  afterAll(async () => { await deleteUser(owner.id); });

  it('drops sections the card never draws and keeps the response small', async () => {
    const res = await request(app).get('/api/feed/businesses').query({ sort: 'nearest', ...HERE, radius_km: 1, limit: 30 });
    expect(res.status).toBe(200);
    const item = res.body.items.find((i) => i.type === 'showroom' && i.record.business_id === bizId);
    expect(item).toBeDefined();
    const types = JSON.parse(item.record.sections).map((s) => s.type);
    expect(types).toEqual(['hero', 'contact', 'products']);
    // Whole rows carried ~180,000 characters for this one card.
    expect(JSON.stringify(item).length).toBeLessThan(5000);
    // Moderation and counter columns stay on the server.
    expect(item.record).not.toHaveProperty('removal_reason');
    expect(item.record).not.toHaveProperty('view_count');
    expect(item.record).toHaveProperty('spotlight_mode');
    expect(item.record).toHaveProperty('slug');
  });

  it('keeps the sections the owner chose for the Spotlight', async () => {
    await pool.query(`UPDATE showrooms SET spotlight_mode='carousel', spotlight_section_ids='["faq"]'::jsonb WHERE business_id=$1`, [bizId]);
    const res = await request(app).get('/api/feed/businesses').query({ sort: 'nearest', ...HERE, radius_km: 1, limit: 30 });
    const item = res.body.items.find((i) => i.type === 'showroom' && i.record.business_id === bizId);
    expect(JSON.parse(item.record.sections).map((s) => s.type)).toEqual(['hero', 'contact', 'products', 'faq']);
  });
});
