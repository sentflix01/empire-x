/**
 * Hospitality & Tourism starter content (audit F-001, F-006, F-007,
 * note/2026-12-04-hospitality-tourism-audit/REPORT.md). Builder A.
 *
 * Every one of the 30 types opens Studio on its own services; a Starter that
 * publishes on any paid plan; real builder sections only; stays start on
 * rooms with check-in, check-out and cancellation; multi-day tours on
 * departures; day trips on booking; venues on "Check a date"; car rental on
 * rentals by day. Search data names a lodging or travel type.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { HOSPITALITY_STARTER_TYPES, hasHospitalityStarter } from '@/lib/hospitalityStarterContent';
import { categoryStarterSample } from '@/lib/starterContent';
import { SCHEMA_TYPE_FOR } from '@/lib/sharePreview';

const CAT = 'Hospitality & Tourism';
const types = BUSINESS_TAXONOMY.find((c) => c.name === CAT)!.subcategories.flatMap((s) => s.types);
const tierOf = new Map(SECTION_TYPES.map((s) => [s.key, s.tier]));
const fieldKeys = new Set(SECTION_TYPES.flatMap((s) => s.fields.map((f) => f.key)));
const strip = (o: unknown, name: string) => JSON.stringify(o).split(name).join('{TYPE}');
const list = (d: Record<string, unknown>) => d.services ?? d.items ?? d.dishes;
const sample = (t: string, id: 'starter' | 'premium') => getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!;

describe('Hospitality & Tourism starter content', () => {
  it('covers exactly the 30 taxonomy types', () => {
    expect(types).toHaveLength(30);
    expect([...HOSPITALITY_STARTER_TYPES].sort()).toEqual([...types].sort());
    expect(hasHospitalityStarter('Something else')).toBe(false);
  });

  it('gives every type its own list (no name-swapped copies) and drops the generic sample', () => {
    for (const id of ['starter', 'premium'] as const) {
      expect(new Set(types.map((t) => strip(list(sample(t, id).formData as Record<string, unknown>), t))).size).toBe(30);
    }
    for (const t of types) expect(JSON.stringify(sample(t, 'premium').formData)).not.toMatch(/Starter Offer|Best Value|Premium Package|500\+/);
  });

  it.each(types)('%s: Starter publishes on every paid plan; Premium uses no Pro sections; real fields only', (t) => {
    const [starter, premium] = getShowroomTemplateSamples(t, CAT);
    expect(starter.activeSections.length).toBeLessThanOrEqual(5);
    for (const key of starter.activeSections) expect(tierOf.get(key)).toBe('freemium');
    for (const key of premium.activeSections) { expect(tierOf.has(key)).toBe(true); expect(tierOf.get(key)).not.toBe('pro'); }
    for (const s of [starter, premium]) expect(Object.keys(s.formData).filter((k) => !fieldKeys.has(k) && k !== 'icon')).toEqual([]);
  });

  it('stays start on rooms with check-in, check-out and a cancellation sample (F-006)', () => {
    const premium = sample('Hotel & Guesthouse', 'premium');
    expect(premium.activeSections).toEqual(expect.arrayContaining(['gallery', 'map', 'faq']));
    expect(premium.higher).toEqual(['rooms']);
    expect(premium.formData).toMatchObject({ checkInTime: '14:00', checkOutTime: '11:00' });
    expect(String(premium.formData.stayPolicy)).toMatch(/cancellation/i);
    expect(JSON.stringify(sample('Hotel & Guesthouse', 'starter').formData.faqs)).toMatch(/VAT/);
  });

  it('multi-day tours start on departures; day trips on booking at set times; venues on a date request; car rental on rentals', () => {
    for (const t of ['Tour Operator', 'Historical Tour', 'Pilgrimage Tour', 'Mountain Climb']) expect(sample(t, 'premium').higher).toContain('tours');
    for (const t of ['Coffee Tour', 'Bird Watching', 'Rafting', 'Lake Cruise']) {
      expect(sample(t, 'premium').activeSections).toContain('booking');
      expect(sample(t, 'premium').formData.bookingBtn).toBe('Book a tour');
    }
    expect(sample('Wedding Venue', 'starter').higher).toContain('event_request');
    expect(sample('Tourist Car Rental', 'premium').higher).toContain('rentals');
    expect(sample('Souvenir Shop', 'starter').activeSections).toContain('items');
    expect(sample('Hotel Restaurant', 'starter').activeSections).toContain('menu');
  });

  it('prices are in birr only', () => {
    for (const t of types) for (const l of list(sample(t, 'starter').formData as Record<string, unknown>) as Array<{ price: string }>) {
      expect(l.price).toMatch(/ETB|Get Quote|Free/);
    }
  });

  it('switches off with its flag', () => {
    expect(categoryStarterSample('Hotel & Guesthouse', CAT, false, {}, { hospitalityStarter: false })).toBeNull();
    expect(categoryStarterSample('Hotel & Guesthouse', CAT, false, {})).not.toBeNull();
  });

  it('every type has a search data type', () => {
    for (const t of types) expect(SCHEMA_TYPE_FOR[t], t).toBeTruthy();
  });

  it.each([
    ['Hotel & Guesthouse', 'Hotel'], ['Hostel', 'Hostel'], ['Campground', 'Campground'], ['Wedding Venue', 'EventVenue'],
    ['Tour Operator', 'TravelAgency'], ['Tourist Car Rental', 'AutoRental'], ['Tourist Info', 'TouristInformationCenter'],
  ])('search data for %s is %s (F-007)', (type, schema) => {
    expect(SCHEMA_TYPE_FOR[type]).toBe(schema);
  });
});

describe('Hospitality: what the reference websites do (comparison/09-hospitality-tourism.md)', () => {
  const prem = (t: string) => sample(t, 'premium');
  it('stays show offers; chains list their places', () => {
    for (const t of ['Hotel & Guesthouse', 'Resort & Spa', 'Eco-Lodge', 'Bed & Breakfast', 'Hostel', 'Campground', 'Safari Lodge']) expect(prem(t).activeSections).toContain('offer');
    for (const t of ['Hotel & Guesthouse', 'Resort & Spa', 'Hostel', 'Campground', 'Safari Lodge', 'Hotel Restaurant']) {
      expect(prem(t).activeSections).toContain('branches');
      expect((prem(t).formData.branches as unknown[]).length).toBeGreaterThan(0);
    }
  });
  it('gift vouchers, meetings and group requests where the sites offer them', () => {
    for (const t of ['Hotel & Guesthouse', 'Resort & Spa', 'Bed & Breakfast', 'Safari Lodge', 'Hotel Restaurant']) expect(prem(t).activeSections).toContain('gift_cards');
    expect(prem('Hotel & Guesthouse').activeSections).toContain('event_request');
    expect(prem('Hostel').formData.eventTitle).toBe('Group bookings');
  });
  it('a wedding venue shows packages and books a tour, and keeps "Check a date"', () => {
    expect(prem('Wedding Venue').activeSections).toEqual(expect.arrayContaining(['pricing', 'booking', 'event_request']));
    expect(prem('Wedding Venue').formData.eventTitle).toBe('Check a date');
  });
  it('tours sell gift vouchers; multi-day tours show deals and take tailor-made requests', () => {
    for (const t of ['Tour Operator', 'Historical Tour', 'Mountain Climb', 'Cultural Guide', 'Balloon Tour', 'Bike Tour', 'Lake Cruise', 'Helicopter Tour']) expect(prem(t).activeSections).toContain('gift_cards');
    for (const t of ['Tour Operator', 'Pilgrimage Tour']) expect([...prem(t).activeSections, ...prem(t).higher]).toEqual(expect.arrayContaining(['tours', 'offer', 'quote_request']));
    expect(prem('Bird Watching').formData.quoteTitle).toBe('Plan a private trip');
    expect(prem('Bike Tour').formData.bookingTitle).toBe('Book a tour');
  });
  it('cruises show a timetable and private hire; travel services take a quote; info centres list events', () => {
    expect(prem('Lake Cruise').activeSections).toEqual(expect.arrayContaining(['event_schedule', 'event_request']));
    for (const t of ['Travel Insurance', 'Visa Service', 'Airport Greet']) expect(prem(t).activeSections).toContain('quote_request');
    expect(prem('Tourist Info').activeSections).toContain('event_schedule');
    expect(prem('Souvenir Shop').activeSections).toContain('gift_cards');
  });
});
