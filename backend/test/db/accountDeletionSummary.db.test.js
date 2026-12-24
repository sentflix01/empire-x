'use strict';

/**
 * What the deletion window shows before an account is deleted, and the data
 * download it offers (DECISIONS 2026-12-23, part 4), against a real Postgres.
 */
const { pool, createUser, createPublicBusiness, deleteUser, tag } = require('./helpers');
const { accountDeletionSummary } = require('../../lib/accountDeletionSummary');
const { exportAccountData } = require('../../lib/accountData');

const DAY = 24 * 60 * 60 * 1000;
const users = [];
async function newUser() { const u = await createUser(); users.push(u.id); return u; }

function insert(table, row) {
  const keys = Object.keys(row);
  return pool.query(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`, Object.values(row));
}
const card = (businessId, over = {}) => insert('gift_codes', {
  business_id: businessId, kind: 'gift_card', name: 'Gift', code_hash: `secret-${tag()}`, code_last4: 'ABCD',
  initial_value: 500, balance: 500, expires_at: new Date(Date.now() + DAY), ...over,
});

let seller; let buyer; let mine; let theirs;
beforeAll(async () => {
  seller = await newUser(); buyer = await newUser();
  const other = await newUser();
  mine = (await createPublicBusiness(seller.id)).businessId;
  theirs = (await createPublicBusiness(other.id)).businessId;
  await card(mine, { balance: 120.5 });
  await card(mine);
  await card(mine, { kind: 'package', initial_value: null, balance: null, initial_visits: 5, visits_left: 3 });
  await card(mine, { balance: 0 }); // used up
  await card(mine, { expires_at: new Date(Date.now() - DAY) }); // expired
  await card(theirs); // someone else's
});
afterAll(async () => {
  for (const id of users) await deleteUser(id);
  await pool.end();
});

test('counts the shop and the gift cards customers can still use', async () => {
  expect(await accountDeletionSummary(seller.id)).toEqual({
    block: null, has_password: expect.any(Boolean), businesses: 1, websites: 1, listings: 1, shop_erased: true, plan_running: true, memberships: 0, loyalty_cards: 0,
    unused_gift_cards: { cards: 3, visits: 3, amounts: [{ currency: 'ETB', total: 620.5 }] },
  });
});

test('the download holds what deletion erases, without gift card secrets or another shop', async () => {
  await insert('room_types', { business_id: mine, name: 'Lake room', price_per_night: 900 });
  await insert('room_types', { business_id: theirs, name: 'Not mine', price_per_night: 900 });
  const data = await exportAccountData(seller.id);
  expect(data.room_types.map((r) => r.name)).toEqual(['Lake room']);
  expect(data.gift_codes).toHaveLength(5);
  expect(data.gift_codes[0].code_last4).toBe('ABCD');
  expect(JSON.stringify(data)).not.toMatch(/code_hash|secret-/);
});

test('an open order stops both sides, and a buyer without a shop sees none', async () => {
  await insert('orders', { buyer_id: buyer.id, seller_id: seller.id, business_id: mine, product_title: 'Cup', total_price: 250, status: 'paid' });
  expect((await accountDeletionSummary(seller.id)).block.code).toBe('OPEN_ORDERS');
  expect(await accountDeletionSummary(buyer.id)).toMatchObject({
    block: { code: 'OPEN_ORDERS' }, businesses: 0, websites: 0, listings: 0, plan_running: false,
    unused_gift_cards: { cards: 0, visits: 0, amounts: [] },
  });
});

test('a member sees that a running membership and the loyalty card go, and is not stopped by the paid membership', async () => {
  const member = await newUser();
  const { rows: [order] } = await pool.query(
    `INSERT INTO orders (buyer_id, seller_id, business_id, product_title, product_type, total_price, status, payment_confirmed_at)
     VALUES ($1,$2,$3,'Membership: Gold','membership',500,'paid',NOW()) RETURNING id`, [member.id, seller.id, mine]);
  await insert('memberships', { order_id: order.id, business_id: mine, user_id: member.id, plan_name: 'Gold', months: 1, starts_at: new Date(Date.now() - DAY), ends_at: new Date(Date.now() + DAY) });
  await insert('loyalty_cards', { business_id: mine, user_id: member.id, needed: 9, reward: 'Coffee' });
  expect(await accountDeletionSummary(member.id)).toMatchObject({ block: null, memberships: 1, loyalty_cards: 1 });
  await pool.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [order.id]);
  expect((await accountDeletionSummary(member.id)).memberships).toBe(0);
});
