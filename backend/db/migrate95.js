/**
 * migrate95.js - Billing receipts outlive the business they paid for.
 *
 * Owners can now delete a business that has paid for a plan (decision
 * 2026-12-07). subscription_payments used to cascade with the business, which
 * would have deleted the receipts. Now:
 *   - business_name keeps the name the receipt was issued to;
 *   - business_id may be NULL and the link is cleared on delete (SET NULL).
 * The payer (user_id) still owns the receipt, so it stays viewable.
 *
 * Idempotent. Rollback: delete rows with business_id IS NULL (or keep them),
 * then restore NOT NULL and ON DELETE CASCADE.
 */
module.exports = async function migrate95(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE subscription_payments ADD COLUMN IF NOT EXISTS business_name TEXT');
    await client.query(`
      UPDATE subscription_payments sp SET business_name = b.business_name
        FROM businesses b
       WHERE b.id = sp.business_id AND sp.business_name IS NULL
    `);
    await client.query('ALTER TABLE subscription_payments ALTER COLUMN business_id DROP NOT NULL');
    const { rows } = await client.query(`
      SELECT conname, confdeltype FROM pg_constraint
       WHERE conrelid = 'subscription_payments'::regclass AND contype = 'f'
         AND confrelid = 'businesses'::regclass
    `);
    for (const { conname, confdeltype } of rows) {
      if (confdeltype === 'n') continue;
      await client.query(`ALTER TABLE subscription_payments DROP CONSTRAINT "${conname.replace(/"/g, '""')}"`);
    }
    if (!rows.some(r => r.confdeltype === 'n')) {
      await client.query(`
        ALTER TABLE subscription_payments ADD CONSTRAINT subscription_payments_business_id_fkey
          FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE SET NULL
      `);
    }
    await client.query('COMMIT');
    console.log('migrate95: billing receipts are kept when a business is deleted');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};
