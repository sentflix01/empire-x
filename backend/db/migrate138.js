/**
 * migrate138.js — Limits on free holds by guests (QA pass 2 D-1, DECISIONS 2026-12-25).
 *
 * A guest who is not signed in confirms their booking by opening the link in their
 * confirmation email. Until then `unconfirmed_until` is set and the booking holds its
 * room, seat, place or time only until that moment; `contact_code_hash` is the SHA-256
 * of the code in the emailed link. The index serves the per-customer limit (open
 * holds of one email at one business).
 * Additive columns and an index only. Idempotent.
 * Rollback: DROP INDEX IF EXISTS idx_orders_business_buyer_email;
 *           ALTER TABLE orders DROP COLUMN IF EXISTS unconfirmed_until, DROP COLUMN IF EXISTS contact_code_hash;
 */
module.exports = async function migrate138(pool) {
  await pool.query(`
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS unconfirmed_until TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_code_hash TEXT;
    CREATE INDEX IF NOT EXISTS idx_orders_business_buyer_email ON orders (business_id, lower(buyer_email))
      WHERE buyer_email IS NOT NULL AND status NOT IN ('cancelled','expired','refunded','payment_failed','completed');
  `);
  console.log('✅ migrate138: guest booking confirmation');
};
