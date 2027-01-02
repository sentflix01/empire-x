'use strict';

/** Rewards a business earns from real orders and reviews (DECISIONS 2027-01-02), against real Postgres. */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { countBusinessRewards } = require('../../lib/businessRewards');

let app; let owner; let other; let admin; let demo; let biz; let buyers;
const as = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const progress = async (who = owner) => (await request(app).get(`/api/businesses/${biz}/rewards`).set(as(who)).expect(200)).body;
const change = (kind, body, who = admin) => request(app).put(`/api/businesses/${biz}/rewards/${kind}`).set(as(who)).send(body);
const shown = async () => (await pool.query('SELECT reward_customers AS level, reward_highly_rated AS rated FROM businesses WHERE id=$1', [biz])).rows[0];
const order = async (buyerId, status = 'completed') => (await pool.query(
  `INSERT INTO orders (buyer_id, seller_id, business_id, product_title, quantity, unit_price, total_price, currency, status, payment_provider)
   VALUES ($1, $2, $3, 'Haircut', 1, 100, 100, 'ETB', $4, 'direct') RETURNING id`, [buyerId, owner.id, biz, status])).rows[0].id;
const review = (reviewerId, orderId, rating) => pool.query(
  'INSERT INTO business_reviews (business_id, reviewer_id, order_id, rating) VALUES ($1, $2, $3, $4)', [biz, reviewerId, orderId, rating]);

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId/rewards', require('../../routes/businessRewards'));
  app.use('/api/businesses', require('../../routes/businesses'));
  app.use('/api/feed', require('../../routes/feed'));
  [owner, other, admin, demo] = [await createUser(), await createUser(), await createUser(), await createUser({ demo: true })];
  buyers = []; for (let i = 0; i < 10; i += 1) buyers.push(await createUser());
  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.id]);
  await pool.query("INSERT INTO user_mfa (user_id, totp_secret_enc, enabled_at) VALUES ($1, 'x', NOW())", [admin.id]);
  ({ businessId: biz } = await createPublicBusiness(owner.id));
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE business_id=$1', [biz]);
  for (const u of [...buyers, owner, other, admin, demo]) await deleteUser(u.id);
});
beforeEach(async () => {
  await pool.query('DELETE FROM business_reviews WHERE business_id=$1', [biz]);
  await pool.query('DELETE FROM orders WHERE business_id=$1', [biz]);
  await pool.query('DELETE FROM business_rewards WHERE business_id=$1', [biz]);
  await pool.query('DELETE FROM notifications WHERE user_id=$1', [owner.id]);
  await pool.query('UPDATE businesses SET reward_customers=0, reward_highly_rated=FALSE WHERE id=$1', [biz]);
});

it('counts different customers with completed orders, and nobody else', async () => {
  expect(await progress()).toMatchObject({ counted_at: null, customers: { count: 0, level: 0, next: 10 } });
  for (const b of buyers.slice(0, 9)) await order(b.id);
  await order(buyers[0].id); // the same customer again
  await order(owner.id); await order(demo.id); // the owner and a test account
  for (const status of ['paid', 'cancelled', 'refunded']) await order(other.id, status);
  await countBusinessRewards();
  expect(await progress()).toMatchObject({ customers: { count: 9, level: 0, next: 10, removed: false }, counted_at: expect.any(String) });

  const tenth = await order(buyers[9].id);
  await countBusinessRewards();
  expect(await shown()).toEqual({ level: 10, rated: false });
  expect((await progress()).customers).toMatchObject({ count: 10, level: 10, next: 50 });
  const feed = await request(app).get('/api/feed/businesses?limit=30').expect(200);
  expect(feed.body.items.find((i) => i.record.business_id === biz)).toMatchObject({ reward_customers: 10, reward_highly_rated: false, rating_avg: null });

  await pool.query("UPDATE orders SET status='refunded' WHERE id=$1", [tenth]);
  await countBusinessRewards();
  expect((await shown()).level).toBe(0);
});

it('is highly rated from 10 reviews with an average of 4.8, and not below', async () => {
  for (const [i, b] of buyers.entries()) if (i < 9) await review(b.id, await order(b.id), 5);
  await countBusinessRewards();
  expect((await shown()).rated).toBe(false);
  await review(buyers[9].id, await order(buyers[9].id), 3); // 48 / 10
  await countBusinessRewards();
  expect((await shown()).rated).toBe(true);
  await pool.query('UPDATE business_reviews SET rating=2 WHERE reviewer_id=$1', [buyers[9].id]); // 4.7
  await countBusinessRewards();
  expect((await shown()).rated).toBe(false);
  expect((await progress()).rating).toMatchObject({ average: 4.7, reviews: 10, earned: false, min_average: 4.8, min_reviews: 10 });
});

it('an admin takes a reward away with a reason the owner gets; the daily count keeps it away until it is given back', async () => {
  for (const b of buyers) await order(b.id);
  await countBusinessRewards();
  await change('customers', { removed: true }).expect(422);
  await change('customers', { removed: 'yes', reason: 'Fake orders' }).expect(422);
  await change('sales', { removed: true, reason: 'Fake orders' }).expect(404);
  await change('customers', { removed: true, reason: 'Fake orders' }, owner).expect(403);
  await change('customers', { removed: true, reason: 'Fake orders' }, other).expect(403);
  expect((await shown()).level).toBe(10);

  const res = await change('customers', { removed: true, reason: 'Fake orders' }).expect(200);
  expect(res.body.customers).toMatchObject({ count: 10, level: 0, removed: true });
  await countBusinessRewards();
  expect((await shown()).level).toBe(0);
  await change('customers', { removed: true, reason: 'Said twice' }).expect(200); // no second message
  const { rows: told } = await pool.query('SELECT body, body_am FROM notifications WHERE user_id=$1', [owner.id]);
  expect(told).toHaveLength(1);
  expect(told[0].body).toContain('Fake orders');
  expect(told[0].body_am).toContain('Fake orders');
  const { rows: audit } = await pool.query("SELECT metadata FROM audit_logs WHERE action='business_reward.remove' AND entity_id=$1", [biz]);
  expect(audit.map((a) => a.metadata)).toEqual([{ kind: 'customers', reason: 'Fake orders' }]);

  await change('customers', { removed: false }).expect(200);
  expect((await shown()).level).toBe(10);
});

it('keeps the numbers to the owner and admins, and nobody can write a reward', async () => {
  const url = `/api/businesses/${biz}/rewards`;
  await request(app).get(url).expect(401);
  await request(app).get(url).set(as(other)).expect(404);
  await progress(admin);
  await request(app).put(`/api/businesses/${biz}`).set(as(owner)).send({ reward_customers: 100 }).expect(422);
});
