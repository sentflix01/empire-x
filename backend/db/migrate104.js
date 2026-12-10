/**
 * migrate104.js — seventh review (2026-12-10, note/2026-11-29-category-batches-review.md).
 *
 * One tracking number per order: two taps at once on "Add a tracking number"
 * could give an order two numbers (the check was a separate SELECT). Before the
 * unique index is made, any order that already has two keeps its first number;
 * the later ones stay but are no longer tied to the order.
 *
 * Idempotent. Rollback: drop idx_parcel_trackings_order_unique.
 */
module.exports = async function migrate104(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      UPDATE parcel_trackings t SET order_id = NULL
       WHERE t.order_id IS NOT NULL
         AND EXISTS (SELECT 1 FROM parcel_trackings o
                      WHERE o.order_id = t.order_id AND (o.created_at, o.id) < (t.created_at, t.id))`);
    await client.query('CREATE UNIQUE INDEX IF NOT EXISTS idx_parcel_trackings_order_unique ON parcel_trackings (order_id) WHERE order_id IS NOT NULL');
    await client.query('COMMIT');
    console.log('✅ migrate104: one tracking number per order');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
