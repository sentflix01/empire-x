/**
 * Shared pieces of the translation workbooks (language/*.xlsx).
 * See language/README.md for the workflow.
 */
import fs from 'node:fs';
import path from 'node:path';

export const FRONTEND = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
export const REPO = path.resolve(FRONTEND, '..');
export const LANGUAGE_DIR = path.join(REPO, 'language');
export const LOCALES = path.join(FRONTEND, 'locales');

/** The languages that have a workbook. `code` is the i18next / locales/<code>.json code. */
export const LANGUAGES = [
  { code: 'am', file: 'amharic.xlsx', name: 'Amharic', native: 'አማርኛ' },
  { code: 'om', file: 'afaan-oromo.xlsx', name: 'Afaan Oromo', native: 'Afaan Oromoo' },
  { code: 'ti', file: 'tigrinya.xlsx', name: 'Tigrinya', native: 'ትግርኛ' },
];

/** Status values a translator sees in the Status column. Only APPROVED reaches the app. */
export const STATUS = {
  APPROVED: 'Approved',
  DRAFT: 'Draft - please check',
  CHANGED: 'English changed - please check',
  EMPTY: '',
};
export const STATUS_CHOICES = [STATUS.APPROVED, STATUS.DRAFT, STATUS.CHANGED];

export const SHEET = 'Translations';
/** Column order in the Translations sheet (1-based in ExcelJS). */
export const COL = { id: 1, area: 2, english: 3, translation: 4, status: 5, notes: 6, englishWhenDone: 7 };

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Flattens nested locale JSON into [key, value] pairs, in file order. */
export function flatten(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, String(v)]]);
}

export function setPath(obj, key, value) {
  const parts = key.split('.');
  let o = obj;
  for (const p of parts.slice(0, -1)) {
    if (!o[p] || typeof o[p] !== 'object') o[p] = {};
    o = o[p];
  }
  o[parts.at(-1)] = value;
}

/**
 * The translation with the same spaces at its start and end as the English.
 * Some texts are joined to others (" (done)", ", "), so those spaces matter,
 * and a translator cannot see them in a cell. Stray ones are removed.
 */
export function matchEdgeSpaces(english, translation) {
  const core = translation.trim();
  if (!core || !english.trim()) return core;
  return english.match(/^\s*/)[0] + core + english.match(/\s*$/)[0];
}

/** {{placeholders}} and <tags> a translation must keep exactly. */
export function protectedParts(text) {
  const vars = [...String(text).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => `{{${m[1]}}}`);
  const tags = [...String(text).matchAll(/<\/?([a-z][\w-]*)\s*\/?>/gi)].map((m) => m[0].replace(/\s+/g, ''));
  return [...vars, ...tags].sort();
}

/** Why a translation cannot be used, or null when it is fine. */
export function problem(english, translation) {
  const want = protectedParts(english);
  const got = protectedParts(translation);
  if (want.join('|') !== got.join('|')) {
    const missing = want.filter((p) => !got.includes(p));
    const extra = got.filter((p) => !want.includes(p));
    return [missing.length && `missing ${missing.join(' ')}`, extra.length && `unexpected ${extra.join(' ')}`].filter(Boolean).join('; ');
  }
  return null;
}

/** A short note for the translator: placeholders, tags and plural forms. */
export function noteFor(key, english) {
  const notes = [];
  if (key.endsWith('_one')) notes.push('Used when the count is exactly 1.');
  if (key.endsWith('_other')) notes.push('Used for every other count (0, 2, 3, …).');
  const vars = [...new Set([...english.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => `{{${m[1]}}}`))];
  if (vars.length) notes.push(`Keep ${vars.join(', ')} exactly; the app puts a value there.`);
  if (/<b>/.test(english)) notes.push('Keep <b> and </b> around the words that should be bold.');
  if (/<a>/.test(english)) notes.push('Keep <a> and </a> around the words that form the link.');
  return notes.join(' ');
}
