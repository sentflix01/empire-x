/**
 * Health & Medical starter content (audit H-001, H-002,
 * note/2026-11-28-health-medical-audit/REPORT.md).
 *
 * Every one of the 30 types opens Studio on its own sample items, a Starter
 * that publishes on any paid plan, real builder sections only, and no claims
 * made on the owner's behalf. With the flag off, the older sample comes back.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { HEALTH_STARTER_TYPES, hasHealthStarter } from '@/lib/healthStarterContent';

const CAT = 'Health & Medical';
const types = BUSINESS_TAXONOMY.find((c) => c.name === CAT)!.subcategories.flatMap((s) => s.types);
const tierOf = new Map(SECTION_TYPES.map((s) => [s.key, s.tier]));
const fieldKeys = new Set(SECTION_TYPES.flatMap((s) => s.fields.map((f) => f.key)));
const strip = (o: unknown, name: string) => JSON.stringify(o).split(name).join('{TYPE}');

describe('Health & Medical starter content', () => {
  it('covers exactly the 30 taxonomy types', () => {
    expect(types).toHaveLength(30);
    expect([...HEALTH_STARTER_TYPES].sort()).toEqual([...types].sort());
    for (const t of types) expect(hasHealthStarter(t)).toBe(true);
    expect(hasHealthStarter('My own kind of shop')).toBe(false);
  });

  it('gives every type its own sample services (no name-swapped copies)', () => {
    for (const id of ['starter', 'premium'] as const) {
      const contents = new Set(types.map((t) => {
        const s = getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!;
        return strip((s.formData as { services: unknown }).services, t);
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

  it('drops the invented numbers, shop items and delivery wording of the shared sample', () => {
    const data = getShowroomTemplateSamples('Medical Clinic', CAT)[1].formData as Record<string, unknown>;
    expect(data.stats).toBeUndefined();
    expect(data.items).toBeUndefined();
    expect(JSON.stringify(data)).not.toMatch(/500\+|24h|deliver|Starter Offer|better outcomes/i);
  });

  it('puts the emergency phone first for ambulances and booking in Premium for clinics', () => {
    const [starter] = getShowroomTemplateSamples('Ambulance Service', CAT);
    expect(starter.activeSections.slice(0, 2)).toEqual(['hero', 'contact']);
    const premium = getShowroomTemplateSamples('Dental Clinic', CAT)[1];
    expect(premium.activeSections).toContain('booking');
    expect(getShowroomTemplateSamples('Dental Clinic', CAT)[0].activeSections).not.toContain('booking');
  });

  it('never adds a reviews, testimonials or numbers section', () => {
    for (const t of types) for (const s of getShowroomTemplateSamples(t, CAT)) {
      expect(s.activeSections.filter((k) => ['testimonials', 'stats'].includes(k))).toEqual([]);
    }
  });

  it('falls back to the older shared sample when the flag is off', () => {
    const [starter] = getShowroomTemplateSamples('Dental Clinic', CAT, { healthStarter: false });
    expect((starter.formData as { services: Array<{ name: string }> }).services[0].name).toBe('Consultation');
    expect(starter.activeSections).toEqual(['hero', 'items', 'services', 'features', 'contact', 'social']);
  });

  it('leaves other categories unchanged', () => {
    const [starter] = getShowroomTemplateSamples('Community Hall', 'Other');
    expect(starter.activeSections).toEqual(['hero', 'items', 'services', 'features', 'contact', 'social']);
  });

  describe('what the reference websites do (reference-sites review, Dec 2026)', () => {
    const sample = (type: string, i = 0) => getShowroomTemplateSamples(type, CAT)[i];
    it.each(['Medical Clinic', 'Dental Clinic', 'Pediatric Clinic', 'Physiotherapy', 'Diagnostic Lab'])('%s premium lists insurance and branches', (type) => {
      const s = sample(type, 1);
      expect(s.activeSections).toEqual(expect.arrayContaining(['brands', 'branches']));
      expect((s.formData as { brandsTitle: string }).brandsTitle).toBe('Insurance and payment');
    });
    it.each([
      ['Herbal Medicine', 0, 'items'], ['Eye Care & Optical', 0, 'items'], ['Lab Supplies', 0, 'quote_request'],
      ['Medical Waste', 0, 'quote_request'], ['Home Healthcare', 0, 'quote_request'], ['Medical Tourism', 0, 'quote_request'],
      ['Spa & Wellness', 1, 'gift_cards'], ['Gym & Fitness', 1, 'branches'], ['Veterinary Clinic', 1, 'pricing'],
      ['Maternity Clinic', 1, 'video'], ['Chiropractic', 0, 'pricing'], ['Ambulance Service', 1, 'branches'],
    ] as const)('%s (%s) has %s', (type, i, section) => {
      expect(sample(type, i).activeSections).toContain(section);
    });
    it('herbal medicine and lab supplies are no longer gyms or test labs', () => {
      expect(sample('Herbal Medicine', 1).activeSections).not.toContain('event_schedule');
      expect(String((sample('Lab Supplies', 1).formData as Record<string, unknown>).bookingTitle ?? '')).not.toMatch(/test/i);
      expect(sample('Lab Supplies', 1).activeSections).not.toContain('booking');
    });
    it('the spa has no class timetable', () => {
      expect(sample('Spa & Wellness', 1).activeSections).not.toContain('event_schedule');
    });
  });
});
