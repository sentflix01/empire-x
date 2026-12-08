'use strict';

/**
 * Deleting a business (profile → Edit business → Delete): the website goes
 * with it, products come off sale, orders keep their history (migrate94), and
 * paid billing receipts are kept (migrate95). Real Postgres.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');
const migrate94 = require('../../db/migrate94');
const migrate95 = require('../../db/migrate95');
const migrate96 = require('../../db/migrate96');
const { runBusinessDeletions } = require('../../lib/businessDeletion');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses', require('../../routes/businesses'));
  app.use('/api/admin', require('../../routes/admin'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

/** A business with a published website and nothing else: no customer activity yet. */
async function createFreshBusiness(ownerId) {
  const t = tag();
  const biz = await one(
    `INSERT INTO businesses (owner_id, business_name, business_category) VALUES ($1, $2, 'shop') RETURNING id`,
    [ownerId, `DB Fresh Shop ${t}`],
  );
  const site = await one(
    `INSERT INTO showrooms (owner_id, business_id, title, category, sections, status, slug)
     VALUES ($1, $2, $3, 'Business & Commerce', '[{"type":"hero"}]', 'published', $4) RETURNING id`,
    [ownerId, biz.id, `DB Fresh Site ${t}`, `db-fresh-site-${t}`],
  );
  return { businessId: biz.id, siteId: site.id };
}

let app; let owner; let buyer; let stranger; let admin;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  buyer = await createUser();
  stranger = await createUser();
  admin = await createUser();
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id = $1', [owner.id]);
  await pool.query('DELETE FROM business_deletion_requests WHERE owner_id = $1', [owner.id]);
  await pool.query('DELETE FROM subscription_payments WHERE user_id = $1', [owner.id]);
  for (const u of [owner, buyer, stranger, admin]) await deleteUser(u.id);
});

describe('migrate94', () => {
  it('lets an order outlive its business, and is idempotent', async () => {
    await migrate94(pool);
    await migrate94(pool);
    const fk = await one(`SELECT confdeltype FROM pg_constraint
      WHERE conrelid='orders'::regclass AND confrelid='businesses'::regclass AND contype='f'`);
    expect(fk.confdeltype).toBe('n');
  });
});

describe('migrate95', () => {
  it('keeps receipts when a business is deleted, and is idempotent', async () => {
    await migrate95(pool);
    await migrate95(pool);
    const fk = await one(`SELECT confdeltype FROM pg_constraint
      WHERE conrelid='subscription_payments'::regclass AND confrelid='businesses'::regclass AND contype='f'`);
    expect(fk.confdeltype).toBe('n');
  });
});

describe('migrate96', () => {
  it('creates the deletion-request table, and is idempotent', async () => {
    await migrate96(pool);
    await migrate96(pool);
    expect((await one("SELECT to_regclass('business_deletion_requests') IS NOT NULL AS ok")).ok).toBe(true);
  });
});

