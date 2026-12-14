/**
 * migrate94.js - An order outlives the business it was placed with.
 *
 * migrate20 added orders.business_id without an ON DELETE rule, so Postgres
 * refused to delete any business that had ever received an order and the
 * owner saw "Failed to delete business". Orders keep everything they need
 * (seller, product title, price, buyer details), so the link is now cleared
 * instead, like products, conversations, jobs and courses already do.
 *
 * Idempotent: the constraint is replaced only while its rule is not SET NULL.
 * Rollback: re-add the constraint without ON DELETE (orders whose business was
 * deleted keep business_id NULL, which the old constraint also accepts).
 */
module.exports = async function migrate94(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`
      SELECT c.conname, c.confdeltype
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
       WHERE c.conrelid = 'orders'::regclass AND c.contype = 'f'
         AND c.confrelid = 'businesses'::regclass AND a.attname = 'business_id'
    `);
    for (const { conname, confdeltype } of rows) {
      if (confdeltype === 'n') continue; // already SET NULL
      await client.query(`ALTER TABLE orders DROP CONSTRAINT "${conname.replace(/"/g, '""')}"`);
    }
    if (!rows.some(r => r.confdeltype === 'n')) {
      await client.query(`
        ALTER TABLE orders ADD CONSTRAINT orders_business_id_fkey
          FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE SET NULL
      `);
    }
    await client.query('COMMIT');
    console.log('migrate94: orders keep their history when a business is deleted');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};
