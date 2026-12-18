/**
 * migrate116.js — Website reports and admin takedown (DECISIONS 2026-12-18,
 * "Websites can be reported and taken down").
 *
 * 1. showrooms get removed_at / removed_by / removal_reason like posts and
 *    products, plus status_before_removal. A takedown sets status 'archived'
 *    (so every public query, which reads status = 'published', drops the
 *    site at once) and remembers the old status for a restore.
 *    showrooms_removed_not_published: a taken-down site can never be
 *    published again by any code path until a moderator restores it.
 *
 * 2. 'showroom' becomes a valid target_type for reports, evidence_holds and
 *    moderation_decisions, so a website can be reported, decided on and
 *    appealed like any other content.
 *
 * Idempotent. Rollback (only while no row uses the new values):
 *   UPDATE showrooms SET status = COALESCE(status_before_removal, status) WHERE removed_at IS NOT NULL;
 *   ALTER TABLE showrooms DROP CONSTRAINT showrooms_removed_not_published,
 *     DROP COLUMN removed_at, DROP COLUMN removed_by, DROP COLUMN removal_reason, DROP COLUMN status_before_removal;
 *   and re-add the three target_type checks without 'showroom' (after
 *   deleting or re-typing the rows that use it).
 */
const TARGETS = ['user', 'post', 'product', 'comment', 'message', 'business_review', 'showroom'];
const LIST = TARGETS.map((t) => `'${t}'`).join(',');

/** Replaces a CHECK constraint on target_type, whatever it was called. */
async function widenTargetCheck(client, table, name) {
  await client.query(`ALTER TABLE ${table} DROP CONSTRAINT IF EXISTS ${name}`);
  await client.query(`ALTER TABLE ${table} ADD CONSTRAINT ${name} CHECK (target_type IN (${LIST}))`);
}

module.exports = async function migrate116(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      ALTER TABLE showrooms
        ADD COLUMN IF NOT EXISTS removed_at            TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS removed_by            UUID REFERENCES users(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS removal_reason        TEXT,
        ADD COLUMN IF NOT EXISTS status_before_removal TEXT
    `);
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE showrooms ADD CONSTRAINT showrooms_removed_not_published
          CHECK (removed_at IS NULL OR status <> 'published');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);
    await widenTargetCheck(client, 'reports', 'reports_target_type_check');
    await widenTargetCheck(client, 'evidence_holds', 'evidence_holds_target_type_check');
    await widenTargetCheck(client, 'moderation_decisions', 'moderation_decisions_target_type_check');
    await client.query('COMMIT');
    console.log('✅ migrate116: websites can be reported and taken down');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
