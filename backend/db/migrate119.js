/**
 * migrate119.js — Push subscriptions belong to one browser endpoint (audit
 * NB-528; found while fixing it).
 *
 * POST /api/push/subscribe has always used ON CONFLICT (endpoint) ... SET
 * updated_at = NOW(), but migrate2 created only UNIQUE (user_id, endpoint) and
 * no updated_at column. Postgres refuses such a statement before running it, so
 * every subscribe answered 500 and no subscription was ever stored through the
 * app. This adds what the route needs:
 *
 * 1. updated_at.
 * 2. One row per endpoint (a browser's push address): if duplicates exist,
 *    only the most recent row is kept. A duplicate is an older account's
 *    subscription on the same browser — exactly the row that would send that
 *    account's notifications to the next person (NB-528). Expected to find none,
 *    because the insert always failed.
 * 3. UNIQUE (endpoint).
 *
 * Idempotent. Rollback:
 *   ALTER TABLE push_subscriptions DROP CONSTRAINT IF EXISTS push_subscriptions_endpoint_key,
 *     DROP COLUMN IF EXISTS updated_at;
 * (rows removed in step 2 cannot come back; the browser re-subscribes on its own.)
 */
module.exports = async function migrate119(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()');
    const { rowCount } = await client.query(`
      DELETE FROM push_subscriptions p
       USING push_subscriptions newer
       WHERE newer.endpoint = p.endpoint
         AND (newer.created_at, newer.id) > (p.created_at, p.id)
    `);
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE push_subscriptions ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);
      EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$
    `);
    await client.query('COMMIT');
    console.log(`✅ migrate119: one push subscription per browser endpoint (${rowCount ?? 0} older duplicate(s) removed)`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
