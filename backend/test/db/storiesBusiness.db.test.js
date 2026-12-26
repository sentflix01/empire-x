'use strict';

/**
 * Personal and business stories (owner, 25 Dec 2026; DECISIONS 2026-12-25, migrate140):
 * - `?kind=personal` lists stories without a business and needs a sign-in;
 * - `?kind=business` lists business stories with the business name and logo, and guests may
 *   read it, except stories of private businesses;
 * - only the business's owner may post as it: anyone else, or a bad id, gets 404 and nothing
 *   is stored; without business_id the story is personal, as before;
 * - deleting the business deletes its stories;
 * - a business without a live plan is hidden from everyone else, and so are its stories (its owner
 *   still sees them); posting a story for it answers 403 BUSINESS_NOT_LIVE (owner, 26 Dec 2026).
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

let app; let owner; let other; let biz; let privateBiz; let lapsedBizId;
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const ids = (res) => (Array.isArray(res.body) ? res.body.map((s) => s.id) : []);

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/stories', require('../../routes/stories'));
  [owner, other] = [await createUser(), await createUser()];
  biz = await createPublicBusiness(owner.id);
  privateBiz = await createPublicBusiness(owner.id, { visibility: 'private' });
  // No plan at all: not listed to anyone else (utils/crud.ts paidBusinessClause).
  ({ rows: [{ id: lapsedBizId }] } = await pool.query(
    "INSERT INTO businesses (owner_id, business_name, business_category, visibility) VALUES ($1, 'DB Test Lapsed', 'shop', 'public') RETURNING id",
    [owner.id],
  ));
});

afterAll(async () => { for (const u of [owner, other]) if (u) await deleteUser(u.id); });

beforeEach(async () => { await pool.query('DELETE FROM stories WHERE user_id = ANY($1::uuid[])', [[owner.id, other.id]]); });

const insert = async (userId, businessId = null) => (await pool.query(
  "INSERT INTO stories (user_id, media_url, media_type, caption, business_id) VALUES ($1, '/uploads/s.jpg', 'image', 'S', $2) RETURNING id",
  [userId, businessId],
)).rows[0].id;

describe('listing by kind', () => {
  it('separates personal and business stories and names the business', async () => {
    const personal = await insert(owner.id);
    const business = await insert(owner.id, biz.businessId);
    const p = await request(app).get('/api/stories?kind=personal').set(auth(other));
    const b = await request(app).get('/api/stories?kind=business').set(auth(other));
    expect(ids(p)).toContain(personal); expect(ids(p)).not.toContain(business);
    expect(ids(b)).toContain(business); expect(ids(b)).not.toContain(personal);
    const row = b.body.find((s) => s.id === business);
    expect(row.business_id).toBe(biz.businessId);
    expect(row.business_name).toMatch(/^DB Test Shop/);
    // Without kind, both, as before.
    expect(ids(await request(app).get('/api/stories').set(auth(other)))).toEqual(expect.arrayContaining([personal, business]));
  });

  it('lets guests read public business stories only', async () => {
    const personal = await insert(owner.id);
    const business = await insert(owner.id, biz.businessId);
    const hidden = await insert(owner.id, privateBiz.businessId);
    const b = await request(app).get('/api/stories?kind=business');
    expect(b.status).toBe(200);
    expect(ids(b)).toContain(business);
    expect(ids(b)).not.toContain(hidden);
    expect(ids(b)).not.toContain(personal);
    expect((await request(app).get(`/api/stories/user/${owner.id}?kind=business`)).status).toBe(200);
    for (const url of ['/api/stories?kind=personal', '/api/stories', `/api/stories/user/${owner.id}`]) {
      expect((await request(app).get(url)).status).toBe(401);
    }
  });
});

describe('posting as a business', () => {
  it('lets the owner post as their business', async () => {
    const res = await request(app).post('/api/stories').set(auth(owner)).send({ media_url: '/uploads/b.jpg', business_id: biz.businessId });
    expect(res.status).toBe(201);
    expect(res.body.business_id).toBe(biz.businessId);
  });

  it.each([
    ['someone else\'s business', () => biz.businessId],
    ['a business that does not exist', () => '00000000-0000-4000-8000-000000000000'],
    ['an id that is not a UUID', () => 'not-a-uuid'],
  ])('answers 404 for %s and stores nothing', async (_label, businessId) => {
    const res = await request(app).post('/api/stories').set(auth(other)).send({ media_url: '/uploads/x.jpg', business_id: businessId() });
    expect(res.status).toBe(404);
    const { rows: [{ n }] } = await pool.query('SELECT COUNT(*)::int AS n FROM stories WHERE user_id=$1', [other.id]);
    expect(n).toBe(0);
  });

  it('keeps a story without business_id personal', async () => {
    const res = await request(app).post('/api/stories').set(auth(other)).send({ media_url: '/uploads/p.jpg' });
    expect(res.status).toBe(201);
    expect(res.body.business_id).toBeNull();
  });

  it('deletes a business\'s stories with the business', async () => {
    const extra = await createPublicBusiness(owner.id);
    const story = await insert(owner.id, extra.businessId);
    await pool.query('DELETE FROM products WHERE business_id=$1', [extra.businessId]);
    await pool.query('DELETE FROM showrooms WHERE business_id=$1', [extra.businessId]);
    await pool.query('DELETE FROM businesses WHERE id=$1', [extra.businessId]);
    const { rows } = await pool.query('SELECT 1 FROM stories WHERE id=$1', [story]);
    expect(rows).toHaveLength(0);
  });
});

describe('a business without a live plan', () => {
  it('hides its stories from everyone but the owner', async () => {
    const live = await insert(owner.id, biz.businessId);
    const lapsed = await insert(owner.id, lapsedBizId);
    for (const res of [
      await request(app).get('/api/stories?kind=business'),
      await request(app).get('/api/stories?kind=business').set(auth(other)),
      await request(app).get(`/api/stories/user/${owner.id}?kind=business`).set(auth(other)),
    ]) {
      expect(ids(res)).toContain(live);
      expect(ids(res)).not.toContain(lapsed);
    }
    expect(ids(await request(app).get('/api/stories?kind=business').set(auth(owner)))).toEqual(expect.arrayContaining([live, lapsed]));
  });

  it('shows them again once the plan is live', async () => {
    const lapsed = await insert(owner.id, lapsedBizId);
    await pool.query(
      `INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end)
       VALUES ($1, 'pro', 'active', NOW(), NOW() + INTERVAL '30 days')`, [lapsedBizId]);
    try {
      expect(ids(await request(app).get('/api/stories?kind=business'))).toContain(lapsed);
    } finally {
      await pool.query('DELETE FROM business_subscriptions WHERE business_id=$1', [lapsedBizId]);
    }
  });

  it('refuses a new story for it with 403 BUSINESS_NOT_LIVE and stores nothing', async () => {
    const res = await request(app).post('/api/stories').set(auth(owner)).send({ media_url: '/uploads/l.jpg', business_id: lapsedBizId });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('BUSINESS_NOT_LIVE');
    const { rows: [{ n }] } = await pool.query('SELECT COUNT(*)::int AS n FROM stories WHERE business_id=$1', [lapsedBizId]);
    expect(n).toBe(0);
  });
});
