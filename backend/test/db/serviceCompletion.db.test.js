'use strict';

/**
 * Paid services go straight to completed (owner decision 12 Dec 2026): a tour, stay, rental,
 * event, catering or quote order ends when it has happened, not when it is shipped. Goods keep
 * processing → shipped → delivered, and the customer cannot complete a service order.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/orders', require('../../routes/orders'));
  return app;
}

let app; let seller; let buyer; let biz;
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const setStatus = (id, status, u) => request(app).put(`/api/orders/${id}`).set(auth(u)).send({ status });
const paidOrder = async (productType, status = 'paid') => (await pool.query(
  `INSERT INTO orders (seller_id, business_id, buyer_id, product_title, product_type, quantity, unit_price, total_price, currency, status, payment_provider)
   VALUES ($1,$2,$3,'Test',$4,1,3000,3000,'ETB',$5,'direct') RETURNING id`, [seller.id, biz.id, buyer.id, productType, status])).rows[0].id;

beforeAll(async () => {
  app = buildApp();
  seller = await createUser(); buyer = await createUser();
  biz = await createPublicBusiness(seller.id);
});

afterAll(async () => {
  await pool.query('DELETE FROM notifications WHERE user_id = ANY($1)', [[seller.id, buyer.id]]);
  await pool.query('DELETE FROM orders WHERE seller_id = $1', [seller.id]);
  for (const u of [seller, buyer]) await deleteUser(u.id);
});

describe('completing a paid service', () => {
  it.each(['room', 'rental', 'tour', 'event', 'catering', 'quote'])('the owner completes a paid %s order', async (kind) => {
    const id = await paidOrder(kind);
    const res = await setStatus(id, 'completed', seller);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('completed');
  });

  it('also from "confirmed"', async () => {
    expect((await setStatus(await paidOrder('tour', 'confirmed'), 'completed', seller)).status).toBe(200);
  });

  it('goods still go through processing; an unpaid service cannot be completed', async () => {
    expect((await setStatus(await paidOrder('service'), 'completed', seller)).status).toBe(403);
    expect((await setStatus(await paidOrder('product'), 'completed', seller)).status).toBe(403);
    expect((await setStatus(await paidOrder('tour', 'awaiting_payment'), 'completed', seller)).status).toBe(403);
    expect((await setStatus(await paidOrder('tour'), 'processing', seller)).status).toBe(200);
  });

  it('the customer cannot complete it', async () => {
    expect((await setStatus(await paidOrder('tour'), 'completed', buyer)).status).toBe(403);
  });
});
