/**
 * Professional Services starter content (audit F-001, F-006, F-007, F-009,
 * note/2026-12-05-professional-services-audit/REPORT.md). Builder A.
 *
 * Every one of the 30 types opens Studio on its own services; a Starter that
 * publishes on any paid plan; real builder sections only; licensed types
 * start with their licence and a number to fill in; quotes for project work;
 * monthly packages for accountants, IT support and agencies; planners on
 * "Check a date"; recruiters on open jobs; calm wording for funeral services.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { PROFESSIONAL_STARTER_TYPES, hasProfessionalStarter } from '@/lib/professionalStarterContent';
import { categoryStarterSample } from '@/lib/starterContent';
import { SCHEMA_TYPE_FOR } from '@/lib/sharePreview';
import { LICENSED_PROFESSIONS, riskyPhrases } from '@/lib/contentRules';

const CAT = 'Professional Services';
const types = BUSINESS_TAXONOMY.find((c) => c.name === CAT)!.subcategories.flatMap((s) => s.types);
const tierOf = new Map(SECTION_TYPES.map((s) => [s.key, s.tier]));
const fieldKeys = new Set(SECTION_TYPES.flatMap((s) => s.fields.map((f) => f.key)));
const strip = (o: unknown, name: string) => JSON.stringify(o).split(name).join('{TYPE}');
const sample = (t: string, id: 'starter' | 'premium') => getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!;
const texts = (v: unknown): string[] => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : [];

describe('Professional Services starter content', () => {
  it('covers exactly the 30 taxonomy types', () => {
    expect(types).toHaveLength(30);
    expect([...PROFESSIONAL_STARTER_TYPES].sort()).toEqual([...types].sort());
    expect(hasProfessionalStarter('Something else')).toBe(false);
  });

  it('gives every type its own services (no name-swapped copies) and drops the generic sample (F-001)', () => {
    for (const id of ['starter', 'premium'] as const) {
      expect(new Set(types.map((t) => strip(sample(t, id).formData.services, t))).size).toBe(30);
    }
    for (const t of types) expect(JSON.stringify(sample(t, 'premium').formData)).not.toMatch(/Starter Offer|Best Value|Premium Package|500\+/);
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

  it('legal types start with a licence to fill in and a consultation booking (F-009)', () => {
    for (const t of ['Law Firm', 'IP Lawyer', 'Immigration', 'Notary Public']) {
      expect(sample(t, 'starter').activeSections).toContain('certifications');
      expect(sample(t, 'premium').activeSections).toEqual(expect.arrayContaining(['booking', 'certifications']));
    }
    expect(sample('Law Firm', 'starter').formData.certs).toEqual([expect.objectContaining({ number: 'Add the licence number' })]);
    for (const t of types.filter((x) => LICENSED_PROFESSIONS.has(x) && !['Architecture Firm', 'Engineering', 'Real Estate Appraisal', 'Quantity Surveyor', 'Insurance', 'Financial Advisor', 'Accounting & Tax'].includes(x))) {
      expect(sample(t, 'starter').activeSections, t).toContain('certifications');
    }
  });

  it('project work asks for a quote; packages show a period; planners check a date; recruiters list jobs (F-002, F-004, F-005, F-006)', () => {
    for (const t of ['Graphic Design', 'Web Development', 'Engineering', 'Virtual Assistant']) expect(sample(t, 'starter').activeSections).toContain('quote_request');
    for (const t of ['Accounting & Tax', 'IT Support', 'Marketing Agency']) {
      const plans = sample(t, 'starter').formData.plans as Array<{ period: string }>;
      expect(sample(t, 'starter').activeSections).toContain('pricing');
      expect(plans.every((p) => p.period === '/month')).toBe(true);
    }
    for (const t of ['Event Management', 'Wedding Planner']) expect(sample(t, 'starter').activeSections).toContain('event_request');
    expect(sample('HR & Recruitment', 'premium').activeSections).toContain('job_openings');
  });

  it('funeral services use calm wording: phone first, no quote or package buttons', () => {
    const s = sample('Funeral Services', 'starter');
    expect(s.formData.cta).toBe('Call us');
    expect(s.activeSections).not.toEqual(expect.arrayContaining(['pricing']));
    expect(s.activeSections).not.toContain('quote_request');
    for (const l of s.formData.services as Array<{ price: string }>) expect(l.price).not.toMatch(/\d/);
  });

  it('prices are in birr only', () => {
    for (const t of types) for (const l of sample(t, 'starter').formData.services as Array<{ price: string }>) {
      expect(l.price).toMatch(/ETB|Get Quote|Please call us/);
    }
  });

  it('switches off with its flag', () => {
    expect(categoryStarterSample('Law Firm', CAT, false, {}, { professionalStarter: false })).toBeNull();
    expect(categoryStarterSample('Law Firm', CAT, false, {})).not.toBeNull();
  });

  it('every type has a search data type (F-007)', () => {
    for (const t of types) expect(SCHEMA_TYPE_FOR[t], t).toBeTruthy();
  });

  it.each([
    ['Law Firm', 'LegalService'], ['IP Lawyer', 'Attorney'], ['Notary Public', 'Notary'], ['Accounting & Tax', 'AccountingService'],
    ['Financial Advisor', 'FinancialService'], ['Insurance', 'InsuranceAgency'], ['HR & Recruitment', 'EmploymentAgency'], ['Graphic Design', 'ProfessionalService'],
  ])('search data for %s is %s (F-007)', (type, schema) => {
    expect(SCHEMA_TYPE_FOR[type]).toBe(schema);
  });
});

describe('Professional Services: what the reference websites do (comparison/07-professional-services.md)', () => {
  const prem = (t: string) => sample(t, 'premium');
  it('firms with offices list them', () => {
    for (const t of ['Law Firm', 'IP Lawyer', 'Patent Agent', 'Financial Advisor', 'Quantity Surveyor', 'Engineering', 'HR & Recruitment', 'Funeral Services']) {
      expect(prem(t).activeSections).toContain('branches');
      expect((prem(t).formData.branches as unknown[]).length).toBeGreaterThan(0);
    }
    expect(prem('Funeral Services').formData.branchesTitle).toBe('Our funeral homes');
  });
  it('fixed-fee services show their prices', () => {
    for (const t of ['Notary Public', 'Business Registration', 'Translation', 'Virtual Assistant', 'Mailing Service', 'Funeral Services']) {
      expect(prem(t).activeSections).toContain('pricing');
      expect((prem(t).formData.plans as unknown[]).length).toBeGreaterThanOrEqual(2);
    }
  });
  it('keeps the type pack content', () => {
    expect(prem('Financial Advisor').formData.bookingTitle).toBe('Book a session');
    expect(prem('HR & Recruitment').activeSections).toContain('job_openings');
  });
});
