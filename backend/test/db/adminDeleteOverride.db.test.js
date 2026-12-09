'use strict';

/**
 * Admin "delete user" override, real Postgres (DECISIONS 2026-12-09 App
 * batch, decision 7): open orders and a wallet balance still block; an admin
 * may override with a reason only when every open order is unpaid and the
 * wallet is empty. The override cancels the unpaid orders, releases their
 * stock, notifies the other party and writes `user.delete.override`.
 */
const request = require('supertest');
const express = require('express');

jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));

const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { sendCustomEmail } = require('../../utils/mailer');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/admin', require('../../routes/admin'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const REASON = 'Scam account confirmed by two reports; buyer orders unpaid';

let app; let admin; const users = [];
const newUser = async () => { const u = await createUser(); users.push(u); return u; };

/** A direct order from buyer to seller in the given status, optionally holding one unit of stock. */
async function order(sellerId, buyerId, status, { productId = null, reservedQty = 0, reportedAt = null, guestEmail = null } = {}) {
  const row = await one(
    `INSERT INTO orders (buyer_id, seller_id, product_id, product_title, quantity, total_price, status, payment_provider,
                         buyer_email, buyer_phone, access_token_hash, payment_reported_at)
     VALUES ($1, $2, $3, 'Override test item', 1, 100, $4, 'direct', $5, $6, $7, $8) RETURNING id`,
    [buyerId, sellerId, productId, status, guestEmail, guestEmail ? '+251911000123' : null,
      guestEmail ? require('crypto').randomBytes(16).toString('hex') : null, reportedAt],
  );
  if (reservedQty) {
    await pool.query(
      `INSERT INTO order_inventory_reservations (order_id, product_id, quantity, status) VALUES ($1, $2, $3, 'reserved')`,
      [row.id, productId, reservedQty],
    );
    await pool.query('UPDATE products SET stock = stock - $2 WHERE id = $1', [productId, reservedQty]);
  }
  return row.id;
}
const del = (user, body) => request(app).delete(`/api/admin/users/${user.id}`).set(auth(admin)).send(body ?? {});
const statusOf = async (id) => (await one('SELECT status FROM orders WHERE id = $1', [id])).status;
const isDeleted = async (user) => (await one('SELECT deleted_at FROM users WHERE id = $1', [user.id])).deleted_at !== null;

