'use strict';

/**
 * Audit of 23 Dec 2026: ways to get more than a plan includes, and ways a
 * paying customer was refused. Each test failed before its fix. Real Postgres
 * and the real routes; only Chapa's answer is simulated.
 */
jest.mock('../../lib/chapaClient', () => ({ ...jest.requireActual('../../lib/chapaClient'), verifyTransaction: jest.fn() }));
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser, tag } = require('./helpers');
const { publishCheck, acknowledge } = require('../../lib/publishAcknowledgements');
const { getBusinessSubscriptionAccess } = require('../../lib/businessSubscriptionPolicy');
const { moveLapsedToFree, itemAllowance } = require('../../lib/freeSite');
const { quote } = require('../../lib/subscriptionBilling');
const { confirmPayment } = require('../../lib/subscriptionPayments');
const chapa = require('../../lib/chapaClient');

const DAY = 86_400_000;
const SMALL = [{ type: 'hero' }, { type: 'about' }];
const owners = [];
let app;

beforeAll(() => {
  app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.realOnly = true; next(); });
  app.use('/api/showrooms', require('../../routes/showrooms'));
  app.use('/api/products', require('../../routes/products'));
  app.use('/api/feed', require('../../routes/feed'));
  app.use('/api/orders', require('../../routes/salesSummary'));
  app.use('/api/orders', require('../../routes/orders'));
});
afterAll(async () => { for (const id of owners) await deleteUser(id); });

const as = (owner) => ({ Authorization: `Bearer ${accessToken(owner.id)}` });
async function addBusiness(owner, tier, days = 30) {
  const { rows: [b] } = await pool.query(`INSERT INTO businesses (owner_id, business_name, business_category) VALUES ($1, $2, 'shop') RETURNING id`, [owner.id, `Audit ${tag()}`]);
  if (tier) await pool.query(
    `INSERT INTO business_subscriptions (business_id, tier, status, billing_provider, current_period_start, current_period_end)
     VALUES ($1, $2, 'active', 'chapa', NOW() - INTERVAL '40 days', NOW() + $3 * INTERVAL '1 day')`, [b.id, tier, days]);
  return b.id;
}
async function seller(tier, days) {
  const owner = await createUser();
  owners.push(owner.id);
  return { owner, business: await addBusiness(owner, tier, days) };
}
async function confirmTopics(owner, business, sections = SMALL) {
  const check = await publishCheck(pool, business, sections, owner.id);
  await acknowledge(pool, business, owner.id, check.topics.map((t) => t.id));
}
const post = (owner, business, sections = SMALL) => request(app).post('/api/showrooms').set(as(owner))
  .send({ title: `Site ${tag()}`, category: 'Business & Commerce', status: 'published', business_id: business, sections: JSON.stringify(sections) });
async function publish(owner, business, sections = SMALL) { await confirmTopics(owner, business, sections); return post(owner, business, sections); }
const put = (owner, site, body) => request(app).put(`/api/showrooms/${site}`).set(as(owner)).send(body);
const addProduct = (owner, body) => request(app).post('/api/products').set(as(owner)).send({ title: `Item ${tag()}`, price: 10, status: 'active', ...body });
const fillProducts = (owner, business, n) => pool.query(
  `INSERT INTO products (seller_id, business_id, title, price, status) SELECT $1, $2, 'P' || g, 10, 'active' FROM generate_series(1, $3) g`, [owner.id, business, n]);
const row = async (business) => (await pool.query('SELECT * FROM business_subscriptions WHERE business_id = $1', [business])).rows[0];
const daysLeft = async (business) => Math.round((new Date((await row(business)).current_period_end) - Date.now()) / DAY);

