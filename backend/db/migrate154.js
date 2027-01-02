/**
 * migrate154.js — Rewards a business earns on Nodbusiness (owner, 2 Jan 2027, "Build step 3A"; DECISIONS 2027-01-02
 * "Rewards a business earns").
 *
 * `business_rewards` holds the daily counts and an admin's removals: only the owner and admins see them. What everybody
 * sees is on `businesses`, next to average_rating: the level reached and whether it is highly rated. All of it is written
 * only by lib/businessRewards.ts.
 *
 * Additive; safe to run again. Rollback: DROP TABLE IF EXISTS business_rewards;
 * ALTER TABLE businesses DROP COLUMN IF EXISTS reward_customers, DROP COLUMN IF EXISTS reward_highly_rated;
 */
module.exports = async function migrate154(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_rewards (
      business_id          UUID PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
      customers            INTEGER NOT NULL DEFAULT 0 CHECK (customers >= 0),
      reviews              INTEGER NOT NULL DEFAULT 0 CHECK (reviews >= 0),
      average              NUMERIC(3,2) NOT NULL DEFAULT 0,
      customers_removed_at TIMESTAMPTZ,
      rating_removed_at    TIMESTAMPTZ,
      counted_at           TIMESTAMPTZ
    );
    ALTER TABLE businesses
      ADD COLUMN IF NOT EXISTS reward_customers SMALLINT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS reward_highly_rated BOOLEAN NOT NULL DEFAULT FALSE;
  `);
  console.log('✅ migrate154: business_rewards');
};
