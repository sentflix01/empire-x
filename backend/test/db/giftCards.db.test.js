'use strict';

/**
 * Gift cards and packages against a real Postgres (Beauty & Personal Care
 * audit F-005; migrate106; flag gift_cards). The platform never holds money:
 * the buyer pays the business; when the owner confirms, one code is issued
 * and emailed (only its hash is stored); the owner redeems at the visit and a
 * code can never be overdrawn, even by two uses at once.
 */
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const express = require('express');
const { sendCustomEmail } = require('../../utils/mailer');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  app.use('/api/businesses/:businessId', require('../../routes/giftCards'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  app.use('/api/orders', require('../../routes/orders'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const buyer = (n, extra = {}) => ({ buyer_name: `Buyer ${n}`, buyer_phone: '+251911000555', buyer_email: `gift-${n}-${Date.now()}@example.test`, ...extra });

let app; let owner; let other; let spa; let card; let pack; let massage;

/** The code from the email sent to `email` (the only place it appears). */
async function emailedCode(email) {
  for (let i = 0; i < 20; i += 1) {
    const call = sendCustomEmail.mock.calls.find(([to, subject]) => to === email && /gift code/i.test(subject));
    if (call) return call[2].match(/[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}/)[0];
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('no gift code email');
}

async function buyAndConfirm(n, offerId, extra = {}) {
  const body = buyer(n, { offer_id: offerId, ...extra });
  const order = await request(app).post('/api/direct-orders/gifts').send(body);
  expect(order.status).toBe(201);
  const conf = await request(app).post(`/api/direct-orders/${order.body.order.id}/confirm-payment`).set(auth(owner));
  expect(conf.status).toBe(200);
  expect(conf.body.gift_code_issued).toBe(true);
  return { order: order.body, code: await emailedCode(body.buyer_email), email: body.buyer_email };
}

beforeAll(async () => {
  app = buildApp();
  [owner, other] = await Promise.all([createUser(), createUser()]);
  ({ businessId: spa } = await createPublicBusiness(owner.id));
  massage = (await request(app).post(`/api/businesses/${spa}/services`).set(auth(owner)).send({ name: 'Massage', duration_minutes: 60, price: 1500 })).body.service.id;
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  for (const u of [owner, other]) await deleteUser(u.id);
});

describe('owner offers', () => {
  it('only the owner adds offers; bad input is refused', async () => {
    const post = (u, body) => request(app).post(`/api/businesses/${spa}/gift-offers`).set(auth(u)).send(body);
    expect((await post(other, { kind: 'gift_card', name: 'X', price: 100 })).status).toBe(403);
    expect((await post(owner, { kind: 'voucher', name: 'X', price: 100 })).status).toBe(422);
    expect((await post(owner, { kind: 'package', name: 'X', price: 100, visits: 0 })).status).toBe(422);
    const c = await post(owner, { kind: 'gift_card', name: 'Gift card 1,000 ETB', price: 1000 });
    expect(c.status).toBe(201);
    expect(c.body.offer).toMatchObject({ kind: 'gift_card', value: 1000, visits: null, valid_days: 365 });
    card = c.body.offer.id;
    const p = await post(owner, { kind: 'package', name: '5 massages', price: 6500, visits: 5, service_id: massage, valid_days: 180 });
    expect(p.body.offer).toMatchObject({ visits: 5, service_name: 'Massage' });
    pack = p.body.offer.id;
    const list = await request(app).get(`/api/businesses/${spa}/gift-offers`);
    expect(list.body.offers.map((o) => o.name)).toEqual(['Gift card 1,000 ETB', '5 massages']);
  });
});

describe('buying and the code', () => {
  it('a guest orders; no code until the owner confirms the payment', async () => {
    const res = await request(app).post('/api/direct-orders/gifts').send(buyer(1, { offer_id: card, recipient_name: 'Selam' }));
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ product_type: 'gift', status: 'awaiting_payment', gift_recipient_name: 'Selam' });
    const { rows } = await pool.query('SELECT 1 FROM gift_codes WHERE order_id=$1', [res.body.order.id]);
    expect(rows).toHaveLength(0);
    const page = await request(app).get(`/api/direct-orders/link/${res.body.access_token}`);
    expect(page.body.gift).toBeNull();
  });

  it('confirming issues one code, emails it, and stores only its hash', async () => {
    const { order, code } = await buyAndConfirm(2, card);
    const { rows } = await pool.query('SELECT code_hash, code_last4, balance::float8 AS balance FROM gift_codes WHERE order_id=$1', [order.order.id]);
    expect(rows).toHaveLength(1);
    expect(rows[0].code_hash).not.toContain(code.replace(/-/g, ''));
    expect(rows[0]).toMatchObject({ code_last4: code.replace(/-/g, '').slice(-4), balance: 1000 });
    const page = await request(app).get(`/api/direct-orders/link/${order.access_token}`);
    expect(page.body.gift).toMatchObject({ kind: 'gift_card', balance: 1000, code_last4: rows[0].code_last4 });
    expect(JSON.stringify(page.body)).not.toContain(code);
  });
});

describe('at the counter', () => {
  it('the owner looks up and takes amounts off a card, never more than is left, even at once', async () => {
    const { code } = await buyAndConfirm(3, card);
    const lookup = await request(app).post(`/api/businesses/${spa}/gift-codes/lookup`).set(auth(owner)).send({ code: code.toLowerCase().replace(/-/g, ' ') });
    expect(lookup.status).toBe(200);
    expect(lookup.body.code.balance).toBe(1000);
    const use = (amount) => request(app).post(`/api/businesses/${spa}/gift-codes/redeem`).set(auth(owner)).send({ code, amount });
    expect((await use(400)).body.code.balance).toBe(600);
    const [a, b] = await Promise.all([use(500), use(500)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect((await use(200)).status).toBe(409);
    expect((await use(100)).body.code.balance).toBe(0);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM gift_redemptions r JOIN gift_codes c ON c.id=r.gift_code_id WHERE c.business_id=$1', [spa]);
    expect(rows[0].n).toBe(3);
  });

  it('packages count visits', async () => {
    const { code } = await buyAndConfirm(4, pack);
    const use = (visits) => request(app).post(`/api/businesses/${spa}/gift-codes/redeem`).set(auth(owner)).send({ code, visits });
    expect((await use(1)).body.code.visits_left).toBe(4);
    expect((await use(4)).body.code.visits_left).toBe(0);
    expect((await use(1)).status).toBe(409);
  });

  it("the owner's Orders list tells a package from a gift card (300-type run, 12 Dec)", async () => {
    const list = await request(app).get('/api/orders').set(auth(owner)).query({ seller_id: owner.id, limit: 100 });
    const kinds = new Set(list.body.orders.filter((o) => o.product_type === 'gift').map((o) => `${o.product_title}:${o.gift_kind}`));
    expect(kinds).toEqual(new Set(['Gift card 1,000 ETB:gift_card', '5 massages:package']));
    // A signed-in buyer's card names the business (14 Dec).
    const { rows: [biz] } = await pool.query('SELECT business_name FROM businesses WHERE id=$1', [spa]);
    expect(list.body.orders.every((o) => o.business_name === biz.business_name)).toBe(true);
  });

  it('another business cannot see or use the code; an expired code is refused', async () => {
    const { order, code } = await buyAndConfirm(5, card);
    const { businessId: otherBiz } = await createPublicBusiness(other.id);
    expect((await request(app).post(`/api/businesses/${otherBiz}/gift-codes/redeem`).set(auth(other)).send({ code, amount: 10 })).status).toBe(404);
    expect((await request(app).post(`/api/businesses/${spa}/gift-codes/redeem`).set(auth(other)).send({ code, amount: 10 })).status).toBe(403);
    await pool.query(`UPDATE gift_codes SET expires_at = NOW() - INTERVAL '1 minute' WHERE order_id=$1`, [order.order.id]);
    const res = await request(app).post(`/api/businesses/${spa}/gift-codes/redeem`).set(auth(owner)).send({ code, amount: 10 });
    expect(res.status).toBe(409);
  });

  it('re-sending replaces the code: the old one stops working', async () => {
    const { order, code, email } = await buyAndConfirm(6, card);
    sendCustomEmail.mockClear();
    const res = await request(app).post(`/api/direct-orders/${order.order.id}/resend-gift-code`).set(auth(owner));
    expect(res.body.sent).toBe(true);
    const fresh = await emailedCode(email);
    expect(fresh).not.toBe(code);
    expect((await request(app).post(`/api/businesses/${spa}/gift-codes/lookup`).set(auth(owner)).send({ code })).status).toBe(404);
    expect((await request(app).post(`/api/businesses/${spa}/gift-codes/lookup`).set(auth(owner)).send({ code: fresh })).status).toBe(200);
  });

  it('every email about the order comes in the language the buyer ordered in (migrate148)', async () => {
    const mails = async (email, n) => {
      const sent = () => sendCustomEmail.mock.calls.filter(([to]) => to === email);
      for (let i = 0; i < 40 && sent().length < n; i += 1) await new Promise((r) => setTimeout(r, 50));
      return sent();
    };
    const body = buyer('am', { offer_id: card, recipient_name: 'ሰላም', language: 'am' });
    const { order } = (await request(app).post('/api/direct-orders/gifts').send(body)).body;
    expect(order.buyer_language).toBeUndefined();
    expect((await mails(body.buyer_email, 1))[0][1]).toMatch(/^ትዕዛዝዎ፦/);
    // The language is for the emails only: the seller's app does not get it.
    const list = await request(app).get('/api/orders').set(auth(owner)).query({ seller_id: owner.id, limit: 100 });
    expect(list.body.orders.find((o) => o.id === order.id)).not.toHaveProperty('buyer_language');
    await pool.query("UPDATE orders SET status='payment_reported' WHERE id=$1", [order.id]);
    expect((await request(app).post(`/api/direct-orders/${order.id}/reject-payment`).set(auth(owner))).status).toBe(200);
    expect((await mails(body.buyer_email, 2))[1][1]).toMatch(/^ክፍያው አልደረሰም፦/);
    expect((await request(app).post(`/api/direct-orders/${order.id}/confirm-payment`).set(auth(owner))).status).toBe(200);
    const code = (await mails(body.buyer_email, 3))[2];
    expect(code[1]).toMatch(/^የስጦታ ኮድዎ፦/);
    expect(code[2]).toMatch(/[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}/);
    expect(code[2]).toContain('(ለሰላም)');

    const late = buyer('late', { offer_id: card, language: 'am' });
    const expiring = (await request(app).post('/api/direct-orders/gifts').send(late)).body.order;
    await pool.query("UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute' WHERE id=$1", [expiring.id]);
    await require('../../routes/directOrders').expireStaleDirectOrders();
    expect((await mails(late.buyer_email, 2))[1][1]).toMatch(/^የትዕዛዙ ጊዜ አልፏል፦/);

    // Anything but a language the emails are written in is not kept, and the emails are in English.
    const other1 = buyer('xx', { offer_id: card, language: 'xx' });
    const plain = (await request(app).post('/api/direct-orders/gifts').send(other1)).body.order;
    expect((await pool.query('SELECT buyer_language FROM orders WHERE id=$1', [plain.id])).rows[0].buyer_language).toBeNull();
    expect((await mails(other1.buyer_email, 1))[0][1]).toMatch(/^Your order:/);
  });

  it('the owner list shows last 4 characters only', async () => {
    const res = await request(app).get(`/api/businesses/${spa}/gift-codes`).set(auth(owner));
    expect(res.body.codes.length).toBeGreaterThanOrEqual(5);
    expect(Object.keys(res.body.codes[0])).not.toContain('code_hash');
  });
});

describe('flag off', () => {
  it('no offers are listed and none can be bought', async () => {
    process.env.FF_GIFT_CARDS = 'false';
    try {
      expect((await request(app).get(`/api/businesses/${spa}/gift-offers`)).body.offers).toEqual([]);
      expect((await request(app).post('/api/direct-orders/gifts').send(buyer(7, { offer_id: card }))).status).toBe(503);
    } finally {
      delete process.env.FF_GIFT_CARDS;
    }
  });
});
