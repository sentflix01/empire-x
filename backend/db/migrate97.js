/**
 * migrate97.js - Moderation loop: system flags, report outcomes, soft removal.
 *
 * Audit NB-008/NB-005/NB-010/NB-036:
 *   - reports.reporter_id may be NULL for automated (classifier) flags, which
 *     are marked is_automated; a person's report still needs a reporter.
 *     One open automated flag per target (dedupe for ON CONFLICT DO NOTHING).
 *   - reports record who resolved them, the action taken and a note
 *     (resolution_note was written by /api/moderation but never existed).
 *   - posts, products and comments get removed_at/removed_by/removal_reason:
 *     moderators hide content instead of deleting it, so it stays as evidence
 *     (ABUSE_REPORTING.md §3.3). Public reads filter removed_at IS NULL.
 *
 * Idempotent. Rollback: drop the added columns, the check and the indexes, and
 * set reporter_id NOT NULL again after deleting automated rows.
 */
module.exports = async function migrate97(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      ALTER TABLE reports
        ALTER COLUMN reporter_id DROP NOT NULL,
        ADD COLUMN IF NOT EXISTS is_automated      BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS resolution_note   TEXT,
        ADD COLUMN IF NOT EXISTS resolution_action TEXT,
        ADD COLUMN IF NOT EXISTS resolved_by       UUID REFERENCES users(id) ON DELETE SET NULL
    `);
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE reports ADD CONSTRAINT reports_reporter_check CHECK (reporter_id IS NOT NULL OR is_automated);
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE reports ADD CONSTRAINT reports_resolution_action_check
          CHECK (resolution_action IS NULL OR resolution_action IN ('none','remove_content','warn','ban'));
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_reports_open_automated
        ON reports (target_type, target_id) WHERE is_automated AND status = 'pending'
    `);
    await client.query('CREATE INDEX IF NOT EXISTS idx_reports_target ON reports (target_type, target_id)');

    for (const table of ['posts', 'products', 'comments']) {
      await client.query(`
        ALTER TABLE ${table}
          ADD COLUMN IF NOT EXISTS removed_at     TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS removed_by     UUID REFERENCES users(id) ON DELETE SET NULL,
          ADD COLUMN IF NOT EXISTS removal_reason TEXT
      `);
    }
    await client.query('COMMIT');
    console.log('migrate97: automated reports, report outcomes, soft removal of posts/products/comments');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
