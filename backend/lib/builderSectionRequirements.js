// Shared server-side section entitlement rules. Keep the tier labels aligned
// with frontend-next/lib/builderSections.ts; the policy test enforces parity.
// The type of a section decides its level, not how many there are (owner, 23 Dec 2026):
// basic and must-have on Free, a form or promotion on Premium, dates, seats and tracking on Pro.
const BUILDER_SECTION_TIERS = Object.freeze({
  freemium: Object.freeze([
    'hero', 'contact', 'about', 'services', 'items', 'menu', 'hours', 'payment_info',
    'gallery', 'pricing', 'faq', 'team', 'social', 'delivery', 'certifications',
    'quote_request', 'event_schedule', 'features', 'stats', 'brands',
    'free_text', 'good_to_know', 'latest_news',
  ]),
  premium: Object.freeze([
    // bring customers
    'booking', 'gift_cards', 'inventory_catalog', 'catering', 'event_request', 'school_application',
    'vehicles_for_sale', 'properties', 'animals', 'job_openings', 'newsletter',
    // promote and explain
    'offer', 'feed_ticker', 'branches', 'map', 'video', 'portfolio', 'before_after', 'process', 'cta',
    'caseStudies', 'partners', 'awards', 'industries', 'save_showroom',
    'info_table', 'downloads', 'countdown', 'compare', 'journey', 'payment_plan',
  ]),
  pro: Object.freeze(['rooms', 'tours', 'rentals', 'classes', 'parcel_tracking', 'live_location_tracking', 'waiting_list', 'loyalty_card', 'memberships']),
});
// Types that moved up on 23 Dec 2026, with the level they had before. A website
// that already had one keeps it at that level: showrooms.kept_sections (migrate133).
const EARLIER_SECTION_TIERS = Object.freeze({
  offer: 'freemium', feed_ticker: 'freemium', catering: 'freemium', event_request: 'freemium',
  school_application: 'freemium', vehicles_for_sale: 'freemium', properties: 'freemium',
  animals: 'freemium', branches: 'freemium', parcel_tracking: 'freemium',
  rooms: 'premium', tours: 'premium', rentals: 'premium', classes: 'premium',
});
// Types owners can no longer add (decision "Reviews are platform-owned and
// mandatory"): owner-typed testimonials. Old saved sites may still contain
// them; they are skipped here and stripped on save, never a reason to refuse.
const RETIRED_SECTIONS = Object.freeze(new Set(['testimonials']));
const KNOWN_SECTIONS = new Set(Object.values(BUILDER_SECTION_TIERS).flat());
const PREMIUM_SECTIONS = new Set(BUILDER_SECTION_TIERS.premium);
const PRO_SECTIONS = new Set(BUILDER_SECTION_TIERS.pro);

// Types a website can use more than once (design options, DECISIONS 2026-12-30), from Premium. The others work with one
// set of data on the server (bookings, forms, stamps) or belong to the page once. Same list: frontend lib/sectionCopies.ts.
const REPEATABLE_SECTIONS = new Set([
  'free_text', 'items', 'services', 'gallery', 'pricing', 'team', 'faq', 'features', 'process', 'stats',
  'portfolio', 'before_after', 'video', 'cta', 'info_table', 'downloads', 'compare', 'journey', 'brands',
  'partners', 'caseStudies', 'awards', 'event_schedule',
]);
const MAX_OF_ONE_SECTION = 5;

function normalizeSections(value) {
  let parsed = value;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed); } catch { return null; }
  }
  if (!Array.isArray(parsed) || parsed.length === 0) return null;
  const sections = [];
  const seen = new Map();
  for (const value of parsed) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const key = value.type ?? value.key;
    if (typeof key === 'string' && RETIRED_SECTIONS.has(key)) continue;
    if (typeof key !== 'string' || !KNOWN_SECTIONS.has(key)) return null;
    const uses = (seen.get(key) ?? 0) + 1;
    if (uses > (REPEATABLE_SECTIONS.has(key) ? MAX_OF_ONE_SECTION : 1)) return null;
    seen.set(key, uses);
    sections.push(value);
  }
  return sections.length ? sections : null;
}

const RANK = { freemium: 0, normal: 0, premium: 1, pro: 2 };

