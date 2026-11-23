'use strict';

/**
 * Real-SQL checks for the QA audit changes (22 Nov 2026): verified-purchase
 * reviews, cart stock limits, batched profile/business lookups, the AI
 * workspace snapshot and the share-preview fields used for structured data.
 */
const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { buildWorkspaceContext } = require('../../lib/aiWorkspaceContext');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  for (const [path, mod] of [
    ['/api/reviews', 'reviews'], ['/api/cart', 'cart'], ['/api/profiles', 'profiles'],
    ['/api/businesses', 'businesses'], ['/api/share-preview', 'sharePreview'],
  ]) app.use(path, require(`../../routes/${mod}`));
  return app;
}

let app; let seller; let buyer; let other; let shop;

beforeAll(async () => {
  app = buildApp();
  seller = await createUser();
  buyer = await createUser();
  other = await createUser();
  shop = await createPublicBusiness(seller.id);
  await pool.query(
    `INSERT INTO orders (buyer_id, seller_id, product_id, product_title, quantity, total_price, currency, status)
     VALUES ($1, $2, $3, 'DB Test Coffee', 2, 500, 'ETB', 'paid')`,
    [buyer.id, seller.id, shop.productId],
  );
});

afterAll(async () => {
  for (const u of [buyer, other, seller]) if (u) await deleteUser(u.id);
});

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });

describe('verified-purchase reviews', () => {
  it('refuses a review without a paid order', async () => {
    const res = await request(app).post('/api/reviews').set(auth(other)).send({ product_id: shop.productId, rating: 5 });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('REVIEW_REQUIRES_PURCHASE');
  });

  it('accepts a buyer and links the order', async () => {
    const res = await request(app).post('/api/reviews').set(auth(buyer)).send({ product_id: shop.productId, rating: 4, comment: 'Good' });
    expect(res.status).toBe(201);
    expect(res.body.order_id).toBeTruthy();
    const { rows: [p] } = await pool.query('SELECT review_count FROM products WHERE id = $1', [shop.productId]);
    expect(p.review_count).toBe(1);
  });
});

describe('cart stock limit', () => {
  it('stops adds and updates above stock (10)', async () => {
    const add = await request(app).post('/api/cart/add').set(auth(buyer)).send({ product_id: shop.productId, quantity: 8 });
    expect(add.status).toBe(201);
    const more = await request(app).post('/api/cart/add').set(auth(buyer)).send({ product_id: shop.productId, quantity: 3 });
    expect(more.status).toBe(400);
    expect(more.body.code).toBe('INSUFFICIENT_STOCK');
    const tooMany = await request(app).put(`/api/cart/${add.body.id}`).set(auth(buyer)).send({ quantity: 16 });
    expect(tooMany.status).toBe(400);
    const ok = await request(app).put(`/api/cart/${add.body.id}`).set(auth(buyer)).send({ quantity: 10 });
    expect(ok.status).toBe(200);
  });
});

describe('batched lookups', () => {
  it('returns profiles for several users in one request', async () => {
    const res = await request(app).get(`/api/profiles?user_ids=${seller.id},${buyer.id},not-a-uuid`).set(auth(other));
    expect(res.status).toBe(200);
    expect(new Set(res.body.map((p) => p.user_id))).toEqual(new Set([seller.id, buyer.id]));
  });

  it('returns businesses for several owners in one request', async () => {
    const res = await request(app).get(`/api/businesses?owner_ids=${seller.id},${buyer.id}`).set(auth(other));
    expect(res.status).toBe(200);
    expect(res.body.map((b) => b.owner_id)).toContain(seller.id);
    expect(res.body.every((b) => b.owner_id === seller.id)).toBe(true);
  });
});

describe('AI workspace snapshot', () => {
  it('runs every query and reports the seller\'s own data and search hits', async () => {
    const ctx = await buildWorkspaceContext({
      userId: seller.id, realOnly: true, message: 'coffee sales',
      page: '/products/[id]', entityId: shop.productId,
    });
    expect(ctx.text).toContain('Product on the current page');
    expect(ctx.text).toContain('User\'s products');
    expect(ctx.text).toMatch(/paid: 1 orders, 500 ETB/);
    expect(ctx.text).toContain('Search results for: coffee');
    expect(ctx.sources.some((s) => s.href === `/products/${shop.productId}`)).toBe(true);
    // No query failed (each failure is logged and drops its section).
    expect(ctx.text).not.toContain('None listed yet.');
  });

  it('shows a buyer their purchases, not the seller\'s sales', async () => {
    const ctx = await buildWorkspaceContext({ userId: buyer.id, realOnly: true, message: 'my orders' });
    expect(ctx.text).toContain('most recent purchases');
    expect(ctx.text).not.toContain('most recent sales');
  });
});

describe('share preview structured-data fields', () => {
  it('adds stock, brand and rating for a public product', async () => {
    const res = await request(app).get(`/api/share-preview/product/${shop.productId}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ in_stock: true, category: 'food', rating: { count: 1 } });
    expect(res.body.brand).toMatch(/DB Test Shop/);
  });

  it('adds the business name for a public site', async () => {
    const res = await request(app).get(`/api/share-preview/showroom/${shop.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.business_name).toMatch(/DB Test Shop/);
  });
});

describe('profile business preview', () => {
  it('describes a seller\'s public business and 404s a person without one', async () => {
    const res = await request(app).get(`/api/share-preview/business/${seller.id}`);
    expect(res.status).toBe(200);
    expect(res.body.title).toMatch(/DB Test Shop/);
    expect((await request(app).get(`/api/share-preview/business/${other.id}`)).status).toBe(404);
  });
});