beforeAll(async () => {
  app = buildApp();
  admin = await newUser();
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
});
afterAll(async () => {
  const ids = users.map((u) => u.id);
  await pool.query('DELETE FROM orders WHERE buyer_id = ANY($1::uuid[]) OR seller_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM wallets WHERE user_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  await pool.query('DELETE FROM products WHERE seller_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM showrooms WHERE owner_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM business_subscriptions WHERE business_id IN (SELECT id FROM businesses WHERE owner_id = ANY($1::uuid[]))', [ids]);
  await pool.query('DELETE FROM businesses WHERE owner_id = ANY($1::uuid[])', [ids]);
  for (const id of ids) await deleteUser(id);
});

describe('admin delete user override (decision 7)', () => {
  it('keeps the block without override and says the override is available', async () => {
    const seller = await newUser(); const buyer = await newUser();
    const id = await order(seller.id, buyer.id, 'awaiting_payment');
    const res = await del(seller, { reason: REASON });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'OPEN_ORDERS', overridable: true });
    expect(res.body.open_orders).toEqual([{ id, status: 'awaiting_payment', role: 'seller', unpaid: true }]);
    expect(await statusOf(id)).toBe('awaiting_payment');
    expect(await isDeleted(seller)).toBe(false);
  });

  it('requires a reason of at least 20 characters to override', async () => {
    const seller = await newUser(); const buyer = await newUser();
    const id = await order(seller.id, buyer.id, 'awaiting_payment');
    for (const body of [{ override: true }, { override: true, reason: 'too short' }]) {
      const res = await del(seller, body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('OVERRIDE_REASON_REQUIRED');
    }
    expect(await statusOf(id)).toBe('awaiting_payment');
    expect(await isDeleted(seller)).toBe(false);
  });

  it('cancels unpaid orders, releases their stock, notifies the other party and audits the reason', async () => {
    const seller = await newUser(); const buyer = await newUser(); const sellerToo = await newUser();
    const biz = await createPublicBusiness(seller.id);
    const awaiting = await order(seller.id, buyer.id, 'awaiting_payment', { productId: biz.productId, reservedQty: 2 });
    const requested = await order(seller.id, buyer.id, 'requested');
    const guest = await order(seller.id, null, 'awaiting_payment', { guestEmail: 'override-guest@example.test' });
    const expiredUnpaid = await order(seller.id, buyer.id, 'expired');
    const done = await order(seller.id, buyer.id, 'completed');
    // As a buyer, an unpaid order to another seller is cancelled too.
    const asBuyer = await order(sellerToo.id, seller.id, 'awaiting_payment');
    expect(Number((await one('SELECT stock FROM products WHERE id = $1', [biz.productId])).stock)).toBe(8);

    const res = await del(seller, { override: true, reason: REASON });
    expect(res.status).toBe(200);
    expect(new Set(res.body.cancelled_order_ids)).toEqual(new Set([awaiting, requested, guest, asBuyer]));
    for (const id of [awaiting, requested, guest, asBuyer]) expect(await statusOf(id)).toBe('cancelled');
    expect(await statusOf(expiredUnpaid)).toBe('expired');
    expect(await statusOf(done)).toBe('completed');
    expect(Number((await one('SELECT stock FROM products WHERE id = $1', [biz.productId])).stock)).toBe(10);
    expect((await one('SELECT status FROM order_inventory_reservations WHERE order_id = $1', [awaiting])).status).toBe('released');
    expect(await isDeleted(seller)).toBe(true);

    const notes = await pool.query("SELECT user_id FROM notifications WHERE type = 'order' AND title LIKE 'Order cancelled:%' AND user_id = ANY($1::uuid[])", [[buyer.id, sellerToo.id]]);
    expect(notes.rows.filter((r) => r.user_id === buyer.id)).toHaveLength(2);
    expect(notes.rows.filter((r) => r.user_id === sellerToo.id)).toHaveLength(1);
    expect(sendCustomEmail).toHaveBeenCalledWith('override-guest@example.test', expect.any(String), expect.any(String));

    const audit = await pool.query("SELECT metadata FROM audit_logs WHERE action = 'user.delete.override' AND entity_id = $1", [seller.id]);
    expect(audit.rows).toHaveLength(1);
    const meta = typeof audit.rows[0].metadata === 'string' ? JSON.parse(audit.rows[0].metadata) : audit.rows[0].metadata;
    expect(meta.reason).toBe(REASON);
    expect(new Set(meta.cancelled_order_ids)).toEqual(new Set([awaiting, requested, guest, asBuyer]));
  });

  it.each([
    ['paid'], ['payment_reported'], ['pending'], ['shipped'], ['disputed'],
  ])('still blocks with override when an open order is %s, and changes nothing', async (status) => {
    const seller = await newUser(); const buyer = await newUser();
    const unpaid = await order(seller.id, buyer.id, 'awaiting_payment');
    const paid = await order(seller.id, buyer.id, status);
    const res = await del(seller, { override: true, reason: REASON });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'OPEN_ORDERS', overridable: false });
    expect(res.body.open_orders.find((o) => o.id === paid).unpaid).toBe(false);
    expect(await statusOf(unpaid)).toBe('awaiting_payment');
    expect(await statusOf(paid)).toBe(status);
    expect(await isDeleted(seller)).toBe(false);
  });

  it('blocks when an expired order had a reported payment', async () => {
    const seller = await newUser(); const buyer = await newUser();
    await order(seller.id, buyer.id, 'expired', { reportedAt: new Date() });
    const res = await del(seller, { override: true, reason: REASON });
    expect(res.status).toBe(409);
    expect(res.body.overridable).toBe(false);
  });

  it('never overrides a wallet balance', async () => {
    const user = await newUser();
    await pool.query('INSERT INTO wallets (user_id, balance) VALUES ($1, 25)', [user.id]);
    const res = await del(user, { override: true, reason: REASON });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'WALLET_BALANCE', overridable: false });
    expect(await isDeleted(user)).toBe(false);
  });

  it('deletes normally, with a plain user.delete audit row, when nothing blocks', async () => {
    const user = await newUser();
    const res = await del(user, { override: true, reason: REASON });
    expect(res.status).toBe(200);
    expect(res.body.cancelled_order_ids).toEqual([]);
    expect((await pool.query("SELECT 1 FROM audit_logs WHERE action = 'user.delete' AND entity_id = $1", [user.id])).rows).toHaveLength(1);
    expect((await pool.query("SELECT 1 FROM audit_logs WHERE action = 'user.delete.override' AND entity_id = $1", [user.id])).rows).toHaveLength(0);
  });
});
