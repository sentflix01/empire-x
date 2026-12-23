import pool from '../db/pool';
import { FREE_SITE_BLOCKER_MESSAGES, freeSiteBlocker, productCount } from './freeSite';
import { liveSubscriptionSql } from './liveBusinessSql';
import { TIER_LIMITS, type Tier } from './subscriptionPlans';
const sectionRequirements = require('./builderSectionRequirements') as {
  BUILDER_SECTION_TIERS: { freemium: readonly string[]; premium: readonly string[]; pro: readonly string[] };
  getRequiredBusinessTier: (sections: unknown) => BusinessPlanTier | null;
  sectionsForTier: <T>(sections: T, tier: string) => T;
};

export type BusinessPlanTier = 'normal' | 'premium' | 'pro';
const PLAN_RANK: Record<string, number> = { freemium: 0, normal: 1, premium: 2, pro: 3 };

export const BUILDER_SECTION_TIERS = sectionRequirements.BUILDER_SECTION_TIERS;

/** Return the minimum paid tier from selected builder sections and section-count limits. */
export const getRequiredBusinessTier = sectionRequirements.getRequiredBusinessTier;

/** The 402 answer when a website cannot be published on the business's level, with the reason. */
export async function subscriptionRequiredBody(businessId: string, ownerId: string, draftId: string, required: BusinessPlanTier, sections: unknown) {
  const access = await getBusinessSubscriptionAccess(businessId);
  const paidBlocker = access?.paid ? await paidSiteBlocker(access, sections, draftId) : null;
  if (paidBlocker === 'websites' || paidBlocker === 'products') {
    const { maxShowrooms: max, maxProducts } = TIER_LIMITS[access!.tier as Tier];
    const next = access!.tier === 'premium' ? 'pro' : 'premium';
    const name = next === 'pro' ? 'Pro' : 'Premium';
    return { error: 'subscription_required', businessId, draftId, requiredTier: next, reason: paidBlocker,
      message: paidBlocker === 'products'
        ? `Your plan includes up to ${maxProducts.toLocaleString('en-US')} products. Remove some, or choose ${name}.`
        : `Your plan includes ${max} published website${max === 1 ? '' : 's'} per business. Unpublish one, or choose ${name}.` };
  }
  const blocker = required === 'normal' ? await freeSiteBlocker(businessId, ownerId, sections, draftId) : null;
  const requiredTier = required === 'normal' ? 'premium' : required;
  const reason = blocker ?? 'sections';
  const message = reason === 'sections'
    ? `Your selected sections require the ${requiredTier === 'pro' ? 'Pro' : 'Premium'} plan to publish.`
    : FREE_SITE_BLOCKER_MESSAGES[reason];
  return { error: 'subscription_required', businessId, draftId, requiredTier, reason, message };
}

export function businessTierMeetsRequirement(currentTier: string | null | undefined, requiredTier: BusinessPlanTier): boolean {
  return (PLAN_RANK[currentTier ?? 'freemium'] ?? 0) >= PLAN_RANK[requiredTier];
}

export interface BusinessSubscriptionAccess {
  businessId: string;
  ownerId: string;
  tier: string | null;
  status: string | null;
  currentPeriodEnd: Date | null;
  expiresAt: Date | null;
  paid: boolean;
  /** Live on the Free level: one small website, no paid period (lib/freeSite.ts). */
  freeSite: boolean;
  hiddenFromPublic: boolean;
  /** 'private' sites are for signed-in users only (lib/siteVisibility.ts). */
  visibility: 'public' | 'private';
}

const DAY_MS = 24 * 60 * 60 * 1000;

export async function getBusinessSubscriptionAccess(businessId: string): Promise<BusinessSubscriptionAccess | null> {
  const { rows } = await pool.query<{
    owner_id: string;
    visibility: string | null;
    tier: string | null;
    status: string | null;
    current_period_end: Date | null;
    free_site: boolean;
  }>(
    `SELECT b.owner_id, b.visibility, bs.tier, bs.status, bs.current_period_end,
            (bs.free_site_since IS NOT NULL AND EXISTS (SELECT 1 FROM showrooms s WHERE s.business_id = b.id AND s.status = 'published')) AS free_site
       FROM businesses b
       LEFT JOIN business_subscriptions bs ON bs.business_id = b.id
      WHERE b.id = $1`,
    [businessId],
  );
  if (!rows.length) return null;
  const row = rows[0];
  const end = row.current_period_end ? new Date(row.current_period_end) : null;
  const now = Date.now();
  const paid = !!end && end.getTime() > now && row.tier !== 'freemium';
  const freeSite = row.tier === 'freemium' && row.free_site === true;
  const expiredFor = end ? now - end.getTime() : 0;
  return {
    businessId,
    ownerId: row.owner_id,
    tier: row.tier,
    status: row.status,
    currentPeriodEnd: end,
    expiresAt: end,
    paid,
    freeSite,
    // The 24-hour recovery grace applies to a previously paid subscription
    // only. A site without any billing period is public only on the Free level.
    hiddenFromPublic: !paid && !freeSite && (!end || expiredFor >= DAY_MS),
    // The owner keeps full access (view, edit, renew) until the business is
    // deleted on Day 10 (decision record §6); there is no earlier lockout.
    visibility: row.visibility === 'private' ? 'private' : 'public',
  };
}

