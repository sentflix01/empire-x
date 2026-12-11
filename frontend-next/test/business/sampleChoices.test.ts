/**
 * Choices a visitor picks from in the 600 sample templates (eighth review,
 * 11 Dec 2026): item sizes and colours, and the services in a quote form,
 * are split on commas. A placeholder sentence or a comma inside one choice
 * used to show as nonsense choices ("Add your colours" / "separated by
 * commas"; "Fire extinguisher" / "6 kg").
 */
import { it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { itemChoiceLists } from '@/lib/itemChoices';

const ITEM_LISTS = ['items', 'services', 'menu', 'plans'];

it('every choice in every sample is a real choice', () => {
  const problems: string[] = [];
  for (const c of BUSINESS_TAXONOMY) for (const t of c.subcategories.flatMap((s) => s.types)) {
    for (const x of getShowroomTemplateSamples(t, c.name)) {
      const where = `${c.name} / ${t} / ${x.id}`;
      for (const key of ITEM_LISTS) {
        const list = x.formData[key];
        if (!Array.isArray(list)) continue;
        for (const item of list as Array<Record<string, unknown>>) {
          for (const { label, values } of itemChoiceLists(item)) {
            for (const v of values) {
              if (/^(add|for example|e\.g\.)\b|separated by/i.test(v)) problems.push(`${where}: ${String(item.name)} ${label} "${v}"`);
            }
          }
        }
      }
      const quote = String(x.formData.quoteServices ?? '');
      if (quote) {
        for (const v of quote.split(',').map((s) => s.trim()).filter(Boolean)) {
          // A piece starting in lower case, or a bare amount like "6 kg", is the tail of a choice split by a comma.
          if ((/^[a-z]/.test(v) && !/^e-/.test(v)) || /^\d+(\.\d+)?\s?(kg|g|l|ml|m|cm|mm|km|m²|ft|days?|hours?)$/i.test(v)) problems.push(`${where}: quote choice "${v}"`);
        }
      }
    }
  }
  expect(problems).toEqual([]);
});