describe('DELETE /api/businesses/:id', () => {
  it('lets the owner delete a fresh business and its website', async () => {
    const biz = await createFreshBusiness(owner.id);
    const status = await request(app).get(`/api/businesses/${biz.businessId}/deletion`).set(auth(owner));
    expect(status.status).toBe(200);
    expect(status.body.fresh).toBe(true);

    const res = await request(app).delete(`/api/businesses/${biz.businessId}`).set(auth(owner));

    expect(res.status).toBe(200);
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeUndefined();
    expect(await one('SELECT 1 AS x FROM showrooms WHERE id=$1', [biz.siteId])).toBeUndefined();
  });

  it('refuses the owner once the business has customer activity', async () => {
    const biz = await createPublicBusiness(owner.id); // has a product listed
    const res = await request(app).delete(`/api/businesses/${biz.businessId}`).set(auth(owner));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('BUSINESS_ACTIVE');
    expect(res.body.activity.listings).toBe(1);
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeDefined();
  });

  it('counts a review as customer activity', async () => {
    const biz = await createFreshBusiness(owner.id);
    await pool.query('INSERT INTO business_reviews (business_id, reviewer_id, rating) VALUES ($1, $2, 5)', [biz.businessId, buyer.id]);
    const res = await request(app).get(`/api/businesses/${biz.businessId}/deletion`).set(auth(owner));
    expect(res.body.fresh).toBe(false);
    expect(res.body.activity.reviews).toBe(1);
  });

  it('lets an admin delete an active business: archives products, keeps orders', async () => {
    const biz = await createPublicBusiness(owner.id);
    const order = await one(
      `INSERT INTO orders (buyer_id, seller_id, product_id, business_id, product_title, total_price)
       VALUES ($1, $2, $3, $4, 'Coffee', 250) RETURNING id`,
      [buyer.id, owner.id, biz.productId, biz.businessId],
    );

    const res = await request(app).delete(`/api/businesses/${biz.businessId}`).set(auth(admin));

    expect(res.status).toBe(200);
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeUndefined();
    expect(await one('SELECT 1 AS x FROM showrooms WHERE id=$1', [biz.siteId])).toBeUndefined();
    expect((await one('SELECT status, business_id FROM products WHERE id=$1', [biz.productId])))
      .toEqual({ status: 'archived', business_id: null });
    expect((await one('SELECT business_id, product_title FROM orders WHERE id=$1', [order.id])))
      .toEqual({ business_id: null, product_title: 'Coffee' });
  });

  it('refuses anyone but the owner', async () => {
    const biz = await createPublicBusiness(owner.id);
    const res = await request(app).delete(`/api/businesses/${biz.businessId}`).set(auth(stranger));
    expect(res.status).toBe(403);
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeDefined();
  });

  it('keeps the receipts of a paid business that is deleted, still viewable by the payer', async () => {
    const biz = await createPublicBusiness(owner.id);
    const { rows: [{ business_name: name }] } = await pool.query('SELECT business_name FROM businesses WHERE id=$1', [biz.businessId]);
    const paid = await one(
      `INSERT INTO subscription_payments (business_id, user_id, provider, provider_ref, kind, tier, months, amount, status, receipt_number)
       VALUES ($1, $2, 'chapa', $3, 'new', 'premium', 1, 500, 'paid', $4) RETURNING id`,
      [biz.businessId, owner.id, `ref-${biz.businessId}`, `NB-T-${biz.businessId.slice(0, 8)}`],
    );
    const pending = await one(
      `INSERT INTO subscription_payments (business_id, user_id, provider, provider_ref, kind, tier, months, amount)
       VALUES ($1, $2, 'chapa', $3, 'renewal', 'premium', 1, 500) RETURNING id`,
      [biz.businessId, owner.id, `ref2-${biz.businessId}`],
    );

    const res = await request(app).delete(`/api/businesses/${biz.businessId}`).set(auth(admin));

    expect(res.status).toBe(200);
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeUndefined();
    expect(await one('SELECT business_id, business_name, status FROM subscription_payments WHERE id=$1', [paid.id]))
      .toEqual({ business_id: null, business_name: name, status: 'paid' });
    // An open checkout cannot start a plan for a business that no longer exists.
    expect((await one('SELECT status FROM subscription_payments WHERE id=$1', [pending.id])).status).toBe('expired');

    const receiptApp = express();
    receiptApp.use(express.json());
    receiptApp.use('/api/subscriptions', require('../../routes/subscriptionsEtb'));
    const mine = await request(receiptApp).get(`/api/subscriptions/payments/${paid.id}/receipt`).set(auth(owner));
    expect(mine.status).toBe(200);
    expect(mine.body.business_name).toBe(name);
    const theirs = await request(receiptApp).get(`/api/subscriptions/payments/${paid.id}/receipt`).set(auth(stranger));
    expect(theirs.status).toBe(404);
    // Listed under "Receipts from deleted businesses" for the payer only.
    const listed = await request(receiptApp).get('/api/subscriptions/payments/deleted-businesses').set(auth(owner));
    expect(listed.status).toBe(200);
    expect(listed.body.payments.map((p) => p.id)).toContain(paid.id);
    expect(listed.body.payments.map((p) => p.id)).not.toContain(pending.id);
    expect(listed.body.payments.find((p) => p.id === paid.id).business_name).toBe(name);
    const others = await request(receiptApp).get('/api/subscriptions/payments/deleted-businesses').set(auth(stranger));
    expect(others.body.payments).toEqual([]);
    await pool.query('DELETE FROM subscription_payments WHERE user_id=$1', [owner.id]);
  });
});

describe('POST /api/businesses', () => {
  it('does not create the same business twice on a double tap', async () => {
    const body = { business_name: 'Twin Cafe', business_category: 'food' };
    const first = await request(app).post('/api/businesses').set(auth(owner)).send(body);
    const second = await request(app).post('/api/businesses').set(auth(owner)).send({ ...body, business_name: 'twin cafe ' });
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.id).toBe(first.body.id);
    const { rows } = await pool.query("SELECT id FROM businesses WHERE owner_id=$1 AND lower(business_name)='twin cafe'", [owner.id]);
    expect(rows).toHaveLength(1);
  });
});

describe('GET /api/businesses?owner_id=<me>', () => {
  it('is never cached for the owner, so a change shows at once', async () => {
    const res = await request(app).get(`/api/businesses?owner_id=${owner.id}`).set(auth(owner));
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
  });
});

