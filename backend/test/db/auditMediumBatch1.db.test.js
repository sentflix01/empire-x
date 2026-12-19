'use strict';

/**
 * 2026-12-18 audit, Medium batch 1 (privacy and data exposure), against a real
 * Postgres. Each test fails on the code before the fix.
 *  - NB-548: saving or listing saved messages needs membership of the chat.
 *  - NB-476: cart, wishlist and price alerts only take and show products a
 *    buyer may see.
 *  - NB-528: a browser's push subscription moves to whoever subscribed last.
 *  - NB-527: DELETE /api/push/subscribe works as an alias of /unsubscribe.
 *  - NB-474: approve only from pending; rejecting an approved request removes
 *    the badge; decisions are audit-logged.
 */
const request = require('supertest');
const express = require('express');

jest.mock('../../utils/mailer', () => ({
  sendCustomEmail: jest.fn(async () => undefined),
  sendOrderConfirmation: jest.fn(async () => undefined),
}));

const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const migrate119 = require('../../db/migrate119');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/messages', require('../../routes/messages'));
  app.use('/api/cart', require('../../routes/cart'));
  app.use('/api/wishlists', require('../../routes/wishlists'));
  app.use('/api/push', require('../../routes/push'));
  app.use('/api/verification', require('../../routes/verification'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

let app;
const users = [];
async function newUser() { const u = await createUser(); users.push(u); return u; }

beforeAll(async () => { await migrate119(pool); app = buildApp(); });
afterAll(async () => {
  const ids = users.map((u) => u.id);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  await pool.query('DELETE FROM push_subscriptions WHERE user_id = ANY($1::uuid[])', [ids]);
  for (const id of ids) await deleteUser(id);
});

describe('NB-548 saved messages need chat membership', () => {
  let a; let b; let outsider; let messageId;
  beforeAll(async () => {
    a = await newUser(); b = await newUser(); outsider = await newUser();
    const conv = await one("INSERT INTO conversations (type, participant_ids) VALUES ('dm', $1) RETURNING id", [JSON.stringify([a.id, b.id])]);
    await pool.query('INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)', [conv.id, a.id, b.id]);
    messageId = (await one('INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING id', [conv.id, a.id, 'private words'])).id;
  });

  test('an outsider cannot save a message by id', async () => {
    const res = await request(app).post(`/api/messages/saved/${messageId}`).set(auth(outsider));
    expect(res.status).toBe(404);
    expect((await pool.query('SELECT 1 FROM saved_messages WHERE user_id = $1', [outsider.id])).rows).toHaveLength(0);
  });

  test('an outsider never sees a saved row from a chat they are not in', async () => {
    // A row saved before the fix (inserted directly).
    await pool.query('INSERT INTO saved_messages (user_id, message_id) VALUES ($1, $2)', [outsider.id, messageId]);
    const res = await request(app).get('/api/messages/saved').set(auth(outsider));
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain('private words');
  });

  test('a member can save and list it; after "delete for me" it is gone from the list', async () => {
    expect((await request(app).post(`/api/messages/saved/${messageId}`).set(auth(b))).status).toBe(201);
    let res = await request(app).get('/api/messages/saved').set(auth(b));
    expect(res.body.map((r) => r.message_id)).toContain(messageId);
    await pool.query('INSERT INTO message_hidden (user_id, message_id) VALUES ($1, $2)', [b.id, messageId]);
    res = await request(app).get('/api/messages/saved').set(auth(b));
    expect(res.body.map((r) => r.message_id)).not.toContain(messageId);
  });
});

describe('NB-476 cart, wishlist and price alerts hide products a buyer may not see', () => {
  let seller; let buyer; let liveId; let draftId;
  beforeAll(async () => {
    seller = await newUser(); buyer = await newUser();
    const biz = await createPublicBusiness(seller.id);
    liveId = biz.productId;
    draftId = (await one(
      `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category)
       VALUES ($1, $2, 'Secret draft', 99, 'ETB', 3, 'draft', 'food') RETURNING id`, [seller.id, biz.businessId],
    )).id;
  });

  test('a draft cannot be added to the cart, wishlist or a price alert', async () => {
    expect((await request(app).post('/api/cart/add').set(auth(buyer)).send({ product_id: draftId })).status).toBe(404);
    expect((await request(app).post('/api/wishlists').set(auth(buyer)).send({ product_id: draftId })).status).toBe(404);
    expect((await request(app).post('/api/wishlists/price-alerts').set(auth(buyer)).send({ product_id: draftId, target_price: 10 })).status).toBe(404);
    expect((await request(app).post('/api/cart/add').set(auth(buyer)).send({ product_id: 'not-a-uuid' })).status).toBe(404);
  });

  test('a product that goes private drops out of the lists and returns when published', async () => {
    expect((await request(app).post('/api/cart/add').set(auth(buyer)).send({ product_id: liveId })).status).toBe(201);
    expect((await request(app).post('/api/wishlists').set(auth(buyer)).send({ product_id: liveId })).status).toBe(201);
    expect((await request(app).post('/api/wishlists/price-alerts').set(auth(buyer)).send({ product_id: liveId, target_price: 10 })).status).toBe(201);

    await pool.query("UPDATE products SET status = 'archived', removed_at = NOW() WHERE id = $1", [liveId]);
    const cart = await request(app).get('/api/cart').set(auth(buyer));
    expect(cart.body.items.map((i) => i.product_id)).not.toContain(liveId);
    expect((await request(app).get('/api/wishlists').set(auth(buyer))).body.map((i) => i.product_id)).not.toContain(liveId);
    expect((await request(app).get('/api/wishlists/price-alerts').set(auth(buyer))).body.map((i) => i.product_id)).not.toContain(liveId);

    await pool.query("UPDATE products SET status = 'active', removed_at = NULL WHERE id = $1", [liveId]);
    expect((await request(app).get('/api/cart').set(auth(buyer))).body.items.map((i) => i.product_id)).toContain(liveId);
  });
});

describe('NB-527 / NB-528 push subscriptions', () => {
  test('migrate119 is idempotent', async () => {
    await migrate119(pool);
    const { rows } = await pool.query("SELECT 1 FROM pg_constraint WHERE conname = 'push_subscriptions_endpoint_key'");
    expect(rows).toHaveLength(1);
  });

  // A real push service host and key shapes: other endpoints are refused (NB-529).
  const endpoint = `https://fcm.googleapis.com/fcm/send/batch1-${Date.now()}`;
  const keys = { p256dh: `B${'A'.repeat(86)}`, auth: 'A'.repeat(22) };

  test('the endpoint moves to the account that subscribed last on the browser', async () => {
    const a = await newUser(); const b = await newUser();
    await request(app).post('/api/push/subscribe').set(auth(a)).send({ endpoint, keys }).expect(201);
    await request(app).post('/api/push/subscribe').set(auth(b)).send({ endpoint, keys }).expect(201);
    expect((await one('SELECT user_id FROM push_subscriptions WHERE endpoint = $1', [endpoint])).user_id).toBe(b.id);

    // The old app's DELETE /subscribe now turns push off too.
    await request(app).delete('/api/push/subscribe').set(auth(b)).send({ endpoint }).expect(200);
    expect((await pool.query('SELECT 1 FROM push_subscriptions WHERE endpoint = $1', [endpoint])).rows).toHaveLength(0);
  });
});

describe('NB-474 verification decisions', () => {
  let admin;
  beforeAll(async () => {
    admin = await newUser();
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
  });
  async function pendingRequest(user) {
    return (await one(
      `INSERT INTO verification_requests (user_id, selfie_url, id_document_url, status) VALUES ($1, NULL, NULL, 'pending') RETURNING id`, [user.id],
    )).id;
  }

  test('approve works only on a pending request', async () => {
    const user = await newUser();
    const id = await pendingRequest(user);
    await request(app).put(`/api/verification/${id}/reject`).set(auth(admin)).send({}).expect(200);
    const res = await request(app).put(`/api/verification/${id}/approve`).set(auth(admin)).send({});
    expect(res.status).toBe(409);
    expect((await one('SELECT is_verified FROM user_profiles WHERE user_id = $1', [user.id])).is_verified).toBe(false);
  });

  test('rejecting an approved request removes the badge and says so in the audit row', async () => {
    const user = await newUser();
    const id = await pendingRequest(user);
    await request(app).put(`/api/verification/${id}/approve`).set(auth(admin)).send({}).expect(200);
    expect((await one('SELECT is_verified FROM user_profiles WHERE user_id = $1', [user.id])).is_verified).toBe(true);
    const res = await request(app).put(`/api/verification/${id}/reject`).set(auth(admin)).send({ note: 'fake ID' });
    expect(res.body).toMatchObject({ success: true, badge_revoked: true });
    expect((await one('SELECT is_verified FROM user_profiles WHERE user_id = $1', [user.id])).is_verified).toBe(false);
    // The email check is untouched, so sign-in and password reset keep working.
    expect((await one('SELECT is_verified FROM users WHERE id = $1', [user.id])).is_verified).toBe(true);
    const audit = await one(
      "SELECT metadata FROM audit_logs WHERE action = 'verification.reject' AND entity_id = $1", [id],
    );
    expect(audit.metadata).toMatchObject({ previous_status: 'approved', badge_revoked: true, user_id: user.id });
  });
});
