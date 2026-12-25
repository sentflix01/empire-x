'use strict';

/** Memberships (DECISIONS 2026-12-24): a period starts only when the seller confirms the payment, and never renews by itself. */
jest.mock('../../lib/queue', () => ({ ...jest.requireActual('../../lib/queue'), queueNotification: jest.fn().mockResolvedValue(undefined) }));
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { queueNotification } = require('../../lib/queue');
const { anonymizeAccount, deletionBlocker } = require('../../lib/accountData');
const { membershipPlans, sendMembershipReminders } = require('../../lib/memberships');

const app = express();
app.set('trust proxy', 1); // each order from its own address: the limit is 10 per address
let n = 0;
app.use(express.json());
app.use('/api/showrooms', require('../../routes/memberships'));
app.use('/api/direct-orders', require('../../routes/directOrders'));
app.use('/api/orders', require('../../routes/orders'));

const DAY = 86_400_000;
let owner; let buyer; let other; let shop; let url;
const as = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const plans = (list) => pool.query('UPDATE showrooms SET sections=$2 WHERE id=$1', [shop.siteId, JSON.stringify([{ type: 'hero' }, { type: 'memberships', memPlans: list }])]);
const tier = (t) => pool.query('UPDATE business_subscriptions SET tier=$2 WHERE business_id=$1', [shop.businessId, t]);
const join = (more = {}, u = buyer) => request(app).post('/api/direct-orders/memberships').set(u ? as(u) : {})
  .set('X-Forwarded-For', `10.0.0.${n += 1}`).send({ showroom_id: shop.siteId, plan: 'Gold', price: 1500, months: 1, buyer_name: 'Sara', buyer_phone: '0911223344', ...more });
const confirm = (id) => request(app).post(`/api/direct-orders/${id}/confirm-payment`).set(as(owner));
const member = async () => { const { body } = await join(); expect((await confirm(body.order.id)).status).toBe(200); return body.order.id; };
const mine = async (u = buyer) => (await request(app).get(url).set(as(u))).body;
const row = async (id) => (await pool.query('SELECT * FROM memberships WHERE order_id=$1', [id])).rows[0];

beforeAll(async () => {
  [owner, buyer, other] = [await createUser(), await createUser(), await createUser()];
  shop = await createPublicBusiness(owner.id);
  url = `/api/showrooms/${shop.siteId}/memberships`;
});
beforeEach(async () => {
  jest.clearAllMocks();
  await pool.query('DELETE FROM orders WHERE business_id=$1', [shop.businessId]);
  await plans([{ name: 'Gold', fee: '1,500 ETB', months: '1' }, { name: 'Year', fee: '9000', months: '12' }]);
  await tier('pro');
});
afterAll(async () => { await pool.query('DELETE FROM orders WHERE business_id=$1', [shop.businessId]); for (const u of [buyer, other, owner]) await deleteUser(u.id); });

it('reads only plans with a name, one price in birr and 1 to 12 months', () => {
  const read = (p) => membershipPlans([{ type: 'memberships', memPlans: [p] }]);
  expect(read({ name: ' Gold ', fee: 'ETB 1,500.50' })).toEqual([{ name: 'Gold', price: 1500.5, months: 1 }]);
  for (const bad of [{ fee: '5' }, { name: 'A', fee: 'Ask us' }, { name: 'A', fee: '50 USD' }, { name: 'A', fee: '500-900' }, { name: 'A', fee: '0' },
    { name: 'A', fee: '5', months: '13' }, { name: 'A', fee: '5', months: '0' }, { name: 'A', fee: '5', months: 'one' }, null]) expect(read(bad)).toEqual([]);
});

