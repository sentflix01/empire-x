/**
 * More than one page on a website (design options, step 4; DECISIONS
 * 2026-12-30). A section can be put on one of six named pages (`page`); without
 * one it is on Home. The names are ours, so they are translated for visitors
 * and their addresses (/showroom/<site>/menu) never change. The sections stay
 * one ordered list: without the pages it is the one-page website again. The
 * level (Pro) is enforced by backend/lib/builderSectionRequirements.js, which
 * has the same list of pages.
 */
import { baseKey } from './sectionCopies';

export const SITE_PAGES = ['shop', 'menu', 'services', 'work', 'about', 'contact'] as const;
export type SitePage = 'home' | (typeof SITE_PAGES)[number];

/** The top of the website is always on Home. */
const HOME_ONLY: ReadonlySet<string> = new Set(['hero', 'banner']);
export const hasPageChoice = (type: string): boolean => !HOME_ONLY.has(type);
export const isSitePage = (value: unknown): value is (typeof SITE_PAGES)[number] => (SITE_PAGES as readonly unknown[]).includes(value);

type Section = Record<string, unknown> | null | undefined;

export const pageOf = (section: Section): SitePage =>
  (section && hasPageChoice(String(section.type)) && isSitePage(section.page) ? section.page : 'home');

/** Home first, then the pages that have a section. One entry means a one-page website. */
export function sitePages(sections: readonly Section[]): SitePage[] {
  const used = new Set(sections.map(pageOf));
  return ['home', ...SITE_PAGES.filter((p) => used.has(p))];
}

/**
 * Where a link to a section goes: "#section-3" stays as it is when that
 * section is on the open page, else the address of its page comes first.
 */
export function sectionHref(target: string, sections: readonly Section[], current: SitePage, address: (page: SitePage) => string): string {
  const page = pageOfTarget(target, sections);
  return page === null || page === current ? target : `${address(page)}${target}`;
}

/** The page a "#section-3" or "#section-contact" link points to; null when it is on every page. */
export function pageOfTarget(target: string, sections: readonly Section[]): SitePage | null {
  const n = /^#section-(\d+)$/.exec(target);
  const section = n ? sections[Number(n[1])] : target === '#section-contact' ? sections.find((s) => s?.type === 'contact') : undefined;
  return section ? pageOf(section) : null;
}

// ── In Studio the page of a section is the flat field "<section>.page" ──

type Fields = Record<string, unknown> | null | undefined;
export const pageKey = (key: string) => `${key}.page`;
export const studioPage = (key: string, fields: Fields): SitePage => pageOf({ type: baseKey(key), page: fields?.[pageKey(key)] });
export const studioPages = (keys: readonly string[], fields: Fields): SitePage[] => sitePages(keys.map((key) => ({ type: baseKey(key), page: fields?.[pageKey(key)] })));
export const usesPages = (keys: readonly string[], fields: Fields): boolean => studioPages(keys, fields).length > 1;

/** The sections page by page, each page in its own order. The same array when it is in order already. */
export function inPageOrder(keys: string[], fields: Fields): string[] {
  if (!usesPages(keys, fields)) return keys;
  const rank = (key: string) => (SITE_PAGES as readonly string[]).indexOf(studioPage(key, fields));
  const next = keys.map((key, i) => ({ key, i })).sort((a, b) => rank(a.key) - rank(b.key) || a.i - b.i).map((x) => x.key);
  return next.every((key, i) => key === keys[i]) ? keys : next;
}

/** The nearest section above (-1) or below (1) on the same page, or null. */
export function neighbour(keys: readonly string[], fields: Fields, key: string, dir: number, isShown: (key: string) => boolean): string | null {
  const page = studioPage(key, fields);
  for (let i = keys.indexOf(key) + dir; i >= 0 && i < keys.length; i += dir) {
    if (isShown(keys[i]) && studioPage(keys[i], fields) === page) return keys[i];
  }
  return null;
}

/** The page of a section dropped at its place in `keys`: its own while a neighbour is on it, else the page it was dropped in. */
export function pageAfterDrop(keys: readonly string[], fields: Fields, key: string): SitePage {
  const own = studioPage(key, fields);
  if (!hasPageChoice(baseKey(key))) return own;
  const i = keys.indexOf(key);
  const around = [keys[i - 1], keys[i + 1]].filter(Boolean).map((k) => studioPage(k, fields));
  return !around.length || around.includes(own) ? own : around[0];
}

const SUGGESTED: Record<(typeof SITE_PAGES)[number], readonly string[]> = {
  shop: ['items', 'inventory_catalog', 'gift_cards', 'animals', 'vehicles_for_sale', 'properties', 'brands', 'compare', 'payment_plan'],
  menu: ['menu', 'catering'],
  services: ['services', 'pricing', 'booking', 'quote_request', 'process', 'rooms', 'rentals', 'tours', 'classes', 'event_request', 'event_schedule', 'school_application'],
  work: ['portfolio', 'gallery', 'before_after', 'caseStudies'],
  about: ['about', 'team', 'journey', 'awards', 'certifications', 'partners', 'stats'],
  contact: ['contact', 'hours', 'map', 'branches', 'social'],
};

/** "Split into pages": the page each section fits best. Sections without one stay on Home. */
export function splitFields(keys: readonly string[]): Record<string, string> {
  return Object.fromEntries(keys.map((key) => [pageKey(key), SITE_PAGES.find((p) => SUGGESTED[p].includes(baseKey(key))) ?? '']));
}
/** "Back to one page". */
export const onePageFields = (keys: readonly string[]): Record<string, string> => Object.fromEntries(keys.map((key) => [pageKey(key), '']));
