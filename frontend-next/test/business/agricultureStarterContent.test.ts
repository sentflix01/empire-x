/**
 * Agriculture & Farming starter content (audit F-001, F-006 to F-009, F-012
 * to F-014, note/2026-12-10-agriculture-farming-audit/REPORT.md; owner
 * decisions 10 Dec 2026). Builder A.
 *
 * Every one of the 30 types opens Studio on its own products and services; a
 * Starter that publishes on any paid plan; products carry a unit; exporters
 * list lots with a sample or an offer; livestock farms list animals; vets can
 * be called from the hero; pesticides and vet medicines show a registration
 * number and ask first; machinery starts with a hectares quote; no invented
 * numbers or claims; search data names the business kind where schema.org can.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { CATEGORY_DEFAULT_SECTIONS, SECTION_TYPES } from '@/lib/builderSections';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { AGRICULTURE_STARTER_TYPES, hasAgricultureStarter } from '@/lib/agricultureStarterContent';
import { UNITS } from '@/lib/agriculture';
import { categoryStarterSample } from '@/lib/starterContent';
import { SCHEMA_TYPE_FOR } from '@/lib/sharePreview';
import { riskyPhrases, topicsFor } from '@/lib/contentRules';
import { guideBySlug } from '@/lib/sellerGuide';

const CAT = 'Agriculture & Farming';
const types = BUSINESS_TAXONOMY.find((c) => c.name === CAT)!.subcategories.flatMap((s) => s.types);
const tierOf = new Map(SECTION_TYPES.map((s) => [s.key, s.tier]));
const fieldKeys = new Set(SECTION_TYPES.flatMap((s) => s.fields.flatMap((f) => [f.key])));
const itemKeys = new Set(SECTION_TYPES.find((s) => s.key === 'items')!.fields.find((f) => f.key === 'items')!.itemFields!.map((f) => f.key));
const strip = (o: unknown, name: string) => JSON.stringify(o).split(name).join('{TYPE}');
const sample = (t: string, id: 'starter' | 'premium') => getShowroomTemplateSamples(t, CAT).find((x) => x.id === id)!;
const texts = (v: unknown): string[] => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : [];
type Item = Record<string, unknown> & { name: string; price: string };
const itemsOf = (t: string, id: 'starter' | 'premium' = 'premium') => (sample(t, id).formData.items ?? []) as Item[];

describe('Agriculture & Farming starter content', () => {
  it('covers exactly the 30 taxonomy types', () => {
    expect(types).toHaveLength(30);
    expect([...AGRICULTURE_STARTER_TYPES].sort()).toEqual([...types].sort());
    expect(hasAgricultureStarter('Something else')).toBe(false);
  });

  it('gives every type its own list and drops the generic sample (F-001)', () => {
    const lists = types.map((t) => strip([sample(t, 'premium').formData.services, sample(t, 'premium').formData.items], t));
    expect(new Set(lists).size).toBe(30);
    for (const t of types) {
      const all = JSON.stringify(sample(t, 'premium').formData);
      expect(all, t).not.toMatch(/Starter Offer|500\+|\d+\+ (farmers|customers|years)|Buy Now|Contact Us/);
    }
  });

  it.each(types)('%s: Starter publishes on every paid plan; Premium uses no Pro sections; real fields only; no risky wording', (t) => {
    const [starter, premium] = getShowroomTemplateSamples(t, CAT);
    expect(starter.activeSections.length).toBeLessThanOrEqual(5);
    for (const key of starter.activeSections) expect(tierOf.get(key), key).toBe('freemium');
    for (const key of premium.activeSections) { expect(tierOf.has(key), key).toBe(true); expect(tierOf.get(key)).not.toBe('pro'); }
    for (const s of [starter, premium]) {
      expect(Object.keys(s.formData).filter((k) => !fieldKeys.has(k) && k !== 'icon')).toEqual([]);
      for (const it of (s.formData.items ?? []) as Item[]) expect(Object.keys(it).filter((k) => !itemKeys.has(k)), `${t} ${it.name}`).toEqual([]);
      expect(texts(s.formData).flatMap((x) => riskyPhrases(x))).toEqual([]);
    }
  });

  it('products are sold by a unit from the list, with a price in birr or an offer (F-002, F-003)', () => {
    for (const t of types) {
      for (const it of itemsOf(t)) {
        if (it.exportLot) { expect(it.price, `${t} ${it.name}`).toBe('Ask for an offer'); continue; }
        expect(UNITS as readonly unknown[], `${t} ${it.name}`).toContain(it.unit);
        expect(it.price, `${t} ${it.name}`).toMatch(/^[\d,]+ ETB$/);
      }
      for (const s of (sample(t, 'premium').formData.services ?? []) as Item[]) expect(s.price, `${t} ${s.name}`).toMatch(/ETB|Get Quote|Free/);
    }
    expect(itemsOf('Teff Farming')[0]).toMatchObject({ unit: 'quintal', minOrder: '1' });
    expect(itemsOf('Poultry Farm')[0]).toMatchObject({ unit: 'tray', repeatable: true });
    expect(itemsOf('Dairy Processing')[0]).toMatchObject({ unit: 'litre', repeatable: true });
  });

  it('exporters list lots with a sample or an offer and ask for an export quote (F-006)', () => {
    for (const t of ['Coffee Farm', 'Flower Export', 'Spice Farm', 'Oilseed Farming', 'Cooperative']) {
      const s = sample(t, 'starter');
      expect(s.activeSections, t).toEqual(expect.arrayContaining(['items', 'quote_request', 'certifications']));
      expect(itemsOf(t, 'starter').some((i) => i.exportLot === true && i.origin), t).toBe(true);
    }
    expect(JSON.stringify(sample('Coffee Farm', 'premium').formData.faqs)).toMatch(/EUDR/);
  });

  it('vets can be called and book farm visits; livestock farms list animals (F-007, F-008)', () => {
    expect(sample('Veterinary Services', 'starter').formData.heroCall).toBe(true);
    expect(sample('Veterinary Services', 'premium').activeSections).toContain('booking');
    expect((sample('Veterinary Services', 'starter').formData.services as Item[]).some((s) => /emergency/i.test(s.name))).toBe(true);
    for (const t of ['Coffee Farm', 'Poultry Farm', 'Agri Supplies']) expect(sample(t, 'starter').formData.heroCall, t).toBeUndefined();
    for (const t of ['Goat & Sheep', 'Cattle Ranch']) {
      const s = sample(t, 'starter');
      expect(s.activeSections, t).toContain('animals');
      expect(JSON.stringify(s.formData.animals), t).toMatch(/vaccinations/);
    }
  });

  it('pesticides and vet medicines show a registration number and ask first (F-009)', () => {
    for (const t of ['Agrochemical', 'Vet Pharmacy']) {
      const items = itemsOf(t, 'starter');
      expect(items.every((i) => !!i.registrationNo), t).toBe(true);
      expect(items.some((i) => i.askFirst === true), t).toBe(true);
    }
    expect(itemsOf('Agrochemical', 'starter').every((i) => i.askFirst === true)).toBe(true);
    expect(itemsOf('Seed Multiplication', 'starter').every((i) => !!i.registrationNo)).toBe(true);
  });

  it('machinery and irrigation start with a quote; soil tests and advisers with services (F-010, F-011)', () => {
    for (const t of ['Farm Machinery', 'Irrigation']) expect(sample(t, 'starter').activeSections, t).toContain('quote_request');
    expect(sample('Farm Machinery', 'premium').activeSections).toContain('rentals');
    for (const t of ['Soil Testing', 'Extension Services']) expect(sample(t, 'premium').activeSections, t).toContain('booking');
  });

  it('never promises yields, organic or cures (F-013)', () => {
    const all = types.flatMap((t) => texts(sample(t, 'premium').formData)).join(' ');
    expect(all).not.toMatch(/certified organic|100% organic|no chemicals|lays every day|double your yield|cures/i);
    expect(riskyPhrases('Certified organic, no chemicals')).not.toEqual([]);
    expect(riskyPhrases('Our hens lay every day')).not.toEqual([]);
    expect(riskyPhrases('Kills all pests, safe for everyone')).not.toEqual([]);
  });

  it('is behind its flag', () => {
    expect(categoryStarterSample('Coffee Farm', CAT, false, {}, { agricultureStarter: false })).toBeNull();
    expect(categoryStarterSample('Coffee Farm', CAT, false, {})).not.toBeNull();
  });

  it('suggests the new sections when no starter applies (F-014)', () => {
    expect(CATEGORY_DEFAULT_SECTIONS[CAT]).toEqual(expect.arrayContaining(['items', 'quote_request', 'booking', 'animals', 'certifications']));
    for (const key of CATEGORY_DEFAULT_SECTIONS[CAT]) expect(tierOf.has(key), key).toBe(true);
  });

  it('has search data for every type, VeterinaryCare for vets and Store for input shops (F-012)', () => {
    for (const t of types) expect(SCHEMA_TYPE_FOR[t], t).toBeTruthy();
    expect(SCHEMA_TYPE_FOR['Veterinary Services']).toBe('VeterinaryCare');
    for (const t of ['Agri Supplies', 'Agrochemical', 'Feed Mill', 'Vet Pharmacy', 'Seed Multiplication']) expect(SCHEMA_TYPE_FOR[t], t).toBe('Store');
    expect(SCHEMA_TYPE_FOR['Soil Testing']).toBe('ProfessionalService');
  });

  it('publishing asks about the Agriculture topic, with its guide page (F-013)', () => {
    expect(topicsFor({ main_category: CAT }, [])).toContain('agriculture');
    expect(topicsFor({}, [{ type: 'animals' }])).toEqual(expect.arrayContaining(['agriculture', 'payments']));
    expect(guideBySlug('agriculture')?.title).toBeTruthy();
  });
});

describe('Agriculture: what the reference websites do (comparison/08-agriculture-farming.md)', () => {
  const prem = (t: string) => sample(t, 'premium');
  it('producers say where to buy; stores, vets and dealers list their places', () => {
    for (const t of ['Farm Producer', 'Vegetable Farm', 'Poultry Farm', 'Fruit Orchard', 'Teff Farming', 'Cereal Farming', 'Veterinary Services', 'Agri Supplies', 'Farm Machinery']) {
      expect(prem(t).activeSections).toContain('branches');
      expect((prem(t).formData.branches as unknown[]).length).toBeGreaterThan(0);
    }
    expect(prem('Vegetable Farm').formData.branchesTitle).toBe('Where to buy');
  });
  it('farms that take visitors offer a farm visit', () => {
    for (const t of ['Coffee Farm', 'Cattle Ranch', 'Poultry Farm']) {
      expect(prem(t).activeSections).toContain('booking');
      expect(prem(t).formData.bookingTitle).toBe('Book a farm visit');
    }
  });
  it('gift cards for fruit boxes and farm stores; vets show their team', () => {
    expect(prem('Fruit Orchard').activeSections).toContain('gift_cards');
    expect(prem('Agri Supplies').activeSections).toContain('gift_cards');
    expect(prem('Veterinary Services').activeSections).toContain('team');
    expect(prem('Veterinary Services').formData.bookingTitle).toBe('Book a farm visit');
  });
  it('feed mills and cooperatives say where to buy; labs explain samples; software shows plans; extension lists field days', () => {
    for (const t of ['Feed Mill', 'Cooperative']) expect(prem(t).formData.branchesTitle).toBe('Where to buy');
    expect(prem('Soil Testing').activeSections).toContain('process');
    expect(prem('Farm Software').activeSections).toContain('pricing');
    expect(prem('Extension Services').activeSections).toContain('event_schedule');
  });
});
