'use strict';

/** Loyalty card (DECISIONS 2026-12-24): stamps come only from orders the seller confirmed, and each order counts once. */
jest.mock('../../lib/queue', () => ({ ...jest.requireActual('../../lib/queue'), queueNotification: jest.fn().mockResolvedValue(undefined) }));
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { queueNotification } = require('../../lib/queue');

const app = express();
app.use(express.json());
app.use('/api/showrooms', require('../../routes/showrooms'));
app.use('/api/showrooms', require('../../routes/loyalty'));
app.use('/api/direct-orders', require('../../routes/directOrders'));
app.use('/api/orders', require('../../routes/orders'));

let owner; let buyer; let other; let shop; let url;
const as = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const rule = (more = {}) => pool.query('UPDATE showrooms SET sections=$2 WHERE id=$1', [shop.siteId, JSON.stringify([{ type: 'hero' }, { type: 'loyalty_card', loyCount: '3', loyReward: '1 free coffee', loyMin: '50 ETB', ...more }])]);
const tier = (t) => pool.query('UPDATE business_subscriptions SET tier=$2 WHERE business_id=$1', [shop.businessId, t]);
const order = async (more = {}) => {
  const o = { buyer: buyer.id, status: 'payment_reported', total: 100, type: 'product', confirmed: false, ...more };
  const { rows } = await pool.query(
    `INSERT INTO orders (buyer_id, seller_id, business_id, product_title, product_type, total_price, currency, status, payment_provider, payment_confirmed_at, created_at)
     VALUES ($1,$2,$3,'Coffee',$4,$5,'ETB',$6,'direct',$7,COALESCE($8,NOW())) RETURNING id`,
    [o.buyer, owner.id, shop.businessId, o.type, o.total, o.status, o.confirmed ? new Date() : null, o.at ?? null]);
  return rows[0].id;
};
const paid = (more) => order({ status: 'paid', confirmed: true, ...more });
const take = (u = buyer) => request(app).post(url).set(as(u));
const mine = async (u = buyer) => (await request(app).get(url).set(as(u))).body.card;
const give = (id, u = owner) => request(app).post(`${url}/cards/${id}/reward`).set(as(u));

beforeAll(async () => {
  [owner, buyer, other] = [await createUser(), await createUser(), await createUser()];
  shop = await createPublicBusiness(owner.id);
  url = `/api/showrooms/${shop.siteId}/loyalty`;
});
beforeEach(async () => {
  jest.clearAllMocks();
  await pool.query('DELETE FROM orders WHERE business_id=$1', [shop.businessId]);
  await pool.query('DELETE FROM loyalty_cards');
  await rule(); await tier('pro');
});
afterAll(async () => { await pool.query('DELETE FROM orders WHERE business_id=$1', [shop.businessId]); for (const u of [buyer, other, owner]) await deleteUser(u.id); });

describe('taking a card', () => {
  it('needs an account, is not for the owner, and gives one card', async () => {
    expect((await request(app).post(url)).status).toBe(401);
    expect((await take(owner)).status).toBe(403);
    const { body: { card } } = await take();
    expect(card).toMatchObject({ needed: 3, reward: '1 free coffee', min_total: 50, stamps: 0, given: 0 });
    expect((await take()).body.card.id).toBe(card.id);
  });

  it('reads the smallest order as people write it', async () => {
    for (const [loyMin, min] of [['Br. 1,000', 1000], ['from 99.50 birr', 99.5], ['', 0]]) {
      await rule({ loyMin }); await pool.query('DELETE FROM loyalty_cards');
      expect((await take()).body.card.min_total).toBe(min);
    }
  });

  it('is closed below Pro and while the rule is unfinished', async () => {
    await tier('premium'); expect((await take()).status).toBe(404); await tier('pro');
    for (const bad of [{ loyCount: '1' }, { loyCount: '21' }, { loyCount: 'nine' }, { loyReward: ' ' }]) {
      await rule(bad); expect((await take()).status).toBe(404);
    }
  });
});

