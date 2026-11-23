'use strict';

/**
 * QA 2026-11-24 (re-run of the 2026-11-11 edge-input checks): a product priced
 * 1e20 and a save with a malformed target id reached Postgres and answered 500.
 * They now answer 4xx; the largest values the table can store still save.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

let app; let seller; let biz;
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/products', require('../../routes/products'));
  app.use('/api/saves', require('../../routes/saves'));
  seller = await createUser();
  biz = await createPublicBusiness(seller.id);
});

afterAll(async () => { if (seller) await deleteUser(seller.id); });

const create = (body) => request(app).post('/api/products').set(auth(seller))
  .send({ title: 'Limit test', business_id: biz.businessId, ...body });

describe('product price and stock', () => {
  it.each([
    ['price 1e20', { price: 1e20 }],
    ['price above NUMERIC(12,2)', { price: 10_000_000_000 }],
    ['stock above INTEGER', { price: 10, stock: 2_147_483_648 }],
    ['stock 1e10', { price: 10, stock: 1e10 }],
  ])('refuses %s on create with 422', async (_label, body) => {
    expect((await create(body)).status).toBe(422);
  });

  it('stores the largest price and stock the table allows', async () => {
    const res = await create({ price: 9_999_999_999.99, stock: 2_147_483_647 });
    expect(res.status).toBe(201);
    const { rows: [p] } = await pool.query('SELECT price, stock FROM products WHERE id=$1', [res.body.id ?? res.body.product?.id]);
    expect(p).toEqual({ price: '9999999999.99', stock: 2147483647 });
  });

  it('refuses out-of-range values on update with 422 and leaves the product unchanged', async () => {
    const url = `/api/products/${biz.productId}`;
    expect((await request(app).put(url).set(auth(seller)).send({ price: 1e20 })).status).toBe(422);
    expect((await request(app).put(url).set(auth(seller)).send({ stock: 1e10 })).status).toBe(422);
    const { rows: [p] } = await pool.query('SELECT price, stock FROM products WHERE id=$1', [biz.productId]);
    expect(p).toEqual({ price: '250.00', stock: 10 });
  });
});

describe('save toggle', () => {
  it('refuses a malformed target id with 400, without a database error', async () => {
    const res = await request(app).post('/api/saves/toggle').set(auth(seller)).send({ target_id: 'not-a-uuid', target_type: 'product' });
    expect(res.status).toBe(400);
  });

  it('still saves and unsaves a real product', async () => {
    const body = { target_id: biz.productId, target_type: 'product' };
    const on = await request(app).post('/api/saves/toggle').set(auth(seller)).send(body);
    expect(on.status).toBeLessThan(300);
    const off = await request(app).post('/api/saves/toggle').set(auth(seller)).send(body);
    expect(off.status).toBeLessThan(300);
  });
});