describe('a payment never buys more than it paid for', () => {
  /** Opens a checkout for what the plan costs right now, to be paid later. */
  async function checkout(p, tier, months) {
    const q = quote((await row(p.business)) ?? null, tier, months);
    const ref = `audit-${tag()}`;
    await pool.query(
      `INSERT INTO subscription_payments (business_id, user_id, provider, provider_ref, kind, tier, months, amount, currency, status)
       VALUES ($1, $2, 'chapa', $3, $4, $5, $6, $7, 'ETB', 'pending')`, [p.business, p.owner.id, ref, q.kind, q.tier, q.months, q.amount]);
    return { ref, amount: q.amount };
  }
  async function pay({ ref, amount }) {
    chapa.verifyTransaction.mockResolvedValue({ paid: true, status: 'success', currency: 'ETB', amount });
    expect((await confirmPayment(ref)).outcome).toBe('paid');
  }

  it('an upgrade for one day, paid after the plan ended, buys one day', async () => {
    const p = await seller('premium', 1);
    const upgrade = await checkout(p, 'pro', 0);
    expect(upgrade.amount).toBeLessThan(30);
    await pool.query(`UPDATE business_subscriptions SET tier = 'freemium', current_period_end = NULL WHERE business_id = $1`, [p.business]);
    await pay(upgrade);
    expect((await row(p.business)).tier).toBe('pro');
    expect(await daysLeft(p.business)).toBe(1); // was 31
  });

  it('an upgrade for five days, paid after renewing for a year, does not turn the year into Pro', async () => {
    const p = await seller('premium', 5);
    const upgrade = await checkout(p, 'pro', 0);
    await pay(await checkout(p, 'premium', 12));
    const before = await daysLeft(p.business);
    await pay(upgrade);
    expect((await row(p.business)).tier).toBe('premium'); // was pro
    expect(await daysLeft(p.business)).toBe(before + Math.ceil((upgrade.amount * 30) / 700));
  });

  it('a year of Premium, paid while Pro runs, adds Pro days worth the same money', async () => {
    const p = await seller(null);
    const year = await checkout(p, 'premium', 12);
    await pay(await checkout(p, 'pro', 1));
    const before = await daysLeft(p.business);
    await pay(year);
    expect((await row(p.business)).tier).toBe('pro');
    expect(await daysLeft(p.business)).toBe(before + Math.ceil((year.amount * 30) / 1500)); // was +365
  });

  it('ordinary renewals and upgrades still give exactly what was ordered', async () => {
    const p = await seller('premium', 10);
    await pay(await checkout(p, 'premium', 3));
    expect((await row(p.business)).tier).toBe('premium');
    expect(await daysLeft(p.business)).toBeGreaterThanOrEqual(98);
    const before = await daysLeft(p.business);
    await pay(await checkout(p, 'pro', 0));
    expect((await row(p.business)).tier).toBe('pro');
    expect(await daysLeft(p.business)).toBe(before);
    const lapsed = await seller('premium', 1);
    const renewal = await checkout(lapsed, 'premium', 1);
    await pool.query(`UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '2 days' WHERE business_id = $1`, [lapsed.business]);
    await pay(renewal);
    expect(await daysLeft(lapsed.business)).toBeGreaterThanOrEqual(28);
  });

  it('a card customer who moved to ETB can renew, and publish on Free when the plan ends', async () => {
    const p = await seller('premium', 2);
    await pool.query(`UPDATE business_subscriptions SET stripe_subscription_id = $2, billing_provider = 'stripe', status = 'cancelled' WHERE business_id = $1`, [p.business, `sub_${tag()}`]);
    await pay(await checkout(p, 'premium', 1));
    expect(quote(await row(p.business), 'premium', 1)).toMatchObject({ kind: 'renewal' }); // was stripe_subscription_active
    await pool.query(`UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '2 days' WHERE business_id = $1`, [p.business]);
    expect((await publish(p.owner, p.business)).status).toBe(201); // was 402 card_subscription
  });

  it('a card subscription that is still running stays a card subscription', async () => {
    const p = await seller(null);
    const order = await checkout(p, 'premium', 1);
    await pool.query(
      `INSERT INTO business_subscriptions (business_id, tier, status, billing_provider, stripe_subscription_id, current_period_end)
       VALUES ($1, 'premium', 'active', 'stripe', $2, NOW() + INTERVAL '20 days')`, [p.business, `sub_${tag()}`]);
    await pay(order);
    expect((await row(p.business)).billing_provider).toBe('stripe');
    expect(quote(await row(p.business), 'premium', 1)).toMatchObject({ error: 'stripe_subscription_active' });
  });
});

