/**
 * Reference packs add to a type's Premium sections and never drop one by
 * accident (note/2026-12-10-reference-sites-review). Every section a sample
 * turns on has sample content to show.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { mergePremium } from '@/lib/starterMerge';

describe('mergePremium', () => {
  const own = ['hero', 'services', 'booking', 'team', 'hours', 'map', 'faq', 'contact'];
  it('keeps the own list when there is no reference pack', () => {
    expect(mergePremium(own, undefined)).toEqual(own);
  });
  it('puts back what the reference list leaves out, in its old place', () => {
    expect(mergePremium(own, { premium: ['hero', 'services', 'offer', 'faq', 'contact'] }))
      .toEqual(['hero', 'services', 'booking', 'team', 'hours', 'map', 'offer', 'faq', 'contact']);
  });
  it('drops only what is named, and the map when branches are listed', () => {
    expect(mergePremium(own, { premium: ['hero', 'services', 'branches', 'faq', 'contact'], drop: ['team'] }))
      .toEqual(['hero', 'services', 'booking', 'hours', 'branches', 'faq', 'contact']);
    expect(mergePremium(own, { drop: ['booking'] })).toEqual(own.filter((s) => s !== 'booking'));
  });
});

describe('every starter sample', () => {
  const fields = new Map(SECTION_TYPES.map((s) => [s.key, s.fields.map((f) => f.key)]));
  // Shows the payment details from the owner's profile; no sample needed.
  const FROM_PROFILE = new Set(['payment_info']);
  it('has content for each section it turns on', () => {
    const empty: string[] = [];
    for (const c of BUSINESS_TAXONOMY) for (const t of c.subcategories.flatMap((s) => s.types)) {
      for (const x of getShowroomTemplateSamples(t, c.name)) for (const sec of x.activeSections) {
        const keys = fields.get(sec) ?? [];
        if (!keys.length || FROM_PROFILE.has(sec)) continue;
        const has = keys.some((k) => { const v = x.formData[k]; return Array.isArray(v) ? v.length > 0 : v !== undefined && v !== ''; });
        if (!has) empty.push(`${c.name} / ${t} [${x.id}] ${sec}`);
      }
    }
    expect(empty).toEqual([]);
  });

  // Premium keeps every Starter section, or shows the fuller section that replaces it.
  const REPLACED_BY: Record<string, string[]> = {
    event_schedule: ['classes'],
    services: ['rooms', 'tours', 'rentals'],
    gallery: ['portfolio', 'rentals'],
    quote_request: ['booking', 'rentals'],
  };
  it('keeps its Starter sections in Premium', () => {
    const lost: string[] = [];
    for (const c of BUSINESS_TAXONOMY) for (const t of c.subcategories.flatMap((s) => s.types)) {
      const samples = getShowroomTemplateSamples(t, c.name);
      const starter = samples.find((x) => x.id === 'starter')?.activeSections ?? [];
      const premium = samples.find((x) => x.id === 'premium')?.activeSections ?? [];
      for (const sec of starter) {
        if (!premium.includes(sec) && !(REPLACED_BY[sec] ?? []).some((r) => premium.includes(r))) lost.push(`${c.name} / ${t}: ${sec}`);
      }
    }
    expect(lost).toEqual([]);
  });
});

describe('Business & Commerce reference packs', () => {
  const premium = (t: string) =>
    getShowroomTemplateSamples(t, 'Business & Commerce').find((x) => x.id === 'premium')!.activeSections;
  it('keep the sections a shop had before', () => {
    expect(premium('Jewelry Shop')).toEqual(expect.arrayContaining(['offer', 'delivery', 'quote_request', 'branches']));
    expect(premium('Hardware Store')).toEqual(expect.arrayContaining(['services', 'booking', 'hours', 'rentals']));
    expect(premium('Pharmacy & Drugstore')).toEqual(expect.arrayContaining(['payment_info', 'social', 'booking']));
  });
  it('drop only what they name', () => {
    expect(premium('Camera Rental')).not.toContain('offer');
    expect(premium('Camera Rental')).toContain('rentals');
  });
});
