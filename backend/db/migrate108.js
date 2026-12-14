/**
 * migrate108.js - "Before you publish" acknowledgements (owner decision
 * 29 Nov 2026). Builder A.
 *
 * An owner confirms, per business and per topic, that they read the guide
 * page and are responsible for their content (lib/contentRules.ts topics).
 * The guide version is stored, so a changed guide is asked again.
 *
 * Additive and idempotent. Rollback is dropping the table.
 */
module.exports = async function migrate108(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS publish_acknowledgements (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      user_id       UUID REFERENCES users(id) ON DELETE SET NULL,
      topic         TEXT NOT NULL CHECK (char_length(topic) BETWEEN 1 AND 40),
      guide_version INTEGER NOT NULL CHECK (guide_version >= 1),
      created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (business_id, topic, guide_version)
    );
    CREATE INDEX IF NOT EXISTS idx_publish_acknowledgements_business ON publish_acknowledgements(business_id);
  `);
  console.log('✅ migrate108: publish acknowledgements ready');
};
