'use strict';

/**
 * A product is found on the Nearby map at its business's place. Products are
 * created without their own coordinates (the product forms never ask for
 * them), so before the fix the map's "Search product, shop…" and its product
 * pins found nothing for any real shop (customer video capture, 14 Dec 2026).
 * The pins stay rounded to about 1 km, like every product pin.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, deleteUser, tag } = require('./helpers');

const app = express();
app.use('/api/maps', require('../../routes/maps'));

const HERE = { lat: 8.9806, lon: 38.7578 };
let owner; let shop; let word;

beforeAll(async () => {
  owner = await createUser();
  shop = await createPublicBusiness(owner.id);
  word = `milk${tag()}`.replace(/[^a-z0-9]/gi, '');
  // The shop is about 0.7 km away; its product has no coordinates of its own.
  await pool.query('UPDATE businesses SET latitude = $2, longitude = $3 WHERE id = $1', [shop.businessId, HERE.lat + 0.006, HERE.lon + 0.003]);
  await pool.query('UPDATE products SET title = $2, latitude = NULL, longitude = NULL WHERE id = $1', [shop.productId, `Fresh ${word} 1 L`]);
});

afterAll(async () => { await deleteUser(owner.id); });

describe('products take their business place on the Nearby map', () => {
  it('product search finds the product and its shop', async () => {
    const res = await request(app).get('/api/maps/nearby/product-search').query({ lat: HERE.lat, lon: HERE.lon, q: word, radius_km: 10 });
    expect(res.status).toBe(200);
    expect(res.body.geo_products.map((p) => p.id)).toContain(shop.productId);
    expect(res.body.businesses.map((b) => b.id)).toContain(shop.businessId);
    const pin = res.body.geo_products.find((p) => p.id === shop.productId);
    expect(pin.distance_km).toBeLessThanOrEqual(2);
  });

  it('the product pins list includes it too', async () => {
    const res = await request(app).get('/api/maps/nearby').query({ lat: HERE.lat, lon: HERE.lon, type: 'products', limit: 200 });
    expect(res.status).toBe(200);
    expect(res.body.products.map((p) => p.id)).toContain(shop.productId);
  });

  it('both business lists say what kind of business it is', async () => {
    await pool.query("UPDATE businesses SET business_type = 'Coffee Shop', business_main_category = 'Food & Beverage' WHERE id = $1", [shop.businessId]);
    const near = await request(app).get('/api/maps/nearby').query({ lat: HERE.lat, lon: HERE.lon, type: 'businesses', limit: 200 });
    const found = await request(app).get('/api/maps/nearby/product-search').query({ lat: HERE.lat, lon: HERE.lon, q: word, radius_km: 10 });
    for (const res of [near, found]) {
      expect(res.body.businesses.find((b) => b.id === shop.businessId)).toMatchObject({ business_type: 'Coffee Shop', business_main_category: 'Food & Beverage' });
    }
  });

  it('a product with no place and a business with no place stays off the map', async () => {
    await pool.query('UPDATE businesses SET latitude = NULL, longitude = NULL WHERE id = $1', [shop.businessId]);
    const res = await request(app).get('/api/maps/nearby/product-search').query({ lat: HERE.lat, lon: HERE.lon, q: word, radius_km: 10 });
    expect(res.body.geo_products.map((p) => p.id)).not.toContain(shop.productId);
  });
});