describe('product limits', () => {
  it('a product cannot leave the count by clearing its business', async () => {
    const p = await seller(null);
    expect((await publish(p.owner, p.business)).status).toBe(201);
    await fillProducts(p.owner, p.business, 50);
    expect((await addProduct(p.owner, { business_id: p.business })).status).toBe(403);
    const { rows: [one] } = await pool.query('SELECT id FROM products WHERE business_id = $1 LIMIT 1', [p.business]);
    const cleared = await request(app).put(`/api/products/${one.id}`).set(as(p.owner)).send({ business_id: null, showroom_id: null });
    expect(cleared.body.business_id).toBe(p.business);
    expect((await addProduct(p.owner, { business_id: p.business })).status).toBe(403); // was 201
    // Rows saved without a business before this fix count too.
    await pool.query('UPDATE products SET business_id = NULL, showroom_id = NULL WHERE id = $1', [one.id]);
    expect((await itemAllowance(p.business)).room).toBe(0);
  });

  it('products reached only through a draft website cannot be moved into a full Free business', async () => {
    const p = await seller(null);
    expect((await publish(p.owner, p.business)).status).toBe(201);
    const second = await addBusiness(p.owner, null);
    const draft = await request(app).post('/api/showrooms').set(as(p.owner)).send({ title: `Draft ${tag()}`, category: 'Business & Commerce', status: 'draft', business_id: second, sections: '[]' });
    await pool.query(`INSERT INTO products (seller_id, showroom_id, title, price, status) SELECT $1, $2, 'S' || g, 10, 'active' FROM generate_series(1, 51) g`, [p.owner.id, draft.body.id]);
    const moved = await put(p.owner, draft.body.id, { business_id: p.business });
    expect(moved.status).toBe(403); // was 200
    expect(moved.body.error).toBe('product_limit');
  });

  it('Premium cannot publish with more than 10,000 products', async () => {
    const p = await seller('premium');
    await fillProducts(p.owner, p.business, 10_001);
    const res = await publish(p.owner, p.business);
    expect(res.status).toBe(402); // was 201
    expect(res.body).toMatchObject({ reason: 'products', requiredTier: 'pro' });
  });

  it('products added at the same moment cannot pass the limit', async () => {
    const p = await seller(null);
    expect((await publish(p.owner, p.business)).status).toBe(201);
    await fillProducts(p.owner, p.business, 48);
    const answers = await Promise.all(Array.from({ length: 8 }, () => addProduct(p.owner, { business_id: p.business })));
    expect(answers.filter((r) => r.status === 201)).toHaveLength(2);
  });
});

