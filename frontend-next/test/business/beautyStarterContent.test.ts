/**
 * Beauty & Personal Care starter content (audit F-001, F-002, F-008,
 * note/2026-11-28-beauty-personal-care-audit/REPORT.md). Builder A.
 *
 * Every one of the 30 types opens Studio on its own menu, a Starter that
 * publishes on any paid plan, real builder sections only and no claims made
 * on the owner's behalf. Medical-adjacent types are consultation-first with
 * no before & after. With the flag off, the older sample comes back.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { BEAUTY_STARTER_TYPES, hasBeautyStarter, isMedicalAdjacentBeauty } from '@/lib/beautyStarterContent';

const CAT = 'Beauty & Personal Care';
const types = BUSINESS_TAXONOMY.find((c) => c.name === CAT)!.subcategories.flatMap((s) => s.types);
const tierOf = new Map(SECTION_TYPES.map((s) => [s.key, s.tier]));
const fieldKeys = new Set(SECTION_TYPES.flatMap((s) => s.fields.map((f) => f.key)));
const strip = (o: unknown, name: string) => JSON.stringify(o).split(name).join('{TYPE}');
const lines = (data: Record<string, unknown>) => (data.services ?? data.items) as Array<{ name: string }>;

describe('Beauty & Personal Care starter content', () => {
  it('covers exactly the 30 taxonomy types', () => {
    expect(types).toHaveLength(30);
    expect([...BEAUTY_STARTER_TYPES].sort()).toEqual([...types].sort());
    for (const t of types) expect(hasBeautyStarter(t)).toBe(true);
    expect(hasBeautyStarter('Something else')).toBe(false);
  });

  it('gives every type its own menu (no name-swapped copies)', () => {
    for (const id of ['starter', 'premium'] as const) {
      const contents = new Set(types.map((t) => strip(lines(getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!.formData as Record<string, unknown>), t)));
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
      expect(Object.keys(sample.formData).filter((k) => !fieldKeys.has(k) && k !== 'icon')).toEqual([]);
    }
  });

  it('drops the generic offers, delivery services and invented numbers of the shared sample', () => {
    const data = getShowroomTemplateSamples('Hair Salon', CAT)[1].formData as Record<string, unknown>;
    expect(data.stats).toBeUndefined();
    expect(data.plans).toBeUndefined();
    expect(JSON.stringify(data)).not.toMatch(/500\+|24h|After-Sales|Starter Offer|Enterprise/i);
    expect(lines(data)[0].name).toBe('Box braids');
  });

  it('salons book a stylist and show their work; Premium adds before & after and gift cards', () => {
    const [starter, premium] = getShowroomTemplateSamples('Hair Salon', CAT);
    expect(starter.activeSections).toEqual(['hero', 'services', 'team', 'gallery', 'contact']);
    expect(premium.activeSections).toEqual(expect.arrayContaining(['booking', 'team', 'gallery', 'before_after', 'gift_cards']));
  });

  it('beauty shops sell products through the checkout', () => {
    const [starter] = getShowroomTemplateSamples('Perfume Shop', CAT);
    expect(starter.activeSections).toContain('items');
    expect(starter.activeSections).not.toContain('services');
    expect(getShowroomTemplateSamples('Barber Supply', CAT)[0].activeSections).toContain('items');
  });

  it('medical-adjacent types are consultation-first and never get before & after', () => {
    for (const t of ['Weight Loss', 'Body Sculpting', 'Cosmetic Dentistry']) {
      expect(isMedicalAdjacentBeauty(t)).toBe(true);
      for (const s of getShowroomTemplateSamples(t, CAT)) expect(s.activeSections).not.toContain('before_after');
      expect((getShowroomTemplateSamples(t, CAT)[0].formData as Record<string, string>).cta).toBe('Book a consultation');
    }
    expect(isMedicalAdjacentBeauty('Hair Salon')).toBe(false);
  });

  it('never adds a reviews, testimonials or numbers section', () => {
    for (const t of types) for (const s of getShowroomTemplateSamples(t, CAT)) {
      expect(s.activeSections.filter((k) => ['testimonials', 'stats'].includes(k))).toEqual([]);
    }
  });

  it('falls back to the older shared sample when the flag is off', () => {
    const [starter] = getShowroomTemplateSamples('Hair Salon', CAT, { beautyStarter: false });
    expect(starter.activeSections).toEqual(['hero', 'items', 'services', 'features', 'contact', 'social']);
  });
});

describe('client photo consent (F-008)', () => {
  it('reminds owners in the gallery and before & after editors', () => {
    for (const key of ['gallery', 'before_after']) {
      const repeater = SECTION_TYPES.find((s) => s.key === key)!.fields.find((f) => f.type === 'repeater')!;
      expect(repeater.hint).toMatch(/permission/);
    }
  });
});

const sample = (t: string, id: 'starter' | 'premium') => getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!;

describe('Beauty: what the reference websites do (comparison/10-beauty-personal-care.md)', () => {
  const prem = (t: string) => sample(t, 'premium');
  it('chains list their salons and studios', () => {
    for (const t of ['Hair Salon', "Men's Salon", 'Skin Care', 'Nail Studio', 'Lash Extensions', 'Waxing Salon', 'Massage Therapy', 'Beauty School']) {
      expect(prem(t).activeSections).toContain('branches');
      expect((prem(t).formData.branches as unknown[]).length).toBeGreaterThan(0);
    }
  });
  it('memberships where the sites sell them', () => {
    for (const t of ['Skin Care', 'Lash Extensions', 'Waxing Salon', 'Massage Therapy']) {
      expect(prem(t).activeSections).toContain('pricing');
      expect(prem(t).formData.pricingTitle).toBe('Memberships');
    }
  });
  it('salons and studios that sell products show them, with choices for hair and wigs', () => {
    for (const t of ['Hair Salon', "Men's Grooming", 'Hair Extensions', 'Wig Shop', 'Skin Care', 'Nail Studio', 'Waxing Salon', 'Henna Art', 'Aromatherapy', 'Image Consultant']) {
      expect(prem(t).activeSections).toContain('items');
      expect((prem(t).formData.items as unknown[]).length).toBeGreaterThan(0);
    }
    expect(JSON.stringify(prem('Wig Shop').formData.items)).toMatch(/"optionsLabel":"Length"/);
    expect(prem('Wig Shop').formData.services).toBeTruthy();
  });
  it('subscriptions, packages, fit-out quotes and school tours', () => {
    expect(prem('Beauty Box').formData.pricingTitle).toBe('Subscribe');
    expect(prem('Personal Stylist').activeSections).toContain('pricing');
    expect(prem('Beauty Equipment').activeSections).toContain('quote_request');
    expect(prem('Beauty School').formData.bookingTitle).toBe('Book a school tour');
    expect(prem('Weight Loss').activeSections).not.toContain('before_after');
  });
});
