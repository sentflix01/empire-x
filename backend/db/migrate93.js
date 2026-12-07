/**
 * migrate93.js - Remove the automated-test orders and listings still visible
 * on production (audit DATA-03, follow-up to migrate79).
 *
 * migrate79 archived the "E2E Test Product <timestamp>" listings, but the
 * orders the checkout E2E spec placed on them stayed, so they still appear in
 * the seller's "Recent Orders" and order history with buyers such as
 * "E2E COD Test Buyer". This removes:
 *
 *   1. Orders on those test listings. They are matched by the title kept on
 *      the order (product_title), which a test listing gets from the spec's
 *      fixed pattern, so a real product with a similar name is never touched.
 *      An order with a recorded partner-commission adjustment is kept: that
 *      table is an audit trail (ON DELETE RESTRICT) and must stay whole.
 *   2. The test listings themselves, once no order or partnership uses them.
 *   3. The "E2E Seller Shop" business the E2E seed creates: made private so it
 *      no longer shows in search, feeds or profiles. It is not deleted; its
 *      owner can delete it from Business settings.
 *
 * Idempotent. Not reversible (rows are deleted); the matched rows are test data.
 */
const TEST_TITLE = `(title ~ '^E2E Test Product [0-9]+$' OR title = 'Manual E2E Cod Product')`;

module.exports = async function migrate93(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [tables] } = await client.query(`
      SELECT to_regclass('profile_owner_commission_adjustments') IS NOT NULL AS adjustments,
             to_regclass('profile_partnership_products') IS NOT NULL AS partnerships
    `);
    const orders = await client.query(`
      DELETE FROM orders o
       WHERE (o.product_title ~ '^E2E Test Product [0-9]+$' OR o.product_title = 'Manual E2E Cod Product')
         ${tables.adjustments
           ? 'AND NOT EXISTS (SELECT 1 FROM profile_owner_commission_adjustments a WHERE a.order_id = o.id)'
           : ''}
    `);
    const products = await client.query(`
      DELETE FROM products p
       WHERE (p.title ~ '^E2E Test Product [0-9]+$' OR p.title = 'Manual E2E Cod Product')
         AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.product_id = p.id)
         ${tables.partnerships
           ? 'AND NOT EXISTS (SELECT 1 FROM profile_partnership_products pp WHERE pp.product_id = p.id)'
           : ''}
    `);
    // Anything kept above stays off sale.
    await client.query(`UPDATE products SET status = 'archived', updated_at = NOW() WHERE status <> 'archived' AND ${TEST_TITLE}`);

    const shops = await client.query(`
      UPDATE businesses SET visibility = 'private'
       WHERE business_name = 'E2E Seller Shop' AND visibility <> 'private'
    `);
    await client.query('COMMIT');
    console.log(`migrate93: removed ${orders.rowCount} test order(s) and ${products.rowCount} test listing(s); hid ${shops.rowCount} test shop(s)`);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};
