/**
 * Language picker data and ranking (DECISIONS 2026-11-26, "Language picker").
 *
 * Data: lib/languages/data.json, generated from Unicode CLDR by
 * scripts/generate-language-data.mjs and loaded only when the picker opens.
 * Country codes in a country's `langs` list that start with "~" are widely
 * spoken foreign languages there (English in Ethiopia): they count for
 * "Spoken in many countries", not for "Your area".
 */

export interface LanguageInfo {
  /** English name, kept for search and screen readers. */
  name: string;
  /** The language's own name for itself (አማርኛ); English when CLDR has none. */
  native: string;
  /** Short form shown in rows and the top bar: አማ, OM, ትግ. */
  short: string;
  countries: number;
  officialIn: number;
  speakers: number;
  /** Country with the most speakers, for its flag. */
  mainCountry?: string;
}

export interface CountryInfo {
  code: string;
  name: string;
  /** Name in the country's main language when it differs (ኢትዮጵያ). */
  native?: string;
  /** Language codes, most spoken first; "~" marks a widely spoken foreign language. */
  langs: string[];
}

export interface LanguageData {
  source: string;
  /** Languages official in at least 3 countries, most speakers first. */
  global: string[];
  languages: Record<string, LanguageInfo>;
  countries: CountryInfo[];
}

/** One row in the picker: a language shown with a country's flag. */
export interface LanguageRow {
  lang: string;
  country: string;
}

let cache: Promise<LanguageData> | null = null;

/** Loads the data once, as its own chunk (about 65 KB). */
export function loadLanguageData(): Promise<LanguageData> {
  cache ||= import('./data.json').then((m) => (m.default ?? m) as unknown as LanguageData);
  return cache;
}

const plain = (code: string) => code.replace(/^~/, '');

export function countryByCode(data: LanguageData, code: string | null | undefined): CountryInfo | undefined {
  if (!code) return undefined;
  const cc = code.toUpperCase();
  return data.countries.find((c) => c.code === cc);
}

/** All languages of a country, most spoken first, each shown with that country's flag. */
export function countryLanguages(data: LanguageData, countryCode: string): LanguageRow[] {
  const country = countryByCode(data, countryCode);
  return (country?.langs ?? []).map((code) => ({ lang: plain(code), country: country!.code }));
}

/** The flag to show for a language: the viewer's country if spoken there, else its main country. */
export function flagFor(data: LanguageData, lang: string, viewerCountry?: string | null): string {
  const viewer = countryByCode(data, viewerCountry);
  if (viewer?.langs.some((c) => plain(c) === lang)) return viewer.code;
  return data.languages[lang]?.mainCountry ?? viewer?.code ?? 'UN';
}

export interface Suggestions {
  /** Main language of the viewer's country and two more spoken there (empty without a country). */
  yourArea: LanguageRow[];
  /** Widely spoken world languages, most useful for the viewer first. */
  global: LanguageRow[];
}

/**
 * What the picker shows first.
 * With a country: its main language + 2 more, then world languages spoken
 * there first. Without one: the top 6 world languages, reordered by the
 * viewer's own signals (previous choice, browser languages).
 */
export function suggestions(
  data: LanguageData,
  { country, preferred = [] }: { country?: string | null; preferred?: string[] },
): Suggestions {
  const home = countryByCode(data, country);
  const yourArea = home
    ? home.langs.filter((c) => !c.startsWith('~')).slice(0, 3).map((lang) => ({ lang, country: home.code }))
    : [];
  const taken = new Set(yourArea.map((r) => r.lang));
  const spokenHere = new Set((home?.langs ?? []).map(plain));
  const rank = (lang: string) => {
    const p = preferred.indexOf(lang);
    return (p >= 0 ? -100 + p : 0) + (spokenHere.has(lang) ? -50 : 0) + data.global.indexOf(lang);
  };
  const pool = data.global.filter((l) => !taken.has(l) && data.languages[l]);
  const global = [...pool]
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, home ? 8 : 6)
    .map((lang) => ({ lang, country: flagFor(data, lang, home?.code) }));
  return { yourArea, global };
}

/** Every language once, most speakers first, with the flag rule of flagFor. */
export function allLanguages(data: LanguageData, viewerCountry?: string | null): LanguageRow[] {
  return Object.keys(data.languages).map((lang) => ({ lang, country: flagFor(data, lang, viewerCountry) }));
}

const fold = (s: string) => s.toLocaleLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');

/** Text a language row is found by: codes, English and native names, and its country. */
export function languageSearchText(data: LanguageData, row: LanguageRow): string {
  const L = data.languages[row.lang];
  const c = countryByCode(data, row.country);
  return fold([row.lang, L?.short, L?.name, L?.native, row.country, c?.name, c?.native].filter(Boolean).join(' '));
}

export function countrySearchText(country: CountryInfo): string {
  return fold([country.code, country.name, country.native].filter(Boolean).join(' '));
}

export function matches(haystack: string, query: string): boolean {
  const q = fold(query.trim());
  return !q || q.split(/\s+/).every((w) => haystack.includes(w));
}

/** The country named in a free-text profile location ("Addis Ababa, Ethiopia"), if any. */
export function countryFromText(data: LanguageData, text: string | null | undefined): string | null {
  if (!text) return null;
  const t = fold(text);
  const hit = data.countries
    .filter((c) => [c.name, c.native].some((n) => n && new RegExp(`(^|[^\\p{L}])${fold(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'u').test(t)))
    .sort((a, b) => b.name.length - a.name.length)[0];
  return hit?.code ?? null;
}

/** The country in the browser's language tags (am-ET → ET), if one is known. */
export function countryFromBrowser(data: LanguageData, tags: readonly string[] | undefined): string | null {
  for (const tag of tags ?? []) {
    const region = tag.split('-').find((part, i) => i > 0 && /^[A-Za-z]{2}$/.test(part));
    if (region && countryByCode(data, region)) return region.toUpperCase();
  }
  return null;
}

/** Plain language codes from the browser's tags (am-ET → am), known to the data, in order. */
export function languagesFromBrowser(data: LanguageData, tags: readonly string[] | undefined): string[] {
  const out: string[] = [];
  for (const tag of tags ?? []) {
    const code = tag.split('-')[0].toLowerCase();
    if (data.languages[code] && !out.includes(code)) out.push(code);
  }
  return out;
}

/** Path of a country's flag (public/flags, copied by the generator). */
export const flagSrc = (country: string) => `/flags/${country.toUpperCase()}.svg`;
