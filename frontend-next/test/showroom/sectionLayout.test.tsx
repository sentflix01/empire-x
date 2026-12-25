/** The layout an owner chooses for a section's cards (design options, step 2; DECISIONS 2026-12-25). */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@/lib/i18n';

const flag = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/useFeatureFlag', async (orig) => ({ ...(await orig<object>()), useFeatureFlag: (route: string, fallback = true) => (route === 'section-layouts' ? flag.on : fallback) }));

import SectionRenderer from '@/components/showroom/SectionRenderer';
import LayoutField from '@/components/showroom/LayoutField';
import { SECTION_TYPES } from '@/lib/builderSections';
import { hasLayoutChoice } from '@/lib/sectionLayout';
import { getSectionPlanRequirement } from '@/lib/sectionPlanRequirement';
import { parseShowroomSections, serializeShowroomSections } from '@/lib/showroomSectionsCodec';

const items = { type: 'items', itemsTitle: 'Bags', items: [{ name: 'Red bag', photo: 'https://cdn.test/a.jpg' }, { name: 'Blue bag' }] };
const show = (section: Record<string, unknown>) => render(<SectionRenderer section={section} sectionIndex={0} />).container;
beforeEach(() => { flag.on = true; });

describe('the website', () => {
  it('draws grid and list, and an untouched section as before', () => {
    expect(show({ ...items, look: 'list' }).querySelector('[data-look="list"]')?.children).toHaveLength(2);
    expect(show({ ...items, look: 'grid' }).querySelector('[data-look="grid"]')).toBeTruthy();
    for (const section of [items, { ...items, look: 'spiral' }, { ...items, layout: 'list' }]) {
      const page = show(section);
      expect(page.querySelector('[data-look]')).toBeNull();
      expect(page.querySelector('.grid-cols-2')?.children).toHaveLength(2);
    }
  });

  it('slides can be moved with buttons and the keyboard, and do not move by themselves', () => {
    const size = (name: 'scrollWidth' | 'clientWidth', value: number) => vi.spyOn(HTMLElement.prototype, name, 'get').mockReturnValue(value);
    const spies = [size('scrollWidth', 900), size('clientWidth', 300)];
    const scrollBy = vi.fn();
    HTMLElement.prototype.scrollBy = scrollBy as never;
    show({ ...items, look: 'slides' });
    expect(screen.getByRole('region', { name: 'Slides' }).tabIndex).toBe(0);
    expect(screen.getByRole('button', { name: 'Show earlier' }).getAttribute('aria-disabled')).toBe('true');
    expect(scrollBy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(scrollBy.mock.calls[0][0].left).toBeGreaterThan(0);
    spies.forEach((s) => s.mockRestore());
  });

  it('shows no buttons when every card fits, and nothing changes while the switch is off', () => {
    expect(show({ ...items, look: 'slides' }).querySelector('[aria-label="Show more"]')).toBeNull();
    flag.on = false;
    expect(show({ ...items, look: 'slides' }).querySelector('[data-look]')).toBeNull();
  });

  it('every section that offers a layout really uses it', () => {
    const cards: Record<string, unknown> = {
      items: [{ name: 'A' }], services: [{ name: 'A' }], galleryImages: [{ url: 'https://cdn.test/a.jpg' }], plans: [{ name: 'A', price: '1' }], members: [{ name: 'A' }], features: [{ name: 'A' }],
      processSteps: [{ title: 'A' }], stats: [{ number: '1', label: 'A' }], portfolio: [{ title: 'A' }], branches: [{ name: 'A' }], caseStudies: [{ title: 'A' }], partners: [{ name: 'A' }],
      awards: [{ title: 'A' }], industries: [{ name: 'A' }], certs: [{ name: 'A' }], brands: [{ name: 'A' }], goodFacts: [{ kind: 'wifi', name: 'A' }],
    };
    // Latest news loads its posts first; the browser check covers it.
    const offered = SECTION_TYPES.map((x) => x.key).filter((k) => hasLayoutChoice(k) && k !== 'latest_news');
    expect(offered.length).toBe(17);
    for (const type of offered) expect([type, show({ ...cards, type, look: 'list' }).querySelectorAll('[data-look="list"] > *').length]).toEqual([type, 1]);
  });
});

describe('Studio', () => {
  it('offers the layouts with slides marked Premium, only where there are cards', () => {
    const onChange = vi.fn();
    render(<LayoutField secKey="items" look="list" onChange={onChange} />);
    expect((screen.getByRole('radio', { name: 'List' }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Slides Premium' }));
    expect(onChange).toHaveBeenLastCalledWith('items.look', 'slides');
    expect(render(<LayoutField secKey="faq" look={undefined} onChange={onChange} />).container.innerHTML).toBe('');
  });

  it('saves the layout with its section, and only slides need Premium', () => {
    const stored = [{ ...items, look: 'slides' }];
    const { keys, fields } = parseShowroomSections(stored);
    expect(serializeShowroomSections(keys, fields)).toEqual(stored);
    expect(getSectionPlanRequirement(keys, null, fields).tier).toBe('premium');
    for (const look of ['', 'grid', 'list']) expect(getSectionPlanRequirement(keys, null, { ...fields, 'items.look': look }).tier).toBe('freemium');
  });
});
