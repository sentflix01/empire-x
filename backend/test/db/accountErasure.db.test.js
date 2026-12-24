'use strict';

/**
 * Deleting an account erases the shop (DECISIONS 2026-12-23, part 3), against
 * a real Postgres: the website, products and photos go; what a customer's
 * order points at is emptied; reported content waits for its case; failed
 * files and the Stripe plan are tried again by the job. Files go to a
 * temporary local folder and Stripe is a stand-in.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-erasure-'));
process.env.UPLOAD_DIR = path.relative(process.cwd(), path.join(ROOT, 'public'));
process.env.PRIVATE_UPLOAD_DIR = path.relative(process.cwd(), path.join(ROOT, 'private'));
process.env.API_URL = 'http://api.erasure.test';
delete process.env.SUPABASE_URL;
delete process.env.R2_ACCOUNT_ID;

const mockCancel = jest.fn();
jest.mock('../../lib/stripeClient', () => ({
  ...jest.requireActual('../../lib/stripeClient'),
  getStripeClient: () => ({ subscriptions: { cancel: mockCancel } }),
}));

const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');
const { runAccountErasure } = require('../../lib/accountErasure');
const { exportAccountData } = require('../../lib/accountData');
const { runBusinessSubscriptionLifecycle } = require('../../scripts/business-subscription-lifecycle');

const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const count = async (table, where, params) => (await one(`SELECT COUNT(*)::int AS n FROM ${table} WHERE ${where}`, params)).n;
const diskPath = (url) => path.join(ROOT, 'public', url.split('/uploads/')[1]);
const onDisk = (url) => fs.existsSync(diskPath(url));

let app;
const users = [];
async function newUser() { const u = await createUser(); users.push(u.id); return u; }

/** A file on disk and in the upload ledger. */
async function photo(user) {
  const url = `http://api.erasure.test/uploads/${tag()}.png`;
  fs.mkdirSync(path.dirname(diskPath(url)), { recursive: true });
  fs.writeFileSync(diskPath(url), 'x');
  await pool.query('INSERT INTO uploaded_files (url, owner_id) VALUES ($1, $2)', [url, user.id]);
  return url;
}
const product = async (user, businessId, image) => (await one(
  `INSERT INTO products (seller_id, business_id, title, description, price, currency, stock, status, category, images, sku)
   VALUES ($1, $2, 'Secret cup', 'My words', 250, 'ETB', 10, 'active', 'food', $3, 'SKU1') RETURNING id`,
  [user.id, businessId, JSON.stringify([image])])).id;
const order = (buyer, seller, businessId, extra = {}) => {
  const row = { buyer_id: buyer.id, seller_id: seller.id, business_id: businessId, product_title: 'Cup as sold', total_price: 250, status: 'completed', ...extra };
  const keys = Object.keys(row);
  return one(`INSERT INTO orders (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`, Object.values(row));
};
async function deleteAccount(user) {
  const res = await request(app).delete('/api/auth/me').set({ Authorization: `Bearer ${accessToken(user.id)}` }).send({ confirm: 'DELETE' });
  expect(res.body).toEqual({ success: true });
}
/** Lets the job take waiting files and open cases now. */
async function makeDue(user) {
  await pool.query("UPDATE account_erasure_files SET next_attempt_at = NOW() - INTERVAL '1 minute' WHERE user_id = $1", [user.id]);
  await pool.query("UPDATE account_erasures SET updated_at = NOW() - INTERVAL '1 day' WHERE user_id = $1", [user.id]);
}
const queued = (user) => count('account_erasure_files', 'user_id = $1', [user.id]);
const shopState = async (user) => (await one('SELECT shop_state FROM account_erasures WHERE user_id = $1', [user.id]))?.shop_state;

beforeAll(() => {
  app = express();
  app.use(express.json());
  app.use('/api/auth', require('../../routes/auth'));
});
beforeEach(() => { mockCancel.mockReset().mockResolvedValue({ status: 'canceled' }); delete process.env.FF_ACCOUNT_DELETION_ERASE_SHOP; });
afterEach(() => jest.restoreAllMocks());
afterAll(async () => {
  await pool.query('DELETE FROM reports WHERE reporter_id = ANY($1::uuid[])', [users]);
  await pool.query('DELETE FROM orders WHERE buyer_id = ANY($1::uuid[]) OR seller_id = ANY($1::uuid[])', [users]);
  await pool.query('DELETE FROM uploaded_files WHERE owner_id = ANY($1::uuid[])', [users]);
  await pool.query('DELETE FROM products WHERE seller_id = ANY($1::uuid[])', [users]);
  for (const id of users) await deleteUser(id);
  fs.rmSync(ROOT, { recursive: true, force: true });
});

