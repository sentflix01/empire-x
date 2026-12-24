/**
 * Food & Beverage starter content (audit F-001, F-003, F-007, F-008,
 * note/2026-11-29-food-beverage-audit/REPORT.md). Builder A.
 *
 * Every one of the 30 types opens Studio on its own menu, products or
 * packages; a Starter that publishes on any paid plan; real builder sections
 * only; no shisha; alcohol listed plainly with an age note and no offers.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { FOOD_STARTER_TYPES, hasFoodStarter, isAlcoholType } from '@/lib/foodStarterContent';
import { DISH_TAGS } from '@/lib/dishTags';

const CAT = 'Food & Beverage';
const types = BUSINESS_TAXONOMY.find((c) => c.name === CAT)!.subcategories.flatMap((s) => s.types);
const tierOf = new Map(SECTION_TYPES.map((s) => [s.key, s.tier]));
const fieldKeys = new Set(SECTION_TYPES.flatMap((s) => s.fields.map((f) => f.key)));
const strip = (o: unknown, name: string) => JSON.stringify(o).split(name).join('{TYPE}');
const list = (d: Record<string, unknown>) => d.dishes ?? d.items ?? d.services;

describe('Food & Beverage starter content', () => {
  it('covers exactly the 30 taxonomy types, and "Shisha Lounge" is now "Lounge & Café"', () => {
    expect(types).toHaveLength(30);
    expect([...FOOD_STARTER_TYPES].sort()).toEqual([...types].sort());
    expect(types).toContain('Lounge & Café');
    expect(types).not.toContain('Shisha Lounge');
    // Older links with the old name open the renamed type.
    expect(hasFoodStarter('Shisha Lounge')).toBe(true);
    expect(hasFoodStarter('Something else')).toBe(false);
  });

  it('gives every type its own menu or products (no name-swapped copies)', () => {
    for (const id of ['starter', 'premium'] as const) {
      expect(new Set(types.map((t) => strip(list(getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!.formData as Record<string, unknown>), t))).size).toBe(30);
    }
  });

  it.each(types)('%s: Starter publishes on every paid plan; Premium uses no Pro sections; real fields only', (t) => {
    const [starter, premium] = getShowroomTemplateSamples(t, CAT);
    expect(starter.activeSections.length).toBeLessThanOrEqual(5);
    for (const key of starter.activeSections) expect(tierOf.get(key)).toBe('freemium');
    for (const key of premium.activeSections) { expect(tierOf.has(key)).toBe(true); expect(tierOf.get(key)).not.toBe('pro'); }
    for (const sample of [starter, premium]) expect(Object.keys(sample.formData).filter((k) => !fieldKeys.has(k) && k !== 'icon')).toEqual([]);
  });

  it('restaurants start on a menu in groups, with labels from the known list and orderable prices', () => {
    const [starter, premium] = getShowroomTemplateSamples('Ethiopian Restaurant', CAT);
    expect(starter.activeSections).toEqual(['hero', 'menu', 'gallery', 'hours', 'contact']);
    expect(premium.activeSections).toEqual(expect.arrayContaining(['booking', 'delivery', 'branches', 'gift_cards', 'event_request']));
    const dishes = (starter.formData as { dishes: Array<{ category: string; price: string; tags: string[] }> }).dishes;
    expect(new Set(dishes.map((d) => d.category)).size).toBeGreaterThan(1);
    for (const d of dishes) for (const tag of d.tags) expect(DISH_TAGS).toContain(tag);
    expect(dishes.some((d) => d.tags.includes('Fasting (vegan)'))).toBe(true);
    expect(dishes.every((d) => /^\d[\d,]* ETB$/.test(d.price))).toBe(true);
    expect(JSON.stringify(starter.formData)).not.toMatch(/Signature Plate|Family Combo|After-Sales|500\+/);
  });

  it('alcohol types label drinks 18+, carry the age note and never get an offer', () => {
    for (const t of ['Craft Brewery', 'Tej & Traditional', 'Beverage Distributor']) {
      expect(isAlcoholType(t)).toBe(true);
      for (const s of getShowroomTemplateSamples(t, CAT)) {
        expect(s.activeSections).not.toContain('offer');
        expect(JSON.stringify(s.formData)).toMatch(/18 and over/);
      }
    }
    const dishes = (getShowroomTemplateSamples('Tej & Traditional', CAT)[0].formData as { dishes: Array<{ name: string; tags: string[] }> }).dishes;
    expect(dishes.find((d) => d.name.startsWith('Tej'))!.tags).toContain('Alcohol 18+');
  });

  it('caterers get a catering request; food shops and suppliers sell products', () => {
    expect(getShowroomTemplateSamples('Catering Business', CAT)[0].higher).toContain('catering');
    expect(getShowroomTemplateSamples('Catering Business', CAT)[0].activeSections).toContain('quote_request');
    expect(getShowroomTemplateSamples('Butcher Shop', CAT)[0].activeSections).toContain('items');
    expect(getShowroomTemplateSamples('Coffee Export', CAT)[0].activeSections).toContain('items');
  });

  it('falls back to the older shared sample when the flag is off', () => {
    expect(getShowroomTemplateSamples('Coffee Shop', CAT, { foodStarter: false })[0].activeSections).toEqual(['hero', 'items', 'services', 'features', 'contact', 'social']);
  });

  describe('what the reference websites do (reference-sites review, Dec 2026)', () => {
    const sample = (type: string, i = 0) => getShowroomTemplateSamples(type, CAT)[i];
    const items = (type: string) => (sample(type).formData as { items: Array<Record<string, unknown>> }).items;
    it('meat and fish are sold by the kg with a cut to choose', () => {
      expect(items('Butcher Shop')[0]).toMatchObject({ unit: 'kg', optionsLabel: 'Cut' });
      expect(items('Fish Market')[0]).toMatchObject({ unit: 'kg', optionsLabel: 'Prepared as' });
    });
    it('honey and spices come in sizes; water can be ordered every week', () => {
      expect(items('Honey & Organic')[0].optionsLabel).toBe('Size');
      expect(items('Spice Shop')[0].optionsLabel).toBe('Size');
      expect(items('Bottled Water').some((i) => i.repeatable === true)).toBe(true);
    });
    it.each([
      ['Food Truck', 0, 'event_schedule'], ['Food Truck', 0, 'catering'], ['Street Food Aggregator', 0, 'quote_request'],
      ['Coffee Export', 0, 'quote_request'], ['Ice Supply', 0, 'quote_request'],
      ['Bakery & Pastry', 1, 'catering'], ['Craft Brewery', 1, 'event_schedule'], ['Tej & Traditional', 1, 'booking'],
      ['Meal Prep Service', 1, 'process'], ['Canteen Service', 1, 'quote_request'], ['Cooking Classes', 1, 'gift_cards'],
      ['Juice Bar', 1, 'gift_cards'], ['Snacks Brand', 1, 'branches'], ['Beverage Distributor', 1, 'brands'],
    ] as const)('%s (%s) has %s', (type, i, section) => {
      expect([...sample(type, i).activeSections, ...sample(type, i).higher]).toContain(section);
    });
    it('no offer next to alcohol, even with the new sections', () => {
      for (const t of ['Craft Brewery', 'Tej & Traditional', 'Beverage Distributor']) expect(sample(t, 1).activeSections).not.toContain('offer');
    });
  });
});
