/**
 * migrate98.js - Order idempotency keys and scheduled-job leases.
 *
 * 1. orders.idempotency_key (audit NB-047): the optional `Idempotency-Key`
 *    header of POST /api/orders and POST /api/direct-orders. One key per
 *    signed-in buyer; a retried request returns the order the first request
 *    made instead of creating a second one. Guest orders (buyer_id NULL) keep
 *    NULL keys, so the unique index never applies to them.
 *
 * 2. job_leases (audit NB-045): one row per scheduled job. A run takes the
 *    lease with a single UPDATE ... WHERE locked_until < NOW(), which works
 *    through Supabase's transaction-mode pooler; the session-level advisory
 *    lock it replaces did not (the unlock could land on another backend).
 *    The last run's outcome is kept on the row for operators.
 *
 * Idempotent. Rollback: DROP TABLE job_leases; DROP INDEX
 * uq_orders_buyer_idempotency_key; ALTER TABLE orders DROP COLUMN
 * idempotency_key (no code before this migration reads either).
 */
module.exports = async function migrate98(pool) {
  await pool.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key TEXT');
  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_idempotency_key_length') THEN
        ALTER TABLE orders ADD CONSTRAINT orders_idempotency_key_length
          CHECK (idempotency_key IS NULL OR char_length(idempotency_key) BETWEEN 8 AND 128);
      END IF;
    END $$
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_buyer_idempotency_key
      ON orders (buyer_id, idempotency_key)
      WHERE idempotency_key IS NOT NULL AND buyer_id IS NOT NULL
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS job_leases (
      name             TEXT PRIMARY KEY,
      holder           TEXT,
      locked_until     TIMESTAMPTZ NOT NULL DEFAULT 'epoch',
      last_started_at  TIMESTAMPTZ,
      last_finished_at TIMESTAMPTZ,
      last_status      TEXT CHECK (last_status IN ('running','done','failed')),
      last_duration_ms INTEGER,
      updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  console.log('migrate98: order idempotency keys and job leases ready');
};