describe('ordering', () => {
  it('needs an account and Pro, is not for the owner, and refuses a price the customer did not see', async () => {
    expect((await join({}, null)).status).toBe(401);
    expect((await join({}, owner)).status).toBe(422);
    expect((await join({ plan: 'Silver' })).status).toBe(404);
    expect((await join({ price: 1 })).body.code).toBe('PLAN_CHANGED');
    expect((await join({ months: 12 })).body.code).toBe('PLAN_CHANGED');
    await tier('premium');
    expect((await join()).status).toBe(404);
  });

  it('makes one unpaid order per plan, even when pressed twice at once', async () => {
    const both = await Promise.all([join(), join()]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    const { order } = both.find((r) => r.status === 201).body;
    expect(order).toMatchObject({ product_type: 'membership', product_title: 'Membership: Gold (1 month)', status: 'awaiting_payment' });
    expect(Number(order.total_price)).toBe(1500);
    expect(await mine()).toEqual({ current: [], waiting: ['Gold'] });
    expect((await join({ plan: 'Year', price: 9000, months: 12 })).status).toBe(201);
  });
});

it('starts when the seller confirms, not when the buyer says it is paid', async () => {
  const { body } = await join();
  await request(app).post(`/api/direct-orders/${body.order.id}/report-payment`).set(as(buyer)).send({ payment_reference: 'TX1' });
  expect((await mine()).current).toEqual([]);
  expect((await request(app).post(`/api/direct-orders/${body.order.id}/confirm-payment`).set(as(buyer))).status).toBe(404);
  await confirm(body.order.id);
  const { current, waiting } = await mine();
  expect(waiting).toEqual([]);
  const days = (new Date(current[0].ends_at) - Date.now()) / DAY;
  expect(days).toBeGreaterThan(27.9); expect(days).toBeLessThan(31.1);
});

it('a running membership is not an order the owner still has to complete', async () => {
  const id = await member();
  const { rows } = await pool.query(`SELECT o.id FROM orders o WHERE o.id=$1 AND ${require('../../lib/sellerTodo').SELLER_TODO_SQL.to_complete}`, [id]);
  expect(rows).toEqual([]);
});

it('the seller cannot move a membership to processing, shipped or delivered, which would block the member from deleting the account (QA 24 Dec 2026)', async () => {
  const id = await member();
  for (const status of ['processing', 'shipped', 'delivered']) {
    expect((await request(app).put(`/api/orders/${id}`).set(as(owner)).send({ status })).status).toBe(403);
  }
  expect((await pool.query('SELECT status FROM orders WHERE id=$1', [id])).rows[0].status).toBe('paid');
});

it('paying early adds the next period after the current one', async () => {
  const [a, b] = [await row(await member()), await row(await member())];
  expect(b.starts_at).toEqual(a.ends_at);
  expect((await mine()).current).toHaveLength(1);
  expect(new Date((await mine()).current[0].ends_at)).toEqual(b.ends_at);
});

it('a cancelled order ends its membership and the member is told', async () => {
  const id = await member();
  expect((await request(app).put(`/api/orders/${id}`).set(as(owner)).send({ status: 'cancelled' })).status).toBe(200);
  expect((await mine()).current).toEqual([]);
  await new Promise((r) => setTimeout(r, 100));
  expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: buyer.id, title: expect.stringMatching(/ended your membership/) }));
});

it('End stops every paid period of that member and plan, only for the owner, with one message', async () => {
  const [first, second] = [await member(), await member()];
  await join({ plan: 'Year', price: 9000, months: 12 }).then((r) => confirm(r.body.order.id));
  const end = (u, id = second) => request(app).post(`${url}/members/${id}/end`).set(as(u));
  for (const u of [buyer, other]) expect((await end(u)).status).toBe(404);
  await pool.query(`UPDATE orders SET status='disputed' WHERE id=$1`, [first]);
  expect((await end(owner)).status).toBe(409);
  expect((await mine()).current).toHaveLength(2);
  await pool.query(`UPDATE orders SET status='paid' WHERE id=$1`, [first]);
  jest.clearAllMocks();
  expect((await end(owner)).status).toBe(200);
  expect((await mine()).current.map((c) => c.plan_name)).toEqual(['Year']);
  expect((await end(owner)).status).toBe(404);
  await new Promise((r) => setTimeout(r, 100));
  const told = queueNotification.mock.calls.map(([x]) => x.title).filter((x) => /membership/.test(x));
  expect(told).toEqual([expect.stringMatching(/ended your membership/)]);
});

it('one cancelled period of two says until when the person is still a member', async () => {
  await member(); const second = await member();
  jest.clearAllMocks();
  await request(app).put(`/api/orders/${second}`).set(as(owner)).send({ status: 'cancelled' });
  await new Promise((r) => setTimeout(r, 100));
  expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringMatching(/cancelled one period/), body: expect.stringMatching(/still a member until/) }));
  expect((await mine()).current).toHaveLength(1);
});

it('an approved return ends the membership', async () => {
  const id = await member();
  await pool.query(`UPDATE orders SET status='return_approved' WHERE id=$1`, [id]);
  expect((await mine()).current).toEqual([]);
  expect((await request(app).get(`${url}/members`).set(as(owner))).body).toEqual({ total: 0, members: [] });
});

