/**
 * Template step: each template card's Spotlight shows every section the
 * sample uses, once, except what the card already shows; Starter and Premium
 * show their own sections; and every such tab also works on a real business
 * card (owner, 15 Dec 2026; DECISIONS 2026-12-15 "Template cards show every
 * section as a Spotlight tab").
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: [] })) } }));

import BusinessSpotlight from '@/components/feed/BusinessSpotlight';
import { BUILDER_TEMPLATES } from '@/lib/builderSections';
import { canonicalTypeName, getShowroomTemplateSamples, type SampleOptions } from '@/lib/showroomTemplateSamples';
import { templateFeedBusiness, templateSpotlightTabs } from '@/lib/templateFeedPreview';
import { spotlightSectionsOf } from '@/lib/feedBusiness';
import { spotlightSectionIds } from '@/lib/spotlightSections';
import { ON_CARD_TYPES, SPOTLIGHT_LABELS, canSpotlight, chosenSlides, resolveSpotlight, spotlightMissing } from '@/lib/spotlight';
import { hoursSummary, spotlightTiles } from '@/lib/spotlightTiles';
import { DEFAULT_WEEK } from '@/lib/openingHours';

Element.prototype.scrollTo = function scrollTo() {};

const ALL_ON: SampleOptions = {
  commerceStarter: true, healthStarter: true, beautyStarter: true, foodStarter: true, hospitalityStarter: true,
  professionalStarter: true, educationStarter: true, transportStarter: true, constructionStarter: true, agricultureStarter: true,
};

function everySample() {
  const out: Array<{ name: string; category: string; id: string; activeSections: string[]; sample: ReturnType<typeof getShowroomTemplateSamples>[number] }> = [];
  for (const [category, list] of Object.entries(BUILDER_TEMPLATES as Record<string, Array<string | { name: string }>>)) {
    for (const tpl of list) {
      const name = typeof tpl === 'string' ? tpl : tpl.name;
      for (const options of [ALL_ON, {}]) {
        for (const sample of getShowroomTemplateSamples(canonicalTypeName(name, category), category, options)) {
          out.push({ name, category, id: sample.id, activeSections: sample.activeSections, sample });
        }
      }
    }
  }
  return out;
}

describe('template card Spotlight tabs', () => {
  const samples = everySample();

  it('covers all 300 templates', () => {
    expect(new Set(samples.map((s) => `${s.category}/${s.name}`)).size).toBe(300);
  });

  it('every section a template uses is a tab, except what the card already shows; never twice', () => {
    for (const s of samples) {
      const tabs = templateSpotlightTabs(s.activeSections);
      const expected = [...new Set(s.activeSections)].filter((t) => !ON_CARD_TYPES.includes(t));
      expect(tabs, `${s.name} (${s.id})`).toEqual(expected);
      expect(new Set(tabs).size).toBe(tabs.length);
      expect(tabs.length).toBeLessThanOrEqual(20); // the server's limit for a saved choice
    }
  });

  it('the card entry chooses those tabs, carousel when there are several', () => {
    for (const s of samples.slice(0, 40)) {
      const biz = templateFeedBusiness(s.sample, { templateId: s.name, category: s.category });
      const tabs = templateSpotlightTabs(s.activeSections);
      expect(spotlightSectionIds(biz.spotlight_section_ids)).toEqual(tabs);
      expect(biz.spotlight_mode).toBe(tabs.length > 1 ? 'carousel' : tabs.length === 1 ? 'single' : null);
    }
  });

  it('Starter shows only Starter sections; Premium adds its own (Fashion & Clothing)', () => {
    const [starter, premium] = getShowroomTemplateSamples('Fashion & Clothing Store', 'Business & Commerce', ALL_ON);
    expect(templateSpotlightTabs(starter.activeSections)).toEqual(['about', 'items', 'faq']);
    expect(templateSpotlightTabs(premium.activeSections)).toEqual(['offer', 'items', 'features', 'delivery', 'branches', 'payment_info', 'faq']);
  });

  it('every tab has a label', () => {
    for (const s of samples) for (const t of templateSpotlightTabs(s.activeSections)) expect(SPOTLIGHT_LABELS[t], t).toBeTruthy();
  });

  it('draws one tab per section on the preview card, with dashed tabs for sections still to fill', () => {
    const [, premium] = getShowroomTemplateSamples('Fashion & Clothing Store', 'Business & Commerce', ALL_ON);
    const biz = templateFeedBusiness(premium, { templateId: 'fashion', category: 'Business & Commerce' });
    render(
      <BusinessSpotlight sections={spotlightSectionsOf(biz)} spotlightMode={biz.spotlight_mode} spotlightSectionIds={biz.spotlight_section_ids}
        themeColor="#2563eb" ownerId="" eager noProducts showEmptyChosen />,
    );
    const tabs = screen.getAllByRole('tab').map((t) => t.textContent?.replace(' (no content yet)', ''));
    expect(tabs).toEqual(['Offer', 'Items', 'Why us', 'Delivery', 'Branches', 'How to pay', 'FAQ']);
  });
});

describe('the new tab types work on a real card', () => {
  it('a real business can choose them, and they show when filled', () => {
    const sections = [
      { type: 'hours', hoursTitle: 'Shop hours', openingHours: DEFAULT_WEEK },
      { type: 'branches', branches: [{ name: 'Bole', address: 'Bole Road' }] },
      { type: 'tours', toursTitle: 'City tours', toursDesc: 'Half-day tours every Saturday.' },
      { type: 'properties', units: [{ name: '2-bedroom flat', price: '4,500,000 ETB', unit_type: 'Apartment', size: '90 m²' }] },
    ];
    const ids = sections.map((s) => s.type);
    expect(ids.every(canSpotlight)).toBe(true);
    const r = resolveSpotlight(sections, 'carousel', ids, 0);
    expect(r.slides.map((s) => s.section.type)).toEqual(ids);
  });

  it('an empty chosen section says what to add', () => {
    expect(chosenSlides([{ type: 'hours' }], ['hours'], 0).empty).toEqual(['hours']);
    expect(spotlightMissing({ type: 'hours' }, 0)).toBe('Add your days and times.');
    expect(spotlightMissing({ type: 'payment_info' }, 0)).toMatch(/note for buyers/);
    expect(spotlightMissing({ type: 'classes' }, 0)).toBe('Write about your classes.');
  });

  it('draws the right cards', () => {
    expect(spotlightTiles({ type: 'hours', openingHours: DEFAULT_WEEK })[0]).toMatchObject({ kind: 'wide', title: 'Opening hours', subtitle: 'Mon–Sat 8:00 AM – 6:00 PM\nSun Closed' });
    expect(spotlightTiles({ type: 'payment_info' })).toEqual([]);
    expect(spotlightTiles({ type: 'payment_info', payNote: 'Telebirr and CBE' })[0]).toMatchObject({ title: 'How to pay', subtitle: 'Telebirr and CBE' });
    expect(spotlightTiles({ type: 'rooms', roomsDesc: 'Breakfast and Wi-Fi', checkInTime: '14:00', checkOutTime: '11:00' })[0].subtitle)
      .toBe('Breakfast and Wi-Fi\nCheck-in 14:00 · Check-out 11:00');
    expect(spotlightTiles({ type: 'quote_request', quoteTitle: 'Trade in', quoteServices: 'Phones, Laptops' })[0]).toMatchObject({ title: 'Trade in', subtitle: 'Phones · Laptops' });
    expect(spotlightTiles({ type: 'tours', toursTitle: 'Tours only' })).toEqual([]);
    expect(spotlightTiles({ type: 'animals', animals: [{ name: 'Ram', breed: 'Menz', age: '1 year', price: '9,000 ETB' }] })[0])
      .toMatchObject({ kind: 'item', title: 'Ram', subtitle: 'Menz · 1 year', price: '9,000 ETB' });
    expect(spotlightTiles({ type: 'vehicles_for_sale', vehicles: [{ name: 'Toyota Vitz', year: '2015' }] })[0]).toMatchObject({ title: 'Toyota Vitz', subtitle: '2015' });
    expect(spotlightTiles({ type: 'branches', branches: [{ name: 'Piassa', address: 'Near the post office' }] })[0]).toMatchObject({ title: 'Piassa', subtitle: 'Near the post office' });
  });

  it('groups opening hours', () => {
    const week = DEFAULT_WEEK.map((d, i) => (i === 5 ? { ...d, to: '13:00' } : d));
    expect(hoursSummary(week)).toBe('Mon–Fri 8:00 AM – 6:00 PM\nSat 8:00 AM – 1:00 PM\nSun Closed');
  });
});
