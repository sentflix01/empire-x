/**
 * The Studio section catalogue (lib/builderSections.ts) and its English in
 * locales/en.json (builder.sections) say the same thing, and the translated
 * catalogue keeps every key, type and option, so saved sites still load.
 */
import { describe, it, expect } from 'vitest';
import en from '@/locales/en.json';
import { SECTION_TYPES } from '@/lib/builderSections';
import { allSectionCopy, localizeSection, addItemLabel, singular } from '@/lib/sectionText';

function flatten(o: Record<string, unknown>, prefix: string): Record<string, string> {
  return Object.assign({}, ...Object.entries(o).map(([k, v]) =>
    v && typeof v === 'object' ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : { [`${prefix}${k}`]: String(v) }));
}

describe('section catalogue text', () => {
  it('en.json builder.sections matches the catalogue (run `npm run language:sections` after changing it)', () => {
    const inJson = flatten((en as { builder?: { sections?: Record<string, unknown> } }).builder?.sections ?? {}, 'builder.sections.');
    expect(inJson).toEqual(allSectionCopy());
  });

  it('a translated section keeps its keys, types and options, and uses the translation', () => {
    const t = (key: string, { defaultValue }: { defaultValue: string }) => (key.endsWith('.label') ? `AM:${defaultValue}` : defaultValue);
    for (const sec of SECTION_TYPES) {
      const out = localizeSection(sec, t);
      expect(out.key).toBe(sec.key);
      expect(out.tier).toBe(sec.tier);
      expect(out.label).toBe(`AM:${sec.label}`);
      expect(out.fields.map((f) => [f.key, f.type])).toEqual(sec.fields.map((f) => [f.key, f.type]));
      out.fields.forEach((f, i) => {
        const src = sec.fields[i];
        if (src.type === 'hidden') expect(f).toBe(src);
        else expect(f.label).toBe(`AM:${src.label}`);
        expect(f.itemFields?.map((s) => [s.key, s.type, s.options, s.group])).toEqual(src.itemFields?.map((s) => [s.key, s.type, s.options, s.group]));
      });
    }
  });

  it('the Add button reads as before in English', () => {
    expect(singular('Dishes')).toBe('Dish');
    const menu = SECTION_TYPES.flatMap((s) => s.fields.filter((f) => f.type === 'repeater').map((f) => [s.key, f] as const))[0];
    const t = (_key: string, { defaultValue }: { defaultValue: string }) => defaultValue;
    expect(addItemLabel(menu[0], menu[1], t)).toBe(`Add ${singular(menu[1].label).toLowerCase()}`);
  });
});