test('erases the website, unsold products and photos; empties what past orders point at; leaves others alone', async () => {
  const [seller, other, buyer] = [await newUser(), await newUser(), await newUser()];
  const shop = await createPublicBusiness(seller.id);
  const otherShop = await createPublicBusiness(other.id);
  const p = {};
  for (const key of ['cover', 'inSection', 'logo', 'room', 'sold', 'unsold', 'orphan', 'shared']) p[key] = await photo(seller);
  const theirs = await photo(other);
  await pool.query('UPDATE showrooms SET cover_image = $2, sections = $3 WHERE id = $1',
    [shop.siteId, p.cover, JSON.stringify([{ type: 'hero', image: p.inSection, second: theirs }])]);
  await pool.query(
    "UPDATE businesses SET business_logo_url = $2, business_description = 'About me', business_sections = '[]', business_hours = 'Mon' WHERE id = $1", [shop.businessId, p.logo]);
  await pool.query('UPDATE showrooms SET cover_image = $2 WHERE id = $1', [otherShop.siteId, p.shared]);
  const sold = await product(seller, shop.businessId, p.sold);
  const unsold = await product(seller, shop.businessId, p.unsold);
  const reviewed = await product(seller, shop.businessId, p.unsold);
  await pool.query("INSERT INTO reviews (product_id, reviewer_id, rating) VALUES ($1, $2, 5)", [reviewed, buyer.id]);
  await pool.query("INSERT INTO saves (user_id, target_type, target_id) VALUES ($1, 'product', $2)", [buyer.id, unsold]);
  const room = async (name) => (await one("INSERT INTO room_types (business_id, name, price_per_night, photo_url, description) VALUES ($1, $2, 100, $3, 'Mine') RETURNING id", [shop.businessId, name, p.room])).id;
  const booked = await room('Booked'); const free = await room('Free');
  await pool.query("INSERT INTO appointment_staff (business_id, display_name) VALUES ($1, 'Staff Person')", [shop.businessId]);
  const cupOrder = await order(buyer, seller, shop.businessId, { product_id: sold, showroom_id: shop.siteId });
  const stay = await order(buyer, seller, shop.businessId, { room_type_id: booked });
  const code = await one("SELECT business_name FROM businesses WHERE id = $1", [shop.businessId]);

  await deleteAccount(seller);

  expect(await count('showrooms', 'owner_id = $1', [seller.id])).toBe(0);
  expect(await count('products', 'id = $1', [unsold])).toBe(0);
  expect(await count('products', 'id = $1', [shop.productId])).toBe(0);
  expect(await count('saves', 'target_id = $1', [unsold])).toBe(0);
  for (const id of [sold, reviewed]) {
    expect(await one('SELECT title, description, images, sku, status FROM products WHERE id = $1', [id]))
      .toEqual({ title: 'Deleted product', description: null, images: null, sku: null, status: 'archived' });
  }
  expect(await count('reviews', 'reviewer_id = $1', [buyer.id])).toBe(1);
  expect(await count('room_types', 'id = $1', [free])).toBe(0);
  expect(await one('SELECT name, description, photo_url, active FROM room_types WHERE id = $1', [booked]))
    .toEqual({ name: 'Deleted listing', description: null, photo_url: null, active: false });
  expect(await count('appointment_staff', 'business_id = $1', [shop.businessId])).toBe(0);
  expect(await one('SELECT business_name, business_logo_url, business_description, business_sections, business_hours FROM businesses WHERE id = $1', [shop.businessId]))
    .toEqual({ business_name: code.business_name, business_logo_url: null, business_description: null, business_sections: null, business_hours: null });

  // Orders keep their own words and the business.
  expect(await one('SELECT product_title, total_price::int AS total, business_id, product_id FROM orders WHERE id = $1', [cupOrder.id]))
    .toEqual({ product_title: 'Cup as sold', total: 250, business_id: shop.businessId, product_id: sold });
  expect((await one('SELECT room_type_id FROM orders WHERE id = $1', [stay.id])).room_type_id).toBe(booked);

  // Every photo they uploaded is gone, also one no page used; a shared one and another person's stay.
  for (const key of ['cover', 'inSection', 'logo', 'room', 'sold', 'unsold', 'orphan']) expect([key, onDisk(p[key])]).toEqual([key, false]);
  expect(onDisk(p.shared)).toBe(true);
  expect(onDisk(theirs)).toBe(true);
  expect((await one('SELECT owner_id FROM uploaded_files WHERE url = $1', [p.shared])).owner_id).toBe(other.id);
  expect(await queued(seller)).toBe(0);
  expect(await shopState(seller)).toBe('done');

  // The other seller keeps everything.
  expect(await count('showrooms', "owner_id = $1 AND status = 'published'", [other.id])).toBe(1);
  expect(await count('products', "seller_id = $1 AND status = 'active'", [other.id])).toBe(1);

  // Ten days after the plan ends, the lifecycle job must not remove the name orders show, nor write to the erased address.
  await pool.query("UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '30 days' WHERE business_id = $1", [shop.businessId]);
  await runBusinessSubscriptionLifecycle(new Date(), { payments: { settlePending: async () => ({}), settleAbandoned: async () => ({ paid: 0, expired: 0 }) }, sendEmail: async () => undefined });
  expect(await count('businesses', 'id = $1', [shop.businessId])).toBe(1);
  expect(await count('business_subscription_notices', 'business_id = $1', [shop.businessId])).toBe(0);
});

