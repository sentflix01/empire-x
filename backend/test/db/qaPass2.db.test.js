'use strict';

/**
 * QA pass of 24 Dec 2026, orders and payments: regression tests for the fixes
 * in routes/directOrders.ts, routes/orders.ts and lib/subscriptionPayments.ts.
 * Real Postgres and the real routes; only email and Chapa's answer are simulated.
 * Each test failed before its fix.
 */
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../lib/chapaClient', () => ({ ...jest.requireActual('../../lib/chapaClient'), verifyTransaction: jest.fn() }));

const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');
const { addMonths, quote } = require('../../lib/subscriptionBilling');
const { confirmPayment } = require('../../lib/subscriptionPayments');
const chapa = require('../../lib/chapaClient');

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const statusOf = async (id) => (await one('SELECT status FROM orders WHERE id = $1', [id])).status;

let app; let seller; let buyer; let biz; const extraUsers = [];

/** An order row from buyer to seller; `extra` sets any other column. */
async function order(extra = {}) {
  const row = { buyer_id: buyer.id, seller_id: seller.id, business_id: biz.businessId, product_title: 'QA item', quantity: 1, total_price: 100, status: 'pending', payment_provider: 'direct', ...extra };
  const keys = Object.keys(row);
  return (await one(`INSERT INTO orders (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`, Object.values(row))).id;
}

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId', require('../../routes/giftCards'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  app.use('/api/orders', require('../../routes/orders'));
  // The app's own error middleware: an upload over its limits is answered 400 before anything is recorded.
  app.use(require('../../lib/errorCollector').errorMiddleware);
  [seller, buyer] = await Promise.all([createUser(), createUser()]);
  biz = await createPublicBusiness(seller.id);
  await pool.query(
    `INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number)
     VALUES ($1, 'mobile_money', 'telebirr', 'DB Test', '0911000666')`, [biz.businessId],
  );
});
afterAll(async () => {
  const ids = [seller, buyer, ...extraUsers].map((u) => u.id);
  await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM orders WHERE seller_id = ANY($1::uuid[])', [ids]);
  await pool.query("DELETE FROM subscription_payments WHERE user_id = ANY($1::uuid[]) OR provider_ref LIKE 'qa2-%'", [ids]);
  for (const id of ids) await deleteUser(id);
});

describe('direct orders', () => {
  it('a lapsed hold can no longer be confirmed as paid or priced (HOLD_LAPSED)', async () => {
    const lapsed = "NOW() - INTERVAL '1 minute'";
    const unpaid = await order({ status: 'awaiting_payment' });
    const request_ = await order({ status: 'requested', total_price: 0 });
    await pool.query(`UPDATE orders SET payment_expires_at = ${lapsed} WHERE id = ANY($1::uuid[])`, [[unpaid, request_]]);

    const conf = await request(app).post(`/api/direct-orders/${unpaid}/confirm-payment`).set(auth(seller));
    expect(conf.status).toBe(409);
    expect(conf.body.code).toBe('HOLD_LAPSED');
    expect(await statusOf(unpaid)).toBe('awaiting_payment');

    const price = await request(app).post(`/api/direct-orders/${request_}/set-price`).set(auth(seller)).send({ unit_price: 500 });
    expect(price.status).toBe(409);
    expect(price.body.code).toBe('HOLD_LAPSED');
    expect(await statusOf(request_)).toBe('requested');
  });

  it('resending the code of a paid gift order that never got one issues its first code', async () => {
    const offer = await request(app).post(`/api/businesses/${biz.businessId}/gift-offers`).set(auth(seller)).send({ kind: 'gift_card', name: 'QA card', price: 500 });
    expect(offer.status).toBe(201);
    const bought = await request(app).post('/api/direct-orders/gifts')
      .send({ offer_id: offer.body.offer.id, buyer_name: 'Gift Buyer', buyer_phone: '+251911000555', buyer_email: `qa2-gift-${tag()}@example.test` });
    expect(bought.status).toBe(201);
    const id = bought.body.order.id;
    expect((await request(app).post(`/api/direct-orders/${id}/confirm-payment`).set(auth(seller))).status).toBe(200);
    // A fault after the payment was confirmed: no code row.
    await pool.query('DELETE FROM gift_codes WHERE order_id = $1', [id]);

    const res = await request(app).post(`/api/direct-orders/${id}/resend-gift-code`).set(auth(seller));
    expect(res.status).toBe(200);
    expect(res.body.sent).toBe(true);
    expect((await pool.query('SELECT 1 FROM gift_codes WHERE order_id = $1', [id])).rows).toHaveLength(1);
  });

  it('a receipt upload with too many text fields is refused (multer limits)', async () => {
    const placed = await request(app).post('/api/direct-orders')
      .send({ product_id: biz.productId, quantity: 1, buyer_name: 'Guest', buyer_phone: '+251911000555', buyer_email: `qa2-guest-${tag()}@example.test` });
    expect(placed.status).toBe(201);
    let req = request(app).post(`/api/direct-orders/link/${placed.body.access_token}/report-payment`);
    for (let i = 0; i < 10; i += 1) req = req.field(i === 0 ? 'reference' : `extra${i}`, `REF${i}`);
    const res = await req;
    // Refused before the order is touched, as the sender's mistake (400), not a server fault.
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('LIMIT_FIELD_COUNT');
    expect(await statusOf(placed.body.order.id)).toBe('awaiting_payment');
  });
});