describe('deletion requests (active business)', () => {
  const form = {
    reason: 'closing',
    details: 'We are closing the shop at the end of the season.',
    announcement_title: 'We are closing',
    announcement_message: 'Thank you for shopping with us. Our last day is at the end of this month.',
    confirm_announcement: true,
  };

  it('validates the form and requires the announcement to be confirmed', async () => {
    const biz = await createPublicBusiness(owner.id);
    const res = await request(app).post(`/api/businesses/${biz.businessId}/deletion-requests`).set(auth(owner))
      .send({ ...form, reason: 'bored', announcement_message: 'short', confirm_announcement: false });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.fields).sort()).toEqual(['announcement_message', 'confirm_announcement', 'reason']);
  });

  it('sends a fresh business to self-delete instead', async () => {
    const biz = await createFreshBusiness(owner.id);
    const res = await request(app).post(`/api/businesses/${biz.businessId}/deletion-requests`).set(auth(owner)).send(form);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('BUSINESS_FRESH');
  });

  it('only the owner can apply', async () => {
    const biz = await createPublicBusiness(owner.id);
    const res = await request(app).post(`/api/businesses/${biz.businessId}/deletion-requests`).set(auth(stranger)).send(form);
    expect(res.status).toBe(403);
  });

  it('allows one open request, which the owner can withdraw', async () => {
    const biz = await createPublicBusiness(owner.id);
    const first = await request(app).post(`/api/businesses/${biz.businessId}/deletion-requests`).set(auth(owner)).send(form);
    expect(first.status).toBe(201);
    expect(first.body.status).toBe('pending');
    const again = await request(app).post(`/api/businesses/${biz.businessId}/deletion-requests`).set(auth(owner)).send(form);
    expect(again.body.code).toBe('REQUEST_OPEN');
    const cancel = await request(app).post(`/api/businesses/${biz.businessId}/deletion-requests/cancel`).set(auth(owner));
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe('cancelled');
    const status = await request(app).get(`/api/businesses/${biz.businessId}/deletion`).set(auth(owner));
    expect(status.body.request.status).toBe('cancelled');
  });

  it('admin review: blocked by unfinished orders, then approved, announced, closed and deleted', async () => {
    const biz = await createPublicBusiness(owner.id);
    const order = await one(
      `INSERT INTO orders (buyer_id, seller_id, product_id, business_id, product_title, total_price, status)
       VALUES ($1, $2, $3, $4, 'Coffee', 250, 'pending') RETURNING id`,
      [buyer.id, owner.id, biz.productId, biz.businessId],
    );
    const created = await request(app).post(`/api/businesses/${biz.businessId}/deletion-requests`).set(auth(owner)).send(form);
    expect(created.status).toBe(201);

    const queue = await request(app).get('/api/admin/business-deletions').set(auth(admin));
    expect(queue.status).toBe(200);
    expect(queue.body.some((r) => r.id === created.body.id)).toBe(true);
    expect((await request(app).get('/api/admin/business-deletions').set(auth(owner))).status).toBe(403);

    const blocked = await request(app).post(`/api/admin/business-deletions/${created.body.id}/approve`).set(auth(admin)).send({});
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('OPEN_ORDERS');

    await pool.query("UPDATE orders SET status = 'delivered' WHERE id = $1", [order.id]);
    const approved = await request(app).post(`/api/admin/business-deletions/${created.body.id}/approve`).set(auth(admin)).send({ note: 'OK' });
    expect(approved.status).toBe(200);

    const row = await one('SELECT status, customers_notified, closes_at FROM business_deletion_requests WHERE id=$1', [created.body.id]);
    expect(row.status).toBe('approved');
    expect(row.customers_notified).toBe(1);
    const days = (new Date(row.closes_at) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);
    expect((await one('SELECT status FROM products WHERE id=$1', [biz.productId])).status).toBe('archived');
    const note = await one("SELECT title, body, link FROM notifications WHERE user_id=$1 AND title LIKE '%We are closing' ", [buyer.id]);
    expect(note.body).toBe(form.announcement_message);
    expect(note.link).toBe(`/showroom/${biz.slug}`);

    const notice = await request(app).get(`/api/businesses/${biz.businessId}/closing-notice`);
    expect(notice.status).toBe(200);
    expect(notice.body.notice.title).toBe(form.announcement_title);

    // Not yet due: nothing happens.
    await runBusinessDeletions();
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeDefined();

    await pool.query("UPDATE business_deletion_requests SET closes_at = NOW() - INTERVAL '1 minute' WHERE id=$1", [created.body.id]);
    await runBusinessDeletions();
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeUndefined();
    expect((await one('SELECT status FROM business_deletion_requests WHERE id=$1', [created.body.id])).status).toBe('completed');
    expect((await one('SELECT business_id FROM orders WHERE id=$1', [order.id])).business_id).toBeNull();
  });

  it('admin reject needs a note, which the owner sees; the business stays', async () => {
    const biz = await createPublicBusiness(owner.id);
    const created = await request(app).post(`/api/businesses/${biz.businessId}/deletion-requests`).set(auth(owner)).send(form);
    const noNote = await request(app).post(`/api/admin/business-deletions/${created.body.id}/reject`).set(auth(admin)).send({});
    expect(noNote.status).toBe(422);
    const rejected = await request(app).post(`/api/admin/business-deletions/${created.body.id}/reject`).set(auth(admin))
      .send({ note: 'Please finish the open refunds first.' });
    expect(rejected.status).toBe(200);
    const status = await request(app).get(`/api/businesses/${biz.businessId}/deletion`).set(auth(owner));
    expect(status.body.request).toMatchObject({ status: 'rejected', review_note: 'Please finish the open refunds first.' });
    expect(await one('SELECT 1 AS x FROM businesses WHERE id=$1', [biz.businessId])).toBeDefined();
    expect((await request(app).get(`/api/businesses/${biz.businessId}/closing-notice`)).body).toEqual({ notice: null });
  });
});