test('a reported website and product stay with their photos until the case ends', async () => {
  const [seller, reporter] = [await newUser(), await newUser()];
  const shop = await createPublicBusiness(seller.id);
  const [cover, image] = [await photo(seller), await photo(seller)];
  await pool.query('UPDATE showrooms SET cover_image = $2 WHERE id = $1', [shop.siteId, cover]);
  const bad = await product(seller, shop.businessId, image);
  for (const [type, id] of [['showroom', shop.siteId], ['product', bad]]) {
    await pool.query("INSERT INTO reports (reporter_id, target_id, target_type, reason, status) VALUES ($1, $2, $3, 'scam', 'pending')", [reporter.id, id, type]);
  }
  await deleteAccount(seller);
  expect(await count('showrooms', "id = $1 AND status = 'archived' AND cover_image IS NOT NULL", [shop.siteId])).toBe(1);
  expect((await one('SELECT title FROM products WHERE id = $1', [bad])).title).toBe('Secret cup');
  expect([onDisk(cover), onDisk(image)]).toEqual([true, true]);
  expect(await shopState(seller)).toBe('pending');

  // Still open: the job changes nothing.
  await makeDue(seller); await runAccountErasure();
  expect([onDisk(cover), await shopState(seller), await queued(seller)]).toEqual([true, 'pending', 2]);

  await pool.query("UPDATE reports SET status = 'dismissed' WHERE reporter_id = $1", [reporter.id]);
  await makeDue(seller); await runAccountErasure();
  expect(await count('showrooms', 'id = $1', [shop.siteId])).toBe(0);
  expect(await count('products', 'id = $1', [bad])).toBe(0);
  expect([onDisk(cover), onDisk(image)]).toEqual([false, false]);
  expect([await shopState(seller), await queued(seller)]).toEqual(['done', 0]);
});

test('a post kept as evidence survives its website, which is emptied', async () => {
  const [seller, reporter] = [await newUser(), await newUser()];
  const shop = await createPublicBusiness(seller.id);
  const post = await one("INSERT INTO posts (author_id, content, showroom_id) VALUES ($1, 'reported words', $2) RETURNING id", [seller.id, shop.siteId]);
  await pool.query("INSERT INTO reports (reporter_id, target_id, target_type, reason, status) VALUES ($1, $2, 'post', 'scam', 'pending')", [reporter.id, post.id]);
  await deleteAccount(seller);
  expect(await count('posts', 'id = $1', [post.id])).toBe(1);
  expect(await one('SELECT title, sections, slug FROM showrooms WHERE id = $1', [shop.siteId])).toEqual({ title: 'Deleted website', sections: null, slug: null });
  expect(await shopState(seller)).toBe('pending');
});

test('a file that storage refuses to delete is tried again by the job', async () => {
  const seller = await newUser();
  const url = await photo(seller);
  const rm = jest.spyOn(fs.promises, 'rm').mockRejectedValue(new Error('storage down'));
  await deleteAccount(seller);
  expect([onDisk(url), await queued(seller)]).toEqual([true, 1]);
  // Not due yet: left alone.
  await runAccountErasure();
  expect(rm).toHaveBeenCalledTimes(1);
  rm.mockRestore();
  await makeDue(seller); await runAccountErasure();
  expect([onDisk(url), await queued(seller)]).toEqual([false, 0]);
});

