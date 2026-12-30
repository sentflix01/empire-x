/**
 * The cheapest level that can publish a set of website sections (mirrors the
 * backend's getRequiredBusinessTier, which is what actually enforces it).
 * The type of each section decides, not how many there are (owner, 23 Dec
 * 2026), except that using one type a second time needs Premium (30 Dec 2026). The server also checks one website per business, the number of
 * products and services, and one Free business per account.
 */
import { getSectionType, type SectionType } from './builderSections';
import { usesPremiumStyle } from './sectionBackground';
import { usesPages } from './sitePages';

export type PlanTier = SectionType['tier'];

/** Types that moved up on 23 Dec 2026, with the level they had: a website that had one keeps it there (`kept_sections`). */
const EARLIER_TIERS: Record<string, PlanTier> = {
  offer: 'freemium', feed_ticker: 'freemium', catering: 'freemium', event_request: 'freemium', school_application: 'freemium',
  vehicles_for_sale: 'freemium', properties: 'freemium', animals: 'freemium', branches: 'freemium', parcel_tracking: 'freemium',
  rooms: 'premium', tours: 'premium', rentals: 'premium', classes: 'premium',
};
const RANK = { freemium: 0, premium: 1, pro: 2 } as const;

/**
 * `kept`: the website's `kept_sections` from the server. `fields`: Studio's field
 * values; a photo behind a section, or slides, needs Premium; several pages need Pro.
 */
export function getSectionPlanRequirement(sectionKeys: string[], kept?: readonly string[] | null, fields?: Record<string, unknown> | null): { tier: PlanTier; label: string; price: number } {
  let tier: PlanTier = 'freemium';
  for (const key of sectionKeys) {
    const needs = (kept?.includes(key) && EARLIER_TIERS[key]) || getSectionType(key)?.tier || 'freemium';
    if (RANK[needs] > RANK[tier]) tier = needs;
  }
  if (usesPages(sectionKeys, fields)) tier = 'pro';
  if (tier === 'freemium' && usesPremiumStyle(sectionKeys, fields)) tier = 'premium';
  return { tier, label: tier === 'pro' ? 'Pro' : tier === 'premium' ? 'Premium' : 'Free', price: tier === 'pro' ? 1500 : tier === 'premium' ? 700 : 0 };
}

/** `kept_sections` of a website row, whatever its shape. */
export const keptSectionsOf = (site: unknown): string[] => {
  const kept = (site as { kept_sections?: unknown } | null)?.kept_sections;
  return Array.isArray(kept) ? kept.filter((k): k is string => typeof k === 'string') : [];
};