it('counts only confirmed orders of this customer, made after taking the card', async () => {
  await paid({ at: new Date(Date.now() - 86_400_000) }); // before the card
  await take();
  await order(); // the buyer says it is paid; the seller has not confirmed
  await order({ status: 'confirmed' }); // accepted, cash not received
  await paid({ total: 49 }); // too small
  await paid({ type: 'gift' });
  await paid({ status: 'refunded' }); await paid({ status: 'cancelled' }); await paid({ status: 'disputed' });
  await paid({ buyer: other.id });
  expect((await mine()).stamps).toBe(0);
  const id = await paid(); await order({ status: 'completed' }); // cash on delivery, completed
  expect((await mine()).stamps).toBe(2);
  await pool.query(`UPDATE orders SET status='refunded' WHERE id=$1`, [id]);
  expect((await mine()).stamps).toBe(1);
});

it('tells the customer once, when the seller confirms the last order', async () => {
  await take(); await paid();
  const confirm = async () => expect((await request(app).post(`/api/direct-orders/${await order()}/confirm-payment`).set(as(owner))).status).toBe(200);
  const told = () => queueNotification.mock.calls.filter(([n]) => /loyalty card is full/.test(n.title));
  await confirm(); await new Promise((r) => setTimeout(r, 150));
  expect(told()).toHaveLength(0);
  await confirm(); await confirm(); await new Promise((r) => setTimeout(r, 200));
  expect(told()).toHaveLength(1);
  expect(told()[0][0]).toMatchObject({ userId: buyer.id, link: `/showrooms/${shop.siteId}` });
});

describe('the reward', () => {
  it('is given by the owner only, once per full card; extra stamps stay', async () => {
    const { id } = (await take()).body.card;
    await paid(); await paid();
    expect((await give(id)).status).toBe(409);
    await paid(); await paid();
    for (const u of [other, buyer]) { expect((await give(id, u)).status).toBe(404); expect((await request(app).get(`${url}/cards`).set(as(u))).status).toBe(404); }
    const both = await Promise.all([give(id), give(id)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await mine()).toMatchObject({ stamps: 1, given: 1 });
    const list = await request(app).get(`${url}/cards`).set(as(owner));
    expect(list.body).toMatchObject({ total: 1, cards: [{ id, name: 'DB Test', stamps: 1, given: 1 }] });
    expect(JSON.stringify(list.body)).not.toMatch(/example\.test|user_id/);
  });

  it('tells the customer when later stamps already fill the next card', async () => {
    const { id } = (await take()).body.card;
    for (let i = 0; i < 6; i++) await paid();
    const told = () => queueNotification.mock.calls.filter(([n]) => /loyalty card is full/.test(n.title));
    await give(id); expect(told()).toHaveLength(1);
    await give(id); expect(told()).toHaveLength(1);
  });

  it('keeps the rule the customer saw until the card is used, then follows the new one', async () => {
    const { id } = (await take()).body.card;
    for (let i = 0; i < 3; i++) await paid();
    await rule({ loyCount: '10', loyReward: 'A sticker' });
    expect(await mine()).toMatchObject({ needed: 3, reward: '1 free coffee', stamps: 3 });
    await give(id);
    expect(await mine()).toMatchObject({ needed: 10, reward: 'A sticker', stamps: 0, given: 1 });
    expect((await request(app).delete(`${url}/cards/${id}/reward`).set(as(owner))).status).toBe(200);
    expect(await mine()).toMatchObject({ needed: 3, reward: '1 free coffee', stamps: 3, given: 0 });
  });

  it('can still be given after Pro ends, and taken back only within a day', async () => {
    const { id } = (await take()).body.card;
    for (let i = 0; i < 3; i++) await paid();
    await tier('premium');
    expect((await give(id)).status).toBe(200);
    await pool.query(`UPDATE loyalty_rewards SET given_at = NOW() - INTERVAL '25 hours'`);
    expect((await request(app).delete(`${url}/cards/${id}/reward`).set(as(owner))).status).toBe(409);
  });
});

it('a card given back is gone, and old orders do not fill a new one', async () => {
  await take(); await paid();
  expect((await request(app).delete(url).set(as(buyer))).status).toBe(204);
  expect(await mine()).toBeNull();
  await take();
  expect((await mine()).stamps).toBe(0);
});