test('the Stripe plan is cancelled at once, and again by the job when Stripe was down', async () => {
  const plan = async (user, id) => {
    const { businessId } = await createPublicBusiness(user.id);
    await pool.query('UPDATE business_subscriptions SET stripe_subscription_id = $2 WHERE business_id = $1', [businessId, id]);
    return async () => (await one('SELECT status FROM business_subscriptions WHERE business_id = $1', [businessId])).status;
  };
  const [a, b, c, d] = [await newUser(), await newUser(), await newUser(), await newUser()];
  const ids = [a, b, c, d].map(() => `sub_test_${tag()}`);
  const status = [await plan(a, ids[0]), await plan(b, ids[1]), await plan(c, ids[2]), await plan(d, ids[3])];

  await deleteAccount(a);
  expect(mockCancel.mock.calls.map((x) => x[0])).toEqual([ids[0]]);
  expect(await status[0]()).toBe('cancelled');

  mockCancel.mockRejectedValueOnce(new Error('Stripe is down'));
  await deleteAccount(b);
  expect(await status[1]()).toBe('active');
  await runAccountErasure();
  expect(await status[1]()).toBe('cancelled');

  mockCancel.mockRejectedValueOnce(Object.assign(new Error('No such subscription'), { code: 'resource_missing' }));
  await deleteAccount(c);
  expect(await status[2]()).toBe('cancelled');

  // Someone who did not delete their account keeps their plan.
  expect(mockCancel.mock.calls.some((x) => x[0] === ids[3])).toBe(false);
  expect(await status[3]()).toBe('active');
});

test.each([
  ['the seller now pays in birr', "billing_provider = 'chapa', status = 'active'"],
  ['the business moved to Free while a card payment was open', "tier = 'freemium', status = 'active', free_site_since = NOW(), current_period_end = NULL, paid_tier_before_free = 'premium'"],
])('an old card plan is cancelled too when %s, and the shop is hidden', async (_name, state) => {
  const user = await newUser(); const id = `sub_test_${tag()}`;
  const { businessId } = await createPublicBusiness(user.id);
  await pool.query(`UPDATE business_subscriptions SET stripe_subscription_id = $2, ${state} WHERE business_id = $1`, [businessId, id]);
  await deleteAccount(user);
  expect(mockCancel.mock.calls.map((x) => x[0])).toEqual([id]);
  const { getBusinessSubscriptionAccess } = require('../../lib/businessSubscriptionPolicy');
  expect((await getBusinessSubscriptionAccess(businessId)).hiddenFromPublic).toBe(true);
});

test('switched off: the shop is hidden but not erased, and the job leaves it alone', async () => {
  process.env.FF_ACCOUNT_DELETION_ERASE_SHOP = 'false';
  const seller = await newUser();
  const shop = await createPublicBusiness(seller.id);
  const cover = await photo(seller);
  await pool.query('UPDATE showrooms SET cover_image = $2 WHERE id = $1', [shop.siteId, cover]);
  await deleteAccount(seller);
  delete process.env.FF_ACCOUNT_DELETION_ERASE_SHOP;
  await makeDue(seller); await runAccountErasure();
  expect(await count('showrooms', "id = $1 AND status = 'archived'", [shop.siteId])).toBe(1);
  expect(await count('products', "id = $1 AND status = 'draft'", [shop.productId])).toBe(1);
  expect([onDisk(cover), await shopState(seller)]).toEqual([true, 'kept']);
});

test('accounts deleted before this change are not touched by the job', async () => {
  const seller = await newUser();
  const shop = await createPublicBusiness(seller.id);
  const cover = await photo(seller);
  await pool.query('UPDATE business_subscriptions SET stripe_subscription_id = $2 WHERE business_id = $1', [shop.businessId, `sub_test_${tag()}`]);
  await pool.query('UPDATE users SET deleted_at = NOW(), is_banned = TRUE WHERE id = $1', [seller.id]);
  await runAccountErasure();
  expect(mockCancel).not.toHaveBeenCalled();
  expect([onDisk(cover), await count('showrooms', 'id = $1', [shop.siteId])]).toEqual([true, 1]);
});

test('the data download lists the files the person uploaded', async () => {
  const user = await newUser(); const url = await photo(user);
  expect((await exportAccountData(user.id)).uploaded_files.map((f) => f.url)).toEqual([url]);
});
