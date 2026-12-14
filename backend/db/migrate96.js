/**
 * migrate96.js - Deletion requests for businesses that have customers.
 *
 * Decision 2026-12-08: an owner deletes a "fresh" business themselves. Once a
 * business has customer activity (orders, reviews, listings, paid plan,
 * customer messages, ...) the owner applies to the Nodbusiness team instead,
 * and writes an announcement for its customers in the same form. On approval
 * the announcement is sent, products come off sale, and the business is
 * deleted when the 30-day closing period ends.
 *
 * A request row outlives its business (business_id SET NULL), so the review
 * history stays. One open (pending or approved) request per business.
 * Idempotent. Rollback: DROP TABLE business_deletion_requests.
 */
module.exports = async function migrate96(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_deletion_requests (
      id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id          UUID REFERENCES businesses(id) ON DELETE SET NULL,
      business_name        TEXT NOT NULL,
      owner_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason               TEXT NOT NULL CHECK (reason IN ('closing','duplicate','rebranding','moving','other')),
      details              TEXT NOT NULL CHECK (char_length(details) BETWEEN 10 AND 2000),
      announcement_title   TEXT NOT NULL CHECK (char_length(announcement_title) BETWEEN 3 AND 120),
      announcement_message TEXT NOT NULL CHECK (char_length(announcement_message) BETWEEN 20 AND 2000),
      activity             JSONB NOT NULL DEFAULT '{}'::jsonb,
      status               TEXT NOT NULL DEFAULT 'pending'
                             CHECK (status IN ('pending','approved','rejected','cancelled','completed')),
      review_note          TEXT,
      reviewed_by          UUID REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at          TIMESTAMPTZ,
      closes_at            TIMESTAMPTZ,
      customers_notified   INTEGER,
      completed_at         TIMESTAMPTZ,
      created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_business_deletion_open
      ON business_deletion_requests (business_id) WHERE status IN ('pending','approved')
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_business_deletion_status
      ON business_deletion_requests (status, created_at)
  `);
  console.log('migrate96: business deletion requests ready');
};
