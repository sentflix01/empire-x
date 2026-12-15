/**
 * Plan prices read correctly: "/month" joins the price, words get a space.
 * The reference-sites round (note/2026-12-10-reference-sites-review) once wrote
 * bare periods ("month"), which showed as "450 ETBlesson".
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { periodSuffix, planBuyPayload } from '@/lib/sectionItemPurchase';
import { spotlightTiles } from '@/lib/spotlightTiles';

describe('plan periods', () => {
  it('joins "/x" directly and puts a space before words', () => {
    expect(periodSuffix('/month')).toBe('/month');
    expect(periodSuffix('per year')).toBe(' per year');
    expect(periodSuffix('month')).toBe(' month');
    expect(periodSuffix('  ')).toBe('');
    expect(periodSuffix(undefined)).toBe('');
  });

  it('shows the same text on the spotlight tile and in the request', () => {
    const plan = { name: 'Gold', price: '900 ETB', period: 'per visit', features: 'A' };
    expect(spotlightTiles({ type: 'pricing', plans: [plan] })[0].price).toBe('900 ETB per visit');
    expect(planBuyPayload(plan)?.listed_price).toBe('900 ETB per visit');
  });

  it('every starter plan period starts with "/", "for " or "per ", or is empty', () => {
    const bad: string[] = [];
    let checked = 0;
    for (const cat of BUSINESS_TAXONOMY) {
      for (const t of cat.subcategories.flatMap((s) => s.types)) {
        for (const sample of getShowroomTemplateSamples(t, cat.name)) {
          for (const p of (sample.formData.plans as Array<{ period?: string }> | undefined) ?? []) {
            checked += 1;
            const period = (p.period ?? '').trim();
            if (period && !/^(\/|for |per )/.test(period)) bad.push(`${cat.name} / ${t}: "${period}"`);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
    expect(bad).toEqual([]);
  });
});