/**
 * Why a running paid plan does not cover publishing this site: its sections,
 * the number of websites or the number of products. A site that is already
 * online for this business can always be edited, so nobody is locked out of
 * what they have.
 */
async function paidSiteBlocker(access: BusinessSubscriptionAccess, sections: unknown, showroomId?: string | null): Promise<'sections' | 'websites' | 'products' | null> {
  const required = getRequiredBusinessTier(sections);
  if (!required || !businessTierMeetsRequirement(access.tier, required)) return 'sections';
  const { maxShowrooms: max, maxProducts } = TIER_LIMITS[access.tier as Tier] ?? TIER_LIMITS.freemium;
  if (max === Infinity && maxProducts === Infinity) return null;
  const { rows: [sites] } = await pool.query<{ others: number; online: boolean }>(
    `SELECT COUNT(*) FILTER (WHERE $2::uuid IS NULL OR id <> $2::uuid)::int AS others,
            COALESCE(BOOL_OR(id = $2::uuid), FALSE) AS online
       FROM showrooms WHERE business_id = $1 AND status = 'published'`,
    [access.businessId, showroomId ?? null],
  );
  if (sites?.online) return null;
  if ((sites?.others ?? 0) >= max) return 'websites';
  return await productCount(access.businessId) > maxProducts ? 'products' : null;
}

/**
 * Online booking (appointments, rooms, tours, rentals, classes, gift cards)
 * comes with a paid plan. On Free the owner can prepare it, but visitors
 * cannot use it. The 24-hour grace after a paid period counts as paid.
 */
export function takesOnlineBookings(access: BusinessSubscriptionAccess | null): boolean {
  return !!access && !access.hiddenFromPublic && !!access.tier && access.tier !== 'freemium';
}

/**
 * Sites as visitors may see them. A business that moved to a lower paid plan
 * keeps every section saved, but the ones above its plan are not shown until
 * it upgrades again.
 */
export async function withoutSectionsAbovePlan<T extends Record<string, unknown>>(sites: T[]): Promise<T[]> {
  const ids = [...new Set(sites.filter((s) => s.business_id && sectionRequirements.sectionsForTier(s.sections, 'normal') !== s.sections).map((s) => String(s.business_id)))];
  if (!ids.length) return sites;
  const { rows } = await pool.query<{ business_id: string; tier: string }>(
    `SELECT business_id, tier FROM business_subscriptions WHERE business_id = ANY($1::uuid[]) AND tier IN ('freemium', 'normal', 'premium')`, [ids]);
  const tiers = new Map(rows.map((r) => [r.business_id, r.tier]));
  return sites.map((s) => {
    const tier = tiers.get(String(s.business_id));
    return tier ? { ...s, sections: sectionRequirements.sectionsForTier(s.sections, tier) } : s;
  });
}

/** A running paid plan that covers the sections and the number of websites, or a small website on Free. */
export async function canPublishBusinessSite(businessId: string, ownerId: string, sections: unknown, showroomId?: string | null): Promise<boolean> {
  const access = await getBusinessSubscriptionAccess(businessId);
  const requiredTier = getRequiredBusinessTier(sections);
  if (!access || access.ownerId !== ownerId || !requiredTier) return false;
  if (access.paid) return await paidSiteBlocker(access, sections, showroomId) === null;
  return await freeSiteBlocker(businessId, ownerId, sections, showroomId) === null;
}

export async function isBusinessOwnerBlocked(ownerId: string): Promise<boolean> {
  const { rows } = await pool.query<{ blocked: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM business_creation_blocks
       WHERE owner_id = $1 AND blocked_until > NOW()
     ) AS blocked`,
    [ownerId],
  );
  return rows[0]?.blocked === true;
}

export function paidBusinessSql(alias: 'b' | 's' | 'p'): string {
  const businessId = alias === 'b' ? 'b.id' : alias === 's' ? 's.business_id' : 'p.business_id';
  return `EXISTS (
    SELECT 1 FROM business_subscriptions paid_sub
    WHERE paid_sub.business_id = ${businessId}
      AND paid_sub.tier <> 'freemium'
      AND paid_sub.current_period_end > NOW()
  )`;
}

export const SUBSCRIPTION_PUBLIC_GRACE_SQL = `EXISTS (
  SELECT 1 FROM business_subscriptions paid_sub
  WHERE paid_sub.business_id = showrooms.business_id
    AND ${liveSubscriptionSql('paid_sub')}
)`;