/** The level a section type needs on this website; `kept` is showrooms.kept_sections. */
function sectionTier(key, kept) {
  if (Array.isArray(kept) && kept.includes(key) && EARLIER_SECTION_TIERS[key]) return EARLIER_SECTION_TIERS[key];
  return PRO_SECTIONS.has(key) ? 'pro' : PREMIUM_SECTIONS.has(key) ? 'premium' : 'freemium';
}

/** Whether a business on `tier` may use a section type on this website. */
function tierIncludesSection(tier, key, kept) {
  return (RANK[tier] ?? 0) >= RANK[sectionTier(key, kept)];
}

/** A photo behind a section (design options, DECISIONS 2026-12-25) comes with Premium; the named colours are on every level. */
const hasPhotoBackground = (section) => section?.bg === 'photo' && typeof section.bgPhoto === 'string' && section.bgPhoto !== '';

/** Slides (a row of cards that scrolls sideways) come with Premium; grid and list are on every level. */
const hasSlides = (section) => section?.look === 'slides';
const hasPremiumStyle = (section) => hasPhotoBackground(section) || hasSlides(section);

const typeOf = (section) => String(section?.type ?? section?.key);

// Several pages (design options, DECISIONS 2026-12-30) come with Pro. Same list: frontend lib/sitePages.ts.
const SITE_PAGES = ['shop', 'menu', 'services', 'work', 'about', 'contact'];
/** Whether a section is on a page of its own; the top is always on Home, and an unknown name counts as Home. */
const isOnOtherPage = (section) => SITE_PAGES.includes(section?.page) && !['hero', 'banner'].includes(typeOf(section));
/** Whether a website has more than one page. */
const hasPages = (value) => (normalizeSections(value) ?? []).some(isOnOtherPage);
/** Whether this section is a second or later use of its type. */
const isRepeat = (section, i, list) => list.findIndex((s) => typeOf(s) === typeOf(section)) < i;

/** 'normal' means it publishes on Free (lib/freeSite.ts). The Normal plan itself is not sold. */
function getRequiredBusinessTier(value, kept) {
  const sections = normalizeSections(value);
  if (!sections) return null;
  if (sections.some(isOnOtherPage)) return 'pro';
  const highest = sections.map((s) => sectionTier(String(s.type ?? s.key), kept)).reduce((a, b) => (RANK[b] > RANK[a] ? b : a));
  if (highest === 'freemium') return sections.some(hasPremiumStyle) || sections.some(isRepeat) ? 'premium' : 'normal';
  return highest;
}

/** Whether Free includes every section type here; false for sections that are not valid. */
function sectionsFitFree(value, kept) {
  const sections = normalizeSections(value);
  return !!sections && sections.every((s) => sectionTier(String(s.type ?? s.key), kept) === 'freemium');
}

/** The sections a level includes, in order; the others stay saved but are not shown to visitors. */
function sectionsForTier(value, tier, kept) {
  if (tier === 'pro') return value;
  let list = value;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { return value; } }
  if (!Array.isArray(list)) return value;
  // Below Premium the first of each type is shown; the repeats stay saved.
  const included = list.filter((section, i) => tierIncludesSection(tier, typeOf(section), kept) && (RANK[tier] >= RANK.premium || !isRepeat(section, i, list)));
  // Below Premium a section keeps its words and loses only the photo behind it or the slides; the choice stays saved.
  const styled = RANK[tier] >= RANK.premium || !included.some(hasPremiumStyle) ? included : included.map((section) => {
    if (!hasPremiumStyle(section)) return section;
    const rest = { ...section };
    if (hasPhotoBackground(section)) { delete rest.bg; delete rest.bgPhoto; }
    if (hasSlides(section)) delete rest.look;
    return rest;
  });
  // Below Pro everything is on one page again, in the same order; each section's page stays saved.
  const plain = !styled.some(isOnOtherPage) ? styled : styled.map((section) => {
    if (!isOnOtherPage(section)) return section;
    const rest = { ...section };
    delete rest.page;
    return rest;
  });
  if (plain === included && included.length === list.length) return value;
  return typeof value === 'string' ? JSON.stringify(plain) : plain;
}

module.exports = {
  REPEATABLE_SECTIONS, MAX_OF_ONE_SECTION, SITE_PAGES, hasPages,
  sectionsFitFree,
  hasPhotoBackground, sectionsForTier, sectionTier, tierIncludesSection, BUILDER_SECTION_TIERS, EARLIER_SECTION_TIERS,
  KNOWN_SECTIONS, RETIRED_SECTIONS, normalizeSections, getRequiredBusinessTier,
};