describe('Free websites', () => {
  it('unpublishing one website does not leave a second live Free business', async () => {
    const p = await seller(null);
    const first = await publish(p.owner, p.business);
    expect((await put(p.owner, first.body.id, { status: 'draft' })).status).toBe(200);
    expect(await getBusinessSubscriptionAccess(p.business)).toMatchObject({ freeSite: false, hiddenFromPublic: true }); // was live
    const second = await addBusiness(p.owner, null);
    expect((await publish(p.owner, second)).status).toBe(201);
    const back = await put(p.owner, first.body.id, { status: 'published', sections: JSON.stringify(SMALL) });
    expect(back.body).toMatchObject({ error: 'subscription_required', reason: 'account' });
  });

  it('two businesses that moved to Free when their plans ended can both be edited', async () => {
    const p = await seller('premium');
    const other = await addBusiness(p.owner, 'premium');
    const site = await publish(p.owner, p.business);
    await publish(p.owner, other);
    await pool.query(`UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '1 hour' WHERE business_id = ANY($1::uuid[])`, [[p.business, other]]);
    expect([await moveLapsedToFree(p.business, new Date()), await moveLapsedToFree(other, new Date())]).toEqual(['online', 'online']);
    await confirmTopics(p.owner, p.business, [{ type: 'hero' }, { type: 'contact' }]);
    expect((await put(p.owner, site.body.id, { status: 'published', sections: JSON.stringify([{ type: 'hero' }, { type: 'contact' }]) })).status).toBe(200); // was 402
    const bigger = await put(p.owner, site.body.id, { status: 'published', sections: JSON.stringify([{ type: 'hero' }, { type: 'booking' }]) });
    expect(bigger.body).toMatchObject({ error: 'subscription_required', reason: 'sections' });
  });

  it('publishing several websites at the same moment gives one', async () => {
    for (let i = 0; i < 3; i++) {
      const p = await seller(null);
      await confirmTopics(p.owner, p.business);
      const answers = await Promise.all([1, 2, 3, 4].map(() => post(p.owner, p.business)));
      expect(answers.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
    }
  });

  it('a business without a published website goes offline on Free instead of being removed', async () => {
    const p = await seller('premium');
    await fillProducts(p.owner, p.business, 60);
    const end = (hours) => pool.query(`UPDATE business_subscriptions SET current_period_end = NOW() - $2 * INTERVAL '1 hour' WHERE business_id = $1`, [p.business, hours]);
    await end(2);
    expect(await moveLapsedToFree(p.business, new Date())).toBe(false); // the 24 hours after a plan stay
    await end(30);
    expect(await moveLapsedToFree(p.business, new Date())).toBe('offline');
    expect(await row(p.business)).toMatchObject({ tier: 'freemium', free_site_since: null });
    expect(await getBusinessSubscriptionAccess(p.business)).toMatchObject({ hiddenFromPublic: true });
  });
});

it('many accounts publishing at once do not use up the database connections', async () => {
  const people = [];
  for (let i = 0; i < 12; i++) { const p = await seller(null); await confirmTopics(p.owner, p.business); people.push(p); }
  const answers = await Promise.all(people.map((p) => post(p.owner, p.business)));
  expect(answers.map((r) => r.status)).toEqual(Array(12).fill(201));
});

it('the feed leaves out sections above the plan, like the website does', async () => {
  const p = await seller('pro');
  const site = await publish(p.owner, p.business, [{ type: 'hero' }, { type: 'live_location_tracking' }]);
  // The feed sends only sections a card can draw, so the owner puts this one in the Spotlight.
  await pool.query(`UPDATE showrooms SET spotlight_mode = 'single', spotlight_section_ids = '["live_location_tracking"]' WHERE id = $1`, [site.body.id]);
  const inFeed = async () => JSON.stringify((await request(app).get('/api/feed/businesses?limit=30')).body.items?.find((i) => JSON.stringify(i).includes(site.body.id)) ?? '');
  expect(await inFeed()).toContain('live_location_tracking');
  await pool.query(`UPDATE business_subscriptions SET tier = 'premium' WHERE business_id = $1`, [p.business]);
  const card = await inFeed();
  expect(card).toContain('hero');
  expect(card).not.toContain('live_location_tracking');
});

it('full sales figures are sent only for a plan that includes them', async () => {
  const p = await seller(null);
  await fillProducts(p.owner, p.business, 2);
  const read = async () => (await request(app).get(`/api/orders/sales-summary?business_id=${p.business}`).set(as(p.owner))).body;
  expect(await read()).toMatchObject({ full: false, product_count: 2, products: [], last_7_days: [], by_status: [] });
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_end) VALUES ($1, 'premium', 'active', NOW() + INTERVAL '5 days')`, [p.business]);
  const paid = await read();
  expect(paid.full).toBe(true);
  expect(paid.products).toHaveLength(2);
  expect(paid.last_7_days).toHaveLength(7);
});
