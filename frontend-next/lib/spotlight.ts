/**
 * Business Spotlight: which of a business's own sections a visitor sees on
 * its card in the feeds and on the owner's profile.
 *
 * One rule for every account (real and demo, showroom or business profile):
 *   - Automatic (spotlight_mode null): the single highest-priority selling
 *     section that has content.
 *   - Off ('off'): nothing.
 *   - Chosen ('single' or 'carousel' with section types): those sections
 *     that draw at least one card, in the owner's order; more than one plays
 *     as tabs.
 *
 * A spotlight shows what the business sells (products, menu, services with
 * prices, packages, offers, events, its work) and never the hero, contact,
 * map, hours or other details the card already shows.
 */
import { spotlightSectionIds } from '@/lib/spotlightSections';
import { isCatalogueSection } from '@/components/showroom/SectionRenderer';
import { spotlightTiles } from '@/lib/spotlightTiles';

export type SpotlightSection = Record<string, any>;

/** Selling-point section types, highest priority first (owner decision, 24 Oct 2026). */
export const SPOTLIGHT_PRIORITY: readonly string[] = [
  'products', 'featured_products', 'inventory_catalog', // the real product catalogue
  'items',                                              // products typed into the site
  'menu',
  'services',
  'pricing',                                            // packages / plans
  'offer',
  'event_schedule',
  'gallery',
  'portfolio',
  'about', 'story',                                     // only with a picture
];

export const SPOTLIGHT_LABELS: Record<string, string> = {
  products: 'Products', featured_products: 'Featured', inventory_catalog: 'Catalogue',
  items: 'Items', menu: 'Menu', services: 'Services', pricing: 'Packages', offer: 'Offer',
  event_schedule: 'Events', gallery: 'Gallery', portfolio: 'Portfolio', about: 'About', story: 'Our story',
  team: 'Team', faq: 'FAQ', features: 'Why us', stats: 'Numbers',
  before_after: 'Before & After', job_openings: 'Hiring', delivery: 'Delivery',
  certifications: 'Certified', brands: 'Brands', caseStudies: 'Case studies',
  partners: 'Partners', awards: 'Awards', industries: 'Industries', process: 'Process',
  booking: 'Booking', video: 'Video',
  // Sections the templates use (owner, 15 Dec 2026).
  hours: 'Hours', payment_info: 'How to pay', branches: 'Branches', properties: 'Properties',
  vehicles_for_sale: 'Vehicles', animals: 'Animals', quote_request: 'Get a quote', catering: 'Catering',
  event_request: 'Events', parcel_tracking: 'Tracking', school_application: 'Apply', gift_cards: 'Gift cards',
  tours: 'Tours', classes: 'Classes', rentals: 'Rentals', rooms: 'Rooms',
};

/**
 * Section types a feed card already shows outside the Spotlight strip (the
 * cover and name from the top section, the contact bar, the address), so
 * they are never Spotlight tabs (owner, 15 Dec 2026: "don't repeat what the
 * card already shows").
 */
export const ON_CARD_TYPES: readonly string[] = ['hero', 'contact', 'social', 'map'];


