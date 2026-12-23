/**
 * migrate132.js — The type of a section decides the level (owner decisions
 * 23 Dec 2026). Nobody loses what they already have:
 *
 * - showrooms.kept_sections: the section types on a website today that now need
 *   a higher level. That website keeps them at their earlier level
 *   (lib/builderSectionRequirements.js). Written only here, never by a client.
 * - businesses.earlier_features_until: tools that now need a plan (coupons,
 *   staff, deposits, partner sales, feed highlights, the report) stay open for
 *   businesses that exist today for 30 days, or until their paid time ends if
 *   that is later (lib/subscriptionPlans.ts, EARLIER_FEATURE_TIERS).
 * - ai_usage: AI requests per person in the current month. One row per person,
 *   reused each month, so it does not grow.
 *
 * The backfill runs only when the columns are first added, in one transaction,
 * so a second run never gives a newer website the earlier rules. Nullable
 * columns without defaults: no table rewrite. The code that is live before this
 * change ignores all three. Rollback:
 *   ALTER TABLE showrooms DROP COLUMN kept_sections;
 *   ALTER TABLE businesses DROP COLUMN earlier_features_until;
 *   DROP TABLE ai_usage;
 */
const MOVED_UP = [
  'offer', 'feed_ticker', 'catering', 'event_request', 'school_application', 'vehicles_for_sale', 'properties',
  'animals', 'branches', 'parcel_tracking', 'rooms', 'tours', 'rentals', 'classes',
];

module.exports = async function migrate132(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const has = async (table, column) => (await client.query(
      `SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = $1 AND column_name = $2`, [table, column])).rowCount > 0;
    if (!(await has('showrooms', 'kept_sections'))) {
      await client.query('ALTER TABLE showrooms ADD COLUMN kept_sections TEXT[]');
      // `sections` is JSON text; matching the text also covers rows that are not valid JSON.
      await client.query(
        `UPDATE showrooms s SET kept_sections = k.types
           FROM (SELECT x.id, array_agg(t ORDER BY t) AS types
                   FROM showrooms x JOIN unnest($1::text[]) t ON x.sections ~ ('"(type|key)"\\s*:\\s*"' || t || '"')
                  GROUP BY x.id) k
          WHERE k.id = s.id`, [MOVED_UP]);
    }
    if (!(await has('businesses', 'earlier_features_until'))) {
      await client.query('ALTER TABLE businesses ADD COLUMN earlier_features_until TIMESTAMPTZ');
      await client.query(
        `UPDATE businesses b SET earlier_features_until = GREATEST(NOW() + INTERVAL '30 days',
           (SELECT bs.current_period_end FROM business_subscriptions bs WHERE bs.business_id = b.id AND bs.tier <> 'freemium'))`);
    }
    await client.query(`CREATE TABLE IF NOT EXISTS ai_usage (
      user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      month   DATE NOT NULL,
      used    INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0)
    )`);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  console.log('✅ migrate132: section levels, features kept by existing businesses, AI use per month');
};
