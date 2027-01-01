/**
 * migrate149.js — One-time messages to a business's owner (owner, 1 Jan 2027; DECISIONS 2027-01-01 "One message to owners
 * who are not on the map").
 *
 * `business_notices`: one row per business and kind of message that was sent. The primary key is what makes it one time:
 * deleting the notification does not bring it back. A table of its own, because public routes read whole `businesses` rows.
 *
 * New table; safe to run again. Rollback: DROP TABLE IF EXISTS business_notices;
 */
module.exports = async function migrate149(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_notices (
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      kind        TEXT NOT NULL,
      sent_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (business_id, kind)
    );
  `);
  console.log('✅ migrate149: business_notices');
};
