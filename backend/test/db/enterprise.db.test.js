'use strict';

/** Enterprise agreements (DECISIONS 2026-12-23): only an admin sets one; it lifts the Pro limit until its last day. */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { getBusinessSubscriptionAccess, publishRefusal } = require('../../lib/businessSubscriptionPolicy');
const { itemAllowance } = require('../../lib/freeSite');

let app; let admin; let owner;
const as = (who) => ({ Authorization: `Bearer ${accessToken(who.id)}` });
const day = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const put = (who, id, body) => request(app).put(`/api/admin/enterprise/${id}`).set(as(who)).send(body);

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/admin', require('../../routes/admin'));
  app.use('/api/subscriptions', require('../../routes/subscriptions'));
  admin = await createUser(); owner = await createUser();
  await pool.query(`UPDATE users SET role = 'admin' WHERE id = $1`, [admin.id]);
});
afterAll(async () => { await deleteUser(owner.id); await deleteUser(admin.id); });

it('only an admin can see or change agreements', async () => {
  const { businessId } = await createPublicBusiness(owner.id);
  expect((await put(owner, businessId, { last_day: day(60), note: 'x' })).status).toBe(403);
  expect((await request(app).get('/api/admin/enterprise').set(as(owner))).status).toBe(403);
  expect((await request(app).delete(`/api/admin/enterprise/${businessId}`).set(as(owner))).status).toBe(403);
  expect((await request(app).get('/api/admin/enterprise')).status).toBe(401);
});

it('lifts the limit, is listed and audited, and ends back at Pro without losing time', async () => {
  const { businessId, siteId } = await createPublicBusiness(owner.id);
  await pool.query(`INSERT INTO products (seller_id, business_id, title, price, currency, stock, status)
    SELECT $1, $2, 'Bulk', 1, 'ETB', 1, 'active' FROM generate_series(1, 20000)`, [owner.id, businessId]);
  expect(await itemAllowance(businessId)).toMatchObject({ tier: 'pro', limit: 20_000 });
  await pool.query(`UPDATE showrooms SET status = 'draft' WHERE id = $1`, [siteId]);
  await pool.query(`INSERT INTO products (seller_id, business_id, title, price, currency, stock, status) VALUES ($1, $2, 'Over', 1, 'ETB', 1, 'active')`, [owner.id, businessId]);
  expect((await publishRefusal(businessId, owner.id, siteId, '[{"type":"hero"}]')).body).toMatchObject({ requiredTier: 'enterprise', reason: 'products' });
  await pool.query(`UPDATE showrooms SET status = 'published' WHERE id = $1`, [siteId]);

  expect((await put(admin, businessId, { last_day: day(60) })).status).toBe(422); // no note
  const set = await put(admin, businessId, { last_day: day(60), note: 'Contract 7' });
  expect(set.status).toBe(200);
  expect(await itemAllowance(businessId)).toBeNull();
  expect(await getBusinessSubscriptionAccess(businessId)).toMatchObject({ tier: 'pro', paid: true, enterprise: true, hiddenFromPublic: false });
  const mine = (await request(app).get('/api/subscriptions/my').query({ businessId }).set(as(owner))).body;
  expect(mine.enterprise_until).toBe(mine.current_period_end);
  const listed = (await request(app).get('/api/admin/enterprise').set(as(admin))).body.businesses;
  expect(listed.map((b) => b.id)).toEqual([businessId]);
  expect((await pool.query(`SELECT metadata->>'note' AS note FROM audit_logs WHERE action = 'enterprise.set' AND entity_id = $1`, [businessId])).rows[0].note).toBe('Contract 7');

  // An agreement may be made shorter or longer.
  expect((await put(admin, businessId, { last_day: day(50), note: 'Shorter' })).status).toBe(200);
  expect((await request(app).delete(`/api/admin/enterprise/${businessId}`).set(as(admin))).status).toBe(200);
  expect((await request(app).delete(`/api/admin/enterprise/${businessId}`).set(as(admin))).status).toBe(404);
  expect(await itemAllowance(businessId)).toMatchObject({ limit: 20_000, room: expect.any(Number) });
  expect((await getBusinessSubscriptionAccess(businessId)).paid).toBe(true);
  expect((await pool.query(`SELECT status FROM showrooms WHERE id = $1`, [siteId])).rows[0].status).toBe('published');
  await pool.query('DELETE FROM products WHERE business_id = $1', [businessId]);
});

it('works for a business without a plan and stops by itself after the last day', async () => {
  const { rows: [{ id }] } = await pool.query(`INSERT INTO businesses (owner_id, business_name, business_category) VALUES ($1, 'New big one', 'shop') RETURNING id`, [owner.id]);
  expect((await put(admin, id, { last_day: day(30), note: 'New' })).status).toBe(200);
  expect(await getBusinessSubscriptionAccess(id)).toMatchObject({ tier: 'pro', paid: true, enterprise: true });
  await pool.query(`UPDATE business_subscriptions SET enterprise_until = NOW() - INTERVAL '1 minute', current_period_end = NOW() - INTERVAL '1 minute' WHERE business_id = $1`, [id]);
  expect(await getBusinessSubscriptionAccess(id)).toMatchObject({ paid: false, enterprise: false });
});

it('refuses a wrong day, a card subscription and a day before the paid time ends', async () => {
  const { businessId } = await createPublicBusiness(owner.id); // paid for 30 days
  for (const last_day of [undefined, 'soon', '2027-02-31', day(-1), day(365 * 6)]) {
    expect((await put(admin, businessId, { last_day, note: 'x' })).status).toBe(422);
  }
  expect((await put(admin, businessId, { last_day: day(10), note: 'x' })).body.code).toBe('PAID_LONGER');
  await pool.query(`UPDATE business_subscriptions SET stripe_subscription_id = $2, billing_provider = 'stripe' WHERE business_id = $1`, [businessId, `sub_${businessId}`]);
  expect((await put(admin, businessId, { last_day: day(60), note: 'x' })).body.code).toBe('CARD_SUBSCRIPTION');
  expect((await put(admin, '00000000-0000-4000-8000-000000000000', { last_day: day(60), note: 'x' })).status).toBe(404);
});
