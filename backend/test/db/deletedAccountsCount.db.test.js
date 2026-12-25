'use strict';

/** Admin totals of data deleted accounts still have (DECISIONS 2026-12-23), against a real Postgres. */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');

const app = express();
app.use('/api/admin', require('../../routes/admin'));
const users = [];
async function newUser() { const u = await createUser(); users.push(u.id); return u; }
const count = (user) => request(app).get('/api/admin/deleted-accounts').set('Authorization', `Bearer ${accessToken(user.id)}`);
/** What changed between two answers, without the zeros. */
const diff = (a, b) => Object.fromEntries(Object.keys(b).map((k) => [k, b[k] - a[k]]).filter(([, n]) => n !== 0));

/** A seller with one site, two products (one ordered), a Stripe plan, bank details and a photo. */
async function seller() {
  const user = await newUser();
  const shop = await createPublicBusiness(user.id);
  await pool.query("INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category) VALUES ($1, $2, 'Cup', 10, 'ETB', 1, 'active', 'food')", [user.id, shop.businessId]);
  await pool.query("INSERT INTO orders (buyer_id, seller_id, business_id, product_id, product_title, total_price, status) VALUES ($1, $1, $2, $3, 'Coffee', 250, 'completed')", [user.id, shop.businessId, shop.productId]);
  await pool.query('UPDATE business_subscriptions SET stripe_subscription_id = $2 WHERE business_id = $1', [shop.businessId, `sub_${tag()}`]);
  await pool.query('INSERT INTO showroom_newsletter_signups (showroom_id, email) VALUES ($1, $2)', [shop.siteId, `${tag()}@example.test`]);
  await pool.query("INSERT INTO uploaded_files (url, owner_id, mime_type, size_bytes) VALUES ($1, $2, 'image/png', 1)", [`/uploads/${tag()}.png`, user.id]);
  await pool.query('UPDATE users SET deleted_at = NOW() WHERE id = $1', [user.id]);
  return { user, ...shop };
}

let admin;
beforeAll(async () => {
  admin = await newUser();
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id = ANY($1::uuid[])', [users]);
  await pool.query('DELETE FROM reports WHERE reporter_id = $1', [admin.id]);
  for (const id of users) await deleteUser(id);
  await pool.end();
});

test('only an admin may read the totals', async () => {
  expect((await request(app).get('/api/admin/deleted-accounts')).status).toBe(401);
  expect((await count(await newUser())).status).toBe(403);
});

test('counts what an account deleted earlier still has, and what a case keeps', async () => {
  const { body: before } = await count(admin);
  const old = await seller();
  await pool.query("INSERT INTO reports (reporter_id, target_type, target_id, reason, status) VALUES ($1, 'showroom', $2, 'scam', 'pending')", [admin.id, old.siteId]);
  const res = await count(admin);
  expect(res.headers['cache-control']).toBe('no-store');
  expect(res.body.deleted_accounts - before.deleted_accounts).toBe(1);
  expect(diff(before.old, res.body.old)).toEqual({
    accounts: 1, accounts_with_business: 1, stripe_plans: 1, businesses: 1, websites: 1, websites_in_case: 1,
    products: 2, products_emptied: 1, newsletter_emails: 1, files: 1,
  });
  expect(diff(before.waiting, res.body.waiting)).toEqual({});
  expect(JSON.stringify(res.body)).not.toContain(old.user.id);
});

test('a newer deletion is not old: only its unfinished work is shown', async () => {
  const { body: before } = await count(admin);
  const { user } = await seller();
  await pool.query("INSERT INTO account_erasures (user_id, shop_state) VALUES ($1, 'pending')", [user.id]);
  await pool.query("INSERT INTO account_erasure_files (user_id, ref) VALUES ($1, 'x')", [user.id]);
  const { body: after } = await count(admin);
  expect(diff(before.old, after.old)).toEqual({});
  expect(diff(before.waiting, after.waiting)).toEqual({ shops: 1, files: 1, stripe_plans: 1 });
});
