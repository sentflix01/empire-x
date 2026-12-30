import pool from '../db/pool';
import { FREE_SITE_BLOCKER_MESSAGES, freeSiteBlocker, itemCount, keptSections } from './freeSite';
import { liveSubscriptionSql } from './liveBusinessSql';
import { featureIncluded, maxItemsFor, nextForItems, TIER_LIMITS, type Tier } from './subscriptionPlans';
const sectionRequirements = require('./builderSectionRequirements') as {
  BUILDER_SECTION_TIERS: { freemium: readonly string[]; premium: readonly string[]; pro: readonly string[] };
  getRequiredBusinessTier: (sections: unknown, kept?: string[] | null) => BusinessPlanTier | null;
  sectionsFitFree: (sections: unknown, kept?: string[] | null) => boolean;
  hasPages: (sections: unknown) => boolean;
  sectionsForTier: <T>(sections: T, tier: string, kept?: string[] | null) => T;
  tierIncludesSection: (tier: string, type: string, kept?: string[] | null) => boolean;
};

export type BusinessPlanTier = 'normal' | 'premium' | 'pro';
const PLAN_RANK: Record<string, number> = { freemium: 0, normal: 1, premium: 2, pro: 3 };

export const BUILDER_SECTION_TIERS = sectionRequirements.BUILDER_SECTION_TIERS;

/** The lowest tier that includes every section type; `kept` is the website's showrooms.kept_sections. */
export const getRequiredBusinessTier = sectionRequirements.getRequiredBusinessTier;

/**
 * The answer when a website cannot be published on the business's level: 402
 * with the reason and the plan that covers it, or 409 when no plan would help
 * (every level includes one published website).
 */
