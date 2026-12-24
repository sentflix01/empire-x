/**
 * Construction & Trade starter content (audit F-001, F-004, F-006, F-010,
 * F-011, F-013, note/2026-12-10-construction-trade-audit/REPORT.md; owner
 * decisions 10 Dec 2026). Builder A.
 *
 * Every one of the 30 types opens Studio on its own work and prices; a Starter
 * that publishes on any paid plan; real builder sections only; builders start
 * with a project quote and a licence with a grade and "valid until";
 * developers with "Properties"; trades and emergency services can be called
 * from the hero; tile shops sell by the box; machines are hired by the day;
 * search data names the business kind.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { CATEGORY_DEFAULT_SECTIONS, SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { CONSTRUCTION_STARTER_TYPES, hasConstructionStarter } from '@/lib/constructionStarterContent';
import { categoryStarterSample } from '@/lib/starterContent';
import { SCHEMA_TYPE_FOR } from '@/lib/sharePreview';
import { riskyPhrases, topicsFor } from '@/lib/contentRules';
import { guideBySlug } from '@/lib/sellerGuide';

const CAT = 'Construction & Trade';
const types = BUSINESS_TAXONOMY.find((c) => c.name === CAT)!.subcategories.flatMap((s) => s.types);
const tierOf = new Map(SECTION_TYPES.map((s) => [s.key, s.tier]));
const fieldKeys = new Set(SECTION_TYPES.flatMap((s) => s.fields.flatMap((f) => [f.key])));
const strip = (o: unknown, name: string) => JSON.stringify(o).split(name).join('{TYPE}');
const sample = (t: string, id: 'starter' | 'premium') => getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!;
const texts = (v: unknown): string[] => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : [];

describe('Construction & Trade starter content', () => {
  it('covers exactly the 30 taxonomy types', () => {
    expect(types).toHaveLength(30);
    expect([...CONSTRUCTION_STARTER_TYPES].sort()).toEqual([...types].sort());
    expect(hasConstructionStarter('Something else')).toBe(false);
  });

  it('gives every type its own list and drops the generic sample (F-001)', () => {
    for (const id of ['starter', 'premium'] as const) {
      const lists = types.map((t) => strip([sample(t, id).formData.services, sample(t, id).formData.items], t));
      expect(new Set(lists).size).toBe(30);
    }
    for (const t of types) {
      const all = JSON.stringify(sample(t, 'premium').formData);
      expect(all, t).not.toMatch(/Starter Offer|500\+|Expert advice|Full construction|Business builds|Buy Now/);
    }
  });

  it.each(types)('%s: Starter publishes on every paid plan; Premium uses no Pro sections; real fields only; no risky wording', (t) => {
    const [starter, premium] = getShowroomTemplateSamples(t, CAT);
    expect(starter.activeSections.length).toBeLessThanOrEqual(5);
    for (const key of starter.activeSections) expect(tierOf.get(key), key).toBe('freemium');
    for (const key of premium.activeSections) { expect(tierOf.has(key), key).toBe(true); expect(tierOf.get(key)).not.toBe('pro'); }
    for (const s of [starter, premium]) {
      expect(Object.keys(s.formData).filter((k) => !fieldKeys.has(k) && k !== 'icon')).toEqual([]);
      expect(texts(s.formData).flatMap((x) => riskyPhrases(x))).toEqual([]);
    }
  });

  it('every price says what it is for or asks for a quote', () => {
    for (const t of types) {
      const lines = [...((sample(t, 'premium').formData.services ?? []) as Array<{ price: string }>), ...((sample(t, 'premium').formData.items ?? []) as Array<{ price: string }>)];
      for (const l of lines) expect(l.price, t).toMatch(/ETB|Get Quote|Free|Ask us/);
    }
  });

  it('trades and emergency services can be called from the hero (F-006)', () => {
    for (const t of ['Plumbing & Electrical', 'Glass & Aluminum', 'Waterproofing', 'Elevator Services', 'Generator Supply', 'Water & Sanitation', 'Fire Safety', 'Heavy Equipment']) {
      expect(sample(t, 'starter').formData.heroCall, t).toBe(true);
    }
    for (const t of ['Construction Company', 'Real Estate Developer', 'Architect & Interior', 'Tile & Flooring']) {
      expect(sample(t, 'starter').formData.heroCall, t).toBeUndefined();
    }
    expect(sample('Plumbing & Electrical', 'starter').formData.areas).toBeTruthy();
  });

  it('builders start with a project quote and a licence with a grade and valid until (F-002, F-004)', () => {
    for (const t of ['Construction Company', 'Roofing Contractor', 'Demolition']) {
      const s = sample(t, 'starter');
      expect(s.activeSections, t).toEqual(expect.arrayContaining(['quote_request', 'certifications']));
      const [cert] = s.formData.certs as Array<Record<string, string>>;
      expect(cert.grade, t).toBeTruthy();
      expect(cert.validUntil, t).toBeTruthy();
    }
    expect(sample('Construction Company', 'premium').activeSections).toContain('portfolio');
    const [project] = sample('Construction Company', 'premium').formData.portfolio as Array<Record<string, string>>;
    expect(project.location).toMatch(/not the exact address/);
  });

  it('each kind starts with what its customers need (F-003, F-005, F-007 to F-010)', () => {
    expect(sample('Real Estate Developer', 'starter').higher).toContain('properties');
    expect(JSON.stringify(sample('Real Estate Developer', 'premium').formData.faqs)).toMatch(/title/);
    for (const t of ['Solar Energy', 'Security Services', 'Cleaning Services']) expect(sample(t, 'starter').activeSections, t).toContain('quote_request');
    expect(sample('Heavy Equipment', 'premium').higher).toContain('rentals');
    const tiles = sample('Tile & Flooring', 'starter');
    expect(tiles.activeSections).toContain('items');
    const perM2 = (tiles.formData.items as Array<{ price: string; boxCoverage?: string }>).filter((i) => /per m²/.test(i.price));
    expect(perM2.length).toBeGreaterThan(0);
    expect(perM2.every((i) => Number(i.boxCoverage) > 0)).toBe(true);
    for (const t of ['Plumbing & Electrical', 'Cleaning Services', 'Architect & Interior']) expect(sample(t, 'premium').activeSections, t).toContain('booking');
  });

  it('solar never promises savings', () => {
    const all = texts(sample('Solar Energy', 'premium').formData).join(' ');
    expect(all).toMatch(/site visit/);
    expect(riskyPhrases('Never pay electricity bills again')).not.toEqual([]);
  });

  it('is behind its flag', () => {
    expect(categoryStarterSample('Construction Company', CAT, false, {}, { constructionStarter: false })).toBeNull();
    expect(categoryStarterSample('Construction Company', CAT, false, {})).not.toBeNull();
  });

  it('suggests the new sections when no starter applies (F-013)', () => {
    expect(CATEGORY_DEFAULT_SECTIONS[CAT]).toEqual(expect.arrayContaining(['quote_request', 'booking', 'properties', 'certifications']));
  });

  it('has search data for every type (F-011)', () => {
    for (const t of types) expect(SCHEMA_TYPE_FOR[t], t).toBeTruthy();
  });

  it.each([
    ['Construction Company', 'GeneralContractor'], ['Roofing Contractor', 'RoofingContractor'], ['Plumbing & Electrical', 'Plumber'],
    ['Real Estate Developer', 'RealEstateAgent'], ['Paint Shop', 'HardwareStore'], ['Landscaping', 'HomeAndConstructionBusiness'],
  ])('search data for %s is %s (F-011)', (type, schema) => {
    expect(SCHEMA_TYPE_FOR[type]).toBe(schema);
  });

  it('publishing asks about the Construction topic, with its guide page (F-012)', () => {
    expect(topicsFor({ main_category: CAT }, [])).toContain('construction');
    expect(topicsFor({}, [{ type: 'properties' }])).toEqual(expect.arrayContaining(['real_estate', 'payments']));
    expect(guideBySlug('construction')?.title).toBeTruthy();
  });

  describe('what the reference websites do (reference-sites review, Dec 2026)', () => {
    it.each([
      ['Plumbing & Electrical', 'branches'], ['Plumbing & Electrical', 'offer'], ['Cleaning Services', 'gift_cards'],
      ['Pool Construction', 'booking'], ['Prefab Buildings', 'pricing'], ['Building Inspection', 'pricing'],
      ['Event Equipment', 'rentals'], ['Generator Supply', 'rentals'], ['Waste Management', 'branches'], ['Paint Shop', 'branches'],
    ] as const)('%s premium has %s', (type, section) => {
      expect([...sample(type, 'premium').activeSections, ...sample(type, 'premium').higher]).toContain(section);
    });
    it('paint comes in sizes, each with its price, and colours; tiles can be tried with a sample', () => {
      const paint = sample('Paint Shop', 'starter').formData.items as Array<Record<string, unknown>>;
      // Size first: the price per size belongs to the first list (owner decision 11 Dec 2026).
      expect(paint[0]).toMatchObject({ optionsLabel: 'Size', options2Label: 'Colour', optionPrices: { '4 L': '1,100 ETB', '20 L': '4,800 ETB' } });
      expect((sample('Tile & Flooring', 'starter').formData.items as Array<{ name: string }>).some((i) => i.name === 'Tile sample')).toBe(true);
    });
  });
});
