/**
 * migrate102.js — Construction & Trade audit
 * (note/2026-12-10-construction-trade-audit, owner decisions 10 Dec 2026). Builder A.
 *
 * - orders.job_details: a home visit (area, landmark, what needs doing,
 *   urgent; place and rooms for cleaning), a project quote (site, m², floors,
 *   drawings and permit, site visit day), a solar quote (what to power, bill,
 *   backup hours, roof), a guards quote (site, guards, shifts), an equipment
 *   hire (operator, delivery to site) or a property enquiry (unit, question or
 *   site visit). One JSON object, at most 4,000 characters (F-002, F-005 to F-009).
 * - room_types.kind may be 'equipment' (a machine hired by the day, F-008),
 *   with min_days and delivery_offered. The rental options from migrate101
 *   apply too: driver_price_per_day is the operator's price per day and
 *   self_drive means "may be hired without an operator".
 *
 * Additive and idempotent. Rollback: drop the new columns and restore the
 * kind check to ('room', 'vehicle') once no equipment rows remain.
 */
module.exports = async function migrate102(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS job_details JSONB');
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_job_details_check') THEN
          ALTER TABLE orders ADD CONSTRAINT orders_job_details_check
            CHECK (job_details IS NULL OR (jsonb_typeof(job_details) = 'object' AND octet_length(job_details::text) <= 4000));
        END IF;
      END $$`);
    await client.query('ALTER TABLE room_types DROP CONSTRAINT IF EXISTS room_types_kind_check');
    await client.query(`ALTER TABLE room_types ADD CONSTRAINT room_types_kind_check CHECK (kind IN ('room', 'vehicle', 'equipment'))`);
    await client.query('ALTER TABLE room_types ADD COLUMN IF NOT EXISTS min_days INTEGER');
    await client.query('ALTER TABLE room_types ADD COLUMN IF NOT EXISTS delivery_offered BOOLEAN NOT NULL DEFAULT FALSE');
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'room_types_min_days_check') THEN
          ALTER TABLE room_types ADD CONSTRAINT room_types_min_days_check CHECK (min_days IS NULL OR (min_days BETWEEN 1 AND 90));
        END IF;
      END $$`);
    await client.query('COMMIT');
    console.log('✅ migrate102: job details, equipment hire');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