it('the order page and the order list show the paid period', async () => {
  const { body } = await join();
  const page = async () => (await request(app).get(`/api/direct-orders/link/${body.access_token}`)).body;
  expect(await page()).not.toHaveProperty('membership');
  await confirm(body.order.id);
  const { ends_at: ends } = await row(body.order.id);
  expect((await page()).membership.ends_at).toBe(ends.toISOString());
  const list = await request(app).get('/api/orders').query({ buyer_id: buyer.id }).set(as(buyer));
  expect(list.body.orders.find((o) => o.id === body.order.id).membership_ends_at).toBe(ends.toISOString());
  await pool.query(`UPDATE orders SET status='cancelled' WHERE id=$1`, [body.order.id]);
  expect(await page()).not.toHaveProperty('membership');
});

it('more people than database connections can order at the same moment', async () => {
  const people = await Promise.all(Array.from({ length: 8 }, () => createUser()));
  try {
    const all = await Promise.all(people.map((u) => join({}, u)));
    expect(all.map((r) => r.status)).toEqual(people.map(() => 201));
  } finally {
    await pool.query('DELETE FROM orders WHERE business_id=$1', [shop.businessId]);
    for (const u of people) await deleteUser(u.id);
  }
}, 20_000);

it('a member can delete the account: an unpaid order blocks, a paid membership does not, and its order is finished', async () => {
  const leaver = await createUser();
  const { body } = await join({}, leaver);
  expect((await deletionBlocker(leaver.id)).code).toBe('OPEN_ORDERS');
  await confirm(body.order.id);
  expect(await deletionBlocker(leaver.id)).toBeNull();
  expect((await deletionBlocker(owner.id)).code).toBe('OPEN_ORDERS');
  await anonymizeAccount(pool, leaver.id);
  expect((await pool.query('SELECT status FROM orders WHERE id=$1', [body.order.id])).rows[0].status).toBe('completed');
  expect(await row(body.order.id)).toBeUndefined();
  await pool.query('DELETE FROM orders WHERE id=$1', [body.order.id]);
  await deleteUser(leaver.id);
});

it('the owner alone sees the list, with those who ended lately and no contact details', async () => {
  const id = await member();
  for (const u of [buyer, other]) expect((await request(app).get(`${url}/members`).set(as(u))).status).toBe(404);
  const list = async () => (await request(app).get(`${url}/members`).set(as(owner))).body;
  expect(await list()).toMatchObject({ total: 1, members: [{ id, name: 'Sara', plan_name: 'Gold' }] });
  expect(JSON.stringify(await list())).not.toMatch(/0911223344|example\.test|user_id/);
  await pool.query(`UPDATE memberships SET starts_at=NOW()-INTERVAL '40 days', ends_at=NOW()-INTERVAL '10 days'`);
  expect(await list()).toMatchObject({ total: 0, members: [{ id }] });
  await pool.query(`UPDATE memberships SET ends_at=NOW()-INTERVAL '31 days'`);
  expect(await list()).toEqual({ total: 0, members: [] });
  expect((await mine(other)).current).toEqual([]);
});

describe('the scheduled job', () => {
  const reminders = () => queueNotification.mock.calls.map(([n]) => n).filter((n) => /membership ends on/.test(n.title));
  const endsIn = (id, days) => pool.query(`UPDATE memberships SET starts_at=NOW()-INTERVAL '20 days', ends_at=NOW()+make_interval(days => $2) WHERE order_id=$1`, [id, days]);

  it('reminds once, 3 days before, also after Pro ended', async () => {
    const id = await member();
    await endsIn(id, 5); await sendMembershipReminders(); expect(reminders()).toHaveLength(0);
    await endsIn(id, 2); await tier('premium');
    await sendMembershipReminders(); await sendMembershipReminders();
    expect(reminders()).toHaveLength(1);
    expect(reminders()[0]).toMatchObject({ userId: buyer.id, link: `/showrooms/${shop.siteId}` });
  });

  it('does not remind someone who already paid for the next period, or whose order was cancelled', async () => {
    const id = await member(); await endsIn(id, 2); await member();
    await sendMembershipReminders(); expect(reminders()).toHaveLength(0);
    await pool.query(`UPDATE orders SET status='cancelled' WHERE business_id=$1`, [shop.businessId]);
    await sendMembershipReminders(); expect(reminders()).toHaveLength(0);
  });

  it('starts a paid period that a fault left without dates, and completes the order of one that is over', async () => {
    const { body } = await join();
    await pool.query(`UPDATE orders SET status='paid', payment_confirmed_at=NOW()-INTERVAL '10 minutes' WHERE id=$1`, [body.order.id]);
    expect((await sendMembershipReminders()).started).toBe(1);
    expect((await row(body.order.id)).ends_at).not.toBeNull();
    await endsIn(body.order.id, -1);
    await sendMembershipReminders();
    expect((await pool.query('SELECT status FROM orders WHERE id=$1', [body.order.id])).rows[0].status).toBe('completed');
  });
});
