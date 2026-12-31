/**
 * Businesses are saved with English type and category names ("Coffee Shop").
 * This turns an Amharic search ("ቡና ቤት") into the English names it means.
 */
import { AMHARIC_MAIN_CATEGORIES, AMHARIC_TYPES } from './businessNamesAmharic';

/**
 * Letters that sound the same are typed interchangeably (ሐ/ኀ for ሀ, ሠ for ሰ, ዐ for አ, ፀ for ጸ),
 * so each group counts as one letter. Same rule as normalizeSearch in frontend-next/lib/businessTaxonomy.ts.
 */
const SAME_SOUND: ReadonlyArray<readonly [from: number, to: number]> = [[0x1210, 0x1200], [0x1280, 0x1200], [0x1220, 0x1230], [0x12d0, 0x12a0], [0x1340, 0x1338]];

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\u1200-\u135a ]+/g, ' ').replace(/[\u1200-\u1357]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const group = SAME_SOUND.find(([from]) => code >= from && code < from + 7);
    const folded = group ? code - group[0] + group[1] : code;
    // ሃ and ኣ are read like ሀ and አ.
    return folded === 0x1203 ? '\u1200' : folded === 0x12a3 ? '\u12a0' : String.fromCharCode(folded);
  }).replace(/\s+/g, ' ').trim();
}

const prepared = (names: ReadonlyArray<readonly [string, string]>) => names.map(([english, amharic]) => ({ english, text: normalize(amharic) }));
const TYPES = prepared(AMHARIC_TYPES);
const CATEGORIES = prepared(AMHARIC_MAIN_CATEGORIES);

export interface BusinessNameMatch { types: string[]; categories: string[] }

/** English names whose Amharic name holds every word of the search. Empty for a search without Amharic letters. */
export function amharicBusinessMatches(search: string): BusinessNameMatch {
  const words = /[\u1200-\u135a]/.test(search) ? normalize(search).split(' ').filter(Boolean) : [];
  // One letter, or only the joining word እና ("and"), would match nearly every name.
  const useful = words.filter((w) => w !== 'እና');
  if (useful.join('').length < 2) return { types: [], categories: [] };
  const matching = (list: typeof TYPES) => list.filter(({ text }) => useful.every((w) => text.includes(w))).map(({ english }) => english);
  return { types: matching(TYPES), categories: matching(CATEGORIES) };
}
