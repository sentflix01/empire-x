'use strict';

/**
 * "Download my data" against the real schema (audit NB-062). The export
 * (lib/accountData.ts exportAccountData) runs a query per table; a wrong
 * table or column name only shows up against a real database. The seeded
 * person has posts, orders as buyer and as seller, messages and a wallet; the
 * export holds their rows, not other people's, and no secrets.
 *
 * Also deletionBlocker() against the real order statuses: an expired direct
 * order no longer blocks "Delete my account", unless the buyer reported a
 * payment the seller never confirmed.
 */
const { pool, createUser, deleteUser } = require('./helpers');
const { exportAccountData, deletionBlocker } = require('../../lib/accountData');

let me; let other; let convId;
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

beforeAll(async () => {
  me = await createUser();
  other = await createUser();
  await pool.query("UPDATE users SET password_hash = 'not-exported' WHERE id = $1", [me.id]);
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE buyer_id = ANY($1::uuid[]) OR seller_id = ANY($1::uuid[])', [[me.id, other.id]]);
  await pool.query('DELETE FROM wallets WHERE user_id = ANY($1::uuid[])', [[me.id, other.id]]);
  if (convId) await pool.query('DELETE FROM conversations WHERE id = $1', [convId]);
  await deleteUser(me.id);
  await deleteUser(other.id);
});

describe('exportAccountData (NB-062)', () => {
  let data;
  const ids = {};

  beforeAll(async () => {
    ids.post = (await one('INSERT INTO posts (author_id, content) VALUES ($1, $2) RETURNING id', [me.id, 'my exported post'])).id;
    ids.otherPost = (await one('INSERT INTO posts (author_id, content) VALUES ($1, $2) RETURNING id', [other.id, 'not mine'])).id;
    ids.bought = (await one(
      `INSERT INTO orders (buyer_id, seller_id, product_title, total_price, status) VALUES ($1, $2, 'Coffee beans', 120, 'completed') RETURNING id`,
      [me.id, other.id],
    )).id;
    ids.sold = (await one(
      `INSERT INTO orders (buyer_id, seller_id, product_title, total_price, status) VALUES ($1, $2, 'Tea', 40, 'completed') RETURNING id`,
      [other.id, me.id],
    )).id;
    const conv = await one("INSERT INTO conversations (type, participant_ids) VALUES ('dm', $1) RETURNING id", [JSON.stringify([me.id, other.id])]);
    convId = conv.id;
    await pool.query('INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)', [conv.id, me.id, other.id]);
    ids.mine = (await one('INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING id', [conv.id, me.id, 'my message'])).id;
    ids.theirs = (await one('INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING id', [conv.id, other.id, 'their message'])).id;
    const wallet = await one('INSERT INTO wallets (user_id, balance) VALUES ($1, 0) RETURNING id', [me.id]);
    ids.wallet = wallet.id;
    data = await exportAccountData(me.id);
  });

  it('describes the account without secrets', () => {
    expect(data.account).toMatchObject({ id: me.id, email: me.email });
    expect(data.account).not.toHaveProperty('password_hash');
    expect(JSON.stringify(data)).not.toContain('not-exported');
    expect(Date.parse(data.exported_at)).not.toBeNaN();
  });

  it('holds the person\'s posts, profile and messages, not other people\'s', () => {
    expect(data.posts.map((p) => p.id)).toEqual([ids.post]);
    expect(data.user_profiles).toHaveLength(1);
    expect(data.messages.map((m) => m.id)).toEqual([ids.mine]);
    expect(JSON.stringify(data)).not.toContain('their message');
    expect(JSON.stringify(data)).not.toContain('not mine');
  });

  it('holds orders as buyer and as seller, and the wallet', () => {
    expect(data.orders.map((o) => o.id).sort()).toEqual([ids.bought, ids.sold].sort());
    expect(data.wallet).toMatchObject({ id: ids.wallet, user_id: me.id });
    expect(data.wallet_transactions).toEqual([]);
  });

  it('leaves out the codes that open a guest\'s private order link, and the buyer\'s language for the seller', async () => {
    const sale = (await one(
      `INSERT INTO orders (seller_id, product_title, total_price, status, buyer_name, buyer_email, buyer_phone, access_token_hash, contact_code_hash, idempotency_key, receipt_key, buyer_language)
       VALUES ($1, 'Guest tea', 40, 'cancelled', 'Guest', 'guest@example.test', '+251900000000', 'secret-link-hash', 'secret-code-hash', 'secret-guest-key-0123456789abcdefghij', 'secret-receipt-path', 'am') RETURNING id`,
      [me.id],
    )).id;
    await pool.query("UPDATE orders SET buyer_language = 'am', idempotency_key = 'secret-own-key' WHERE id = $1", [ids.bought]);
    const { orders } = await exportAccountData(me.id);
    expect(JSON.stringify(orders)).not.toContain('secret-');
    const sold = orders.find((o) => o.id === sale);
    expect(sold).toMatchObject({ buyer_name: 'Guest', product_title: 'Guest tea', has_receipt: true });
    for (const column of ['access_token_hash', 'contact_code_hash', 'idempotency_key', 'receipt_key', 'buyer_language']) expect(sold).not.toHaveProperty(column);
    expect(orders.find((o) => o.id === ids.bought)).toMatchObject({ buyer_language: 'am', has_receipt: false });
  });

  it('exports every listed table that exists, each as an array', () => {
    for (const table of ['comments', 'likes', 'follows', 'notifications', 'products', 'businesses', 'reviews']) {
      expect(Array.isArray(data[table])).toBe(true);
    }
  });
});

describe('deletionBlocker and expired orders', () => {
  let buyer; let seller;
  beforeAll(async () => { buyer = await createUser(); seller = await createUser(); });
  afterAll(async () => {
    await pool.query('DELETE FROM orders WHERE buyer_id = $1 OR seller_id = $1', [buyer.id]);
    await deleteUser(buyer.id);
    await deleteUser(seller.id);
  });
  const order = (status, reportedAt = null) => one(
    `INSERT INTO orders (buyer_id, seller_id, product_title, total_price, status, payment_reported_at)
     VALUES ($1, $2, 'Honey', 80, $3, $4) RETURNING id`,
    [buyer.id, seller.id, status, reportedAt],
  );

  it('lets an account with only an unpaid expired order go, for buyer and seller', async () => {
    const o = await order('expired');
    expect(await deletionBlocker(buyer.id)).toBeNull();
    expect(await deletionBlocker(seller.id)).toBeNull();
    await pool.query('DELETE FROM orders WHERE id = $1', [o.id]);
  });

  it('still blocks an expired order whose payment the buyer reported, and any open order', async () => {
    const reported = await order('expired', new Date().toISOString());
    expect(await deletionBlocker(buyer.id)).toMatchObject({ code: 'OPEN_ORDERS' });
    await pool.query('DELETE FROM orders WHERE id = $1', [reported.id]);
    const open = await order('awaiting_payment');
    expect(await deletionBlocker(seller.id)).toMatchObject({ code: 'OPEN_ORDERS' });
    await pool.query('DELETE FROM orders WHERE id = $1', [open.id]);
  });
});
