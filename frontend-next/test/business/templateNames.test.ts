import { describe, expect, it } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { canonicalTypeName, getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';

// Ninth review (11 Dec 2026): Studio and the wizard get the type from the page address
// ("bakery-pastry"), which loses case, "&" and accents. Each of the 300 types must come back.
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const all = BUSINESS_TAXONOMY.flatMap((c) => c.subcategories.flatMap((s) => s.types.map((type) => ({ category: c.name, type }))));

describe('type names from the page address', () => {
  it('lists 300 types', () => expect(all.length).toBe(300));

  it.each(all)('$type comes back from its address form', ({ category, type }) => {
    expect(canonicalTypeName(slug(type), category)).toBe(type);
    expect(canonicalTypeName(slug(type).replace(/-/g, ' '), category)).toBe(type);
  });

  it('an unknown name is kept as typed', () => expect(canonicalTypeName('my own idea', '')).toBe('my own idea'));

  it('the builder gets the photos and own text from the address form', () => {
    for (const name of ['coffee shop', 'bakery pastry', 'lounge caf']) {
      const [starter] = getShowroomTemplateSamples(name, 'Food & Beverage');
      expect(starter.formData.heroImage, name).toMatch(/nb-sample=1/);
    }
  });
});
