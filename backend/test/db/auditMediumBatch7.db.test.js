'use strict';

/**
 * 2026-12-18 audit, Medium batch 7, against a real Postgres. Each test fails
 * on the code before the fix.
 *  - NB-570: a failed Stripe renewal does not extend the paid period, an
 *            unknown status is not treated as paid, and a deleted
 *            subscription ends when Stripe ended it.
 *  - NB-571: a second checkout reuses the stored Stripe customer, and a
 *            duplicate paid subscription is cancelled and refunded.
 *  - NB-305: an expired story's photo or video is deleted with the row.
 *  - NB-340: the public error report endpoint scrubs personal data.
 */
process.env.FF_STRIPE_PAYMENTS = 'true';
process.env.FRONTEND_URL = 'http://frontend.test';
delete process.env.STRIPE_PRICE_PREMIUM_MONTHLY_USD;

const fake = {
  sessions: [],
  cancelled: [],
  refunds: [],
  period: { start: 1_790_000_000, end: 1_792_592_000 },
};
jest.mock('../../lib/stripeClient', () => ({
  isStripeConfigured: () => true,
  isStripeTestMode: () => true,
  stripeClientFacade: () => ({
    checkout: { sessions: { create: async (args) => { fake.sessions.push(args); return { id: 'cs_b7', url: 'https://checkout.stripe.test/cs_b7' }; } } },
    subscriptions: {
      retrieve: async (id) => ({ id, latest_invoice: `in_${id}`, items: { data: [{ current_period_start: fake.period.start, current_period_end: fake.period.end }] } }),
      cancel: async (id) => { fake.cancelled.push(id); return { id, status: 'canceled' }; },
    },
    invoicePayments: { list: async ({ invoice }) => ({ data: [{ invoice, status: 'paid', payment: { type: 'payment_intent', payment_intent: `pi_${invoice}` } }] }) },
    refunds: { create: async (args) => { fake.refunds.push(args); return { id: 're_1' }; } },
    prices: { retrieve: async () => { throw new Error('no price IDs configured'); } },
  }),
  withVerifiedStripeWebhook: async (body, _sig, _secrets, handler) => handler(JSON.parse(Buffer.from(body).toString('utf8'))),
}));

const fs = require('fs');
const path = require('path');
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser, tag } = require('./helpers');

function buildApp() {
  const app = express();
  app.use('/api/subscriptions/webhook', express.raw({ type: 'application/json' }));
  app.use(express.json());
  app.use('/api/subscriptions', require('../../routes/subscriptions'));
  app.use('/api/devops', require('../../routes/devops'));
  return app;
}

let app; let owner; let businessId;
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const sub = async () => (await pool.query(
  'SELECT status, stripe_subscription_id, stripe_customer_id, current_period_end FROM business_subscriptions WHERE business_id = $1', [businessId],
)).rows[0];
const webhook = (event) => request(app).post('/api/subscriptions/webhook')
  .set('Content-Type', 'application/json').set('stripe-signature', 't=1,v1=x').send(JSON.stringify(event));
