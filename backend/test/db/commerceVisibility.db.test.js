'use strict';

/**
 * Business & Commerce audit 2026-11-27, against a real Postgres:
 * - F-007: a website's catalogue lists only its business's products (plus the
 *   owner's older products that belong to no business).
 * - F-008/F-009: share previews carry public place details, respect the
 *   owner's contact privacy, and the business sitemap lists public pages only.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, deleteUser, tag } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/products', require('../../routes/products'));
  app.use('/api/share-preview', require('../../routes/sharePreview'));
  return app;
}

let app; let owner; let shopA; let shopB; let legacyId; let pharmacyProduct;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  shopA = await createPublicBusiness(owner.id);
  shopB = await createPublicBusiness(owner.id);
  const { rows: [p] } = await pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category) VALUES ($1,$2,$3,60,'ETB',5,'active','medicine') RETURNING id`,
    [owner.id, shopB.businessId, `Paracetamol ${tag()}`],
  );
  pharmacyProduct = p.id;
  const { rows: [legacy] } = await pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category) VALUES ($1,NULL,$2,90,'ETB',5,'active','general') RETURNING id`,
    [owner.id, `Older product ${tag()}`],
  );
  legacyId = legacy.id;
  await pool.query(
    `UPDATE businesses SET business_type='Electronics & Appliances', business_main_category='Business & Commerce',
            business_contact_phone='+251911000700', business_address='Private house 9', latitude=9.0123456, longitude=38.7612345,
            public_contact_fields=ARRAY['business_contact_phone']
      WHERE id=$1`, [shopA.businessId]);
  await pool.query(
    `UPDATE showrooms SET sections=$2 WHERE id=$1`,
    [shopA.siteId, JSON.stringify([{ type: 'hero' }, { type: 'hours', openingHours: [{ day: 'Monday', open: true, from: '08:30', to: '20:00' }] }])]);
});

afterAll(async () => {
  await pool.query('DELETE FROM products WHERE seller_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

describe('catalogue scope (F-007)', () => {
  it('for_business lists that business and unassigned products, not the other business', async () => {
    const res = await request(app).get('/api/products').query({ seller_id: owner.id, status: 'active', for_business: shopA.businessId });
    expect(res.status).toBe(200);
    const ids = (Array.isArray(res.body) ? res.body : res.body.products).map((p) => p.id);
    expect(ids).toContain(shopA.productId);
    expect(ids).toContain(legacyId);
    expect(ids).not.toContain(pharmacyProduct);
    expect(ids).not.toContain(shopB.productId);
  });

  it('rejects a malformed business id', async () => {
    const res = await request(app).get('/api/products').query({ for_business: "x' OR 1=1 --" });
    expect(res.status).toBe(400);
  });
});

describe('place details and sitemap (F-008, F-009)', () => {
  it('gives the business type, public phone and site hours, never the private address or exact pin', async () => {
    const res = await request(app).get(`/api/share-preview/showroom/${shopA.slug}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      business_type: 'Electronics & Appliances', telephone: '+251911000700', address: null, geo: null,
      opening_hours: [{ day: 'Monday', opens: '08:30', closes: '20:00' }],
    });
    expect(JSON.stringify(res.body)).not.toMatch(/Private house|9\.0123/);
  });

  it('lists the owner of a public paid business in the business sitemap, not a private one', async () => {
    const privateOwner = await createUser();
    try {
      await createPublicBusiness(privateOwner.id, { visibility: 'private' });
      const res = await request(app).get('/api/share-preview/sitemap/businesses');
      expect(res.status).toBe(200);
      const owners = res.body.map((r) => r.owner_id);
      expect(owners).toContain(owner.id);
      expect(owners).not.toContain(privateOwner.id);
    } finally {
      await pool.query('DELETE FROM products WHERE seller_id=$1', [privateOwner.id]);
      await deleteUser(privateOwner.id);
    }
  });
});
