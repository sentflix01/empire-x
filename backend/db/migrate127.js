/**
 * migrate127.js — Stories can be reported and removed (audit NB-116,
 * DECISIONS 2026-12-21 "One moderation policy; stories can be reported").
 *
 * 1. stories get removed_at / removed_by / removal_reason like posts. A
 *    removed story leaves every list at once; the row stays as evidence until
 *    the moderation purge.
 * 2. 'story' becomes a valid target_type for reports, evidence_holds and
 *    moderation_decisions.
 *
 * The new checks are added NOT VALID (no table scan under the strong lock)
 * and validated afterwards, while reads and writes continue. Every existing
 * row passes: the new list only adds a value.
 *
 * Idempotent. The code of the previous release keeps working after it (only
 * nullable columns and a wider list). Rollback, only while no row uses 'story':
 *   ALTER TABLE stories DROP COLUMN removed_at, DROP COLUMN removed_by, DROP COLUMN removal_reason;
 *   and re-add the three target_type checks without 'story' (migrate116.js).
 */
const TARGETS = ['user', 'post', 'product', 'comment', 'message', 'business_review', 'showroom', 'story'];
const LIST = TARGETS.map((t) => `'${t}'`).join(',');
const TABLES = ['reports', 'evidence_holds', 'moderation_decisions'];

module.exports = async function migrate127(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      ALTER TABLE stories
        ADD COLUMN IF NOT EXISTS removed_at     TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS removed_by     UUID REFERENCES users(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS removal_reason TEXT
    `);
    for (const table of TABLES) {
      await client.query(`ALTER TABLE ${table} DROP CONSTRAINT IF EXISTS ${table}_target_type_check`);
      await client.query(`ALTER TABLE ${table} ADD CONSTRAINT ${table}_target_type_check CHECK (target_type IN (${LIST})) NOT VALID`);
    }
    await client.query('COMMIT');
    for (const table of TABLES) await client.query(`ALTER TABLE ${table} VALIDATE CONSTRAINT ${table}_target_type_check`);
    console.log('✅ migrate127: stories can be reported and removed');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
