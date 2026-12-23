/**
 * The Free level publishes one small website (owner decision 22 Dec 2026):
 * up to 5 basic sections, one website, 50 products, and one Free business per
 * account, so the level cannot be used to publish many sites without paying.
 */
import pool from '../db/pool';
import { TIER_LIMITS, type Tier } from './subscriptionPlans';

const { getRequiredBusinessTier } = require('./builderSectionRequirements') as {
  getRequiredBusinessTier: (sections: unknown) => string | null;
};

export const FREE_MAX_PRODUCTS = TIER_LIMITS.freemium.maxProducts;

/** Why a website cannot be published on Free. */
export type FreeSiteBlocker = 'sections' | 'websites' | 'products' | 'account' | 'card_subscription';

export const FREE_SITE_BLOCKER_MESSAGES: Record<Exclude<FreeSiteBlocker, 'sections'>, string> = {
  websites: 'The Free level includes one published website per business. Unpublish the other one, or choose Premium.',
  products: `The Free level includes up to ${FREE_MAX_PRODUCTS} products. Remove some, or choose Premium.`,
  account: 'Your account already has a business on the Free level. Choose Premium for this one.',
  card_subscription: 'This business has a card subscription waiting for payment. Update your card or cancel it first.',
};

/** Fits the smallest level: up to 5 sections, none of them Premium or Pro. */
export function isSmallSite(sections: unknown): boolean {
  return getRequiredBusinessTier(sections) === 'normal';
}

/**
 * Products that count toward the limit; drafts count too, so publishing them
 * later cannot pass it. A product saved without a business belongs to its
 * website's business, or to the seller's only business (lib/productBusiness.ts).
 */
