#!/usr/bin/env node
/**
 * Builds the language picker's data from Unicode CLDR, and copies country
 * flags (DECISIONS 2026-11-26, "Language picker").
 *
 *   mkdir -p /tmp/langdata && cd /tmp/langdata && npm init -y >/dev/null &&
 *     npm install cldr-core@49.0.0 cldr-localenames-full@49.0.0 country-flag-icons@1.6.20
 *   node scripts/generate-language-data.mjs /tmp/langdata/node_modules
 *
 * Writes (both committed, so the app has no runtime dependency on these packages):
 *   lib/languages/data.json   countries, their languages, and language facts
 *   public/flags/{CC}.svg     one 3:2 SVG flag per country
 *
 * Licences: CLDR data is Unicode-3.0; country-flag-icons is MIT.
 *
 * Rules:
 * - A country lists the languages spoken by at least 1% of its people, or
 *   with official status there (CLDR territoryInfo); script variants
 *   (zh_Hant, sr_Latn…) count as their base language.
 * - Codes are CLDR's, so ISO 639-1 where one exists, else ISO 639-3 (sid).
 * - Native name: the language's own name in its own locale; English when
 *   CLDR has no locale for it.
 * - Short form: the code in capitals for languages written in Latin letters
 *   (OM, EN); otherwise the first two characters of the native name (አማ, ትግ;
 *   one when two run long, as Devanagari clusters do: हि), with a few overrides
 *   where that reads badly (Arabic would give "ال").
 * - "Spoken in many countries": official in at least 3 countries, most speakers first.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NM = process.argv[2];
if (!NM || !fs.existsSync(path.join(NM, 'cldr-core'))) {
  console.error('Usage: node scripts/generate-language-data.mjs <node_modules with cldr-core, cldr-localenames-full, country-flag-icons>');
  process.exit(1);
}
const read = (p) => JSON.parse(fs.readFileSync(path.join(NM, p), 'utf8'));

const territoryInfo = read('cldr-core/supplemental/territoryInfo.json').supplemental.territoryInfo;
const likely = read('cldr-core/supplemental/likelySubtags.json').supplemental.likelySubtags;
const namesDir = path.join(NM, 'cldr-localenames-full/main');
const locales = new Set(fs.readdirSync(namesDir));
const localeNames = (loc, kind) => {
  if (!locales.has(loc)) return null;
  return read(`cldr-localenames-full/main/${loc}/${kind}.json`).main[loc].localeDisplayNames[kind];
};
const enLanguages = localeNames('en', 'languages');
const enTerritories = localeNames('en', 'territories');
const flagsDir = path.join(NM, 'country-flag-icons/3x2');

/** Languages spoken across many countries: listed under "Spoken in many countries", not "Your area", unless official there. */
const LINGUA_FRANCA = new Set(['en', 'fr', 'ar', 'es', 'pt', 'ru', 'de', 'zh', 'sw', 'hi', 'it', 'tr', 'fa', 'ms']);
const SHORT_OVERRIDES = { ar: 'عر', fa: 'فا', ur: 'ار', he: 'עב', yi: 'יי', ps: 'پښ' };

const base = (code) => code.split('_')[0];
const scriptOf = (code) => (likely[code] || likely[base(code)] || '').split('-')[1] || 'Latn';
const regionOf = (code) => (likely[code] || '').split('-')[2] || '';
const segmenter = new Intl.Segmenter('und', { granularity: 'grapheme' });

const languages = {};
const countries = [];

for (const [cc, info] of Object.entries(territoryInfo)) {
  if (!/^[A-Z]{2}$/.test(cc) || !enTerritories[cc] || !fs.existsSync(path.join(flagsDir, `${cc}.svg`))) continue;
  const population = Number(info._population) || 0;
  const merged = {};
  for (const [code, lp] of Object.entries(info.languagePopulation || {})) {
    const c = base(code);
    if (!enLanguages[c] || c === 'und') continue;
    const pct = Number(lp._populationPercent) || 0;
    const official = /official/.test(lp._officialStatus || '');
    if (pct < 1 && !official) continue;
    const prev = merged[c] || { pct: 0, official: false };
    merged[c] = { pct: Math.max(prev.pct, pct), official: prev.official || official };
  }
  const langs = Object.entries(merged)
    .sort(([a, x], [b, y]) => Number(y.official) - Number(x.official) || y.pct - x.pct
      || Number(regionOf(b) === cc) - Number(regionOf(a) === cc) || a.localeCompare(b))
    .map(([code, v]) => {
      const L = (languages[code] ||= { countries: 0, speakers: 0, officialIn: 0 });
      L.countries += 1;
      L.speakers += Math.round((population * v.pct) / 100);
      if (v.official) L.officialIn += 1;
      return { code, pct: v.pct, official: v.official, local: !LINGUA_FRANCA.has(code) || v.official };
    });
  if (!langs.length) continue;
  const main = langs.find((l) => l.local) || langs[0];
  const nativeCountry = localeNames(main.code, 'territories')?.[cc] || null;
  countries.push({ code: cc, name: enTerritories[cc], native: nativeCountry && nativeCountry !== enTerritories[cc] ? nativeCountry : undefined, langs });
}

const langList = Object.entries(languages).map(([code, v]) => {
  const own = localeNames(code, 'languages')?.[code];
  const native = own || enLanguages[code];
  const latin = scriptOf(code) === 'Latn';
  const graphemes = [...segmenter.segment(native)].map((s) => s.segment);
  // Two characters, or one where two run long (Devanagari clusters: हिन्दी → हि).
  const twoChars = graphemes.slice(0, 2).join('');
  const short = SHORT_OVERRIDES[code] || (latin || !own ? code.toUpperCase() : (twoChars.length > 3 ? graphemes[0] : twoChars));
  const mainCountry = countries
    .filter((c) => c.langs.some((l) => l.code === code))
    .sort((a, b) => (territoryInfo[b.code]._population * (b.langs.find((l) => l.code === code).pct))
      - (territoryInfo[a.code]._population * (a.langs.find((l) => l.code === code).pct)))[0]?.code;
  return { code, name: enLanguages[code], native, short, countries: v.countries, officialIn: v.officialIn, speakers: v.speakers, mainCountry };
}).sort((a, b) => b.speakers - a.speakers || a.code.localeCompare(b.code));

// "Spoken in many countries": official in at least 3 countries, most speakers first.
const global = langList.filter((l) => l.officialIn >= 3).map((l) => l.code);

const data = {
  source: 'Unicode CLDR 49 (Unicode-3.0); flags: country-flag-icons 1.6.20 (MIT)',
  global,
  languages: Object.fromEntries(langList.map(({ code, ...rest }) => [code, rest])),
  countries: countries
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
    .map(({ langs, ...c }) => ({ ...c, langs: langs.map(({ code, local }) => (local ? code : `~${code}`)) })),
};

fs.mkdirSync(path.join(ROOT, 'lib/languages'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'lib/languages/data.json'), `${JSON.stringify(data)}\n`);
fs.mkdirSync(path.join(ROOT, 'public/flags'), { recursive: true });
for (const c of countries) fs.copyFileSync(path.join(flagsDir, `${c.code}.svg`), path.join(ROOT, 'public/flags', `${c.code}.svg`));
console.log(`languages: ${langList.length}, countries: ${countries.length}, global: ${global.slice(0, 12).join(' ')}…`);
