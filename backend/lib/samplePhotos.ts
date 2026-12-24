/**
 * Sample photos in templates (owner decision, 10 Dec 2026): each of the 300
 * templates shows real example photos (cover, products, rooms, work), so the
 * template looks like a real business of its type. They are examples only:
 * a site cannot be published while one is still in place, so visitors never
 * see a stock photo presented as the business's own (showroom audit
 * 2026-11-14, finding 8).
 *
 * A sample photo is recognised by the `nb-sample=1` marker in its address.
 * Frontend copy: frontend-next/lib/samplePhotos.ts.
 */

export const SAMPLE_PHOTO_MARKER = 'nb-sample=1';

/** True for an address that is one of the templates' sample photos. */
export function isSamplePhoto(value: unknown): boolean {
  // The marker as its own address parameter, in any case: "nb-sample=10" or "xnb-sample=1" is not it (ninth review).
  return typeof value === 'string' && /^https:\/\//.test(value) && /[?&]nb-sample=1(?=$|[&#])/i.test(value);
}

/** The section names owners see in Studio (frontend-next/lib/builderSections.ts); a frontend test keeps them equal. */
const SECTION_NAMES: Record<string, string> = {
  hero: 'Top of your page',
  about: 'About us',
  items: 'Things you sell',
  gallery: 'Photos',
  services: 'Services',
  contact: 'Contact',
  social: 'Social links',
  pricing: 'Price list',
  team: 'Our team',
  faq: 'Questions & answers',
  features: 'Why choose us',
  stats: 'Our numbers',
  portfolio: 'Our work',
  before_after: 'Before & after',
  job_openings: "We're hiring",
  newsletter: 'Email sign-up',
  video: 'Video',
  branches: 'Our branches',
  map: 'Map',
  cta: 'Big button',
  process: 'Steps',
  booking: 'Book or request',
  catering: 'Catering request',
  gift_cards: 'Gift cards & packages',
  rooms: 'Rooms & booking',
  tours: 'Tours & departures',
  rentals: 'Rentals by day',
  event_request: 'Check a date',
  vehicles_for_sale: 'Vehicles for sale',
  animals: 'Animals for sale',
  properties: 'Properties',
  parcel_tracking: 'Track a delivery',
  quote_request: 'Request a quote',
  classes: 'Classes & courses',
  school_application: 'Apply for a place',
  caseStudies: 'Success stories',
  partners: 'Partners & clients',
  awards: 'Awards & certificates',
  industries: 'Who we serve',
  delivery: 'Delivery options',
  certifications: 'Licences & certificates',
  brands: 'Brands we carry',
  event_schedule: 'Events & schedule',
  menu: 'Menu',
  offer: "Today's offer",
  hours: 'Opening hours',
  free_text: 'Text & photo',
  good_to_know: 'Good to know',
  latest_news: 'Latest news',
  info_table: 'Table or size guide',
  downloads: 'Downloads',
  countdown: 'Countdown',
  compare: 'Compare',
  journey: 'Our journey',
  payment_plan: 'Payment plan',
  waiting_list: 'Waiting list',
  loyalty_card: 'Loyalty card',
  memberships: 'Memberships',
  payment_info: 'How to pay me',
  inventory_catalog: 'Product catalogue',
  live_location_tracking: 'Live location',
  save_showroom: 'Save button',
  feed_ticker: 'Feed announcement bar',
};

/**
 * The site's share picture and logo (ninth review, 11 Dec 2026): Studio takes the share picture from About or
 * the gallery, so a sample there must not stay the picture shown when the site is shared.
 */
export function findSampleSiteImages(images: { cover_image?: unknown; logo_url?: unknown }): string[] {
  return [
    ...(isSamplePhoto(images.cover_image) ? ['Share picture (from the top photo, About or the gallery)'] : []),
    ...(isSamplePhoto(images.logo_url) ? ['Logo'] : []),
  ];
}

/**
 * Where sample photos are still in place, in words for the owner: "Top of
 * your page", "Products: Linen shirt". Empty means the site can be published.
 */
export function findSamplePhotos(sections: unknown): string[] {
  let list: unknown = sections;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { return []; } }
  if (!Array.isArray(list)) return [];
  const found = new Set<string>();
  const visit = (node: unknown, where: string, depth: number): void => {
    if (depth > 6 || node === null || node === undefined) return;
    if (isSamplePhoto(node)) { found.add(where); return; }
    if (Array.isArray(node)) { node.forEach((child) => visit(child, where, depth + 1)); return; }
    if (typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name : typeof obj.title === 'string' && depth > 0 ? obj.title : '';
    const here = depth > 0 && name.trim() ? `${where}: ${name.trim().slice(0, 60)}` : where;
    Object.values(obj).forEach((child) => visit(child, here, depth + 1));
  };
  list.forEach((section) => {
    if (!section || typeof section !== 'object') return;
    const type = String((section as Record<string, unknown>).type ?? '');
    visit(section, SECTION_NAMES[type] ?? (type.replace(/_/g, ' ') || 'A section'), 0);
  });
  return [...found];
}
