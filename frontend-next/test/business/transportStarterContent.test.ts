/**
 * Transport & Logistics starter content (audit F-001, F-007, F-008, F-010,
 * note/2026-12-09-transport-logistics-audit/REPORT.md; owner decisions
 * 10 Dec 2026). Builder A.
 *
 * Every one of the 30 types opens Studio on its own rides, deliveries, cars
 * or repairs; a Starter that publishes on any paid plan; real builder
 * sections only; rides and roadside help can be called from the hero;
 * couriers start with a quote and tracking; car importers with "Vehicles for
 * sale"; tyre shops list tyres by size; licensed types start with a number to
 * fill in; search data names the business kind.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { CATEGORY_DEFAULT_SECTIONS, SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { TRANSPORT_STARTER_TYPES, hasTransportStarter } from '@/lib/transportStarterContent';
import { categoryStarterSample } from '@/lib/starterContent';
import { SCHEMA_TYPE_FOR } from '@/lib/sharePreview';
import { riskyPhrases, topicsFor } from '@/lib/contentRules';
import { guideBySlug } from '@/lib/sellerGuide';
import { tyreSize } from '@/lib/transport';

const CAT = 'Transport & Logistics';
const types = BUSINESS_TAXONOMY.find((c) => c.name === CAT)!.subcategories.flatMap((s) => s.types);
const tierOf = new Map(SECTION_TYPES.map((s) => [s.key, s.tier]));
const fieldKeys = new Set(SECTION_TYPES.flatMap((s) => s.fields.flatMap((f) => [f.key])));
const strip = (o: unknown, name: string) => JSON.stringify(o).split(name).join('{TYPE}');
const sample = (t: string, id: 'starter' | 'premium') => getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!;
const texts = (v: unknown): string[] => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : [];

describe('Transport & Logistics starter content', () => {
  it('covers exactly the 30 taxonomy types', () => {
    expect(types).toHaveLength(30);
    expect([...TRANSPORT_STARTER_TYPES].sort()).toEqual([...types].sort());
    expect(hasTransportStarter('Something else')).toBe(false);
  });

  it('gives every type its own list (no name-swapped copies) and drops the generic delivery sample (F-001)', () => {
    for (const id of ['starter', 'premium'] as const) {
      const lists = types.map((t) => strip([sample(t, id).formData.services, sample(t, id).formData.items], t));
      expect(new Set(lists).size).toBe(30);
    }
    for (const t of types) expect(JSON.stringify(sample(t, 'premium').formData)).not.toMatch(/Request Delivery|Standard Service|Express Service|Business Contract|Buy Now/);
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
      for (const l of lines) expect(l.price, t).toMatch(/ETB|Get Quote|Free|Ask us|Please call/);
    }
  });

  it('rides and roadside help can be called from the hero (F-007)', () => {
    for (const t of ['Taxi Service', 'Bajaj Service', 'Airport Shuttle', 'Roadside Help', 'Moving Service', 'Car Rental']) {
      expect(sample(t, 'starter').formData.heroCall, t).toBe(true);
    }
    expect(sample('Tire Shop', 'starter').formData.heroCall).toBeUndefined();
  });

  it('each kind starts with what its customers need', () => {
    for (const t of ['Courier Service', 'Air Cargo', 'Refrigerated Transport']) {
      expect(sample(t, 'starter').activeSections, t).toContain('quote_request');
      expect(sample(t, 'starter').higher, t).toEqual(['parcel_tracking']);
    }
    expect(sample('Moving Service', 'starter').activeSections).toContain('quote_request');
    expect(sample('Vehicle Import', 'starter').higher).toContain('vehicles_for_sale');
    expect(sample('Car Rental', 'premium').higher).toContain('rentals');
    for (const t of ['Taxi Service', 'Airport Shuttle', 'Car Wash', 'Auto Body Repair']) expect(sample(t, 'premium').activeSections, t).toContain('booking');
    for (const t of ['Taxi Service', 'School Bus', 'Fuel Transport', 'License Assistance']) {
      expect(sample(t, 'starter').activeSections, t).toContain('certifications');
      expect(JSON.stringify(sample(t, 'starter').formData.certs), t).toContain('Add the licence or permit number');
    }
  });

  it('tyre shops list tyres by size, so the size filter appears (F-006)', () => {
    const items = sample('Tire Shop', 'starter').formData.items as Array<{ name: string }>;
    expect(new Set(items.map((i) => tyreSize(i.name))).size).toBeGreaterThan(1);
  });

  it('licence help never promises a licence', () => {
    const all = texts(sample('License Assistance', 'premium').formData).join(' ');
    expect(all).toMatch(/transport office/);
    expect(riskyPhrases('Get your driving licence without a test')).toEqual(expect.arrayContaining([expect.objectContaining({ topic: 'transport' })]));
    expect(riskyPhrases('No test needed, guaranteed licence')).not.toEqual([]);
  });

  it('is behind its flag', () => {
    expect(categoryStarterSample('Taxi Service', CAT, false, {}, { transportStarter: false })).toBeNull();
    expect(categoryStarterSample('Taxi Service', CAT, false, {})).not.toBeNull();
  });

  it('suggests the new sections when no starter applies (F-010)', () => {
    expect(CATEGORY_DEFAULT_SECTIONS[CAT]).toEqual(expect.arrayContaining(['booking', 'quote_request', 'vehicles_for_sale']));
    expect(CATEGORY_DEFAULT_SECTIONS[CAT]).not.toContain('pricing');
  });

  it('has search data for every type (F-008)', () => {
    for (const t of types) expect(SCHEMA_TYPE_FOR[t], t).toBeTruthy();
  });

  it.each([
    ['Car Rental', 'AutoRental'], ['Moving Service', 'MovingCompany'], ['Vehicle Import', 'AutoDealer'], ['Tire Shop', 'TireShop'],
    ['Car Wash', 'AutoWash'], ['Auto Body Repair', 'AutoBodyShop'], ['Bicycle Shop', 'BikeStore'], ['Travel Agency', 'TravelAgency'],
  ])('search data for %s is %s (F-008)', (type, schema) => {
    expect(SCHEMA_TYPE_FOR[type]).toBe(schema);
  });

  it('publishing asks about the Transport topic, with its guide page (F-009)', () => {
    expect(topicsFor({ main_category: CAT }, [])).toContain('transport');
    expect(topicsFor({}, [{ type: 'vehicles_for_sale' }])).toContain('transport');
    expect(guideBySlug('transport')?.title).toBeTruthy();
  });

  describe('what the reference websites do (reference-sites review, Dec 2026)', () => {
    const pick = (type: string, premium: boolean) => getShowroomTemplateSamples(type, 'Transport & Logistics')[premium ? 1 : 0];
    it.each([
      ['Courier Franchise', 'branches'], ['Auto Body Repair', 'branches'], ['Tire Shop', 'branches'], ['Car Wash', 'gift_cards'],
      ['Car Wash', 'pricing'], ['Roadside Help', 'pricing'], ['Vehicle Tracking', 'pricing'], ['Truck Stop', 'items'],
      ['Travel Agency', 'gift_cards'], ['Bicycle Shop', 'gift_cards'], ['Bajaj Service', 'tours'],
    ] as const)('%s premium has %s', (type, section) => {
      expect([...pick(type, true).activeSections, ...pick(type, true).higher]).toContain(section);
    });
    it('containers come new or used', () => {
      const items = (pick('Container Sales', false).formData as { items: Array<Record<string, string>> }).items;
      expect(items[0]).toMatchObject({ optionsLabel: 'Condition' });
    });
  });
});
