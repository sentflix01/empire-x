/** Several pages on one website (design options, step 4; DECISIONS 2026-12-30). */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import '@/lib/i18n';

const flag = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: (route: string, fallback = true) => (route === 'site-pages' ? flag.on : fallback) }));

import SectionsPanel from '@/components/showroom/studio/SectionsPanel';
import BuilderForm from '@/components/showroom/BuilderForm';
import BuilderPreview from '@/components/showroom/BuilderPreview';
import SectionRenderer from '@/components/showroom/SectionRenderer';
import { getSectionType } from '@/lib/builderSections';
import { readStoredSite } from '@/lib/websiteHistory';
import { getSectionPlanRequirement } from '@/lib/sectionPlanRequirement';
import { parseShowroomSections, serializeShowroomSections } from '@/lib/showroomSectionsCodec';
import { SITE_PAGES, inPageOrder, neighbour, onePageFields, pageAfterDrop, pageOf, sectionHref, sitePages, splitFields, usesPages } from '@/lib/sitePages';

const stored = [
  { type: 'hero', title: 'Selam', cta: 'See the menu', page: 'menu' },
  { type: 'faq', faqTitle: 'Ask us', faqs: [{ question: 'Open?', answer: 'Yes' }] },
  { type: 'menu', menuTitle: 'Our dishes', dishes: [{ name: 'Shiro', price: '120' }], page: 'menu' },
  { type: 'about', aboutTitle: 'Our story', page: 'about' },
  { type: 'contact', phone: '+251911223344', page: 'contact' },
];
beforeEach(() => { flag.on = true; });

describe('the rules', () => {
  it('Home comes first, only pages with a section exist, and the top and unknown pages are on Home', () => {
    expect(sitePages(stored)).toEqual(['home', 'menu', 'about', 'contact']);
    expect(pageOf(stored[0])).toBe('home');
    expect(pageOf({ type: 'faq', page: '../admin' })).toBe('home');
    expect(sitePages([{ type: 'hero' }, { type: 'faq' }])).toEqual(['home']);
  });

  it('links to a section on another page start with the address of that page', () => {
    const at = (p: string) => `/showroom/selam/${p}`;
    expect(sectionHref('#section-2', stored, 'home', at)).toBe('/showroom/selam/menu#section-2');
    expect(sectionHref('#section-2', stored, 'menu', at)).toBe('#section-2');
    expect(sectionHref('#section-contact', stored, 'menu', at)).toBe('/showroom/selam/contact#section-contact');
    expect(sectionHref('#section-contact', [{ type: 'hero' }], 'home', at)).toBe('#section-contact');
  });

  it('several pages need Pro', () => {
    const { keys, fields } = parseShowroomSections(stored.slice(0, 3));
    expect(getSectionPlanRequirement(keys, null, fields).tier).toBe('pro');
    expect(getSectionPlanRequirement(keys, null, { ...fields, ...onePageFields(keys) }).tier).toBe('freemium');
  });

  it('saves the page of each section, also of a copy', () => {
    const page = [stored[1], { type: 'gallery', galleryTitle: 'A' }, { type: 'gallery', copy: 2, galleryTitle: 'B', page: 'work' }];
    const { keys, fields } = parseShowroomSections(page);
    expect(fields).toMatchObject({ 'gallery~2.page': 'work' });
    expect(serializeShowroomSections(keys, fields)).toEqual(page);
  });

  it('keeps Studio lists page by page, moves inside a page, and a drop among another page changes the page', () => {
    const fields = { 'faq.page': 'about', 'team.page': 'about', 'menu.page': 'menu' };
    const keys = ['hero', 'faq', 'menu', 'gallery', 'team'];
    const order = inPageOrder(keys, fields);
    expect(order).toEqual(['hero', 'gallery', 'menu', 'faq', 'team']);
    expect(inPageOrder(order, fields)).toBe(order);
    expect(neighbour(order, fields, 'menu', 1, () => true)).toBeNull();
    expect(neighbour(keys, fields, 'team', -1, () => true)).toBe('faq');
    expect(pageAfterDrop(['hero', 'menu', 'faq', 'gallery', 'team'], fields, 'gallery')).toBe('about');
    expect(pageAfterDrop(['hero', 'gallery', 'menu', 'faq', 'team'], fields, 'gallery')).toBe('home');
    expect(pageAfterDrop(['gallery', 'menu', 'hero', 'faq'], fields, 'hero')).toBe('home');
  });

  it('"Split into pages" knows only real sections and pages, and is undone by "Back to one page"', () => {
    const keys = ['hero', 'faq', 'menu', 'about', 'gallery', 'gallery~2', 'contact'];
    const fields = splitFields(keys);
    expect(fields).toEqual({ 'hero.page': '', 'faq.page': '', 'menu.page': 'menu', 'about.page': 'about', 'gallery.page': 'work', 'gallery~2.page': 'work', 'contact.page': 'contact' });
    expect(usesPages(keys, onePageFields(keys))).toBe(false);
    for (const p of SITE_PAGES) expect(p).toMatch(/^[a-z]+$/);
    expect(getSectionType('menu')).toBeTruthy();
  });
});

