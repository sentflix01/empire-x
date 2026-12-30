/**
 * Translated text for the Studio section catalogue (lib/builderSections.ts).
 *
 * The catalogue stays in English: its keys are stored in published sites, the
 * backend parity test reads it, and the sample-text check compares against its
 * placeholders. What owners read (section names, purposes, field labels,
 * placeholders, hints, plan notes) is shown through keys under
 * `builder.sections.<section>` in locales/*.json, with the catalogue's English
 * as the fallback.
 *
 * locales/en.json holds the same English. After changing catalogue text, run
 * `npm run language:sections` (test/i18n/sectionText.test.ts fails until then).
 */
// Relative imports: scripts/language/sections.mjs loads this file outside Next.
import { baseKey } from './sectionCopies';
import { SECTION_TYPES, type BuilderField, type RepeaterItemField, type SectionType } from './builderSections';

type Translate = (key: string, options: { defaultValue: string }) => string;

/** "Dishes" → "dish", "Classes" → "class", "Services" → "service" for the "Add …" button. */
export function singular(label: string): string {
  if (/^people$/i.test(label)) return label[0] === 'P' ? 'Person' : 'person';
  if (/(ss|sh|ch|x)es$/i.test(label)) return label.slice(0, -2);
  if (/ies$/i.test(label)) return label.slice(0, -3) + 'y';
  return label.replace(/s$/, '');
}

const base = (section: string) => `builder.sections.${section}`;
const fieldBase = (section: string, field: string) => `${base(section)}.fields.${field}`;

/** Every piece of owner-facing English in one section, by translation key. Hidden fields are never shown, so they are left out. */
export function sectionCopy(sec: SectionType): Record<string, string> {
  const out: Record<string, string> = {};
  const put = (key: string, text: string | undefined) => { if (text) out[key] = text; };
  put(`${base(sec.key)}.label`, sec.label);
  put(`${base(sec.key)}.purpose`, sec.purpose);
  put(`${base(sec.key)}.tierLabel`, sec.tierLabel);
  sec.tierFeatures?.forEach((text, i) => put(`${base(sec.key)}.tierFeatures.${i}`, text));
  for (const f of sec.fields) {
    if (f.type === 'hidden') continue;
    const fb = fieldBase(sec.key, f.key);
    put(`${fb}.label`, f.label);
    put(`${fb}.placeholder`, f.placeholder);
    put(`${fb}.hint`, f.hint);
    if (f.type === 'repeater') put(`${fb}.add`, `Add ${singular(f.label).toLowerCase()}`);
    for (const sub of f.itemFields ?? []) {
      put(`${fb}.items.${sub.key}.label`, sub.label);
      put(`${fb}.items.${sub.key}.placeholder`, sub.placeholder);
    }
  }
  return out;
}

/** All catalogue English by key, for the generator and the guard test. */
export function allSectionCopy(): Record<string, string> {
  return Object.assign({}, ...SECTION_TYPES.map(sectionCopy));
}

/** A copy of the section with its text in the current language. Keys, types and options are unchanged. */
export function localizeSection(sec: SectionType, t: Translate): SectionType {
  const tr = (key: string, text: string | undefined) => (text ? t(key, { defaultValue: text }) : text);
  const b = base(sec.key);
  return {
    ...sec,
    label: tr(`${b}.label`, sec.label) as string,
    purpose: tr(`${b}.purpose`, sec.purpose),
    tierLabel: tr(`${b}.tierLabel`, sec.tierLabel),
    tierFeatures: sec.tierFeatures?.map((text, i) => tr(`${b}.tierFeatures.${i}`, text) as string),
    fields: sec.fields.map((f): BuilderField & { englishLabel?: string } => {
      if (f.type === 'hidden') return f;
      const fb = fieldBase(sec.key, f.key);
      return {
        ...f,
        label: tr(`${fb}.label`, f.label) as string,
        englishLabel: f.label,
        placeholder: tr(`${fb}.placeholder`, f.placeholder),
        hint: tr(`${fb}.hint`, f.hint),
        itemFields: f.itemFields?.map((sub): RepeaterItemField & { englishLabel?: string } => ({
          ...sub,
          label: tr(`${fb}.items.${sub.key}.label`, sub.label) as string,
          englishLabel: sub.label,
          placeholder: tr(`${fb}.items.${sub.key}.placeholder`, sub.placeholder),
        })),
      };
    }),
  };
}

/**
 * The English label of a field, for rules that read it (lib/builderFieldRules.ts
 * spots phone and link fields by their English label). A field that was not
 * translated is already English.
 */
export function ruleLabel(field: { label: string; englishLabel?: string }): string {
  return field.englishLabel ?? field.label;
}

/** The "Add …" button under a list field ("Add dish"), in the current language. */
export function addItemLabel(sectionKey: string, field: BuilderField, t: Translate): string {
  return t(`${fieldBase(baseKey(sectionKey), baseKey(field.key))}.add`, { defaultValue: `Add ${singular(field.label).toLowerCase()}` });
}
