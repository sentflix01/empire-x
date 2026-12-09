/**
 * migrate103.js - Guest Idempotency-Key for direct orders.
 *
 * DECISIONS 2026-12-09 App batch, decision 9. migrate98 added
 * orders.idempotency_key, unique per signed-in buyer; guest keys were ignored.
 * Guests may now send a key of at least 32 characters, scoped to guest orders:
 *
 * 1. uq_orders_guest_idempotency_key: one guest order (buyer_id NULL) per key.
 *    A concurrent duplicate insert fails on it and the route answers with the
 *    first order. The 24-hour validity is enforced in code from created_at
 *    (lib/idempotencyKey.ts guestKeyExpired): a request after 24 hours clears
 *    the old order's key, then creates a new order. An index predicate cannot
 *    use NOW(), so the window cannot live in the index.
 * 2. orders_guest_idempotency_key_length: a guest key is at least 32
 *    characters (it doubles as a secret). Existing guest rows all have NULL
 *    keys (migrate98 never stored them), so the check holds for old data.
 *
 * Idempotent. Rollback: DROP INDEX uq_orders_guest_idempotency_key;
 * ALTER TABLE orders DROP CONSTRAINT orders_guest_idempotency_key_length;
 * then deploy code that ignores guest keys again (the batch-1 behaviour).
 */
module.exports = async function migrate103(pool) {
  await pool.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key TEXT');
  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_guest_idempotency_key_length') THEN
        ALTER TABLE orders ADD CONSTRAINT orders_guest_idempotency_key_length
          CHECK (buyer_id IS NOT NULL OR idempotency_key IS NULL OR char_length(idempotency_key) >= 32);
      END IF;
    END $$
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_guest_idempotency_key
      ON orders (idempotency_key)
      WHERE idempotency_key IS NOT NULL AND buyer_id IS NULL
  `);
  console.log('migrate103: guest order idempotency keys ready');
};
