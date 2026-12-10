/**
 * migrate103.js — Agriculture & Farming audit
 * (note/2026-12-10-agriculture-farming-audit, owner decisions 10 Dec 2026). Builder A.
 *
 * - orders.amount and orders.unit: a request for a website item sold by the
 *   kg, quintal, tray, litre… stores how much in that unit, with up to two
 *   decimals for weight and volume (F-002). orders.quantity stays a whole
 *   number (the amount rounded up) for the existing screens.
 * - orders.deliveries: a request repeated every day or every week (F-005);
 *   the owner prices one delivery and the total is price × amount × deliveries.
 * Pre-orders, pick-up days, vet visits, field work and export quotes use
 * orders.job_details (migrate102).
 *
 * Additive and idempotent. Rollback: drop the three columns.
 */
module.exports = async function migrate103(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS amount NUMERIC(12,2)');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS unit TEXT');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS deliveries INTEGER');
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_amount_check') THEN
          ALTER TABLE orders ADD CONSTRAINT orders_amount_check
            CHECK ((amount IS NULL AND unit IS NULL) OR (amount > 0 AND amount <= 1000000 AND char_length(unit) BETWEEN 1 AND 20));
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_deliveries_check') THEN
          ALTER TABLE orders ADD CONSTRAINT orders_deliveries_check CHECK (deliveries IS NULL OR deliveries BETWEEN 1 AND 84);
        END IF;
      END $$`);
    await client.query('COMMIT');
    console.log('✅ migrate103: order amounts, units and repeats');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
