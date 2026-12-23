'use strict';

/**
 * GET /api/orders/sales-summary (Business Analytics totals), real Postgres:
 * every order counts (not only the newest 100), a business keeps its room,
 * tour and menu orders (no product), currencies are never added together, and
 * a seller sees only their own figures.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/orders', require('../../routes/salesSummary'));
  app.use('/api/orders', require('../../routes/orders'));
  return app;
}

let app; let seller; let other; let shopper; let shop; let hotel; let theirs;
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const summary = (u, query = {}) => request(app).get('/api/orders/sales-summary').query(query).set(auth(u));

/** Adds `count` orders. Defaults: a paid 10 ETB product order of `shop`, 30 days old. */
const addOrders = async ({ sellerId = seller.id, businessId = null, productId = null, status = 'paid', total = 10, currency = 'ETB', count = 1, at = "NOW() - INTERVAL '30 days'", type = 'product', title = 'Item' }) => {
  const { rows } = await pool.query(
    `INSERT INTO orders (buyer_id, seller_id, business_id, product_id, product_title, product_type, quantity, total_price, currency, status, buyer_name, created_at)
     SELECT $1, $2, $3, $4, $5, $6, 1, $7, $8, $9, 'Sum Buyer', ${at} FROM generate_series(1, $10::int) RETURNING id`,
    [shopper.id, sellerId, businessId, productId, title, type, total, currency, status, count],
  );
  return rows.map((r) => r.id);
};

beforeAll(async () => {
  app = buildApp();
  seller = await createUser(); other = await createUser(); shopper = await createUser();
  shop = await createPublicBusiness(seller.id);
  hotel = await createPublicBusiness(seller.id);
  theirs = await createPublicBusiness(other.id);
  await pool.query('UPDATE products SET view_count = 300 WHERE id = $1', [shop.productId]);
  await pool.query('UPDATE products SET view_count = 7 WHERE id = $1', [hotel.productId]);

  await addOrders({ businessId: shop.businessId, productId: shop.productId, count: 120 }); // more than one API page
  await addOrders({ productId: shop.productId, total: 5 }); // an old order without business_id: its product says which shop
  await addOrders({ businessId: shop.businessId, productId: shop.productId, status: 'cancelled', total: 999 });
  await addOrders({ businessId: shop.businessId, productId: shop.productId, status: 'payment_reported', total: 999 });
  await addOrders({ businessId: hotel.businessId, type: 'room', total: 2500.5, at: 'NOW()', title: 'Double room' });
  await addOrders({ businessId: hotel.businessId, type: 'tour', total: 40, currency: 'USD', at: 'NOW()', title: 'City tour' });
  await addOrders({ sellerId: other.id, businessId: theirs.businessId, productId: theirs.productId, total: 7777 });
  // One order with two products: the second is only in order_items.
  const [cart] = await addOrders({ businessId: hotel.businessId, productId: shop.productId, status: 'pending', total: 1 });
  await pool.query(
    `INSERT INTO order_items (order_id, product_id, title, quantity, unit_price, line_total) VALUES ($1,$2,'A',1,1,1), ($1,$3,'B',1,0,0)`,
    [cart, shop.productId, hotel.productId],
  );
  await pool.query("INSERT INTO saves (user_id, target_id, target_type) VALUES ($1,$2,'product'), ($1,$3,'product')", [shopper.id, shop.productId, theirs.productId]);
});

afterAll(async () => {
  await pool.query('DELETE FROM saves WHERE user_id = $1', [shopper.id]);
  await pool.query('DELETE FROM orders WHERE seller_id = ANY($1)', [[seller.id, other.id]]);
  for (const u of [seller, other, shopper]) await deleteUser(u.id);
});

describe('GET /api/orders/sales-summary', () => {
  it('counts every order and keeps currencies apart', async () => {
    const res = await summary(seller);
    expect(res.status).toBe(200);
    expect(res.body.total_orders).toBe(126);
    expect(res.body.revenue).toEqual([{ currency: 'ETB', amount: 3705.5 }, { currency: 'USD', amount: 40 }]);
    expect(res.body.product_views).toBe(307);
    expect(res.body.product_count).toBe(2);
    expect(res.body.product_saves).toBe(1);
    const byStatus = Object.fromEntries(res.body.by_status.map((s) => [s.status, s.count]));
    expect(byStatus).toEqual({ paid: 123, cancelled: 1, payment_reported: 1, pending: 1 });
  });

  it('keeps room and tour orders when one business is chosen', async () => {
    const res = await summary(seller, { business_id: hotel.businessId });
    expect(res.body.total_orders).toBe(3);
    expect(res.body.revenue).toEqual([{ currency: 'ETB', amount: 2500.5 }, { currency: 'USD', amount: 40 }]);
    expect(res.body.recent_orders.map((o) => o.product_title).sort()).toEqual(['City tour', 'Double room', 'Item']);
    expect(Object.keys(res.body.recent_orders[0]).sort()).toEqual(['buyer_name', 'created_at', 'currency', 'id', 'product_title', 'quantity', 'status', 'total_price']);
  });

  it('counts an old order without a business through its product', async () => {
    const res = await summary(seller, { business_id: shop.businessId });
    expect(res.body.total_orders).toBe(123);
    expect(res.body.revenue).toEqual([{ currency: 'ETB', amount: 1205 }]);
    expect(res.body.paid_product_orders).toBe(121);
  });

  it('gives seven days ending today, in Addis Ababa time', async () => {
    const res = await summary(seller);
    expect(res.body.last_7_days).toHaveLength(7);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa' }).format(new Date());
    const last = res.body.last_7_days[6];
    expect(last.date).toBe(today);
    expect(last.orders).toBe(2);
    expect(last.saves).toBe(1);
    expect(last.revenue).toEqual([{ currency: 'ETB', amount: 2500.5 }, { currency: 'USD', amount: 40 }]);
    expect(res.body.last_7_days[0]).toMatchObject({ orders: 0, saves: 0, revenue: [] });
  });

  it('counts orders per product, including products that are one line of a bigger order', async () => {
    const { body } = await summary(seller);
    const orders = Object.fromEntries(body.products.map((p) => [p.id, p.orders]));
    expect(orders).toEqual({ [shop.productId]: 124, [hotel.productId]: 1 });
    expect(body.products[0]).toMatchObject({ id: shop.productId, view_count: 300, saves: 1, currency: 'ETB' });
  });

  it("refuses strangers, malformed ids and another seller's business", async () => {
    expect((await request(app).get('/api/orders/sales-summary')).status).toBe(401);
    expect((await summary(seller, { business_id: 'nope' })).status).toBe(422);
    expect((await summary(seller, { business_id: theirs.businessId })).status).toBe(404);
  });

  it('counts only orders whose money was received as revenue', async () => {
    const all = ['pending', 'paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'disputed', 'payment_failed',
      'refunded', 'return_requested', 'return_approved', 'awaiting_payment', 'payment_reported', 'expired', 'requested'];
    for (const status of all) await addOrders({ sellerId: other.id, businessId: theirs.businessId, status, total: 1 });
    const { body } = await summary(other);
    expect(body.revenue).toEqual([{ currency: 'ETB', amount: 7777 + 5 }]); // paid, processing, shipped, delivered, completed
    expect(body.total_orders).toBe(1 + all.length);
  });

  it('answers zeros for someone with no sales', async () => {
    const { body } = await summary(shopper);
    expect(body).toMatchObject({ total_orders: 0, revenue: [], by_status: [], products: [], recent_orders: [], product_views: 0 });
  });
});
