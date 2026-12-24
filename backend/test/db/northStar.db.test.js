'use strict';

/** Every North Star query runs on the real schema and counts what it says (audit NB-187). */
const fs = require('fs');
const path = require('path');
const { pool, createUser, createPublicBusiness, deleteUser } = require('./helpers');
const { METRICS, readMetrics } = require('../../scripts/north-star');

async function read() {
  const client = await pool.connect();
  try { return Object.fromEntries((await readMetrics(client)).map((m) => [m.key, m.value])); } finally { client.release(); }
}
const users = [];
afterAll(async () => {
  for (const u of users) { await pool.query('DELETE FROM orders WHERE seller_id=$1', [u.id]); await pool.query('DELETE FROM products WHERE seller_id=$1', [u.id]); }
  for (const u of users) await deleteUser(u.id);
});

it('counts buyer–seller pairs once, and leaves out demo accounts and cancelled orders', async () => {
  const before = await read();
  expect(Object.keys(before)).toEqual(METRICS.map((m) => m.key));
  const [seller, buyer, demo] = [await createUser(), await createUser(), await createUser({ demo: true })];
  users.push(seller, buyer, demo);
  const shop = await createPublicBusiness(seller.id);
  const order = (buyerId, status, confirmed) => pool.query(
    `INSERT INTO orders (buyer_id, seller_id, business_id, product_title, quantity, total_price, currency, status, payment_confirmed_at)
     VALUES ($1,$2,$3,'Coffee',1,100,'ETB',$4, CASE WHEN $5::boolean THEN NOW() END)`, [buyerId, seller.id, shop.businessId, status, confirmed]);
  await order(buyer.id, 'paid', true);
  await order(buyer.id, 'completed', false); // same pair again
  await order(buyer.id, 'cancelled', true); // not a transaction
  await order(demo.id, 'paid', true); // demo
  const after = await read();
  expect(after.weekly_transacting_pairs).toBe(before.weekly_transacting_pairs + 1);
  expect(after.orders_placed).toBe(before.orders_placed + 3);
  expect(after.gmv_etb).toBe(before.gmv_etb + 200);
  expect(after.new_sellers).toBe(before.new_sellers + 1);
});

it('cannot write', async () => {
  const client = await pool.connect();
  const metric = { key: 'x', name: 'x', unit: 'x', sql: 'DELETE FROM hashtags' };
  METRICS.push(metric);
  try { await expect(readMetrics(client)).rejects.toThrow(/read-only/); } finally { METRICS.pop(); client.release(); }
});

it('is what NORTH_STAR.md and SLO.md point to', () => {
  const doc = ['product/NORTH_STAR.md', 'infrastructure/SLO.md'].map((f) => fs.readFileSync(path.join(__dirname, '..', '..', '..', 'docs', f), 'utf8')).join('\n');
  expect(METRICS.map((m) => m.key).filter((key) => !doc.includes(`\`${key}\``))).toEqual([]);
});
