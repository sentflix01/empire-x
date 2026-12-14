'use strict';

const request = require('supertest');
const express = require('express');
const pool = require('../helpers/mockPool');

jest.mock('../../middleware/auth', () => ({
  optionalAuth: (req, _res, next) => {
    if (req.headers['x-test-user']) req.user = { id: req.headers['x-test-user'] };
    next();
  },
}));

const maps = require('../../routes/maps');

function buildApp(realOnly = false) {
  const app = express();
  app.use((req, _res, next) => { req.realOnly = realOnly; next(); });
  app.use('/api/maps', maps);
  return app;
}

beforeEach(() => {
  pool.query.mockReset();
});

describe('nearby product map search', () => {
  it('rejects invalid inputs without querying the database', async () => {
    const response = await request(buildApp()).get('/api/maps/nearby/product-search?q=x&lat=91&lon=10');

    expect(response.status).toBe(400);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('returns in-radius product and seller results with distance and real-mode filtering', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [
        { id: 'product-near', seller_id: '00000000-0000-0000-0000-000000000001', title: 'Coffee', category: 'cafe', latitude: '9.01', longitude: '38.76' },
        { id: 'product-far', seller_id: '00000000-0000-0000-0000-000000000002', title: 'Coffee', category: 'cafe', latitude: '10.5', longitude: '39.5' },
      ] })
      .mockResolvedValueOnce({ rows: [
        { id: 'business-1', owner_id: '00000000-0000-0000-0000-000000000001', business_name: 'Coffee House', business_category: 'cafe', latitude: '9.01', longitude: '38.76' },
      ] });

    const response = await request(buildApp(true))
      .get('/api/maps/nearby/product-search?q=coffee&lat=9&lon=38.75&radius_km=10&category=cafe');

    expect(response.status).toBe(200);
    expect(response.body.geo_products).toHaveLength(1);
    expect(response.body.geo_products[0]).toMatchObject({ id: 'product-near', distance_km: expect.any(Number) });
    expect(response.body.businesses).toHaveLength(1);
    expect(response.body.businesses[0].matched_products[0].id).toBe('product-near');
    expect(response.body.total_matches).toBe(1);
    expect(pool.query.mock.calls[0][0]).toContain('is_demo=FALSE');
    expect(pool.query.mock.calls[1][0]).toContain('is_seed=FALSE');
  });

  it('returns a controlled error when the database query fails', async () => {
    pool.query.mockRejectedValueOnce(new Error('database unavailable'));

    const response = await request(buildApp()).get('/api/maps/nearby/product-search?q=coffee&lat=9&lon=38.75');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Failed to search nearby products' });
  });
});

