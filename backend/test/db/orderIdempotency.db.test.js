'use strict';

/**
 * Order creation reliability, real Postgres:
 * - NB-047: an Idempotency-Key makes a retried or concurrent duplicate request
 *   return the first order (COD and direct-payment), never a second one;
 * - NB-048: a COD order and its stock reservation commit or roll back together.
 */
const crypto = require('crypto');
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');
const migrate98 = require('../../db/migrate98');
const migrate103 = require('../../db/migrate103');
const { hashToken } = require('../../routes/directOrders');

function buildApp() {
  const app = express();
  // One proxy hop, so each guest test can come from its own address and stay
  // under the guest order rate limit (10 per 15 minutes per address).
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use('/api/orders', require('../../routes/orders'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}

let app; let seller; let buyer; let biz;
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const stock = async () => Number((await pool.query('SELECT stock FROM products WHERE id = $1', [biz.productId])).rows[0].stock);
const ordersOf = async (buyerId) => (await pool.query('SELECT id, status FROM orders WHERE buyer_id = $1 ORDER BY created_at', [buyerId])).rows;
const cod = (key, body = {}) => {
  const r = request(app).post('/api/orders').set(auth(buyer));
  if (key !== undefined) r.set('Idempotency-Key', key);
  return r.send({ product_id: biz.productId, quantity: 1, buyer_name: 'Key Buyer', ...body });
};
const contact = { buyer_name: 'Direct Key Buyer', buyer_phone: '+251911000888', buyer_email: 'direct-key@example.test' };

beforeAll(async () => {
  await migrate98(pool);
  await migrate103(pool);
  app = buildApp();
  seller = await createUser(); buyer = await createUser();
  biz = await createPublicBusiness(seller.id);
  await pool.query(
    `INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number)
     VALUES ($1, 'mobile_money', 'telebirr', 'DB Test', '0911000666')`, [biz.businessId],
  );
});

beforeEach(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id = $1', [seller.id]);
  await pool.query("UPDATE products SET stock = 10, status = 'active' WHERE id = $1", [biz.productId]);
});

afterAll(async () => {
  await pool.query('DELETE FROM notifications WHERE user_id = ANY($1)', [[seller.id, buyer.id]]);
  await pool.query('DELETE FROM orders WHERE seller_id = $1', [seller.id]);
  for (const u of [seller, buyer]) await deleteUser(u.id);
});

describe('migrate98', () => {
  it('is idempotent and adds the per-buyer unique key and the lease table', async () => {
    await migrate98(pool);
    const idx = await pool.query(`SELECT indexdef FROM pg_indexes WHERE indexname = 'uq_orders_buyer_idempotency_key'`);
    expect(idx.rows[0].indexdef).toMatch(/UNIQUE INDEX .* \(buyer_id, idempotency_key\)/);
    expect((await pool.query(`SELECT to_regclass('job_leases') AS t`)).rows[0].t).toBe('job_leases');
  });
});

describe('COD order Idempotency-Key (NB-047)', () => {
  it('returns the same order with the same status on a retry, and reserves stock once', async () => {
    const key = `cod-${tag()}-retry`;
    const first = await cod(key);
    const second = await cod(key);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.headers['idempotent-replayed']).toBe('true');
    expect(second.body.id).toBe(first.body.id);
    expect(await ordersOf(buyer.id)).toHaveLength(1);
    expect(await stock()).toBe(9);
  });

  it('creates one order when the same key arrives concurrently', async () => {
    const key = `cod-${tag()}-race`;
    const results = await Promise.all([cod(key), cod(key), cod(key)]);
    expect(results.map((r) => r.status)).toEqual([201, 201, 201]);
    expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
    expect(await ordersOf(buyer.id)).toHaveLength(1);
    expect(await stock()).toBe(9);
  });

  it('keeps requests without a key, or with different keys, separate', async () => {
    await cod(undefined); await cod(undefined);
    // At most 3 pending COD orders per product (NB-551): the seller confirms the first two.
    await pool.query("UPDATE orders SET status = 'confirmed' WHERE buyer_id = $1", [buyer.id]);
    await cod(`cod-${tag()}-a`); await cod(`cod-${tag()}-b`);
    expect(await ordersOf(buyer.id)).toHaveLength(4);
  });

  it('refuses a malformed key, and a key reused for a different order', async () => {
    for (const bad of ['short', 'x'.repeat(129), 'has spaces in it', 'semi;colon-key']) {
      expect((await cod(bad)).status).toBe(422);
    }
    const key = `cod-${tag()}-reuse`;
    expect((await cod(key)).status).toBe(201);
    const reused = await cod(key, { quantity: 2 });
    expect(reused.status).toBe(422);
    expect(await ordersOf(buyer.id)).toHaveLength(1);
  });

  it('scopes keys to the buyer', async () => {
    const other = await createUser();
    try {
      const key = `cod-${tag()}-shared`;
      const mine = await cod(key);
      const theirs = await request(app).post('/api/orders').set(auth(other)).set('Idempotency-Key', key)
        .send({ product_id: biz.productId, quantity: 1 });
      expect(theirs.status).toBe(201);
      expect(theirs.body.id).not.toBe(mine.body.id);
      expect(theirs.body.buyer_id).toBe(other.id);
    } finally {
      await pool.query('DELETE FROM orders WHERE buyer_id = $1', [other.id]);
      await deleteUser(other.id);
    }
  });
});