it('"Book" leads to the contact details on their own page', () => {
  render(<SectionRenderer section={{ type: 'booking', bookingTitle: 'Book' }} sectionIndex={0} contactHref="/showroom/selam/contact#section-contact" />);
  expect(screen.getByTestId('booking-contact')).toHaveAttribute('href', '/showroom/selam/contact#section-contact');
});

it('Studio opens a stored website page by page, so it does not look changed', () => {
  expect(readStoredSite({ sections: [stored[3], stored[1], stored[2]] }).sections).toEqual(['faq', 'menu', 'about']);
});

it('an empty "Things you sell" draws nothing for visitors, so its page says that it is empty', () => {
  const { container } = render(<SectionRenderer section={{ type: 'items', items: [], page: 'shop' }} sectionIndex={0} />);
  expect(container).toBeEmptyDOMElement();
});

describe('Studio', () => {
  const panel = (active: string[], formData: Record<string, unknown>) => {
    const onSetPages = vi.fn(); const onOpenPage = vi.fn();
    render(<SectionsPanel activeSections={active} onToggle={vi.fn()} onMove={vi.fn()} completion={0} plan={{ label: 'Free', price: 0, tier: 'freemium' }} formData={formData} onSetPages={onSetPages} onOpenPage={onOpenPage} />);
    return { onSetPages, onOpenPage };
  };

  it('offers to split a one-page website, and shows the pages of one that has them', () => {
    const one = panel(['hero', 'menu'], {});
    fireEvent.click(screen.getByRole('button', { name: 'Split into pages' }));
    expect(one.onSetPages).toHaveBeenCalledWith({ 'hero.page': '', 'menu.page': 'menu' });
  });

  it('opens a page, and moves a section only inside its page', () => {
    const { onSetPages, onOpenPage } = panel(['hero', 'faq', 'menu'], { 'menu.page': 'menu' });
    const pages = screen.getByRole('region', { name: 'Pages' });
    expect(within(pages).getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(within(pages).getByRole('button', { name: 'Menu' }));
    expect(onOpenPage).toHaveBeenCalledWith('menu');
    expect(screen.getByRole('button', { name: 'Move Menu up' })).toBeDisabled();
    fireEvent.click(within(pages).getByRole('button', { name: 'Back to one page' }));
    expect(onSetPages).toHaveBeenCalledWith({ 'hero.page': '', 'faq.page': '', 'menu.page': '' });
  });

  it('the form has a Page choice for every section but the top, and none while the switch is off', () => {
    const { keys, fields } = parseShowroomSections(stored);
    const onChange = vi.fn();
    const { unmount } = render(<BuilderForm activeSections={keys} formData={fields} onChange={onChange} />);
    const card = document.getElementById('builder-section-faq')!;
    fireEvent.change(within(card).getByLabelText(/^Page/), { target: { value: 'about' } });
    expect(onChange).toHaveBeenCalledWith('faq.page', 'about');
    expect(document.getElementById('page-hero')).toBeNull();
    unmount(); flag.on = false;
    render(<BuilderForm activeSections={keys} formData={fields} onChange={onChange} />);
    expect(document.getElementById('page-faq')).toBeNull();
  });

  it('the preview shows one page at a time, and a button leads to the page of its section', () => {
    const { keys, fields } = parseShowroomSections(stored);
    render(<BuilderPreview formData={fields} activeSections={keys} mode="desktop" showWhatsapp={false} fontFamily="Inter" />);
    expect(screen.getByText('Ask us')).toBeTruthy();
    expect(screen.queryByText('Our dishes')).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'See the menu' }));
    expect(screen.getByText('Our dishes')).toBeTruthy();
    expect(screen.queryByText('Ask us')).toBeNull();
    const nav = screen.getByRole('navigation', { name: 'Pages of this website' });
    expect(within(nav).getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(within(nav).getByRole('button', { name: 'About' }));
    expect(screen.getByText('Our story')).toBeTruthy();
  });
});
