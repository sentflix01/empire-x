/**
 * The cheapest level that can publish a set of website sections (mirrors the
 * backend's getRequiredBusinessTier, which is what actually enforces it).
 * Up to 5 basic sections publish on Free (owner, 22 Dec 2026; the server also
 * checks one website, 50 products and one Free business per account). More
 * than 5 sections needs Premium, more than 25 needs Pro, and Premium or Pro
 * sections raise the requirement.
 */
import { getSectionType } from '@/lib/builderSections';

export type PlanTier = 'freemium' | 'premium' | 'pro';

export function getSectionPlanRequirement(sectionKeys: string[]): { tier: PlanTier; label: string; price: number } {
  const rank = { freemium: 0, premium: 1, pro: 2 } as const;
  let tier: PlanTier = sectionKeys.length > 25 ? 'pro' : sectionKeys.length > 5 ? 'premium' : 'freemium';
  for (const key of sectionKeys) {
    const sectionTier = getSectionType(key)?.tier;
    if (sectionTier === 'pro') tier = 'pro';
    else if (sectionTier === 'premium' && rank[tier] < rank.premium) tier = 'premium';
  }
  return { tier, label: tier === 'pro' ? 'Pro' : tier === 'premium' ? 'Premium' : 'Free', price: tier === 'pro' ? 1500 : tier === 'premium' ? 700 : 0 };
}