/** The offer's last day ends at midnight after it ("Last day" is inclusive). */
function offerEnded(s: SpotlightSection, now: Date): boolean {
  if (!s.offerEnds) return false;
  const raw = String(s.offerEnds);
  const ends = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T23:59:59` : raw);
  return !Number.isNaN(ends.getTime()) && ends.getTime() < now.getTime();
}

function offerIsLive(s: SpotlightSection, now: Date): boolean {
  return Boolean(String(s.offerTitle ?? '').trim()) && !offerEnded(s, now);
}

/**
 * What a chosen section still needs before it can show as a Spotlight tab, in
 * the owner's words; null when it can show. The Studio panel shows this with a
 * "Fill it in" button (owner, 16 Nov 2026: a ticked section that stayed empty
 * looked like the tick did nothing).
 */
export function spotlightMissing(s: SpotlightSection | undefined, productCount: number, now = new Date()): string | null {
  const type = String(s?.type ?? '');
  if (!s) return 'This section is no longer on your page.';
  if (isCatalogueSection(type)) return productCount > 0 ? null : 'Add products to sell, and they show here.';
  if (type === 'offer') {
    if (!String(s.offerTitle ?? '').trim()) return 'Write the offer (for example "20% off this weekend").';
    if (offerEnded(s, now)) {
      const day = new Date(`${String(s.offerEnds).slice(0, 10)}T12:00:00`);
      const label = Number.isNaN(day.getTime()) ? String(s.offerEnds) : day.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
      return `This offer ended on ${label}. Set a new last day.`;
    }
    return null;
  }
  if (type === 'about' || type === 'story') return String(s.aboutDesc ?? s.content ?? '').trim() ? null : 'Write your story.';
  if (sectionHasContent(s, productCount, now)) return null;
  const hints: Record<string, string> = {
    features: 'Add at least one reason.',
    video: 'Paste a YouTube link.',
    gallery: 'Add at least one photo.',
    faq: 'Add at least one question.',
    stats: 'Add at least one number.',
    team: 'Add at least one person.',
    booking: 'Write what people can book.',
    hours: 'Add your days and times.',
    payment_info: 'Write a short note for buyers, for example the accounts you take.',
    branches: 'Add at least one branch.',
    properties: 'Add at least one property.',
    vehicles_for_sale: 'Add at least one vehicle.',
    animals: 'Add at least one animal.',
  };
  const intro: Record<string, string> = {
    quote_request: 'Write what people can ask a quote for.',
    catering: 'Write what you cater.',
    event_request: 'Write what events you host.',
    parcel_tracking: 'Write how to find the tracking number.',
    school_application: 'Write who can apply.',
    gift_cards: 'Write the gift cards you offer.',
    tours: 'Write about your tours.',
    classes: 'Write about your classes.',
    rentals: 'Write what you rent out.',
    rooms: 'Write what every room has.',
  };
  if (intro[type]) return intro[type];
  return hints[type] ?? 'Add at least one item.';
}

/**
 * True when the section has something worth showing: it draws at least one
 * card (lib/spotlightTiles.ts). One rule, so a section that "has content" can
 * never become a blank tab (owner, 15 Nov 2026: ticking back and forth made the
 * preview disappear; a numbers row with no number counted as content but drew
 * nothing, and the strip was replaced by the empty card).
 *   - Catalogue sections: the business's products.
 *   - Offers: only while the offer is running.
 *   - About / story in Automatic mode: only with a picture (chosen on purpose,
 *     words alone are enough — see chosenSlides).
 */
export function sectionHasContent(s: SpotlightSection, productCount: number, now = new Date()): boolean {
  const type = String(s?.type ?? '');
  if (isCatalogueSection(type)) return productCount > 0;
  if (type === 'offer') return offerIsLive(s, now) && spotlightTiles(s).length > 0;
  if (type === 'about' || type === 'story') return Boolean(s.aboutImage) && spotlightTiles(s).some((t) => Boolean(t.subtitle));
  if (!SPOTLIGHT_TILE_TYPES.includes(type)) return false;
  return spotlightTiles(s).length > 0;
}

export const isSpotlightType = (type: unknown) => SPOTLIGHT_PRIORITY.includes(String(type));

/**
 * Every section type the Spotlight strip can draw (lib/spotlightTiles.ts has a
 * card layout for each). An owner may choose any of these; Automatic mode
 * still only picks selling types (SPOTLIGHT_PRIORITY).
 */
export const SPOTLIGHT_TILE_TYPES: readonly string[] = [
  ...SPOTLIGHT_PRIORITY,
  'team', 'faq', 'features', 'stats', 'before_after', 'certifications', 'brands', 'caseStudies',
  'partners', 'awards', 'industries', 'process', 'delivery', 'job_openings', 'booking', 'video',
  // Every other section a template uses, except what the card already shows (ON_CARD_TYPES).
  'hours', 'payment_info', 'branches', 'properties', 'vehicles_for_sale', 'animals',
  'quote_request', 'catering', 'event_request', 'parcel_tracking', 'school_application',
  'gift_cards', 'tours', 'classes', 'rentals', 'rooms',
];
export const canSpotlight = (type: unknown) => SPOTLIGHT_TILE_TYPES.includes(String(type));
const rank = (type: unknown) => {
  const idx = SPOTLIGHT_PRIORITY.indexOf(String(type));
  return idx === -1 ? 999 : idx; // unknown types sort last
};

export interface ResolvedSpotlight {
  /** Sections to show, with their index in the full section list, best first. */
  slides: Array<{ section: SpotlightSection; index: number }>;
  carousel: boolean;
}

/**
 * Picks what to spotlight. `productCount` is how many active products the
 * business has (catalogue sections show those products).
 */
export function resolveSpotlight(
  sections: SpotlightSection[],
  mode: unknown,
  chosen: unknown,
  productCount: number,
  now = new Date(),
): ResolvedSpotlight {
  if (mode === 'off') return { slides: [], carousel: false };

  const allSections = Array.isArray(sections) ? sections : [];

  // ── Chosen mode: every section the owner chose, in the owner's order ──
  // (Studio audit 2026-11-14: chosen sections used to be limited to selling
  // types and re-sorted by priority, so ticked tabs went missing.) A chosen
  // section is skipped only while it has nothing to show, so a tab is never
  // blank; catalogue sections wait for products.
  const chosenTypes = spotlightSectionIds(chosen);
  if ((mode === 'single' || mode === 'carousel') && chosenTypes.length > 0) {
    const picked = chosenSlides(allSections, chosenTypes, productCount, now).shown;
    if (picked.length > 0) {
      const slides = mode === 'single' ? picked.slice(0, 1) : picked;
      return { slides, carousel: slides.length > 1 };
    }
    // All chosen sections are invalid or empty → fall through to automatic
  }

  // ── Automatic mode: single best section, no tabs (correct behaviour) ──
  // Priority-sorted; only SPOTLIGHT_PRIORITY types qualify for automatic.
  // Catalogue sections are excluded when productCount === 0 (products not yet
  // loaded or the business genuinely has none) so we fall to the next best.
  const candidates = allSections
    .map((section, index) => ({ section, index }))
    .filter(({ section }) => isSpotlightType(section?.type) && sectionHasContent(section, productCount, now))
    // One slide per type: the first section of that type on the site.
    .filter(({ section }, i, all) => all.findIndex((c) => c.section.type === section.type) === i)
    .sort((a, b) => rank(a.section.type) - rank(b.section.type));

  if (candidates.length === 0) return { slides: [], carousel: false };
  // Automatic: single best section only — no tabs
  return { slides: candidates.slice(0, 1), carousel: false };
}

/**
 * The chosen sections that will show (in the owner's order) and the ones that
 * cannot show yet because they have no content (for the Studio panel).
 */
export function chosenSlides(sections: SpotlightSection[], chosen: unknown, productCount: number, now = new Date()) {
  const all = Array.isArray(sections) ? sections : [];
  const shown: Array<{ section: SpotlightSection; index: number }> = [];
  const empty: string[] = [];
  const seen = new Set<string>();
  for (const type of spotlightSectionIds(chosen)) {
    if (seen.has(type) || !canSpotlight(type)) continue;
    seen.add(type);
    const index = all.findIndex((s) => String(s?.type) === type);
    if (index === -1) continue; // removed from the page
    const s = all[index];
    // Chosen on purpose: About may show with words only (Automatic wants a picture).
    const aboutText = (type === 'about' || type === 'story') && Boolean(String(s.aboutDesc ?? s.content ?? '').trim());
    if (sectionHasContent(s, productCount, now) || aboutText) shown.push({ section: s, index });
    else empty.push(type);
  }
  return { shown, empty };
}

/** Section types the owner can choose for their spotlight, in priority order (Studio panel). */
export function spotlightChoices(sections: SpotlightSection[]): string[] {
  const types = new Set((Array.isArray(sections) ? sections : []).map((s) => String(s?.type)));
  return SPOTLIGHT_PRIORITY.filter((t) => types.has(t));
}

export { isCatalogueSection };
