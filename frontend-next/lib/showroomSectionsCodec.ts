/**
 * Converts between a website's stored `showrooms.sections` JSON and the
 * builder's editing model: an ordered list of section keys plus one flat
 * map of field values. Showroom Studio and the profile's "Your website" panel
 * both use it, so a site edited in either place saves the same way.
 */
import { getSectionType } from '@/lib/builderSections';
import { baseKey, copyKey, copyNumber, keysFor } from '@/lib/sectionCopies';
import { STYLE_KEYS, styleKey } from '@/lib/sectionBackground';

export interface EditableSections {
  /** Section keys in display order, e.g. ["hero", "gallery", "gallery~2"] (lib/sectionCopies.ts). */
  keys: string[];
  /** Field values for every section, keyed by field key. */
  fields: Record<string, unknown>;
}

/** A stored section object as the public page renders it. */
export type StoredSection = Record<string, any>;

/**
 * The stored sections as a list of section objects, whatever was stored:
 * a JSON string, an array, null or bad JSON. `JSON.parse(null)` is null, so a
 * site saved without sections used to crash the public page on `.find`.
 */
export function sectionList(raw: unknown): StoredSection[] {
  let value = raw;
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value)
    ? value.filter((section): section is StoredSection => Boolean(section) && typeof section === 'object' && !Array.isArray(section))
    : [];
}

/** Reads `sections` as stored (a JSON string or an array). Unknown section types are skipped. */
export function parseShowroomSections(raw: unknown): EditableSections {
  let sections = raw;
  if (typeof sections === 'string') {
    try { sections = JSON.parse(sections); } catch { sections = undefined; }
  }
  const saved: unknown[] = Array.isArray(sections) ? sections : [];
  const known = saved.flatMap((section): Array<Record<string, unknown> & { type: string }> => {
    const data = typeof section === 'string' ? { type: section } : section;
    if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
    const type = (data as { type?: unknown }).type;
    return typeof type === 'string' && type === baseKey(type) && getSectionType(type) ? [{ ...data, type }] : [];
  });
  const keys = keysFor(known);
  // An unknown type's values are kept too, as before (an old draft).
  const others = saved.filter((section): section is Record<string, unknown> => Boolean(section) && typeof section === 'object' && !Array.isArray(section)
    && !getSectionType(String((section as { type?: unknown }).type)));
  const fields: Record<string, unknown> = Object.assign({}, ...others.map(({ type: _type, ...rest }) => rest),
    ...known.map(({ type: _type, copy: _copy, ...rest }, i) => Object.fromEntries(Object.entries(rest).map(([k, v]) => [
      // The background and the layout belong to their section, not to a field name of their own.
      (STYLE_KEYS as readonly string[]).includes(k) ? styleKey(keys[i], k as (typeof STYLE_KEYS)[number]) : copyKey(k, copyNumber(keys[i])), v,
    ]))));
  // Sites made from the premium sample before 15 Nov 2026 stored their numbers
  // as `value`; the form and the page read `number`.
  if (Array.isArray(fields.stats)) {
    fields.stats = fields.stats.map((row) => (row && typeof row === 'object' && !('number' in row) && 'value' in row)
      ? { ...(row as Record<string, unknown>), number: (row as Record<string, unknown>).value }
      : row);
  }
  return { keys, fields };
}

/** Builds the stored section objects: each section keeps only its own fields. */
export function serializeShowroomSections(keys: string[], fields: Record<string, unknown>): Array<Record<string, unknown>> {
  return keys.flatMap((key) => {
    const sec = getSectionType(key);
    if (!sec) return [];
    const n = copyNumber(key);
    const data: Record<string, unknown> = { type: baseKey(key), ...(n > 1 ? { copy: n } : {}) };
    sec.fields.forEach((f) => { if (fields[f.key] !== undefined) data[baseKey(f.key)] = fields[f.key]; });
    // "As designed" stores nothing, so an untouched section saves as before.
    STYLE_KEYS.forEach((k) => { const v = fields[styleKey(key, k)]; if (v) data[k] = v; });
    return [data];
  });
}
