'use strict';

/**
 * migrate93 removes the orders and listings the checkout E2E spec left on
 * production (audit DATA-03 follow-up), and never a real order or product
 * with a similar name. Real Postgres.
 */
const { pool, createUser, createPublicBusiness, deleteUser, tag } = require('./helpers');
const migrate93 = require('../../db/migrate93');

let seller; let buyer; let biz;
const product = async (title, status = 'archived') => (await pool.query(
  `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category)
   VALUES ($1, $2, $3, 250, 'ETB', 10, $4, 'food') RETURNING id`,
  [seller.id, biz.businessId, title, status],
)).rows[0].id;
const order = async (productId, title, buyerName) => (await pool.query(
  `INSERT INTO orders (buyer_id, seller_id, product_id, product_title, total_price, buyer_name)
   VALUES ($1, $2, $3, $4, 250, $5) RETURNING id`,
  [buyer.id, seller.id, productId, title, buyerName],
)).rows[0].id;
const exists = async (table, id) => (await pool.query(`SELECT 1 FROM ${table} WHERE id = $1`, [id])).rowCount === 1;

beforeAll(async () => {
  seller = await createUser();
  buyer = await createUser();
  biz = await createPublicBusiness(seller.id);
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id = $1', [seller.id]);
  await deleteUser(buyer.id);
  await deleteUser(seller.id);
});

describe('migrate93', () => {
  it('removes test orders and test listings, and nothing real', async () => {
    const title = 'E2E Test Product 1791119365676';
    const testProduct = await product(title);
    const testOrders = [
      await order(testProduct, title, 'E2E COD Test Buyer'),
      await order(testProduct, title, 'E2E Test Buyer'),
    ];
    const manual = await product('Manual E2E Cod Product', 'active');

    const realTitle = `My E2E Test Product 1791 ${tag()}`;
    const realProduct = await product(realTitle, 'active');
    const realOrder = await order(realProduct, realTitle, 'Abebe');
    const seededOrder = await order(biz.productId, 'Coffee', 'Abebe');

    await migrate93(pool);

    for (const id of testOrders) expect(await exists('orders', id)).toBe(false);
    expect(await exists('products', testProduct)).toBe(false);
    expect(await exists('products', manual)).toBe(false);
    expect(await exists('orders', realOrder)).toBe(true);
    expect(await exists('orders', seededOrder)).toBe(true);
    expect(await exists('products', realProduct)).toBe(true);
    expect(await exists('products', biz.productId)).toBe(true);

    await expect(migrate93(pool)).resolves.toBeUndefined();
  });

  it('makes the E2E seller shop private', async () => {
    const { rows: [shop] } = await pool.query(
      `INSERT INTO businesses (owner_id, business_name, business_category, visibility)
       VALUES ($1, 'E2E Seller Shop', 'shop', 'public') RETURNING id`, [seller.id],
    );
    await migrate93(pool);
    const { rows: [after] } = await pool.query('SELECT visibility FROM businesses WHERE id = $1', [shop.id]);
    expect(after.visibility).toBe('private');
    expect((await pool.query('SELECT visibility FROM businesses WHERE id = $1', [biz.businessId])).rows[0].visibility).toBe('public');
  });
});
