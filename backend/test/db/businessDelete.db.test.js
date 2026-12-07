'use strict';

/**
 * Deleting a business (profile → Edit business → Delete): the website goes
 * with it, products come off sale, orders keep their history (migrate94), and
 * paid billing receipts are kept (migrate95). Real Postgres.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const migrate94 = require('../../db/migrate94');
const migrate95 = require('../../db/migrate95');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses', require('../../routes/businesses'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

let app; let owner; let buyer; let stranger;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  buyer = await createUser();
  stranger = await createUser();
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id = $1', [owner.id]);
  for (const u of [owner, buyer, stranger]) await deleteUser(u.id);
});

describe('migrate94', () => {
  it('lets an order outlive its business, and is idempotent', async () => {
    await migrate94(pool);
    await migrate94(pool);
    const fk = await one(`SELECT confdeltype FROM pg_constraint
      WHERE conrelid='orders'::regclass AND confrelid='businesses'::regclass AND contype='f'`);
    expect(fk.confdeltype).toBe('n');
  });
});

describe('migrate95', () => {
  it('keeps receipts when a business is deleted, and is idempotent', async () => {
    await migrate95(pool);
    await migrate95(pool);
    const fk = await one(`SELECT confdeltype FROM pg_constraint
      WHERE conrelid='subscription_payments'::regclass AND confrelid='businesses'::regclass AND contype='f'`);
    expect(fk.confdeltype).toBe('n');
  });
});

describe('DELETE /api/businesses/:id', () => {
  it('removes the business and its website, archives products, keeps orders', async () => {
    const biz = await createPublicBusiness(owner.id);
    const order = await one(
      `INSERT INTO orders (buyer_id, seller_id, product_id, business_id, product_title, total_price)
       VALUES ($1, $2, $3, $4, 'Coffee', 250) RETURNING id`,
      [buyer.id, owner.id, biz.productId, biz.businessId],
    );

    const res = await request(app).delete(`/api/businesses/${biz.businessId}`).set(auth(owner));

    expect(res.status).toBe(200);
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeUndefined();
    expect(await one('SELECT 1 AS x FROM showrooms WHERE id=$1', [biz.siteId])).toBeUndefined();
    expect((await one('SELECT status, business_id FROM products WHERE id=$1', [biz.productId])))
      .toEqual({ status: 'archived', business_id: null });
    expect((await one('SELECT business_id, product_title FROM orders WHERE id=$1', [order.id])))
      .toEqual({ business_id: null, product_title: 'Coffee' });
  });

  it('refuses anyone but the owner', async () => {
    const biz = await createPublicBusiness(owner.id);
    const res = await request(app).delete(`/api/businesses/${biz.businessId}`).set(auth(stranger));
    expect(res.status).toBe(403);
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeDefined();
  });

  it('deletes a paid business but keeps its receipts, still viewable by the payer', async () => {
    const biz = await createPublicBusiness(owner.id);
    const { rows: [{ business_name: name }] } = await pool.query('SELECT business_name FROM businesses WHERE id=$1', [biz.businessId]);
    const paid = await one(
      `INSERT INTO subscription_payments (business_id, user_id, provider, provider_ref, kind, tier, months, amount, status, receipt_number)
       VALUES ($1, $2, 'chapa', $3, 'new', 'premium', 1, 500, 'paid', $4) RETURNING id`,
      [biz.businessId, owner.id, `ref-${biz.businessId}`, `NB-T-${biz.businessId.slice(0, 8)}`],
    );
    const pending = await one(
      `INSERT INTO subscription_payments (business_id, user_id, provider, provider_ref, kind, tier, months, amount)
       VALUES ($1, $2, 'chapa', $3, 'renewal', 'premium', 1, 500) RETURNING id`,
      [biz.businessId, owner.id, `ref2-${biz.businessId}`],
    );

    const res = await request(app).delete(`/api/businesses/${biz.businessId}`).set(auth(owner));

    expect(res.status).toBe(200);
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeUndefined();
    expect(await one('SELECT business_id, business_name, status FROM subscription_payments WHERE id=$1', [paid.id]))
      .toEqual({ business_id: null, business_name: name, status: 'paid' });
    // An open checkout cannot start a plan for a business that no longer exists.
    expect((await one('SELECT status FROM subscription_payments WHERE id=$1', [pending.id])).status).toBe('expired');

    const receiptApp = express();
    receiptApp.use(express.json());
    receiptApp.use('/api/subscriptions', require('../../routes/subscriptionsEtb'));
    const mine = await request(receiptApp).get(`/api/subscriptions/payments/${paid.id}/receipt`).set(auth(owner));
    expect(mine.status).toBe(200);
    expect(mine.body.business_name).toBe(name);
    const theirs = await request(receiptApp).get(`/api/subscriptions/payments/${paid.id}/receipt`).set(auth(stranger));
    expect(theirs.status).toBe(404);
    await pool.query('DELETE FROM subscription_payments WHERE user_id=$1', [owner.id]);
  });
});

describe('POST /api/businesses', () => {
  it('does not create the same business twice on a double tap', async () => {
    const body = { business_name: 'Twin Cafe', business_category: 'food' };
    const first = await request(app).post('/api/businesses').set(auth(owner)).send(body);
    const second = await request(app).post('/api/businesses').set(auth(owner)).send({ ...body, business_name: 'twin cafe ' });
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.id).toBe(first.body.id);
    const { rows } = await pool.query("SELECT id FROM businesses WHERE owner_id=$1 AND lower(business_name)='twin cafe'", [owner.id]);
    expect(rows).toHaveLength(1);
  });
});

describe('GET /api/businesses?owner_id=<me>', () => {
  it('is never cached for the owner, so a change shows at once', async () => {
    const res = await request(app).get(`/api/businesses?owner_id=${owner.id}`).set(auth(owner));
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
  });
});
