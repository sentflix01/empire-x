/**
 * lib/feedSections.ts — what a Business feed card needs from a site's sections
 * (audit NB-511).
 *
 * A site (showroom) stores every section of its pages, up to 200,000
 * characters, and the feed used to send all of it for up to 30 cards a page.
 * A feed card draws only:
 *   - the sections it shows outside the Spotlight strip: hero (cover and
 *     name), contact, social and map (the contact bar and address) and
 *     feed_ticker (the announcement bar);
 *   - the Spotlight candidates: the section types the owner chose, and the
 *     selling types the automatic Spotlight picks from (chosen sections with
 *     nothing to show fall back to automatic, so both are kept).
 *     With spotlight_mode 'off' no Spotlight section is needed.
 *
 * These lists mirror frontend-next/lib/spotlight.ts (SPOTLIGHT_PRIORITY,
 * ON_CARD_TYPES) and the ticker in components/feed/BusinessShowroomFeed.tsx.
 * A section type added there must be added here too, or the card stops
 * showing it; backend/__tests__/feedSections.test.ts checks the lists match.
 *
 * The full site is still served by GET /api/showrooms/:id for the site page.
 */

/** Types the card draws outside the Spotlight strip. */
export const CARD_SECTION_TYPES: readonly string[] = ['hero', 'contact', 'social', 'map', 'feed_ticker'];

/** Selling types the automatic Spotlight picks from (frontend-next/lib/spotlight.ts SPOTLIGHT_PRIORITY). */
export const SPOTLIGHT_PRIORITY: readonly string[] = [
  'products', 'featured_products', 'inventory_catalog', 'items', 'menu', 'services',
  'pricing', 'offer', 'event_schedule', 'gallery', 'portfolio', 'about', 'story',
];

function parseList(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value) return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function chosenTypes(value: unknown): string[] {
  const list = parseList(value) ?? [];
  return list.filter((id): id is string => typeof id === 'string' && id.length > 0);
}

/**
 * The sections a feed card can draw, as a JSON string (the stored shape).
 * `spotlight` is null for a business profile row: its own sections are
 * template samples and never feed the Spotlight (frontend-next/lib/feedBusiness.ts
 * spotlightSectionsOf), so only the card types are kept.
 */
export function feedCardSections(
  sections: unknown,
  spotlight: { mode: unknown; chosen: unknown } | null,
): string {
  const list = parseList(sections);
  if (!list) return '[]';
  const keep = new Set(CARD_SECTION_TYPES);
  if (spotlight && spotlight.mode !== 'off') {
    for (const type of SPOTLIGHT_PRIORITY) keep.add(type);
    for (const type of chosenTypes(spotlight.chosen)) keep.add(type);
  }
  return JSON.stringify(list.filter((s) => !!s && typeof s === 'object' && keep.has(String((s as { type?: unknown }).type))));
}

/** Business columns a feed card reads (no moderation, legacy or owner-only settings). */
export const FEED_BUSINESS_COLUMNS: readonly string[] = [
  'id', 'owner_id', 'business_name', 'business_category', 'business_main_category', 'business_subcategory',
  'business_type', 'business_description', 'business_logo_url', 'business_cover_url', 'business_sections',
  'business_theme_color', 'business_contact_email', 'business_contact_phone', 'business_address', 'business_hours',
  'public_contact_fields', 'latitude', 'longitude', 'visibility', 'average_rating', 'review_count',
  'created_at', 'updated_at',
];

/** Site columns a feed card reads (no view counts or removal details). */
export const FEED_SHOWROOM_COLUMNS: readonly string[] = [
  'id', 'owner_id', 'business_id', 'title', 'description', 'slug', 'category', 'template', 'sections',
  'cover_image', 'logo_url', 'status', 'theme_color', 'spotlight_mode', 'spotlight_section_ids',
  'spotlight_carousel_count', 'created_at', 'updated_at', 'expires_at',
  'kept_sections', // read by withoutSectionsAbovePlan (lib/businessSubscriptionPolicy.ts)
];
