/**
 * migrate101.js - Appeals against moderation decisions (audit NB-012;
 * DECISIONS.md 2026-12-09 "App batch", decision 3).
 *
 * 1. moderation_decisions: one row per moderation action (remove, warn, ban).
 *    migrate100 creates it and lib/moderation.ts writes it; it is created here
 *    too, IF NOT EXISTS with the same columns, so the appeal tables never
 *    depend on the order the two changes land in.
 *
 * 2. appeals: at most one per decision (UNIQUE decision_id). The person the
 *    decision was about writes a statement; a different admin than the one
 *    who decided marks it upheld or reversed with a note. same_reviewer
 *    records the one exception (no other admin existed), so it shows in the
 *    queue and the audit log.
 *
 * 3. appeal_codes: the one-time code emailed to a signed-out (for example
 *    suspended) person on the /appeal page. Only a salted SHA-256 hash is
 *    stored, the same scheme as the sign-in codes in routes/auth.ts; one live
 *    code per account, 10 minutes, 5 tries.
 *
 * Idempotent. Rollback: DROP TABLE appeal_codes; DROP TABLE appeals (and
 * moderation_decisions only if migrate100 is rolled back as well). Appeal
 * statements are lost on rollback.
 */
module.exports = async function migrate101(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      CREATE TABLE IF NOT EXISTS moderation_decisions (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        report_id        UUID,
        target_type      TEXT NOT NULL,
        target_id        UUID NOT NULL,
        action           TEXT NOT NULL,
        reason           TEXT,
        decided_by       UUID,
        decided_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        appeal_pending   BOOLEAN NOT NULL DEFAULT FALSE,
        appeal_closed_at TIMESTAMPTZ,
        purge_after      TIMESTAMPTZ
      )
    `);
    await client.query(
      'CREATE INDEX IF NOT EXISTS idx_moderation_decisions_target ON moderation_decisions (target_type, target_id)',
    );

    await client.query(`
      CREATE TABLE IF NOT EXISTS appeals (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        decision_id       UUID NOT NULL REFERENCES moderation_decisions(id) ON DELETE CASCADE,
        appellant_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        statement         TEXT NOT NULL CHECK (char_length(statement) BETWEEN 10 AND 2000),
        status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','upheld','reversed')),
        reviewed_by       UUID REFERENCES users(id) ON DELETE SET NULL,
        reviewed_at       TIMESTAMPTZ,
        review_note       TEXT,
        same_reviewer     BOOLEAN NOT NULL DEFAULT FALSE,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT appeals_one_per_decision UNIQUE (decision_id),
        CONSTRAINT appeals_review_complete CHECK (status = 'pending' OR (reviewed_at IS NOT NULL AND review_note IS NOT NULL))
      )
    `);
    await client.query('CREATE INDEX IF NOT EXISTS idx_appeals_pending ON appeals (created_at) WHERE status = \'pending\'');
    await client.query('CREATE INDEX IF NOT EXISTS idx_appeals_appellant ON appeals (appellant_user_id)');

    await client.query(`
      CREATE TABLE IF NOT EXISTS appeal_codes (
        user_id    UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        code_hash  TEXT NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        attempts   INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await client.query('COMMIT');
    console.log('migrate101: moderation decisions, appeals and appeal codes ready');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