export async function publishRefusal(businessId: string, ownerId: string, draftId: string, sections: unknown): Promise<{ status: 402 | 409; body: Record<string, unknown> }> {
  const access = await getBusinessSubscriptionAccess(businessId);
  const blocker = access?.paid ? await paidSiteBlocker(access, sections, draftId) : await freeSiteBlocker(businessId, ownerId, sections, draftId);
  if (blocker === 'websites') return { status: 409, body: { error: 'website_limit', businessId, draftId, message: FREE_SITE_BLOCKER_MESSAGES.websites } };
  const refuse = (requiredTier: string, reason: string, message: string, cause?: 'pages' | 'style') => ({
    status: 402 as const, body: { error: 'subscription_required', businessId, draftId, requiredTier, reason, message, ...(cause ? { cause } : {}) },
  });
  if (blocker === 'products' && access?.paid) {
    const next = nextForItems(access.tier as Tier);
    return refuse(next.key, blocker, `Your plan includes up to ${maxItemsFor(access.tier as Tier, access.enterprise).toLocaleString('en-US')} products and services. ${next.advice}.`);
  }
  if (blocker && blocker !== 'sections') return refuse('premium', blocker, FREE_SITE_BLOCKER_MESSAGES[blocker]);
  const required = getRequiredBusinessTier(sections, await keptSections(draftId)) === 'pro' ? 'pro' : 'premium';
  // Every section fits Free, so it is a section used twice, a photo behind a section, or slides, that needs Premium.
  if (required === 'premium' && sectionRequirements.sectionsFitFree(sections, await keptSections(draftId))) {
    return refuse(required, 'sections', 'Using a section more than once, a photo behind a section, or the Slides layout requires the Premium plan. In Showroom Studio remove the second one, or choose a colour and Grid or List, to publish on Free.', 'style');
  }
  if (required === 'pro' && sectionRequirements.hasPages(sections)) {
    return refuse(required, 'sections', 'A website with several pages requires the Pro plan. To publish on your plan, tap “Back to one page” in the Sections list of Showroom Studio, and remove any section marked Pro.', 'pages');
  }
  return refuse(required, 'sections', `Your selected sections require the ${required === 'pro' ? 'Pro' : 'Premium'} plan to publish.`);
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
  /** Has a running Enterprise agreement (lib/enterprise.ts). */
  enterprise: boolean;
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
    owner_deleted: boolean;
    enterprise: boolean;
    free_site: boolean;
  }>(
    `SELECT b.owner_id, b.visibility, bs.tier, bs.status, bs.current_period_end, u.deleted_at IS NOT NULL AS owner_deleted,
            COALESCE(bs.enterprise_until > NOW(), FALSE) AS enterprise,
            (bs.free_site_since IS NOT NULL AND EXISTS (SELECT 1 FROM showrooms s WHERE s.business_id = b.id AND s.status = 'published')) AS free_site
       FROM businesses b
       LEFT JOIN users u ON u.id = b.owner_id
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
    enterprise: paid && row.enterprise === true,
    freeSite,
    // A deleted account's business is hidden whatever its plan says (DECISIONS 2026-12-23).
    // The 24-hour recovery grace applies to a previously paid subscription
    // only. A site without any billing period is public only on the Free level.
    hiddenFromPublic: row.owner_deleted === true || (!paid && !freeSite && (!end || expiredFor >= DAY_MS)),
    // The owner keeps full access (view, edit, renew) until the business is
    // deleted on Day 10 (decision record §6); there is no earlier lockout.
    visibility: row.visibility === 'private' ? 'private' : 'public',
  };
}

/**
 * Why a running paid plan does not cover publishing this site: its sections,
 * the number of websites or the number of products and services. A site that is already
 * online for this business can always be edited, so nobody is locked out of
 * what they have.
 */
async function paidSiteBlocker(access: BusinessSubscriptionAccess, sections: unknown, showroomId?: string | null): Promise<'sections' | 'websites' | 'products' | null> {
  const required = getRequiredBusinessTier(sections, await keptSections(showroomId));
  if (!required || !businessTierMeetsRequirement(access.tier, required)) return 'sections';
  const { maxShowrooms: max } = TIER_LIMITS[access.tier as Tier] ?? TIER_LIMITS.freemium;
  const maxItems = maxItemsFor(access.tier as Tier, access.enterprise);
  const { rows: [sites] } = await pool.query<{ others: number; online: boolean }>(
    `SELECT COUNT(*) FILTER (WHERE $2::uuid IS NULL OR id <> $2::uuid)::int AS others,
            COALESCE(BOOL_OR(id = $2::uuid), FALSE) AS online
       FROM showrooms WHERE business_id = $1 AND status = 'published'`,
    [access.businessId, showroomId ?? null],
  );
  if (sites?.online) return null;
  if ((sites?.others ?? 0) >= max) return 'websites';
  return maxItems !== Infinity && await itemCount(access.businessId) > maxItems ? 'products' : null;
}

/**
 * Online booking of appointments and gift cards comes with a paid plan (rooms,
 * tours, rentals and classes: takesBookingsFor). On Free the owner can prepare it, but visitors
 * cannot use it. The 24-hour grace after a paid period counts as paid.
 */
export function takesOnlineBookings(access: BusinessSubscriptionAccess | null): boolean {
  return !!access && !access.hiddenFromPublic && !!access.tier && access.tier !== 'freemium';
}

/** Whether visitors can book from a section type: the level includes it, or a published website of the business keeps it from before. */
export async function takesBookingsFor(access: BusinessSubscriptionAccess | null, type: 'rooms' | 'tours' | 'rentals' | 'classes'): Promise<boolean> {
  if (!access || !takesOnlineBookings(access)) return false;
  if (sectionRequirements.tierIncludesSection(access.tier!, type)) return true;
  if (!sectionRequirements.tierIncludesSection(access.tier!, type, [type])) return false;
  const { rowCount } = await pool.query(
    `SELECT 1 FROM showrooms WHERE business_id = $1 AND status = 'published' AND $2 = ANY(kept_sections) LIMIT 1`, [access.businessId, type]);
  return !!rowCount;
}

/**
 * Sites as visitors may see them; the rows need `kept_sections`. A business
 * that moved to a lower plan keeps every section saved, but the ones above its
 * plan are not shown until it upgrades again. The same goes for the owner's
 * choice of what the feed card highlights: without Premium it is automatic.
 */
export async function withoutSectionsAbovePlan<T extends Record<string, unknown>>(sites: T[]): Promise<T[]> {
  const choosesSpotlight = (s: T) => s.spotlight_mode === 'single' || s.spotlight_mode === 'carousel';
  const ids = [...new Set(sites.filter((s) => s.business_id && (choosesSpotlight(s) || sectionRequirements.sectionsForTier(s.sections, 'freemium') !== s.sections)).map((s) => String(s.business_id)))];
  if (!ids.length) return sites;
  const { rows } = await pool.query<{ business_id: string; tier: Tier; earlier_features_until: Date | null }>(
    `SELECT bs.business_id, bs.tier, b.earlier_features_until FROM business_subscriptions bs JOIN businesses b ON b.id = bs.business_id
      WHERE bs.business_id = ANY($1::uuid[]) AND bs.tier IN ('freemium', 'normal', 'premium')`, [ids]);
  const plans = new Map(rows.map((r) => [r.business_id, r]));
  return sites.map((s) => {
    const plan = plans.get(String(s.business_id));
    if (!plan) return s;
    return {
      ...s,
      sections: sectionRequirements.sectionsForTier(s.sections, plan.tier, s.kept_sections as string[] | null),
      ...(choosesSpotlight(s) && !featureIncluded('spotlight_choice', plan.tier, plan.earlier_features_until) ? { spotlight_mode: null, spotlight_section_ids: [] } : {}),
    };
  });
}

/** A running paid plan, or Free, that covers the section types, the one website and the number of items. */
export async function canPublishBusinessSite(businessId: string, ownerId: string, sections: unknown, showroomId?: string | null): Promise<boolean> {
  const access = await getBusinessSubscriptionAccess(businessId);
  if (!access || access.ownerId !== ownerId || !getRequiredBusinessTier(sections)) return false;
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
