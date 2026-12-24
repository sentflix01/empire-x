'use strict';

/**
 * Renewal reminders and expiry safety for prepaid plans, against real Postgres
 * with Chapa in sandbox mode:
 *   - "ends in 3 days" reminders for paid plans and free periods, once each;
 *   - in-app expiry notices even when email fails;
 *   - no removal while a renewal may still be confirming, and a late payment
 *     that confirms rescues the business;
 *   - abandoned checkouts get a last check, then expire.
 */
process.env.CHAPA_SECRET_KEY = 'SANDBOX';

const { pool, createUser, deleteUser, tag } = require('./helpers');
const { runBusinessSubscriptionLifecycle } = require('../../scripts/business-subscription-lifecycle');
const { sandboxConfirm } = require('../../lib/chapaClient');

const DAY = 86_400_000;
let owner;
const created = [];

async function business(name, sub) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category) VALUES ($1, $2, 'shop') RETURNING id`,
    [owner.id, `${name} ${tag()}`],
  );
  await pool.query(
    `INSERT INTO business_subscriptions (business_id, tier, status, currency, billing_provider, current_period_start, current_period_end)
     VALUES ($1, 'normal', $2, 'ETB', 'chapa', NOW() - INTERVAL '30 days', $3)`,
    [b.id, sub.status ?? 'active', sub.end],
  );
  created.push(b.id);
  return b.id;
}

async function pendingPayment(businessId, { ageDays = 0 } = {}) {
  const ref = `nbsub-test-${tag()}${tag()}`;
  await pool.query(
    `INSERT INTO subscription_payments (business_id, user_id, provider, provider_ref, kind, tier, months, amount, created_at)
     VALUES ($1, $2, 'chapa', $3, 'renewal', 'normal', 1, 100, NOW() - make_interval(days => $4))`,
    [businessId, owner.id, ref, ageDays],
  );
  return ref;
}

const notifications = async (title) =>
  (await pool.query('SELECT body FROM notifications WHERE user_id = $1 AND title = $2', [owner.id, title])).rows;
const exists = async (id) => (await pool.query('SELECT 1 FROM businesses WHERE id = $1', [id])).rowCount === 1;
const paymentStatus = async (ref) => (await pool.query('SELECT status FROM subscription_payments WHERE provider_ref = $1', [ref])).rows[0].status;

beforeAll(async () => { owner = await createUser(); });
afterAll(async () => {
  await pool.query('DELETE FROM business_creation_blocks WHERE owner_id = $1', [owner.id]);
  await deleteUser(owner.id);
});

const okEmail = () => jest.fn().mockResolvedValue(undefined);

it('reminds owners 3 days before a plan or free period ends, once', async () => {
  const now = new Date();
  await business('Ending Soon', { end: new Date(now.getTime() + 2 * DAY) });
  await business('Trial Ending', { status: 'trialing', end: new Date(now.getTime() + 2 * DAY) });
  await business('Far Away', { end: new Date(now.getTime() + 20 * DAY) });
  const sendEmail = okEmail();

  await runBusinessSubscriptionLifecycle(now, { sendEmail });
  await runBusinessSubscriptionLifecycle(now, { sendEmail });

  expect(await notifications('Your plan ends soon')).toHaveLength(1);
  expect(await notifications('Your free period ends soon')).toHaveLength(1);
  const reminderEmails = sendEmail.mock.calls.filter(([to, subject]) => to === owner.email && /ends in 3 days/.test(subject));
  expect(reminderEmails).toHaveLength(2);
  expect(reminderEmails.map(([, subject]) => subject).join(' ')).toMatch(/Your free period ends in 3 days/);
});

it('still notifies in the app when the expiry email fails', async () => {
  const now = new Date();
  const id = await business('Overdue Four', { end: new Date(now.getTime() - 4 * DAY) });
  const failingEmail = jest.fn().mockRejectedValue(new Error('provider down'));
  await runBusinessSubscriptionLifecycle(now, { sendEmail: failingEmail });
  expect((await notifications('Your plan has ended')).length).toBeGreaterThanOrEqual(1);
  expect(await exists(id)).toBe(true);
});

it('does not remove a business while a renewal is still confirming, and a late payment rescues it', async () => {
  const now = new Date();
  const id = await business('Paying Late', { end: new Date(now.getTime() - 11 * DAY) });
  const ref = await pendingPayment(id);

  const first = await runBusinessSubscriptionLifecycle(now, { sendEmail: okEmail() });
  expect(first.postponed).toBeGreaterThanOrEqual(1);
  expect(await exists(id)).toBe(true);

  sandboxConfirm(ref, 100);
  await runBusinessSubscriptionLifecycle(now, { sendEmail: okEmail() });
  expect(await exists(id)).toBe(true);
  expect(await paymentStatus(ref)).toBe('paid');
  const { rows: [sub] } = await pool.query('SELECT current_period_end FROM business_subscriptions WHERE business_id = $1', [id]);
  expect(new Date(sub.current_period_end).getTime()).toBeGreaterThan(now.getTime());
});

it('removes a business ten days overdue when nothing is pending', async () => {
  const now = new Date();
  const id = await business('Gone', { end: new Date(now.getTime() - 11 * DAY) });
  await pool.query(`INSERT INTO showrooms (owner_id, business_id, title, category, sections, status, slug)
    VALUES ($1, $2, 'Gone', 'Business & Commerce', '[{"type":"portfolio"}]', 'published', $3)`, [owner.id, id, `gone-${tag()}${tag()}`]);
  await runBusinessSubscriptionLifecycle(now, { sendEmail: okEmail() });
  expect(await exists(id)).toBe(false);
  expect((await notifications('Business profile removed')).length).toBeGreaterThanOrEqual(1);
});

it('keeps receipts, archives products and logs the removal; waits while the website is reported (NB-309)', async () => {
  const now = new Date();
  const id = await business('Evidence', { end: new Date(now.getTime() - 11 * DAY) });
  const { rows: [site] } = await pool.query(
    "INSERT INTO showrooms (owner_id, business_id, title, category, sections, status, slug) VALUES ($1, $2, 'Evidence', 'shop', '[{\"type\":\"portfolio\"}]', 'published', $3) RETURNING id", [owner.id, id, `evidence-${tag()}`]);
  const { rows: [product] } = await pool.query(
    "INSERT INTO products (seller_id, business_id, title, price, status) VALUES ($1, $2, 'Kept', 10, 'active') RETURNING id", [owner.id, id]);
  const { rows: [report] } = await pool.query(
    "INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES ($1, 'showroom', $2, 'scam') RETURNING id", [owner.id, site.id]);
  await runBusinessSubscriptionLifecycle(now, { sendEmail: okEmail() });
  expect(await exists(id)).toBe(true);

  await pool.query("UPDATE reports SET status = 'dismissed', resolved_at = NOW() WHERE id = $1", [report.id]);
  await runBusinessSubscriptionLifecycle(now, { sendEmail: okEmail() });
  expect(await exists(id)).toBe(false);
  expect((await pool.query('SELECT status FROM products WHERE id = $1', [product.id])).rows[0].status).toBe('archived');
  await new Promise((r) => { setTimeout(r, 200); });
  expect((await pool.query("SELECT 1 FROM audit_logs WHERE action = 'business.expired_delete' AND entity_id::text = $1", [id])).rowCount).toBe(1);
});

it('gives abandoned checkouts a last check, then expires them', async () => {
  const id = await business('Checkout Probe', { end: new Date(Date.now() + 40 * DAY) });
  const abandoned = await pendingPayment(id, { ageDays: 2 });
  const latePaid = await pendingPayment(id, { ageDays: 2 });
  sandboxConfirm(latePaid, 100);
  const result = await runBusinessSubscriptionLifecycle(new Date(), { sendEmail: okEmail() });
  expect(await paymentStatus(abandoned)).toBe('expired');
  expect(await paymentStatus(latePaid)).toBe('paid');
  expect(result.lateCheckoutsPaid).toBeGreaterThanOrEqual(1);
});

// Owner, 22 Dec 2026: a small website publishes on Free, so it is never removed for an ended plan.
describe('a small website moves to Free when its plan ends', () => {
  const site = (id, sections) => pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, sections, status, slug)
     VALUES ($1, $2, 'Site', 'Business & Commerce', $3, 'published', $4)`,
    [owner.id, id, JSON.stringify(sections.map((type) => ({ type }))), `free-${tag()}${tag()}`]);
  const row = async (id) => (await pool.query('SELECT tier, status, free_site_since, current_period_end FROM business_subscriptions WHERE business_id = $1', [id])).rows[0];
  const { getBusinessSubscriptionAccess } = require('../../lib/businessSubscriptionPolicy');

  it('keeps it online even ten days overdue, and removes a bigger one', async () => {
    const now = new Date();
    const small = await business('Small', { end: new Date(now.getTime() - 11 * DAY) });
    const big = await business('Big', { end: new Date(now.getTime() - 11 * DAY) });
    await site(small, ['hero', 'items']);
    await site(big, ['hero', 'portfolio']);
    const result = await runBusinessSubscriptionLifecycle(now, { sendEmail: okEmail() });
    expect(result.movedToFree).toBe(1);
    expect(await row(small)).toMatchObject({ tier: 'freemium', status: 'active', current_period_end: null });
    expect(await getBusinessSubscriptionAccess(small)).toMatchObject({ paid: false, freeSite: true, hiddenFromPublic: false });
    expect(await exists(big)).toBe(false);
    expect(await notifications('Your website is now on Free')).toHaveLength(1);
  });

  it('leaves a card subscription alone until just before removal', async () => {
    const now = new Date();
    const id = await business('Card', { end: new Date(now.getTime() - 4 * DAY) });
    await site(id, ['hero']);
    await pool.query(`UPDATE business_subscriptions SET stripe_subscription_id = $2, billing_provider = 'stripe', status = 'past_due' WHERE business_id = $1`, [id, `sub_${tag()}`]);
    await runBusinessSubscriptionLifecycle(now, { sendEmail: okEmail() });
    expect((await row(id)).tier).toBe('normal');
    await runBusinessSubscriptionLifecycle(new Date(now.getTime() + 6 * DAY), { sendEmail: okEmail() });
    expect((await row(id)).tier).toBe('freemium');
    // The leftover card subscription does not stop the owner editing the site on Free.
    const { rows: [s] } = await pool.query('SELECT id FROM showrooms WHERE business_id = $1', [id]);
    const { freeSiteBlocker } = require('../../lib/freeSite');
    expect(await freeSiteBlocker(id, owner.id, [{ type: 'hero' }], s.id)).not.toBe('card_subscription');
    const { rows: [kept] } = await pool.query('SELECT paid_tier_before_free FROM business_subscriptions WHERE business_id = $1', [id]);
    expect(kept.paid_tier_before_free).toBe('normal');
  });

  it('tells the owner before the end that no payment is needed', async () => {
    const now = new Date();
    const id = await business('Soon Free', { end: new Date(now.getTime() + 2 * DAY) });
    await site(id, ['hero']);
    const sendEmail = okEmail();
    await runBusinessSubscriptionLifecycle(now, { sendEmail });
    const mail = sendEmail.mock.calls.find(([, , html]) => html.includes('Soon Free') && html.includes('do not need to pay'));
    expect(mail).toBeTruthy();
  });
});
