/**
 * Business & Commerce starter content (audit F-001, F-002,
 * note/2026-11-27-business-commerce-audit/REPORT.md).
 *
 * Every one of the 30 types opens Studio on its own sample items, a Starter
 * that publishes on any paid plan, real builder sections only, and no claims
 * made on the owner's behalf. With the flag off, the older sample comes back.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { COMMERCE_STARTER_TYPES, hasCommerceStarter } from '@/lib/commerceStarterContent';

const CAT = 'Business & Commerce';
const types = BUSINESS_TAXONOMY.find((c) => c.name === CAT)!.subcategories.flatMap((s) => s.types);
const tierOf = new Map(SECTION_TYPES.map((s) => [s.key, s.tier]));
const fieldKeys = new Set(SECTION_TYPES.flatMap((s) => s.fields.map((f) => f.key)));
const strip = (o: unknown, name: string) => JSON.stringify(o).split(name).join('{TYPE}');

describe('Business & Commerce starter content', () => {
  it('covers exactly the 30 taxonomy types', () => {
    expect(types).toHaveLength(30);
    expect([...COMMERCE_STARTER_TYPES].sort()).toEqual([...types].sort());
    for (const t of types) expect(hasCommerceStarter(t)).toBe(true);
    expect(hasCommerceStarter('My own kind of shop')).toBe(false);
  });

  it('gives every type its own sample items (no name-swapped copies)', () => {
    for (const id of ['starter', 'premium'] as const) {
      const contents = new Set(types.map((t) => {
        const s = getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!;
        return strip((s.formData as { items: unknown }).items, t);
      }));
      expect(contents.size).toBe(30);
    }
  });

  it.each(types)('%s: Starter publishes on every paid plan; Premium uses no Pro sections', (t) => {
    const [starter, premium] = getShowroomTemplateSamples(t, CAT);
    expect(starter.activeSections.length).toBeLessThanOrEqual(5);
    for (const key of starter.activeSections) expect(tierOf.get(key)).toBe('freemium');
    for (const key of premium.activeSections) {
      expect(tierOf.has(key)).toBe(true);
      expect(tierOf.get(key)).not.toBe('pro');
    }
    expect(new Set(premium.activeSections).size).toBe(premium.activeSections.length);
  });

  it.each(types)('%s: sample data only uses builder field keys', (t) => {
    for (const sample of getShowroomTemplateSamples(t, CAT)) {
      const unknown = Object.keys(sample.formData).filter((k) => !fieldKeys.has(k) && !['icon'].includes(k));
      // Contact placeholders and colours come from the shared base and are real fields.
      expect(unknown).toEqual([]);
    }
  });

  it('drops the invented numbers and promises of the shared sample', () => {
    const data = getShowroomTemplateSamples('Supermarket & Grocery', CAT)[1].formData as Record<string, unknown>;
    expect(data.stats).toBeUndefined();
    expect(data.plans).toBeUndefined();
    expect(JSON.stringify(data)).not.toMatch(/500\+|24h|Fast local delivery/);
  });

  it('sells real estate by enquiry, never by a Buy price', () => {
    const items = (getShowroomTemplateSamples('Real Estate Agency', CAT)[0].formData as { items: Array<{ price: string }> }).items;
    expect(items.every((i) => i.price === 'Get Quote')).toBe(true);
  });

  it('falls back to the older shared sample when the flag is off', () => {
    const [starter] = getShowroomTemplateSamples('Pharmacy & Drugstore', CAT, { commerceStarter: false });
    expect((starter.formData as { items: Array<{ name: string }> }).items[0].name).toBe('Pharmacy & Drugstore Standard');
    expect(starter.activeSections).toEqual(['hero', 'items', 'services', 'features', 'contact', 'social']);
  });

  it('leaves other categories unchanged', () => {
    const [starter] = getShowroomTemplateSamples('Construction Company', 'Construction & Trade');
    expect(starter.activeSections).toEqual(['hero', 'items', 'services', 'features', 'contact', 'social']);
  });
});
