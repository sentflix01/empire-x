'use strict';

const request = require('supertest');
const express = require('express');
const pool = require('../helpers/mockPool');

jest.mock('../../lib/businessSubscriptionPolicy', () => ({ getBusinessSubscriptionAccess: jest.fn(), withoutSectionsAbovePlan: async (rows) => rows }));
const policy = require('../../lib/businessSubscriptionPolicy');
const sharePreview = require('../../routes/sharePreview');

function buildApp() {
  const app = express();
  app.use((req, _res, next) => { req.realOnly = true; next(); });
  app.use('/api/share-preview', sharePreview);
  return app;
}

// Queries a test does not set up (the business preview's site lookup) find nothing.
beforeEach(() => { pool.query.mockReset(); pool.query.mockResolvedValue({ rows: [] }); policy.getBusinessSubscriptionAccess.mockReset(); });

describe('share previews', () => {
  it('returns only public showroom fields and never counts a view', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ title: 'Abebe Coffee', description: 'Fresh   beans\n daily', cover_image: 'https://cdn.example/c.jpg', logo_url: null, business_id: 'b1' }] });
    policy.getBusinessSubscriptionAccess.mockResolvedValueOnce({ hiddenFromPublic: false });
    const res = await request(buildApp()).get('/api/share-preview/showroom/abebe-coffee');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      title: 'Abebe Coffee', description: 'Fresh beans daily', image: 'https://cdn.example/c.jpg', category: null, business_name: null, rating: null,
      business_type: null, main_category: null, address: null, telephone: null, geo: null, opening_hours: [],
    });
    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(pool.query.mock.calls[0][0]).toMatch(/status='published'/);
    expect(pool.query.mock.calls[0][0]).toMatch(/is_seed=FALSE AND is_demo=FALSE/);
    expect(pool.query.mock.calls[0][0]).not.toMatch(/\bview_count\b/); // review_count is fine
  });

  it('hides a business whose subscription lapsed', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ title: 'Lapsed', business_id: 'b1' }] });
    policy.getBusinessSubscriptionAccess.mockResolvedValueOnce({ hiddenFromPublic: true });
    expect((await request(buildApp()).get('/api/share-preview/showroom/lapsed')).status).toBe(404);
  });

  it('returns product price and first image', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ title: 'Beans 1kg', description: null, images: '["https://cdn.example/1.jpg","https://cdn.example/2.jpg"]', price: '450.00', currency: 'ETB', business_id: null }] });
    const res = await request(buildApp()).get('/api/share-preview/product/b78f5766-11ec-46f9-8af3-ca654c22172a');
    expect(res.body).toEqual({ title: 'Beans 1kg', description: null, image: 'https://cdn.example/1.jpg', price: 450, currency: 'ETB', in_stock: false, category: null, brand: null, rating: null });
    expect(pool.query.mock.calls[0][0]).toMatch(/p.status IN \('active','sold_out'\)/);
  });

  it('adds stock, brand and rating for search-engine structured data', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ title: 'Beans', images: null, price: '100', currency: 'ETB', stock: 5, status: 'active', category: 'Food', average_rating: '4.50', review_count: 2, business_id: null, business_name: 'Abebe Coffee' }] });
    const res = await request(buildApp()).get('/api/share-preview/product/b78f5766-11ec-46f9-8af3-ca654c22172a');
    expect(res.body).toMatchObject({ in_stock: true, category: 'Food', brand: 'Abebe Coffee', rating: { average: 4.5, count: 2 } });
    expect(pool.query.mock.calls[0][0]).not.toMatch(/buyer_|contact_email|contact_phone|business_address/);
  });

  it('returns a person\'s public business for their profile page', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 'b1', business_name: 'Abebe Coffee', business_description: 'Roastery', business_category: 'Food', business_logo_url: 'https://cdn.example/l.png', business_cover_url: null, average_rating: '0', review_count: 0 }] });
    policy.getBusinessSubscriptionAccess.mockResolvedValueOnce({ hiddenFromPublic: false, visibility: 'public' });
    const res = await request(buildApp()).get('/api/share-preview/business/b78f5766-11ec-46f9-8af3-ca654c22172a');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Abebe Coffee', image: 'https://cdn.example/l.png', rating: null });
    expect(pool.query.mock.calls[0][0]).toMatch(/visibility <> 'private'/);
    expect(res.body).not.toHaveProperty('business_contact_email');
  });

  it('gives the guest view the logo and the published site, if any (audit NB-323)', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 'b1', business_name: 'Abebe Coffee', business_logo_url: 'https://cdn.example/l.png', business_cover_url: 'https://cdn.example/c.jpg', review_count: 0 }] });
    pool.query.mockResolvedValueOnce({ rows: [{ slug: 'abebe-coffee', id: 's1' }] });
    policy.getBusinessSubscriptionAccess.mockResolvedValueOnce({ hiddenFromPublic: false, visibility: 'public' });
    const res = await request(buildApp()).get('/api/share-preview/business/b78f5766-11ec-46f9-8af3-ca654c22172a');
    expect(res.body).toMatchObject({ image: 'https://cdn.example/c.jpg', logo: 'https://cdn.example/l.png', site_path: '/showroom/abebe-coffee' });
    expect(pool.query.mock.calls[1][0]).toMatch(/status = 'published'/);
    expect(pool.query.mock.calls[1][0]).toMatch(/expires_at > NOW\(\)/);
    expect(pool.query.mock.calls[1][1]).toEqual(['b1']);
  });

  it('links a site with an old, invalid slug by its id', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 'b1', business_name: 'Shop', review_count: 0 }] });
    pool.query.mockResolvedValueOnce({ rows: [{ slug: '-', id: 's9' }] });
    policy.getBusinessSubscriptionAccess.mockResolvedValueOnce({ hiddenFromPublic: false, visibility: 'public' });
    const res = await request(buildApp()).get('/api/share-preview/business/b78f5766-11ec-46f9-8af3-ca654c22172a');
    expect(res.body.site_path).toBe('/showrooms/s9');
  });

  describe('place details for search engines (audit F-008)', () => {
    const SECTIONS = JSON.stringify([
      { type: 'contact', location: 'Bole Road, Addis Ababa', phone: '+251911000100' },
      { type: 'hours', openingHours: [
        { day: 'Monday', open: true, from: '08:30', to: '20:00' },
        { day: 'Sunday', open: false, from: '08:30', to: '20:00' },
        { day: 'Tuesday', open: true, from: '8am', to: '20:00' },
      ] },
    ]);

    it('keeps a private business address and the exact pin out, uses the default-public phone', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ id: 'b1', business_name: 'Desta Electronics', business_type: 'Electronics & Appliances', business_main_category: 'Business & Commerce',
        business_address: 'House 12, private street', business_contact_phone: '+251911000200', public_contact_fields: null, latitude: '9.0123456', longitude: '38.7612345', review_count: 0 }] });
      policy.getBusinessSubscriptionAccess.mockResolvedValueOnce({ hiddenFromPublic: false, visibility: 'public' });
      const res = await request(buildApp()).get('/api/share-preview/business/b78f5766-11ec-46f9-8af3-ca654c22172a');
      expect(res.body).toMatchObject({ business_type: 'Electronics & Appliances', main_category: 'Business & Commerce', telephone: '+251911000200', address: null, geo: null });
      expect(JSON.stringify(res.body)).not.toMatch(/private street|9\.01/);
    });

    it('shows the address and exact pin only when the owner made the address public', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ id: 'b1', business_name: 'Shop', business_address: 'Bole Road', business_contact_phone: '+251911000200',
        public_contact_fields: ['business_address'], latitude: '9.01', longitude: '38.76', review_count: 0 }] });
      policy.getBusinessSubscriptionAccess.mockResolvedValueOnce({ hiddenFromPublic: false, visibility: 'public' });
      const res = await request(buildApp()).get('/api/share-preview/business/b78f5766-11ec-46f9-8af3-ca654c22172a');
      // Phone not chosen as public here: it stays out.
      expect(res.body).toMatchObject({ address: 'Bole Road', telephone: null, geo: { latitude: 9.01, longitude: 38.76 } });
    });

    it('fills the address, phone and valid opening hours from the published site sections', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ title: 'Desta', business_id: 'b1', sections: SECTIONS, business_address: null, business_contact_phone: null, public_contact_fields: [] }] });
      policy.getBusinessSubscriptionAccess.mockResolvedValueOnce({ hiddenFromPublic: false });
      const res = await request(buildApp()).get('/api/share-preview/showroom/desta');
      expect(res.body).toMatchObject({ address: 'Bole Road, Addis Ababa', telephone: '+251911000100',
        opening_hours: [{ day: 'Monday', opens: '08:30', closes: '20:00' }] });
    });
  });

  describe('sitemap of public business pages (audit F-009)', () => {
    it('lists owners of non-private businesses with a live paid plan', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ owner_id: 'u1', updated_at: '2026-11-27T10:00:00.000Z' }] });
      const res = await request(buildApp()).get('/api/share-preview/sitemap/businesses');
      expect(res.status).toBe(200);
      expect(res.body).toEqual([{ owner_id: 'u1', updated_at: '2026-11-27T10:00:00.000Z' }]);
      const sql = pool.query.mock.calls[0][0];
      expect(sql).toMatch(/visibility <> 'private'/);
      expect(sql).toMatch(/tier <> 'freemium'/);
      expect(sql).toMatch(/is_seed=FALSE AND is_demo=FALSE/);
    });
  });

  it('404s a person without a public business, and malformed ids', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    expect((await request(buildApp()).get('/api/share-preview/business/b78f5766-11ec-46f9-8af3-ca654c22172a')).status).toBe(404);
    expect((await request(buildApp()).get('/api/share-preview/business/not-a-uuid')).status).toBe(404);
  });

  it('404s an unknown product', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    expect((await request(buildApp()).get('/api/share-preview/product/76272dc4-faf6-4073-8711-f58c736830d2')).status).toBe(404);
  });
});