describe('COD order and stock reservation in one transaction (NB-048)', () => {
  const fn = `nb048_fail_reservation_${process.pid}`;
  afterEach(async () => {
    await pool.query(`DROP TRIGGER IF EXISTS ${fn} ON order_inventory_reservations`);
    await pool.query(`DROP FUNCTION IF EXISTS ${fn}()`);
  });

  it('leaves no order behind when the reservation fails', async () => {
    await pool.query(`CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'simulated crash during reservation'; END $$`);
    await pool.query(`CREATE TRIGGER ${fn} BEFORE INSERT ON order_inventory_reservations FOR EACH ROW EXECUTE FUNCTION ${fn}()`);
    const res = await cod(`cod-${tag()}-crash`);
    expect(res.status).toBe(500);
    expect(await ordersOf(buyer.id)).toEqual([]);
    expect(await stock()).toBe(10);
  });

  it('leaves no cancelled order behind when stock runs out under a race', async () => {
    await pool.query('UPDATE products SET stock = 1 WHERE id = $1', [biz.productId]);
    const results = await Promise.all([cod(undefined), cod(undefined), cod(undefined)]);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    const rows = await ordersOf(buyer.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('pending');
    expect(await stock()).toBe(0);
  });
});

describe('direct order Idempotency-Key (NB-047)', () => {
  const direct = (key, user) => {
    const r = request(app).post('/api/direct-orders');
    if (user) r.set(auth(user));
    if (key) r.set('Idempotency-Key', key);
    return r.send({ product_id: biz.productId, quantity: 1, ...contact });
  };

  it('returns the signed-in buyer\'s first order and the same private link on a retry (decision 9)', async () => {
    const key = `direct-${tag()}`;
    const first = await direct(key, buyer);
    const [second, third] = await Promise.all([direct(key, buyer), direct(key, buyer)]);
    expect(first.status).toBe(201);
    expect(first.body.access_token).toEqual(expect.any(String));
    for (const r of [second, third]) {
      expect(r.status).toBe(201);
      expect(r.body.order.id).toBe(first.body.order.id);
      expect(r.body.access_token).toBe(first.body.access_token);
      expect(r.body.order_url).toBe(first.body.order_url);
      expect(r.body.payment_accounts).toHaveLength(1);
    }
    expect(await ordersOf(buyer.id)).toHaveLength(1);
    expect(await stock()).toBe(9);
  });

  it('creates one order when the same key arrives concurrently', async () => {
    const key = `direct-${tag()}-race`;
    const results = await Promise.all([direct(key, buyer), direct(key, buyer), direct(key, buyer)]);
    expect(results.map((r) => r.status)).toEqual([201, 201, 201]);
    expect(new Set(results.map((r) => r.body.order.id)).size).toBe(1);
    expect(new Set(results.map((r) => r.body.access_token)).size).toBe(1);
    expect(await ordersOf(buyer.id)).toHaveLength(1);
  });

  it('still answers a replay of an order made before links were derived, without a link', async () => {
    const key = `direct-${tag()}-legacy`;
    const first = await direct(key, buyer);
    // An order created by the batch-1 code stored the hash of a random token.
    await pool.query('UPDATE orders SET access_token_hash = $2 WHERE id = $1', [first.body.order.id, hashToken('legacy-random-token-0123456789')]);
    const again = await direct(key, buyer);
    expect(again.status).toBe(201);
    expect(again.body.order.id).toBe(first.body.order.id);
    expect(again.body.access_token).toBeNull();
    expect(again.body.order_url).toBeNull();
  });
});

// DECISIONS 2026-12-09 App batch, decision 9.
describe('guest direct order Idempotency-Key', () => {
  const guestKey = () => `guest-${crypto.randomUUID()}`; // 42 characters
  let ip = 0;
  beforeEach(() => { ip += 1; });
  const guest = (key, body = {}) => {
    const r = request(app).post('/api/direct-orders').set('X-Forwarded-For', `198.51.100.${ip}`);
    if (key) r.set('Idempotency-Key', key);
    return r.send({ product_id: biz.productId, quantity: 1, ...contact, ...body });
  };
  const guestOrders = async () => (await pool.query(
    'SELECT id, idempotency_key, access_token_hash FROM orders WHERE seller_id = $1 AND buyer_id IS NULL ORDER BY created_at', [seller.id],
  )).rows;
  const linkStatus = async (token) => (await request(app).get(`/api/direct-orders/link/${token}`)).status;

  it('makes one order for two requests with the same key, and both carry the same order link', async () => {
    const key = guestKey();
    const first = await guest(key);
    const second = await guest(key);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.headers['idempotent-replayed']).toBe('true');
    expect(second.body.order.id).toBe(first.body.order.id);
    expect(second.body.access_token).toBe(first.body.access_token);
    expect(second.body.order_url).toBe(first.body.order_url);
    expect(await guestOrders()).toHaveLength(1);
    expect(await stock()).toBe(9);
    expect(await linkStatus(first.body.access_token)).toBe(200);
  });

  it('creates one order when the same guest key arrives concurrently', async () => {
    const key = guestKey();
    const results = await Promise.all([guest(key), guest(key), guest(key)]);
    expect(results.map((r) => r.status)).toEqual([201, 201, 201]);
    expect(new Set(results.map((r) => r.body.order.id)).size).toBe(1);
    expect(new Set(results.map((r) => r.body.access_token)).size).toBe(1);
    expect(await guestOrders()).toHaveLength(1);
  });

  it('refuses the same key with a different email or quantity', async () => {
    const key = guestKey();
    expect((await guest(key)).status).toBe(201);
    expect((await guest(key, { buyer_email: 'someone-else@example.test' })).status).toBe(422);
    expect((await guest(key, { quantity: 2 })).status).toBe(422);
    expect(await guestOrders()).toHaveLength(1);
  });

  it('treats the same email in another letter case as the same guest', async () => {
    const key = guestKey();
    const first = await guest(key);
    const again = await guest(key, { buyer_email: contact.buyer_email.toUpperCase() });
    expect(again.status).toBe(201);
    expect(again.body.order.id).toBe(first.body.order.id);
  });

  it('refuses a guest key shorter than 32 characters, and a malformed one', async () => {
    expect((await guest('short-guest-key-1234567890')).status).toBe(422);
    expect((await guest('bad key')).status).toBe(422);
    expect(await guestOrders()).toHaveLength(0);
  });

  it('keeps guest requests without a key separate', async () => {
    await guest(undefined); await guest(undefined);
    const rows = await guestOrders();
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.idempotency_key === null)).toBe(true);
  });

  it('honours a guest key for 24 hours only; a later repeat makes a new order', async () => {
    const key = guestKey();
    const first = await guest(key);
    await pool.query("UPDATE orders SET created_at = NOW() - INTERVAL '25 hours' WHERE id = $1", [first.body.order.id]);
    const later = await guest(key);
    expect(later.status).toBe(201);
    expect(later.headers['idempotent-replayed']).toBeUndefined();
    expect(later.body.order.id).not.toBe(first.body.order.id);
    expect(later.body.access_token).not.toBe(first.body.access_token);
    const rows = await guestOrders();
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.id === first.body.order.id).idempotency_key).toBeNull();
    // The first order's link still works: its stored hash is unchanged.
    expect(await linkStatus(first.body.access_token)).toBe(200);
  });

  it('scopes guest keys apart from signed-in keys', async () => {
    const key = guestKey();
    const asGuest = await guest(key);
    const signedIn = await request(app).post('/api/direct-orders').set(auth(buyer)).set('Idempotency-Key', key)
      .send({ product_id: biz.productId, quantity: 1, ...contact });
    expect(signedIn.status).toBe(201);
    expect(signedIn.body.order.id).not.toBe(asGuest.body.order.id);
  });

  it('stores only the link hash, so the row and the key alone do not give the link', async () => {
    const key = guestKey();
    const first = await guest(key);
    const [row] = await guestOrders();
    expect(row.access_token_hash).toBe(hashToken(first.body.access_token));
    expect(JSON.stringify(row)).not.toContain(first.body.access_token);
    const guessed = crypto.createHmac('sha256', 'not-the-server-secret').update(`order-link-v1\n${key}\n${row.id}`).digest('base64url');
    expect(guessed).not.toBe(first.body.access_token);
  });

  it('the database refuses a short guest key and a second guest order with the same key', async () => {
    const insert = (key) => pool.query(
      `INSERT INTO orders (seller_id, product_title, total_price, status, buyer_email, buyer_phone, access_token_hash, idempotency_key)
       VALUES ($1, 'x', 1, 'awaiting_payment', 'a@example.test', '+251911000000', $2, $3)`,
      [seller.id, hashToken(`t-${tag()}`), key],
    );
    await expect(insert('short-key-123')).rejects.toMatchObject({ constraint: 'orders_guest_idempotency_key_length' });
    const key = guestKey();
    await insert(key);
    await expect(insert(key)).rejects.toMatchObject({ constraint: 'uq_orders_guest_idempotency_key' });
  });
});

describe('migrate103', () => {
  it('is idempotent and adds the guest key index', async () => {
    await migrate103(pool);
    const idx = await pool.query(`SELECT indexdef FROM pg_indexes WHERE indexname = 'uq_orders_guest_idempotency_key'`);
    expect(idx.rows[0].indexdef).toMatch(/UNIQUE INDEX .* \(idempotency_key\) WHERE .*buyer_id IS NULL/);
  });
});
