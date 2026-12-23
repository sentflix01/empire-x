/**
 * migrate132.js — The Free level may publish one small website (owner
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
 * Numbered 131 because 117-128 belong to another open branch.
 *
 * Also corrects billing_provider for businesses that paid in ETB and later
 * moved to a card: the card webhook did not record the change, and only Chapa
 * writes 'ETB' next to 'chapa', so a card plan in USD marked 'chapa' is wrong.
 *
 * Adds nullable columns without defaults: no table rewrite. No business is
 * published by this migration. Idempotent. Rollback (hides every Free site):
 *   ALTER TABLE business_subscriptions DROP COLUMN free_site_since, DROP COLUMN paid_tier_before_free;
 */
module.exports = async function migrate132(pool) {
  await pool.query('ALTER TABLE business_subscriptions ADD COLUMN IF NOT EXISTS free_site_since TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS paid_tier_before_free TEXT');
  await pool.query(`UPDATE business_subscriptions SET billing_provider = 'stripe'
    WHERE billing_provider = 'chapa' AND currency = 'USD' AND stripe_subscription_id IS NOT NULL`);
  console.log('✅ migrate132: the Free level can publish one small website');
};
