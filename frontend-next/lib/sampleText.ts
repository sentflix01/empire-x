/**
 * Template example text ("Add who issued it", "Add a name", "Add the price").
 *
 * The starter templates write instructions where a real fact belongs, instead
 * of inventing one (DECISIONS, Health & Medical audit F-002). The 300-type build
 * run (note/2026-12-11-300-type-build-run) found these instructions went live
 * unchanged on 578 of 600 template sites, for example a team member called
 * "Add a name" or a class at "Add the price" that visitors could order.
 * Studio now marks them as example text and does not publish while one is left,
 * like the sample contact details and photos.
 *
 * Only Studio imports this file (it loads every template); public pages never do.
 */
import { copyLabel } from '@/lib/sectionCopies';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { SECTION_TYPES, getSectionType } from '@/lib/builderSections';
import { tx } from '@/lib/tx';
import { getShowroomTemplateSamples, type SampleOptions } from '@/lib/showroomTemplateSamples';

/** Every template instruction starts with "Add " (checked by test/showroom/sampleText.test.tsx). */
const INSTRUCTION = /^Add\s/;

/** Adds every instruction string found in `value` to `out`. */
export function collectSampleText(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (typeof value === 'string') { const v = value.trim(); if (INSTRUCTION.test(v)) out.add(v); }
  else if (Array.isArray(value)) value.forEach((v) => collectSampleText(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectSampleText(v, out));
  return out;
}

let everyTemplate: Set<string> | null = null;
/** The instructions in all 600 samples: what publishing checks, whatever template the site started from. */
export function allSampleText(): Set<string> {
  if (everyTemplate) return everyTemplate;
  const out = new Set<string>();
  // With a category's starter content switched off, Studio falls back to the generic samples: check both.
  const off: SampleOptions = { commerceStarter: false, healthStarter: false, beautyStarter: false, foodStarter: false, hospitalityStarter: false, professionalStarter: false, educationStarter: false, transportStarter: false, constructionStarter: false, agricultureStarter: false };
  for (const cat of BUSINESS_TAXONOMY) for (const sub of cat.subcategories) for (const type of sub.types) {
    for (const options of [{}, off]) for (const sample of getShowroomTemplateSamples(type, cat.name, options)) collectSampleText(sample.formData, out);
  }
  everyTemplate = out;
  return out;
}

export interface SampleTextHit { section: string; text: string }

/**
 * The list-item fields of fold-out groups ("Export lot details", "More selling options") that Studio hides
 * while their feature flag is off, as "section.field.item" paths: the owner cannot see or clear them,
 * and the public page hides them too.
 */
export function groupFieldKeys(groups: ReadonlyArray<string>): Set<string> {
  const out = new Set<string>();
  if (!groups.length) return out;
  for (const t of SECTION_TYPES) for (const f of t.fields) for (const sub of f.itemFields ?? []) {
    if (sub.group && groups.includes(sub.group)) out.add(`${t.key}.${f.key}.${sub.key}`);
  }
  return out;
}

/** A list field without the item keys the owner cannot see. */
function visible(section: string, field: string, value: unknown, hidden: ReadonlySet<string>): unknown {
  if (!hidden.size || !Array.isArray(value)) return value;
  return value.map((v) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).filter(([k]) => !hidden.has(`${section}.${field}.${k}`)))
    : v));
}

/** Published sections still holding template instructions, one hit per section (in page order). */
export function findSampleText(sections: ReadonlyArray<Record<string, unknown>>, known: ReadonlySet<string>, hiddenItemFields: ReadonlySet<string> = new Set()): SampleTextHit[] {
  const hits: SampleTextHit[] = [];
  for (const s of sections) {
    const type = String(s.type);
    const shown = Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'type' && k !== 'copy').map(([k, v]) => [k, visible(type, k, v, hiddenItemFields)]));
    const found = [...collectSampleText(shown)].find((t) => known.has(t));
    if (found) hits.push({ section: copyLabel(sectionLabel(type), s.copy), text: found });
  }
  return hits;
}

/** The section's name as the owner sees it in Studio. */
function sectionLabel(type: string): string {
  const label = getSectionType(type)?.label;
  return label ? tx(`builder.sections.${type}.label`, label) : type;
}

/** The publish message: where the example text is, with one example. */
export function sampleTextMessage(hits: SampleTextHit[]): string {
  const places = hits.slice(0, 4).map((h) => h.section).join(', ') + (hits.length > 4 ? ` ${tx('builder.publish.andMore', 'and {{count}} more', { count: hits.length - 4 })}` : '');
  return tx('builder.publish.sampleText', 'Fill in or delete the example text before publishing, for example “{{text}}” in {{places}}. Delete a row you don\'t need.', { text: hits[0].text, places });
}
