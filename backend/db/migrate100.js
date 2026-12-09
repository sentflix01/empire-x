/**
 * migrate100.js - Child-safety reports, hidden chat messages, evidence holds
 * and moderation decisions (DECISIONS 2026-12-09 "App batch", decisions 2
 * and 8; audit NB-026, NB-201).
 *
 * 1. reports.reason is checked against the reasons the app sends, now with
 *    child_safety, underage and self_harm. NOT VALID: older rows kept free
 *    text (reason was only length-checked), so only new rows are checked.
 *    reports.alerted_at records when admins were alerted about the report.
 *
 * 2. messages get removed_at/removed_by/removal_reason like posts, products
 *    and comments (migrate97), so a reported chat message or photo can be
 *    hidden from both sides and kept as evidence. A hide that waits for an
 *    admin (child-safety report) has removed_by NULL and removal_reason
 *    'pending_child_safety_review'.
 *
 * 3. evidence_holds: content an admin must not lose. A child-safety report
 *    places a hold for 1 year with a JSON snapshot of the row and its owner.
 *    While a hold is active (released_at IS NULL AND hold_until > NOW()) the
 *    purge job and account deletion keep the content. One active hold per
 *    target.
 *
 * 4. moderation_decisions: one row per moderator action on a report. The
 *    appeals feature sets appeal_pending while an appeal is open and
 *    appeal_closed_at when it closes. Removed content is purged at
 *    GREATEST(purge_after, appeal_closed_at), never while appeal_pending or
 *    an evidence hold is active (lib/moderationRetention.ts).
 *
 * 5. products.purged_at: products stay referenced by orders, so a purge
 *    blanks the listing instead of deleting the row and marks it here.
 *
 * Idempotent. Rollback: DROP TABLE moderation_decisions, evidence_holds;
 * ALTER TABLE messages DROP COLUMN removed_at, removed_by, removal_reason
 * (unhides every hidden message); ALTER TABLE products DROP COLUMN purged_at;
 * ALTER TABLE reports DROP CONSTRAINT reports_reason_check, DROP COLUMN
 * alerted_at. Purged content cannot be restored.
 */
const REPORT_REASONS = [
  'child_safety', 'underage', 'self_harm', 'violence', 'nudity', 'hate', 'harassment', 'scam',
  'fake_business', 'inappropriate', 'auto_flagged', 'spam', 'other',
];

module.exports = async function migrate100(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE reports ADD COLUMN IF NOT EXISTS alerted_at TIMESTAMPTZ');
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE reports ADD CONSTRAINT reports_reason_check
          CHECK (reason IN (${REPORT_REASONS.map((r) => `'${r}'`).join(', ')})) NOT VALID;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `);

    await client.query(`
      ALTER TABLE messages
        ADD COLUMN IF NOT EXISTS removed_at     TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS removed_by     UUID REFERENCES users(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS removal_reason TEXT
    `);
    await client.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS purged_at TIMESTAMPTZ');

    await client.query(`
      CREATE TABLE IF NOT EXISTS evidence_holds (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        report_id      UUID REFERENCES reports(id) ON DELETE SET NULL,
        target_type    TEXT NOT NULL CHECK (target_type IN ('user','post','product','comment','message','business_review')),
        target_id      UUID NOT NULL,
        reason         TEXT NOT NULL,
        auto_hidden    BOOLEAN NOT NULL DEFAULT FALSE,
        snapshot       JSONB,
        file_refs      TEXT[] NOT NULL DEFAULT '{}',
        hold_until     TIMESTAMPTZ NOT NULL,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        released_at    TIMESTAMPTZ,
        released_by    UUID REFERENCES users(id) ON DELETE SET NULL,
        release_reason TEXT
      )
    `);
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_evidence_holds_active
        ON evidence_holds (target_type, target_id) WHERE released_at IS NULL
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS moderation_decisions (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        report_id        UUID REFERENCES reports(id) ON DELETE SET NULL,
        target_type      TEXT NOT NULL CHECK (target_type IN ('user','post','product','comment','message','business_review')),
        target_id        UUID NOT NULL,
        action           TEXT NOT NULL CHECK (action IN ('remove_content','warn','ban','dismiss')),
        reason           TEXT,
        decided_by       UUID REFERENCES users(id) ON DELETE SET NULL,
        decided_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        appeal_pending   BOOLEAN NOT NULL DEFAULT FALSE,
        appeal_closed_at TIMESTAMPTZ,
        purge_after      TIMESTAMPTZ,
        purged_at        TIMESTAMPTZ
      )
    `);
    await client.query('CREATE INDEX IF NOT EXISTS idx_moderation_decisions_target ON moderation_decisions (target_type, target_id)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_moderation_decisions_report ON moderation_decisions (report_id)');
    await client.query('COMMIT');
    console.log('migrate100: child-safety reasons, hidden messages, evidence holds, moderation decisions');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