export async function productCount(businessId: string): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM products WHERE business_id = $1)::int
          + (SELECT COUNT(*) FROM products p LEFT JOIN showrooms s ON s.id = p.showroom_id
              WHERE p.seller_id = b.owner_id AND p.business_id IS NULL
                AND (s.business_id = b.id
                  OR (s.business_id IS NULL AND NOT EXISTS (SELECT 1 FROM businesses o WHERE o.owner_id = b.owner_id AND o.id <> b.id))))::int AS n
       FROM businesses b WHERE b.id = $1`, [businessId]);
  return rows[0]?.n ?? 0;
}

/** Products that reach a business only through this website. */
export async function unassignedProductsOf(showroomId: string): Promise<number> {
  const { rows } = await pool.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM products WHERE business_id IS NULL AND showroom_id = $1', [showroomId]);
  return rows[0]?.n ?? 0;
}

export async function freeSiteBlocker(businessId: string, ownerId: string, sections: unknown, showroomId?: string | null): Promise<FreeSiteBlocker | null> {
  if (!isSmallSite(sections)) return 'sections';
  const { rows: [state] } = await pool.query<{ online: boolean; card: boolean; other_site: boolean; other_business: boolean }>(
    `SELECT
       EXISTS (SELECT 1 FROM showrooms s JOIN business_subscriptions bs ON bs.business_id = s.business_id
                WHERE s.id = $3::uuid AND s.business_id = $1 AND s.status = 'published'
                  AND bs.tier = 'freemium' AND bs.free_site_since IS NOT NULL) AS online,
       EXISTS (SELECT 1 FROM business_subscriptions WHERE business_id = $1 AND tier <> 'freemium'
                AND stripe_subscription_id IS NOT NULL AND billing_provider IS DISTINCT FROM 'chapa' AND status <> 'cancelled') AS card,
       EXISTS (SELECT 1 FROM showrooms WHERE business_id = $1 AND status = 'published'
                AND ($3::uuid IS NULL OR id <> $3::uuid)) AS other_site,
       EXISTS (SELECT 1 FROM businesses b JOIN business_subscriptions bs ON bs.business_id = b.id
                 JOIN showrooms s ON s.business_id = b.id AND s.status = 'published'
                WHERE b.owner_id = $2 AND b.id <> $1
                  AND bs.tier = 'freemium' AND bs.free_site_since IS NOT NULL) AS other_business`,
    [businessId, ownerId, showroomId ?? null],
  );
  // Already live on Free: it can always be edited, also when a paid plan ended for two businesses.
  if (state?.online) return null;
  if (state?.card) return 'card_subscription';
  if (state?.other_site) return 'websites';
  if (state?.other_business) return 'account';
  if (await productCount(businessId) > FREE_MAX_PRODUCTS) return 'products';
  return null;
}

/** Puts a business on Free before its site is saved as published. Does nothing while a paid period runs. */
export async function activateFreeSite(businessId: string): Promise<void> {
  await pool.query(
    `INSERT INTO business_subscriptions (business_id, tier, status, free_site_since)
     VALUES ($1, 'freemium', 'active', NOW())
     ON CONFLICT (business_id) DO UPDATE SET
       free_site_since = CASE WHEN business_subscriptions.tier = 'freemium'
         THEN COALESCE(business_subscriptions.free_site_since, NOW()) ELSE NOW() END,
       tier = 'freemium', status = 'active', current_period_end = NULL, cancel_at_period_end = FALSE, updated_at = NOW()
     WHERE business_subscriptions.tier = 'freemium'
        OR business_subscriptions.current_period_end IS NULL
        OR business_subscriptions.current_period_end <= NOW()`,
    [businessId],
  );
}

/** Whether the business's website would stay online on Free: exactly one published site, small, within the product limit. */
export async function fitsFree(businessId: string): Promise<boolean> {
  const { rows } = await pool.query<{ sections: unknown }>(
    `SELECT sections FROM showrooms WHERE business_id = $1 AND status = 'published' LIMIT 2`, [businessId]);
  return rows.length === 1 && isSmallSite(rows[0].sections) && await productCount(businessId) <= FREE_MAX_PRODUCTS;
}

/**
 * When a paid plan ends, a website that fits Free moves there instead of being
 * hidden and deleted. A card subscription Stripe may still collect is left
 * alone until `lastChance` (just before the business would be removed).
 * The one-Free-business-per-account rule is not applied: nothing is deleted
 * that would be free on its own.
 *
 * A business with no published website has nothing to hide or remove: a day
 * after its plan ends it goes to Free too, offline, with everything saved.
 */
export async function moveLapsedToFree(businessId: string, now: Date, lastChance = false): Promise<'online' | 'offline' | false> {
  const online = await fitsFree(businessId);
  if (!online && (await pool.query(`SELECT 1 FROM showrooms WHERE business_id = $1 AND status = 'published' LIMIT 1`, [businessId])).rowCount) return false;
  const { rowCount } = await pool.query(
    `UPDATE business_subscriptions
        SET paid_tier_before_free = CASE WHEN stripe_subscription_id IS NOT NULL AND billing_provider IS DISTINCT FROM 'chapa' AND status <> 'cancelled' THEN tier END,
            tier = 'freemium', status = 'active', free_site_since = CASE WHEN $4::boolean THEN NOW() END, current_period_end = NULL,
            cancel_at_period_end = FALSE, updated_at = NOW()
      WHERE business_id = $1 AND tier <> 'freemium' AND current_period_end <= $2::timestamptz - CASE WHEN $4::boolean THEN INTERVAL '0' ELSE INTERVAL '24 hours' END
        AND ($3::boolean OR stripe_subscription_id IS NULL OR billing_provider = 'chapa' OR status = 'cancelled')`,
    [businessId, now, lastChance, online],
  );
  return rowCount ? (online ? 'online' : 'offline') : false;
}

/**
 * How many more products a business may add on its level, or null when there
 * is no limit: Pro, or a business that is not online yet (its products are
 * counted when it publishes).
 */
export async function productAllowance(businessId: string): Promise<{ tier: Tier; limit: number; room: number } | null> {
  const { rows: [sub] } = await pool.query<{ tier: Tier }>(
    `SELECT tier FROM business_subscriptions
      WHERE business_id = $1 AND CASE WHEN tier = 'freemium'
              THEN free_site_since IS NOT NULL AND EXISTS (SELECT 1 FROM showrooms s WHERE s.business_id = $1 AND s.status = 'published')
              ELSE current_period_end > NOW() END`, [businessId]);
  const limit = sub ? TIER_LIMITS[sub.tier]?.maxProducts : undefined;
  if (!sub || limit === undefined || limit === Infinity) return null;
  return { tier: sub.tier, limit, room: Math.max(0, limit - await productCount(businessId)) };
}
