'use strict';

const request = require('supertest');
const express = require('express');
const pool = require('../helpers/mockPool');

jest.mock('../../lib/businessSubscriptionPolicy', () => ({ getBusinessSubscriptionAccess: jest.fn() }));
const policy = require('../../lib/businessSubscriptionPolicy');
const sharePreview = require('../../routes/sharePreview');

function buildApp() {
  const app = express();
  app.use((req, _res, next) => { req.realOnly = true; next(); });
  app.use('/api/share-preview', sharePreview);
  return app;
}

beforeEach(() => { pool.query.mockReset(); policy.getBusinessSubscriptionAccess.mockReset(); });

describe('share previews', () => {
  it('returns only public showroom fields and never counts a view', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ title: 'Abebe Coffee', description: 'Fresh   beans\n daily', cover_image: 'https://cdn.example/c.jpg', logo_url: null, business_id: 'b1' }] });
    policy.getBusinessSubscriptionAccess.mockResolvedValueOnce({ hiddenFromPublic: false });
    const res = await request(buildApp()).get('/api/share-preview/showroom/abebe-coffee');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ title: 'Abebe Coffee', description: 'Fresh beans daily', image: 'https://cdn.example/c.jpg', category: null, business_name: null, rating: null });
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
    expect(pool.query.mock.calls[0][0]).not.toMatch(/contact_|business_address/);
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
