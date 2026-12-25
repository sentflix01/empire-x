/**
 * migrate141.js — QA pass 2 smaller fixes (D-6, DECISIONS 2026-12-25).
 *
 * 1. gift_redemptions.idempotency_key: a retried redemption (the same Idempotency-Key for the same code)
 *    answers with the first result instead of taking the amount twice. Unique per code.
 * 2. webhook_events.endpoint: the two Stripe webhooks (orders and subscriptions) each keep their own
 *    record of processed events, so an event sent to both is handled by both. Rows from before this
 *    migration are 'legacy' and count as processed for either endpoint.
 * Additive except the webhook_events primary key, which becomes (id, endpoint). Idempotent.
 * Rollback: DROP INDEX IF EXISTS idx_gift_redemptions_idempotency;
 *           ALTER TABLE gift_redemptions DROP COLUMN IF EXISTS idempotency_key;
 *           DELETE FROM webhook_events a USING webhook_events b WHERE a.id = b.id AND a.ctid > b.ctid;
 *           ALTER TABLE webhook_events DROP CONSTRAINT webhook_events_pkey, ADD PRIMARY KEY (id), DROP COLUMN endpoint;
 */
module.exports = async function migrate141(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      ALTER TABLE gift_redemptions ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_gift_redemptions_idempotency
        ON gift_redemptions (gift_code_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
      ALTER TABLE webhook_events ADD COLUMN IF NOT EXISTS endpoint TEXT NOT NULL DEFAULT 'legacy';
    `);
    const { rows: [pk] } = await client.query(
      `SELECT array_agg(a.attname ORDER BY a.attname) AS cols
         FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
        WHERE i.indrelid = 'webhook_events'::regclass AND i.indisprimary`,
    );
    if (!pk || !pk.cols || !pk.cols.includes('endpoint')) {
      await client.query('ALTER TABLE webhook_events DROP CONSTRAINT IF EXISTS webhook_events_pkey');
      await client.query('ALTER TABLE webhook_events ADD PRIMARY KEY (id, endpoint)');
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  console.log('✅ migrate141: gift redemption keys, per-endpoint webhook events');
};
