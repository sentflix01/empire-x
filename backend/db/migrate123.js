/**
 * migrate123.js — Errors are counted per minute for the error-spike alert (audit NB-304).
 *
 * error_events keeps one row per error fingerprint and bumps `occurrence`, so
 * the alert's "errors in the last hour" counted distinct fingerprints: one
 * route failing 1,000 times counted as 1 and never paged. Every captured error
 * now also adds 1 to its minute here; the alert sums the last 60 minutes.
 * The alert check deletes minutes older than 7 days, so the table stays at
 * most about 10,000 small rows.
 *
 * Idempotent (IF NOT EXISTS). Rollback: DROP TABLE IF EXISTS error_counts_minute;
 * the alert then falls back to counting fingerprints (lib/alerts.ts).
 */
module.exports = async function migrate123(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS error_counts_minute (
      minute TIMESTAMPTZ PRIMARY KEY,
      n      INTEGER NOT NULL DEFAULT 0 CHECK (n >= 0)
    )
  `);
  await pool.query(`COMMENT ON TABLE error_counts_minute IS 'Captured server errors per minute, for the error-spike alert (NB-304); pruned after 7 days.'`);
  console.log('✅ migrate123: error counts per minute');
};
