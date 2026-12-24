/**
 * migrate137.js — Memberships section (Pro, DECISIONS 2026-12-24).
 *
 * One row per paid period: made with its order, and given its start and end when
 * the seller confirms the payment (starts_at is null until then). Renewing is a new
 * order and a new row that starts when the earlier one ends. The order stays the
 * only record of the money; a cancelled or refunded order ends its period.
 * New table only. Idempotent. Rollback: DROP TABLE memberships;
 */
module.exports = async function migrate137(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS memberships (
      order_id    UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan_name   TEXT NOT NULL CHECK (char_length(plan_name) BETWEEN 1 AND 120),
      months      INTEGER NOT NULL CHECK (months BETWEEN 1 AND 12),
      starts_at   TIMESTAMPTZ,
      ends_at     TIMESTAMPTZ,
      reminded_at TIMESTAMPTZ,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK ((starts_at IS NULL) = (ends_at IS NULL) AND (ends_at IS NULL OR ends_at > starts_at))
    );
    CREATE INDEX IF NOT EXISTS idx_memberships_business ON memberships (business_id, ends_at);
    CREATE INDEX IF NOT EXISTS idx_memberships_user ON memberships (user_id, business_id);
    CREATE INDEX IF NOT EXISTS idx_memberships_reminder ON memberships (ends_at) WHERE reminded_at IS NULL;
  `);
  console.log('✅ migrate137: memberships');
};