describe('orders', () => {
  it('the seller never sees the idempotency key, in the list or one order', async () => {
    const id = await order({ idempotency_key: `qa2-key-${tag()}` });
    const list = await request(app).get(`/api/orders?seller_id=${seller.id}`).set(auth(seller));
    expect(list.status).toBe(200);
    const rows = list.body.data ?? list.body.orders ?? list.body;
    const mine = rows.find((o) => o.id === id);
    expect(mine).toBeDefined();
    expect(mine).not.toHaveProperty('idempotency_key');
    const single = await request(app).get(`/api/orders/${id}`).set(auth(seller));
    expect(single.status).toBe(200);
    expect(single.body).not.toHaveProperty('idempotency_key');
  });

  it('a buyer disputes only an order whose payment was confirmed', async () => {
    const unpaid = await order({ status: 'confirmed' });
    const refused = await request(app).put(`/api/orders/${unpaid}`).set(auth(buyer)).send({ status: 'disputed' });
    expect(refused.status).toBe(403);
    expect(await statusOf(unpaid)).toBe('confirmed');

    const paid = await order({ status: 'paid', payment_confirmed_at: new Date() });
    const allowed = await request(app).put(`/api/orders/${paid}`).set(auth(buyer)).send({ status: 'disputed' });
    expect(allowed.status).toBe(200);
    expect(await statusOf(paid)).toBe('disputed');
  });

  it('a status change decided on a status that changed meanwhile is refused', async () => {
    const id = await order({ status: 'pending', payment_provider: 'cod' });
    // Hold the row, let the seller's confirm read "pending" and wait on the lock, then cancel and release.
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM orders WHERE id = $1 FOR UPDATE', [id]);
      const confirm = request(app).put(`/api/orders/${id}`).set(auth(seller)).send({ status: 'confirmed' }).then((r) => r);
      let waiting = false;
      for (let i = 0; i < 100 && !waiting; i += 1) {
        const { rows } = await client.query(
          'SELECT 1 FROM pg_stat_activity WHERE pg_backend_pid() = ANY(pg_blocking_pids(pid))',
        );
        waiting = rows.length > 0;
        if (!waiting) await new Promise((r) => setTimeout(r, 50));
      }
      expect(waiting).toBe(true);
      await client.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [id]);
      await client.query('COMMIT');
      const res = await confirm;
      expect(res.status).toBe(409);
    } finally {
      await client.query('ROLLBACK').catch(() => undefined); // never hand back a client inside a transaction
      client.release();
    }
    expect(await statusOf(id)).toBe('cancelled');
  });
});

describe('subscription payments', () => {
  it('two paid first checkouts at once both count: about two months', async () => {
    const owner = await createUser();
    extraUsers.push(owner);
    const { id: business } = await one(`INSERT INTO businesses (owner_id, business_name, business_category) VALUES ($1, $2, 'shop') RETURNING id`, [owner.id, `QA2 ${tag()}`]);
    const q = quote(null, 'pro', 1);
    const refs = [`qa2-${tag()}`, `qa2-${tag()}`];
    for (const ref of refs) {
      await pool.query(
        `INSERT INTO subscription_payments (business_id, user_id, provider, provider_ref, kind, tier, months, amount, currency, status)
         VALUES ($1, $2, 'chapa', $3, $4, $5, $6, $7, 'ETB', 'pending')`, [business, owner.id, ref, q.kind, q.tier, q.months, q.amount]);
    }
    chapa.verifyTransaction.mockResolvedValue({ paid: true, status: 'success', currency: 'ETB', amount: q.amount });
    const outcomes = await Promise.all(refs.map((ref) => confirmPayment(ref)));
    expect(outcomes.map((o) => o.outcome)).toEqual(['paid', 'paid']);
    const sub = await one('SELECT current_period_end FROM business_subscriptions WHERE business_id = $1', [business]);
    // One month after another, each stopping at the month's last day: 31 Dec, 31 Jan, 28 Feb. setMonth(+2) gives 3 March.
    const twoMonths = addMonths(addMonths(new Date(), 1), 1);
    expect(Math.abs(new Date(sub.current_period_end) - twoMonths)).toBeLessThan(3 * 86_400_000);
    await pool.query('DELETE FROM notifications WHERE user_id = $1', [owner.id]);
  });
});
