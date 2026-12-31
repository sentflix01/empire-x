/**
 * Business type and category names in the visitor's language.
 *
 * The English name ("Dental Clinic") is what is saved with a business and what
 * the taxonomy, starter content and rules compare, so it never changes. These
 * helpers only decide what people read. The words are in locales/en.json under
 * businessType.main and businessType.type; test/business/businessTypeName.test.tsx
 * keeps them equal to lib/businessTaxonomy.ts.
 *
 * A type the owner typed ("Not listed?") is not ours to translate: anything
 * that is not exactly a listed name is returned as written.
 */
import type { TFunction } from 'i18next';

/** "Men's Salon" → "mens-salon": the last part of the translation key. */
export function typeNameSlug(name: string): string {
  return name.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function translated(t: TFunction, group: 'main' | 'type', name: string): string {
  const slug = typeNameSlug(name);
  if (!slug) return name;
  const key = `businessType.${group}.${slug}`;
  return t(key, { lng: 'en', defaultValue: '' }) === name ? t(key, { defaultValue: name }) : name;
}

export const typeName = (t: TFunction, name: string): string => translated(t, 'type', name);
export const mainCategoryName = (t: TFunction, name: string): string => translated(t, 'main', name);

// Amharic letters that sound the same and are typed interchangeably. Each row is
// [first letter of a series, first letter of the series it is folded into].
const SAME_SOUND: [number, number][] = [
  [0x1210, 0x1200], // ሐ → ሀ
  [0x1280, 0x1200], // ኀ → ሀ
  [0x1220, 0x1230], // ሠ → ሰ
  [0x12d0, 0x12a0], // ዐ → አ
  [0x1340, 0x1338], // ፀ → ጸ
];

/**
 * Lower case, with same-sounding Amharic letters made equal, for comparing what
 * someone typed with a name. The length never changes, so positions still match.
 */
export function foldForSearch(text: string): string {
  return text.toLowerCase().replace(/[\u1200-\u1347]/g, (ch) => {
    let code = ch.charCodeAt(0);
    for (const [from, to] of SAME_SOUND) if (code >= from && code < from + 7) { code = to + (code - from); break; }
    if (code === 0x1203) code = 0x1200; // ሃ → ሀ
    if (code === 0x12a3) code = 0x12a0; // ኣ → አ
    return String.fromCharCode(code);
  });
}
