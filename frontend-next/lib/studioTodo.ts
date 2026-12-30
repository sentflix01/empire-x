/**
 * What is left to do on a site in Studio, field by field (Step 13, part 3,
 * DECISIONS 2026-12-21): what stops publishing, then what is still empty.
 * Publish uses it to open the field it stopped on; the "% filled" list shows
 * all of it. The rules themselves stay where they were; this only says where.
 * The two rules that need every template's data are handed in by Studio, so this
 * file never loads the templates (test/showroom/sampleText.test.tsx guards that).
 */
import { getSectionType, type BuilderField } from '@/lib/builderSections';
import { checkField, fieldRule } from '@/lib/builderFieldRules';
import { baseKey } from '@/lib/sectionCopies';
import { readOpeningHours } from '@/lib/openingHours';
import { samplePhotosIn } from '@/lib/samplePhotos';

/** In the order Publish checks them. */
export const STOPPING_KINDS = ['name', 'contact', 'photo', 'example', 'hours', 'wrong'] as const;
export type StoppingKind = typeof STOPPING_KINDS[number];

export interface TodoPlace {
  section: string;
  field: string;
  /** Inside a list: which entry, and which of its fields (left out when the form has no field for it). */
  index?: number;
  sub?: string;
}
export interface StudioTodo extends TodoPlace { kind: StoppingKind | 'empty' }

type Data = Record<string, unknown>;

/** The id the form gives the field's control (components/showroom/BuilderForm.tsx). */
export function todoFieldId(p: TodoPlace): string {
  return p.index === undefined || !p.sub ? `builder-${p.section}-${p.field}` : `${p.field}-${p.index}-${p.sub}`;
}

/** Each field once, with the first section on the page that shows it. */
function pageFields(activeSections: string[]): Array<{ section: string; f: BuilderField }> {
  const seen = new Set<string>();
  return activeSections.flatMap((section) => (getSectionType(section)?.fields ?? [])
    .filter((f) => !seen.has(f.key) && Boolean(seen.add(f.key)))
    .map((f) => ({ section, f })));
}

const isEmpty = (v: unknown) => (Array.isArray(v) ? v.length === 0 : v === null || v === undefined || String(v).trim() === '');
/** Something to fill in: not a value set elsewhere (Style), nor a switch, where "off" is an answer. */
const canFill = (f: BuilderField) => f.type !== 'hidden' && f.type !== 'toggle' && f.type !== 'color';

export interface StopRules {
  /** True when a value, at any depth, still holds a template's example text. */
  isExample: (value: unknown) => boolean;
  /** Form keys still holding the sample contact details. */
  sampleContact: ReadonlyArray<string>;
  /** "section.field.item" paths the form hides (groupFieldKeys). */
  hiddenItemFields?: ReadonlySet<string>;
}

/** Every place on the page that stops publishing, in the order Publish checks them. */
export function publishStops(activeSections: string[], formData: Data, { isExample, sampleContact, hiddenItemFields }: StopRules): StudioTodo[] {
  const fields = pageFields(activeSections);
  const contact = new Set(sampleContact);
  const out: StudioTodo[] = [];
  /** The places in a field, or in each entry of a list, whose value `has` the problem. */
  const find = (kind: StoppingKind, has: (v: unknown) => boolean) => {
    for (const { section, f } of fields) {
      const value = formData[f.key];
      if (f.type !== 'repeater' || !Array.isArray(value)) { if (has(value)) out.push({ kind, section, field: f.key }); continue; }
      value.forEach((item, index) => {
        if (!item || typeof item !== 'object') { if (has(item)) out.push({ kind, section, field: f.key, index }); return; }
        const shown = new Set((f.itemFields ?? []).map((s) => s.key));
        for (const [sub, v] of Object.entries(item as Data)) {
          if (hiddenItemFields?.has(`${baseKey(section)}.${baseKey(f.key)}.${sub}`) || !has(v)) continue;
          out.push({ kind, section, field: f.key, index, sub: shown.has(sub) ? sub : undefined });
        }
      });
    }
  };
  for (const { section, f } of fields) if (section === 'hero' && f.key === 'title' && isEmpty(formData.title)) out.push({ kind: 'name', section, field: f.key });
  for (const { section, f } of fields) if (contact.has(f.key)) out.push({ kind: 'contact', section, field: f.key });
  find('photo', (v) => samplePhotosIn(v).length > 0);
  find('example', isExample);
  for (const { section, f } of fields) if (section === 'hours' && f.type === 'hours' && !readOpeningHours(formData[f.key])) out.push({ kind: 'hours', section, field: f.key });
  for (const { section, f } of fields) {
    if ((f.type === 'text' || f.type === 'textarea') && checkField(fieldRule(f.key, f.label), formData[f.key])) out.push({ kind: 'wrong', section, field: f.key });
  }
  return out;
}

/** Fields the owner can fill in and has not. */
export function emptyFields(activeSections: string[], formData: Data): StudioTodo[] {
  return pageFields(activeSections)
    .filter(({ f }) => canFill(f) && isEmpty(formData[f.key]))
    .map(({ section, f }) => ({ kind: 'empty' as const, section, field: f.key }));
}

/** Share of the fields an owner can fill in that are filled in (0–100). */
export function filledShare(activeSections: string[], formData: Data): number {
  const all = pageFields(activeSections).filter(({ f }) => canFill(f)).length;
  return all ? Math.round(((all - emptyFields(activeSections, formData).length) / all) * 100) : 0;
}
