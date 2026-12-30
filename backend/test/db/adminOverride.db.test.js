'use strict';

/**
 * Admin powers on other people's data, payment account changes, and which
 * products a buyer may save, against a real Postgres (2026-12-18 audit:
 * NB-505, NB-574, NB-476). Each test fails on the code before the fix.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  for (const name of ['posts', 'businesses', 'cart', 'wishlists', 'verification']) app.use(`/api/${name}`, require(`../../routes/${name}`));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
/** The audit entry is written without delaying the answer, so wait for it. */
async function auditRow(actor, action) {
  for (let i = 0; i < 40; i += 1) {
    const row = await one('SELECT entity_id, metadata FROM audit_logs WHERE actor_id = $1 AND action = $2 ORDER BY created_at DESC LIMIT 1', [actor.id, action]);
    if (row) return row;
    await new Promise((r) => setTimeout(r, 50));
  }
  return undefined;
}

let app;
const users = [];
async function newUser() { const u = await createUser(); users.push(u); return u; }
async function newAdmin({ mfa }) {
  const u = await newUser();
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [u.id]);
  if (mfa) await pool.query("INSERT INTO user_mfa (user_id, totp_secret_enc, enabled_at) VALUES ($1, 'x', NOW())", [u.id]);
  return u;
}

const savedMfa = process.env.ADMIN_MFA_REQUIRED;
beforeAll(() => { process.env.ADMIN_MFA_REQUIRED = 'true'; app = buildApp(); });
afterAll(async () => {
  if (savedMfa === undefined) delete process.env.ADMIN_MFA_REQUIRED; else process.env.ADMIN_MFA_REQUIRED = savedMfa;
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [users.map((u) => u.id)]);
  for (const u of users) await deleteUser(u.id);
});

describe('admin powers need two-factor sign-in and are logged', () => {
  test("an admin without it cannot edit someone else's post; with it the edit is logged", async () => {
    const author = await newUser();
    const { id } = await one("INSERT INTO posts (author_id, content) VALUES ($1, 'hello') RETURNING id", [author.id]);
    const plain = await newAdmin({ mfa: false });
    expect((await request(app).put(`/api/posts/${id}`).set(auth(plain)).send({ content: 'changed' })).status).toBe(403);
    expect((await one('SELECT content FROM posts WHERE id = $1', [id])).content).toBe('hello');

    const admin = await newAdmin({ mfa: true });
    expect((await request(app).put(`/api/posts/${id}`).set(auth(admin)).send({ content: 'changed' })).status).toBe(200);
    const entry = await auditRow(admin, 'admin.override');
    expect(entry.entity_id).toBe(id);
    expect(entry.metadata).toEqual({ method: 'PUT', owner_ids: [author.id] });
  });

  test('an owner changing their own post writes no override entry', async () => {
    const author = await newUser();
    const { id } = await one("INSERT INTO posts (author_id, content) VALUES ($1, 'mine') RETURNING id", [author.id]);
    expect((await request(app).put(`/api/posts/${id}`).set(auth(author)).send({ content: 'still mine' })).status).toBe(200);
    await new Promise((r) => setTimeout(r, 150));
    expect(await one("SELECT 1 FROM audit_logs WHERE actor_id = $1 AND action = 'admin.override'", [author.id])).toBeUndefined();
  });

  test("an admin without it cannot open someone's ID photos; with it the view is logged", async () => {
    const person = await newUser();
    const { id } = await one(
      "INSERT INTO verification_requests (user_id, selfie_url, id_document_url) VALUES ($1, 'https://x.test/a.jpg', 'https://x.test/b.jpg') RETURNING id", [person.id]);
    expect((await request(app).get(`/api/verification/${id}/documents`).set(auth(await newAdmin({ mfa: false })))).status).toBe(404);
    const admin = await newAdmin({ mfa: true });
    expect((await request(app).get(`/api/verification/${id}/documents`).set(auth(admin))).status).toBe(200);
    expect((await auditRow(admin, 'admin.override')).metadata.owner_ids).toEqual([person.id]);
  });
});

describe('payment account changes', () => {
  const account = { method: 'bank', provider_name: 'Test Bank', account_name: 'Test Shop', account_number: '1000123456789', instructions: 'Send to 1000123456789' };

  test('are logged for the owner and never hold the full number', async () => {
    const owner = await newUser();
    const { businessId } = await createPublicBusiness(owner.id);
    const url = `/api/businesses/${businessId}/payment-accounts`;
    const made = await request(app).post(url).set(auth(owner)).send(account);
    expect(made.status).toBe(201);
    expect((await auditRow(owner, 'payment_account.create')).metadata).toMatchObject({ business_id: businessId, by_admin: false, account_number: '…6789' });

    expect((await request(app).put(`${url}/${made.body.id}`).set(auth(owner)).send({ account_number: '1000999988887777', instructions: 'Now 1000999988887777' })).status).toBe(200);
    expect((await auditRow(owner, 'payment_account.update')).metadata).toMatchObject({ before_account_number: '…6789', after_account_number: '…7777' });

    expect((await request(app).delete(`${url}/${made.body.id}`).set(auth(owner))).status).toBe(200);
    expect((await auditRow(owner, 'payment_account.delete')).entity_id).toBe(made.body.id);

    const { rows } = await pool.query("SELECT metadata FROM audit_logs WHERE actor_id = $1 AND action LIKE 'payment_account.%'", [owner.id]);
    expect(rows).toHaveLength(3);
    expect(JSON.stringify(rows)).not.toMatch(/1000123456789|1000999988887777/);
  });

  test('an admin without two-factor sign-in cannot make them', async () => {
    const { businessId } = await createPublicBusiness((await newUser()).id);
    const res = await request(app).post(`/api/businesses/${businessId}/payment-accounts`).set(auth(await newAdmin({ mfa: false }))).send(account);
    expect(res.status).toBe(403);
  });
});

describe('cart, saved products and price alerts', () => {
  test('refuse a draft, drop a product taken down, and show it again when it is back', async () => {
    const seller = await newUser(); const buyer = await newUser();
    const { businessId, productId } = await createPublicBusiness(seller.id);
    const { id: draftId } = await one(
      `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category)
       VALUES ($1, $2, 'Secret draft', 99, 'ETB', 3, 'draft', 'food') RETURNING id`, [seller.id, businessId]);
    const add = async (product_id) => [
      (await request(app).post('/api/cart/add').set(auth(buyer)).send({ product_id })).status,
      (await request(app).post('/api/wishlists').set(auth(buyer)).send({ product_id })).status,
      (await request(app).post('/api/wishlists/price-alerts').set(auth(buyer)).send({ product_id, target_price: 10 })).status,
    ];
    const listed = async () => [
      (await request(app).get('/api/cart').set(auth(buyer))).body.items,
      (await request(app).get('/api/wishlists').set(auth(buyer))).body,
      (await request(app).get('/api/wishlists/price-alerts').set(auth(buyer))).body,
    ].map((items) => items.map((i) => i.product_id));

    expect(await add(draftId)).toEqual([404, 404, 404]);
    expect(await add('not-an-id')).toEqual([404, 404, 404]);
    expect(await add(productId)).toEqual([201, 201, 201]);
    expect(await listed()).toEqual([[productId], [productId], [productId]]);

    await pool.query("UPDATE products SET status = 'archived', removed_at = NOW() WHERE id = $1", [productId]);
    expect(await listed()).toEqual([[], [], []]);
    await pool.query("UPDATE products SET status = 'active', removed_at = NULL WHERE id = $1", [productId]);
    expect(await listed()).toEqual([[productId], [productId], [productId]]);
  });
});