const completed = (subscription, customer) => webhook({ id: `evt_${tag()}`, type: 'checkout.session.completed', data: { object: {
  subscription, customer,
  metadata: { business_id: businessId, tier: 'premium', currency: 'USD', plan_key: 'premium_monthly', user_id: owner.id },
} } });
const updated = (subId, status, end) => webhook({ id: `evt_${tag()}`, type: 'customer.subscription.updated', data: { object: {
  id: subId, status, cancel_at_period_end: false,
  items: { data: [{ current_period_start: end - 2_592_000, current_period_end: end }] },
} } });

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  const { rows: [biz] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category) VALUES ($1, $2, 'shop') RETURNING id`,
    [owner.id, `Batch7 ${tag()}`],
  );
  businessId = biz.id;
});

afterAll(async () => { await deleteUser(owner.id); });

describe('NB-570 / NB-571: Stripe subscriptions', () => {
  // Two tabs can each open a checkout before either completes; creating a
  // checkout is refused once a plan is active.
  // Far enough ahead that "current period still running" holds.
  const paidEnd = Math.floor(Date.now() / 1000) + 20 * 86_400;
  const subId = `sub_b7_${tag()}`;

  it('activates the first subscription', async () => {
    fake.period = { start: paidEnd - 2_592_000, end: paidEnd };
    expect((await completed(subId, 'cus_b7')).status).toBe(200);
    expect(await sub()).toMatchObject({ status: 'active', stripe_subscription_id: subId, stripe_customer_id: 'cus_b7' });
  });

  it('a duplicate paid subscription is cancelled and refunded, and the first is kept', async () => {
    fake.period = { start: paidEnd, end: paidEnd + 2_592_000 };
    expect((await completed('sub_b7_dup', 'cus_b7')).status).toBe(200);
    expect(fake.cancelled).toContain('sub_b7_dup');
    expect(fake.refunds).toEqual([expect.objectContaining({ payment_intent: 'pi_in_sub_b7_dup', reason: 'duplicate' })]);
    const row = await sub();
    expect(row.stripe_subscription_id).toBe(subId);
    expect(Math.floor(new Date(row.current_period_end).getTime() / 1000)).toBe(paidEnd);
    const { rows: audit } = await pool.query(
      "SELECT 1 FROM audit_logs WHERE action = 'subscription.duplicate_cancelled' AND entity_id = $1", [businessId],
    );
    expect(audit.length).toBe(1);
  });

  it('a failed renewal (past_due) does not extend the paid period', async () => {
    expect((await updated(subId, 'past_due', paidEnd + 2_592_000)).status).toBe(200);
    const row = await sub();
    expect(row.status).toBe('past_due');
    expect(Math.floor(new Date(row.current_period_end).getTime() / 1000)).toBe(paidEnd);
  });

  it('an unknown status counts as not paid', async () => {
    expect((await updated(subId, 'paused', paidEnd + 2_592_000)).status).toBe(200);
    const row = await sub();
    expect(row.status).toBe('past_due');
    expect(Math.floor(new Date(row.current_period_end).getTime() / 1000)).toBe(paidEnd);
  });

  it('a paid renewal does extend the period, when its invoice is paid', async () => {
    expect((await updated(subId, 'active', paidEnd + 2_592_000)).status).toBe(200);
    expect(Math.floor(new Date((await sub()).current_period_end).getTime() / 1000)).toBe(paidEnd); // not collected yet
    expect((await webhook({ id: `evt_${tag()}`, type: 'invoice.paid', data: { object: {
      subscription: subId, lines: { data: [{ period: { start: paidEnd, end: paidEnd + 2_592_000 } }] },
    } } })).status).toBe(200);
    const row = await sub();
    expect(row.status).toBe('active');
    expect(Math.floor(new Date(row.current_period_end).getTime() / 1000)).toBe(paidEnd + 2_592_000);
  });

  it('a deleted subscription ends when Stripe ended it', async () => {
    const endedAt = Math.floor(Date.now() / 1000) - 60;
    const res = await webhook({ id: `evt_${tag()}`, type: 'customer.subscription.deleted', data: { object: { id: subId, status: 'canceled', ended_at: endedAt } } });
    expect(res.status).toBe(200);
    const row = await sub();
    expect(row.status).toBe('cancelled');
    expect(Math.floor(new Date(row.current_period_end).getTime() / 1000)).toBe(endedAt);
  });

  it('after cancelling, a new checkout reuses the stored Stripe customer', async () => {
    const res = await request(app).post('/api/subscriptions/create').set(auth(owner))
      .send({ plan: 'premium_monthly', currency: 'USD', business_id: businessId });
    expect(res.status).toBe(200);
    expect(fake.sessions.at(-1).customer).toBe('cus_b7');
  });
});

describe('NB-305: expired stories take their file with them', () => {
  it('deletes the stored photo of an expired story and keeps a live one', async () => {
    const { deleteExpiredStories } = require('../../db/cleanupStories');
    const { recordUpload } = require('../../lib/uploadLedger');
    const apiBase = (process.env.API_URL ?? 'http://localhost:3001').replace(/\/$/, '');
    const uploadDir = path.join(process.cwd(), process.env.UPLOAD_DIR ?? 'uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    const names = [`b7-expired-${tag()}.jpg`, `b7-live-${tag()}.jpg`];
    for (const name of names) fs.writeFileSync(path.join(uploadDir, name), 'x');
    const [expiredUrl, liveUrl] = names.map((n) => `${apiBase}/uploads/${n}`);
    for (const url of [expiredUrl, liveUrl]) await recordUpload(owner.id, url, 'image/jpeg', 1);
    const { rows: [expired] } = await pool.query(
      "INSERT INTO stories (user_id, media_url, expires_at) VALUES ($1, $2, NOW() - INTERVAL '1 minute') RETURNING id", [owner.id, expiredUrl],
    );
    const { rows: [live] } = await pool.query(
      'INSERT INTO stories (user_id, media_url) VALUES ($1, $2) RETURNING id', [owner.id, liveUrl],
    );
    try {
      await deleteExpiredStories();
      expect((await pool.query('SELECT 1 FROM stories WHERE id = $1', [expired.id])).rows.length).toBe(0);
      expect(fs.existsSync(path.join(uploadDir, names[0]))).toBe(false);
      expect((await pool.query('SELECT 1 FROM uploaded_files WHERE url = $1', [expiredUrl])).rows.length).toBe(0);
      expect((await pool.query('SELECT 1 FROM stories WHERE id = $1', [live.id])).rows.length).toBe(1);
      expect(fs.existsSync(path.join(uploadDir, names[1]))).toBe(true);
    } finally {
      for (const name of names) fs.rmSync(path.join(uploadDir, name), { force: true });
      await pool.query('DELETE FROM uploaded_files WHERE url = ANY($1::text[])', [[expiredUrl, liveUrl]]);
    }
  });
});

describe('NB-340: client error reports are scrubbed', () => {
  it('removes emails, long numbers and tokens before storing', async () => {
    const marker = `b7-${tag()}`;
    const res = await request(app).post('/api/devops/errors/report').send({
      message: `Failed ${marker} for someone@example.com phone 0911223344 Bearer abc.def.ghi`,
      stack: 'at https://nodbusiness.test/reset?token=supersecret123',
      path: '/orders/track',
      context: { email: 'other@example.com', note: 'card 4111111111111111' },
    });
    expect(res.status).toBe(202);
    let row;
    for (let i = 0; i < 20 && !row; i++) {
      await new Promise((r) => setTimeout(r, 50));
      row = (await pool.query('SELECT message, stack, context::text AS context FROM error_events WHERE message LIKE $1', [`%${marker}%`])).rows[0];
    }
    expect(row).toBeDefined();
    const stored = `${row.message} ${row.stack} ${row.context}`;
    for (const secret of ['someone@example.com', '0911223344', 'abc.def.ghi', 'supersecret123', 'other@example.com', '4111111111111111']) {
      expect(stored).not.toContain(secret);
    }
    expect(row.message).toContain('[email]');
    await pool.query('DELETE FROM error_events WHERE message LIKE $1', [`%${marker}%`]);
  });
});
