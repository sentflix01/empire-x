/**
 * migrate110.js — Professional Services audit (note/2026-12-05-professional-services-audit,
 * owner decisions 5 Dec 2026). Builder A.
 *
 * - appointment_services.meeting_modes: how a consultation can take place
 *   ('in_person', 'phone', 'video'); empty = not asked (F-003).
 * - orders.meeting_mode: the client's choice for a booking (F-003).
 * - orders.budget_text and orders.needed_by: a guest quote request's budget
 *   range and deadline; the request is priced by the owner like catering
 *   (F-002). Job applications are requests too, with no price (F-005).
 *
 * Additive and idempotent. Rollback: drop the four columns and two checks.
 */
module.exports = async function migrate110(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE appointment_services ADD COLUMN IF NOT EXISTS meeting_modes TEXT[]');
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointment_services_meeting_modes_check') THEN
          ALTER TABLE appointment_services ADD CONSTRAINT appointment_services_meeting_modes_check
            CHECK (meeting_modes IS NULL OR meeting_modes <@ ARRAY['in_person','phone','video']::TEXT[]);
        END IF;
      END $$`);
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS meeting_mode TEXT');
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_meeting_mode_check') THEN
          ALTER TABLE orders ADD CONSTRAINT orders_meeting_mode_check
            CHECK (meeting_mode IS NULL OR meeting_mode IN ('in_person','phone','video'));
        END IF;
      END $$`);
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS budget_text TEXT');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS needed_by DATE');
    await client.query('COMMIT');
    console.log('✅ migrate110: meeting modes, quote request budget and deadline');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
