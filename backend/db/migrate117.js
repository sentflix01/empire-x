/**
 * migrate117.js — The Free level may publish one small website (owner
 * decision 22 Dec 2026, "Free can publish small").
 *
 * business_subscriptions.free_site_since is set when a business publishes on
 * Free, or when its paid plan ends and its website fits Free. It only counts
 * while tier = 'freemium' (lib/liveBusinessSql.ts), so paying for a plan needs
 * no clean-up and a lapsed Premium site never stays online through it.
 *
 * paid_tier_before_free remembers the plan of a business moved to Free while
 * Stripe could still collect its card payment, so a late payment gives the
 * plan back (routes/subscriptions.ts, invoice.paid).
 *
 * Adds nullable columns without defaults: no table rewrite. No business is
 * published by this migration. Idempotent. Rollback (hides every Free site):
 *   ALTER TABLE business_subscriptions DROP COLUMN free_site_since, DROP COLUMN paid_tier_before_free;
 */
module.exports = async function migrate117(pool) {
  await pool.query('ALTER TABLE business_subscriptions ADD COLUMN IF NOT EXISTS free_site_since TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS paid_tier_before_free TEXT');
  console.log('✅ migrate117: the Free level can publish one small website');
};
