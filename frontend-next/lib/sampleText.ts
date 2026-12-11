/**
 * Template fill-in text ("Add who issued it", "Add a name", "Add the price").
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
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { getSectionType } from '@/lib/builderSections';
import { getShowroomTemplateSamples, type SampleOptions } from '@/lib/showroomTemplateSamples';

/** Every template instruction starts with "Add " (checked by test/business/sampleText.test.ts). */
const INSTRUCTION = /^Add\s/;

/** Adds every instruction string found in `value` to `out`. */
export function collectSampleText(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (typeof value === 'string') { const v = value.trim(); if (INSTRUCTION.test(v)) out.add(v); }
  else if (Array.isArray(value)) value.forEach((v) => collectSampleText(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectSampleText(v, out));
  return out;
}

/** The instructions in one type's Starter and Premium samples (inline marks in the Studio form). */
export function sampleTextFor(templateName: string, category: string, options: SampleOptions = {}): Set<string> {
  const out = new Set<string>();
  if (!templateName) return out;
  for (const sample of getShowroomTemplateSamples(templateName, category, options)) collectSampleText(sample.formData, out);
  return out;
}

let everyTemplate: Set<string> | null = null;
/** The instructions in all 600 samples: what publishing checks, whatever template the site started from. */
export function allSampleText(): Set<string> {
  if (everyTemplate) return everyTemplate;
  const out = new Set<string>();
  for (const cat of BUSINESS_TAXONOMY) for (const sub of cat.subcategories) for (const type of sub.types) {
    for (const sample of getShowroomTemplateSamples(type, cat.name)) collectSampleText(sample.formData, out);
  }
  everyTemplate = out;
  return out;
}

export interface SampleTextHit { section: string; text: string }

/** Published sections still holding template instructions, one hit per section (in page order). */
export function findSampleText(sections: ReadonlyArray<Record<string, unknown>>, known: ReadonlySet<string>): SampleTextHit[] {
  const hits: SampleTextHit[] = [];
  for (const s of sections) {
    const found = [...collectSampleText(Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'type')))].find((t) => known.has(t));
    if (found) hits.push({ section: getSectionType(String(s.type))?.label ?? String(s.type), text: found });
  }
  return hits;
}

/** The publish message: where the example text is, with one example. */
export function sampleTextMessage(hits: SampleTextHit[]): string {
  const places = hits.slice(0, 4).map((h) => h.section).join(', ') + (hits.length > 4 ? ` and ${hits.length - 4} more` : '');
  return `Fill in or delete the example text before publishing, for example “${hits[0].text}” in ${places}. Delete a row you don't need.`;
}
