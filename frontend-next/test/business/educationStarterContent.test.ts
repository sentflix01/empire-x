/**
 * Education starter content (audit F-001, F-006, F-007, F-009,
 * note/2026-12-09-education-audit/REPORT.md; owner decisions 9 Dec 2026).
 * Builder A.
 *
 * Every one of the 30 types opens Studio on its own programs, courses or
 * lessons; a Starter that publishes on any paid plan; real builder sections
 * only; schools start with "Apply for a place"; courses with next start dates;
 * Pro adds classes with places left and lesson booking; children's photo
 * rules are asked for; licensed schools start with a licence number to fill
 * in; the two shops start as shops.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { CATEGORY_DEFAULT_SECTIONS, SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { EDUCATION_STARTER_TYPES, hasEducationStarter } from '@/lib/educationStarterContent';
import { categoryStarterSample } from '@/lib/starterContent';
import { SCHEMA_TYPE_FOR, courseJsonLd } from '@/lib/sharePreview';
import { riskyPhrases } from '@/lib/contentRules';

const CAT = 'Education';
const types = BUSINESS_TAXONOMY.find((c) => c.name === CAT)!.subcategories.flatMap((s) => s.types);
const SHOPS = ['School Supply', 'Educational Toys'];
const tierOf = new Map(SECTION_TYPES.map((s) => [s.key, s.tier]));
const fieldKeys = new Set(SECTION_TYPES.flatMap((s) => s.fields.map((f) => f.key)));
const strip = (o: unknown, name: string) => JSON.stringify(o).split(name).join('{TYPE}');
const sample = (t: string, id: 'starter' | 'premium') => getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!;
const texts = (v: unknown): string[] => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : [];

describe('Education starter content', () => {
  it('covers exactly the 30 taxonomy types', () => {
    expect(types).toHaveLength(30);
    expect([...EDUCATION_STARTER_TYPES].sort()).toEqual([...types].sort());
    expect(hasEducationStarter('Something else')).toBe(false);
  });

  it('gives every type its own programs (no name-swapped copies) and drops the generic sample (F-001)', () => {
    for (const id of ['starter', 'premium'] as const) {
      const lists = types.map((t) => strip(sample(t, id).formData.services ?? sample(t, id).formData.items, t));
      expect(new Set(lists).size).toBe(30);
    }
    for (const t of types) expect(JSON.stringify(sample(t, 'premium').formData)).not.toMatch(/Starter Offer|Best Value|Premium Package|Beginner Course|Advanced Program|500\+|Buy Now/);
  });

  it.each(types)('%s: Starter publishes on every paid plan; Premium uses no Pro sections; real fields only; no risky wording', (t) => {
    const [starter, premium] = getShowroomTemplateSamples(t, CAT);
    expect(starter.activeSections.length).toBeLessThanOrEqual(5);
    for (const key of starter.activeSections) expect(tierOf.get(key)).toBe('freemium');
    for (const key of premium.activeSections) { expect(tierOf.has(key)).toBe(true); expect(tierOf.get(key)).not.toBe('pro'); }
    for (const s of [starter, premium]) {
      expect(Object.keys(s.formData).filter((k) => !fieldKeys.has(k) && k !== 'icon')).toEqual([]);
      expect(texts(s.formData).flatMap((x) => riskyPhrases(x))).toEqual([]);
    }
  });

  it('schools start with "Apply for a place" and their programs to choose from (F-004)', () => {
    for (const t of ['Kindergarten', 'Special Needs', 'Religious School']) {
      expect(sample(t, 'starter').higher).toContain('school_application');
      expect(String(sample(t, 'starter').formData.programs)).not.toBe('');
    }
    expect(sample('Kindergarten', 'starter').formData.programs).toBe('Nursery, KG 1 to KG 3');
  });

  it('courses start with next dates; Premium adds classes with places left (F-002, F-003)', () => {
    for (const t of types.filter((x) => !SHOPS.includes(x))) {
      expect(sample(t, 'starter').activeSections, t).toContain('event_schedule');
    }
    for (const t of ['Language School', 'Driving School', 'Exam Prep', 'Music School', 'Summer Camp', 'Computer Training']) {
      expect(sample(t, 'premium').activeSections, t).toContain('event_schedule');
      expect(sample(t, 'premium').higher, t).toContain('classes');
    }
    for (const t of ['Driving School', 'Music School', 'Language School']) expect(sample(t, 'premium').activeSections, t).toContain('booking');
  });

  it("children's sites ask for the owner's photo rule (F-006)", () => {
    for (const t of ['Kindergarten', 'Summer Camp', 'Music School', 'Sports Academy']) {
      const faqs = sample(t, 'premium').formData.faqs as Array<{ question: string }>;
      expect(faqs.map((f) => f.question), t).toContain('Do you share photos of the children?');
    }
  });

  it('licensed and accredited schools start with a number to fill in (F-009)', () => {
    for (const t of ['Driving School', 'Nursing School', 'Vocational Training']) {
      expect(sample(t, 'starter').activeSections, t).toContain('certifications');
      expect(sample(t, 'starter').formData.certs).toEqual([expect.objectContaining({ number: 'Add the licence or accreditation number' })]);
    }
  });

  it('the shops start as shops', () => {
    for (const t of SHOPS) {
      expect(sample(t, 'starter').activeSections).toContain('items');
      expect(sample(t, 'starter').higher).toEqual(['offer']);
      expect(sample(t, 'starter').activeSections).not.toContain('event_schedule');
    }
  });

  it('prices are in birr only', () => {
    for (const t of types) for (const l of (sample(t, 'starter').formData.services ?? sample(t, 'starter').formData.items) as Array<{ price: string }>) {
      expect(l.price).toMatch(/ETB|Free|Get Quote|Please call us|Ask for fees|Add the fee/);
    }
  });

  it('switches off with its flag', () => {
    expect(categoryStarterSample('Kindergarten', CAT, false, {}, { educationStarter: false })).toBeNull();
    expect(categoryStarterSample('Kindergarten', CAT, false, {})).not.toBeNull();
  });

  it('suggested sections offer the application, teachers, booking and licences (F-009)', () => {
    expect(CATEGORY_DEFAULT_SECTIONS[CAT]).toEqual(expect.arrayContaining(['school_application', 'team', 'booking', 'certifications', 'faq']));
    expect(CATEGORY_DEFAULT_SECTIONS[CAT]).not.toContain('features');
  });

  it('every type has a search data type (F-007)', () => {
    for (const t of types) expect(SCHEMA_TYPE_FOR[t], t).toBeTruthy();
  });

  it.each([
    ['Kindergarten', 'Preschool'], ['Driving School', 'DrivingSchool'], ['Language School', 'EducationalOrganization'],
    ['Religious School', 'School'], ['Educational Toys', 'ToyStore'], ['School Supply', 'Store'],
  ])('search data for %s is %s (F-007)', (type, schema) => {
    expect(SCHEMA_TYPE_FOR[type]).toBe(schema);
  });

  it('upcoming classes become Course data with a start date and an offer (F-007)', () => {
    const [course, free] = courseJsonLd([
      { name: 'English for beginners', description: null, starts_on: '2027-01-12', schedule: 'Mon and Wed, 5:30 pm', price: 3500, currency: 'ETB' },
      { name: 'Open day', description: null, starts_on: '2027-01-15', schedule: null, price: 0, currency: 'ETB' },
    ], { name: 'Selam Language School', url: 'https://example.test/showroom/selam' });
    expect(course).toMatchObject({
      '@type': 'Course', name: 'English for beginners', provider: { name: 'Selam Language School' },
      hasCourseInstance: { '@type': 'CourseInstance', startDate: '2027-01-12', courseSchedule: { description: 'Mon and Wed, 5:30 pm' } },
      offers: { price: 3500, priceCurrency: 'ETB', category: 'Paid' },
    });
    expect(free.offers).toMatchObject({ price: 0, category: 'Free' });
  });
});

describe('Education: what the reference websites do (comparison/06-education.md)', () => {
  const prem = (t: string) => sample(t, 'premium');
  it('centres list their locations', () => {
    for (const t of ['Kindergarten', 'Exam Prep', 'Test Prep Center', 'Language School', 'Driving School', 'Vocational Training', 'Computer Training', 'Music School', 'STEM Robotics', 'Sports Academy', 'Educational Toys', 'School Supply']) {
      expect(prem(t).activeSections).toContain('branches');
      expect((prem(t).formData.branches as unknown[]).length).toBeGreaterThan(0);
    }
  });
  it('a kindergarten offers a visit, a robotics club a free trial session', () => {
    expect(prem('Kindergarten').formData.bookingTitle).toBe('Book a visit');
    expect(prem('STEM Robotics').activeSections).toEqual(expect.arrayContaining(['offer', 'booking']));
    expect(prem('Language School').activeSections).toContain('offer');
  });
  it('driving, test prep and language schools show lesson packages', () => {
    for (const t of ['Driving School', 'Test Prep Center', 'Language School']) {
      expect(prem(t).activeSections).toContain('pricing');
      expect((prem(t).formData.plans as unknown[]).length).toBe(3);
    }
  });
  it('gift cards where the reference sites sell them', () => {
    for (const t of ['Driving School', 'Teacher Training', 'Music School', 'Educational Toys']) expect(prem(t).activeSections).toContain('gift_cards');
  });
  it('colleges take an information request; shops take school orders', () => {
    for (const t of ['Vocational Training', 'Nursing School', 'Aviation Training', 'Computer Training', 'Educational Toys', 'School Supply']) {
      expect(prem(t).activeSections).toContain('quote_request');
      expect(String(prem(t).formData.quoteTitle)).not.toBe('');
    }
  });
  it('keeps the type pack content (driving licence, instructors)', () => {
    expect(JSON.stringify(prem('Driving School').formData.certs)).toMatch(/driving school licence/);
    expect(prem('Driving School').formData.teamTitle ?? prem('Driving School').formData.team).toBeTruthy();
  });
});

