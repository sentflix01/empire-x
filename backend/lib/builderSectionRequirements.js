// Shared server-side section entitlement rules. Keep the tier labels aligned
// with frontend-next/lib/builderSections.ts; the policy test enforces parity.
const BUILDER_SECTION_TIERS = Object.freeze({
  freemium: Object.freeze([
    'hero', 'about', 'items', 'gallery', 'services',
    'contact', 'social', 'pricing', 'team', 'faq', 'features', 'stats',
    'payment_info', 'hours', 'menu', 'offer',
    // sections added in builder overhaul
    'delivery', 'certifications', 'brands', 'event_schedule',
    // feed announcement bar (scrolling ticker on the business feed card)
    'feed_ticker',
    // catering request with event date and guests (Food & Beverage audit F-006)
    'catering',
    // venue "Check a date" request (Hospitality & Tourism audit F-004)
    'event_request',
    // guest quote request with budget and deadline (Professional Services audit F-002)
    'quote_request',
    // "Apply for a place" for schools and kindergartens (Education audit F-004)
    'school_application',
    // cars for sale with enquiries, and a tracking-number box (Transport & Logistics audit F-003, F-005)
    'vehicles_for_sale', 'parcel_tracking',
    // flats, houses and plots with enquiries and site visits (Construction & Trade audit F-005)
    'properties',
    // animals for sale with enquiries and viewings (Agriculture & Farming audit F-008)
    'animals',
    // every branch with address, hours and phone (reference-sites review, Dec 2026)
    'branches',
  ]),
  premium: Object.freeze([
    'portfolio', 'newsletter', 'video', 'map', 'cta', 'process', 'booking', 'gift_cards',
    // sections added in builder overhaul
    'before_after', 'job_openings',
    // rooms with an availability calendar (migrate90)
    'rooms',
    // tours with departure dates and vehicle rentals by day (Hospitality & Tourism audit F-002, F-005)
    'tours', 'rentals',
    // classes with a start date, class size and waiting list (Education audit F-002, F-003)
    'classes',
  ]),
  pro: Object.freeze([
    'caseStudies', 'partners', 'awards', 'industries',
    'inventory_catalog', 'live_location_tracking', 'save_showroom',
  ]),
});
// Types owners can no longer add (decision "Reviews are platform-owned and
// mandatory"): owner-typed testimonials. Old saved sites may still contain
// them; they are skipped here and stripped on save, never a reason to refuse.
const RETIRED_SECTIONS = Object.freeze(new Set(['testimonials']));
const KNOWN_SECTIONS = new Set(Object.values(BUILDER_SECTION_TIERS).flat());
const PREMIUM_SECTIONS = new Set(BUILDER_SECTION_TIERS.premium);
const PRO_SECTIONS = new Set(BUILDER_SECTION_TIERS.pro);

function normalizeSections(value) {
  let parsed = value;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed); } catch { return null; }
  }
  if (!Array.isArray(parsed) || parsed.length === 0) return null;
  const sections = [];
  const seen = new Set();
  for (const value of parsed) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const key = value.type ?? value.key;
    if (typeof key === 'string' && RETIRED_SECTIONS.has(key)) continue;
    if (typeof key !== 'string' || !KNOWN_SECTIONS.has(key) || seen.has(key)) return null;
    seen.add(key);
    sections.push(value);
  }
  return sections.length ? sections : null;
}

function getRequiredBusinessTier(value) {
  const sections = normalizeSections(value);
  if (!sections) return null;
  let required = sections.length > 25 ? 'pro' : sections.length > 5 ? 'premium' : 'normal';
  for (const section of sections) {
    const key = String(section.type ?? section.key);
    if (PRO_SECTIONS.has(key)) return 'pro';
    if (PREMIUM_SECTIONS.has(key) && required === 'normal') required = 'premium';
  }
  return required;
}

/**
 * The plan to offer an owner for a required tier. 'normal' stays the lowest
 * rank so businesses already on Normal keep publishing, but it is no longer
 * sold (owner, 22 Dec 2026): everyone else is offered Premium.
 */
function offeredTier(required, currentTier) {
  return required === 'normal' && currentTier !== 'normal' ? 'premium' : required;
}

module.exports = { BUILDER_SECTION_TIERS, KNOWN_SECTIONS, RETIRED_SECTIONS, normalizeSections, getRequiredBusinessTier, offeredTier };