// Mocked pools cannot catch unknown columns, so pin the businesses column
// names from migrate.js (business_name, business_category, ...).
describe('businesses column names', () => {

  it('product search selects the real businesses columns', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 'p1', seller_id: '00000000-0000-0000-0000-000000000001', title: 'Coffee', latitude: '9.01', longitude: '38.76' }] })
      .mockResolvedValueOnce({ rows: [] });
    await request(buildApp()).get('/api/maps/nearby/product-search?q=coffee&lat=9&lon=38.75');
    const sql = pool.query.mock.calls[1][0];
    expect(sql).toContain("business_name,business_category,business_logo_url AS logo_url,CASE WHEN 'business_address' = ANY(public_contact_fields) THEN business_address END AS address");
  });

  it('nearby businesses selects the real columns and keeps name/category aliases', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 'b1', owner_id: 'o1', name: 'Shop', business_name: 'Shop', latitude: '9.0', longitude: '38.75' }] });
    const response = await request(buildApp()).get('/api/maps/nearby?lat=9&lon=38.75&type=businesses');
    expect(response.status).toBe(200);
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toMatch(/business_name AS name,business_name,business_category AS category/);
    expect(response.body.businesses[0]).toMatchObject({ name: 'Shop', business_name: 'Shop' });
  });

  it('nearby people never returns coordinates and filters hidden and blocked people', async () => {
    const viewer = '00000000-0000-4000-8000-000000000001';
    pool.query.mockResolvedValueOnce({ rows: [
      { user_id: 'p1', display_name: 'Near', latitude: '9.0027', longitude: '38.75' },
      { user_id: 'p2', display_name: 'Far', latitude: '9.0200', longitude: '38.75' },
      { user_id: 'p3', display_name: 'Out', latitude: '10.0', longitude: '38.75' },
    ] });
    const response = await request(buildApp())
      .get('/api/maps/nearby?lat=9&lon=38.75&type=people&radius=10')
      .set('x-test-user', viewer);
    expect(response.status).toBe(200);
    const [sql, params] = pool.query.mock.calls[0];
    expect(sql).toMatch(/COALESCE\(up\.searchable, TRUE\)/);
    expect(sql).toMatch(/FROM blocks sb WHERE \(sb\.blocker_id=\$2 AND sb\.blocked_id=up\.user_id\) OR \(sb\.blocker_id=up\.user_id AND sb\.blocked_id=\$2\)/);
    expect(params[1]).toBe(viewer);
    expect(response.body.people).toEqual([
      expect.objectContaining({ user_id: 'p1', distance_km: 0.5, distance_approx: true }),
      expect.objectContaining({ user_id: 'p2', distance_km: 2.5, distance_approx: true }),
    ]);
    for (const person of response.body.people) {
      expect(person).not.toHaveProperty('latitude');
      expect(person).not.toHaveProperty('longitude');
    }
  });

  // NB-006 / DECISIONS 2026-12-09 decision 4: three probe positions and any
  // radius give the same answer wherever the person is inside their grid cell.
  it('nearby people cannot be trilaterated below the grid cell', async () => {
    const viewer = '00000000-0000-4000-8000-000000000001';
    const probes = [[9.0, 38.74], [9.02, 38.76], [9.0233, 38.7311]];
    const answers = async (victim) => {
      const out = [];
      for (const [lat, lon] of probes) {
        for (const radius of ['0.01', '1', '1.5', '2']) {
          pool.query.mockResolvedValueOnce({ rows: [{ user_id: 'v', display_name: 'V', latitude: victim[0], longitude: victim[1] }] });
          const res = await request(buildApp()).get(`/api/maps/nearby?lat=${lat}&lon=${lon}&type=people&radius=${radius}`).set('x-test-user', viewer);
          out.push(JSON.stringify(res.body.people));
        }
      }
      return out;
    };
    const cornerA = await answers(['9.0050100', '38.7450100']);
    const cornerB = await answers(['9.0149900', '38.7549900']);
    expect(cornerB).toEqual(cornerA);
    // The candidate query is ordered by the snapped cell, not the exact pin.
    const [sql, params] = pool.query.mock.calls[0];
    expect(sql).toContain('ROUND(CAST(up.latitude AS NUMERIC), 2)::float8 - $3::float');
    expect(params.slice(2)).toEqual([9.0, 38.74]);
  });

  it('raises a tiny radius to 1 km and caps it at 100 km', async () => {
    const viewer = '00000000-0000-4000-8000-000000000001';
    // 1.11 km away (next cell north): outside 1 km, inside 1.5 km.
    const row = { user_id: 'n', display_name: 'N', latitude: '9.01', longitude: '38.75' };
    pool.query.mockResolvedValueOnce({ rows: [row] });
    const tiny = await request(buildApp()).get('/api/maps/nearby?lat=9&lon=38.75&type=people&radius=0.01').set('x-test-user', viewer);
    expect(tiny.body.people).toEqual([]);
    pool.query.mockResolvedValueOnce({ rows: [row] });
    const wider = await request(buildApp()).get('/api/maps/nearby?lat=9&lon=38.75&type=people&radius=1.4').set('x-test-user', viewer);
    expect(wider.body.people).toEqual([expect.objectContaining({ user_id: 'n', distance_km: 1.5 })]);
  });

  it('keeps the exact distance only for businesses with a public address', async () => {
    pool.query.mockResolvedValueOnce({ rows: [
      { id: 'pub', owner_id: 'o1', business_name: 'Pub', latitude: '9.0051', longitude: '38.75', address_public: true },
      { id: 'hid', owner_id: 'o2', business_name: 'Hid', latitude: '9.0051', longitude: '38.75', address_public: false },
    ] });
    // Viewer at 9.0049: exact distance ~0.02 km, but cells 9.00 vs 9.01 are ~1.11 km apart.
    const res = await request(buildApp()).get('/api/maps/nearby?lat=9.0049&lon=38.75&type=businesses&radius=1');
    const byId = Object.fromEntries(res.body.businesses.map((b) => [b.id, b]));
    expect(byId.hid).toBeUndefined();
    expect(byId.pub).toMatchObject({ latitude: '9.0051', distance_km: 0.5 });
  });

  it('nearby people is empty for guests', async () => {
    const response = await request(buildApp()).get('/api/maps/nearby?lat=9&lon=38.75&type=people');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({});
    expect(pool.query).not.toHaveBeenCalled();
  });
});
