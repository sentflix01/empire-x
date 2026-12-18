/**
 * migrate118.js — Withdraw verification (audit NB-472 follow-up; DECISIONS
 * 2026-12-18, "People can withdraw identity verification").
 *
 * 1. verification_requests.status may be 'withdrawn': the person withdrew a
 *    pending request before it was reviewed.
 * 2. consent_withdrawn_at records when the person withdrew consent. While an
 *    evidence hold keeps the images, lib/verificationRetention.ts deletes them
 *    as soon as the hold is released instead of waiting for the 30 days.
 *
 * Idempotent. Rollback (only while no row is 'withdrawn'):
 *   ALTER TABLE verification_requests DROP COLUMN consent_withdrawn_at;
 *   and re-add the status check without 'withdrawn'.
 */
module.exports = async function migrate118(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE verification_requests ADD COLUMN IF NOT EXISTS consent_withdrawn_at TIMESTAMPTZ');
    // migrate13 declared the status check inline, so its name was generated: drop
    // every check on verification_requests that constrains status, then add ours.
    await client.query(`
      DO $$
      DECLARE c record;
      BEGIN
        FOR c IN
          SELECT conname FROM pg_constraint
           WHERE conrelid = 'verification_requests'::regclass AND contype = 'c'
             AND pg_get_constraintdef(oid) ILIKE '%status%'
        LOOP
          EXECUTE format('ALTER TABLE verification_requests DROP CONSTRAINT %I', c.conname);
        END LOOP;
      END $$
    `);
    await client.query(`
      ALTER TABLE verification_requests ADD CONSTRAINT verification_requests_status_check
        CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn'))
    `);
    await client.query('COMMIT');
    console.log('✅ migrate118: verification requests can be withdrawn');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
