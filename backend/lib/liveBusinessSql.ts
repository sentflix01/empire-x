/**
 * The one SQL rule for "this business is visible to the public", for a row of
 * business_subscriptions under the given alias. Two ways to be live:
 *   - a paid (or trial) period that is running, or ended less than 24 hours ago;
 *   - the Free level with its one small website published (free_site_since,
 *     migrate117; owner decision 22 Dec 2026).
 * The TypeScript twin is getBusinessSubscriptionAccess().hiddenFromPublic.
 */
export function liveSubscriptionSql(alias: string): string {
  return `((${alias}.tier <> 'freemium' AND ${alias}.current_period_end > NOW() - INTERVAL '24 hours')
    OR (${alias}.tier = 'freemium' AND ${alias}.free_site_since IS NOT NULL))`;
}
