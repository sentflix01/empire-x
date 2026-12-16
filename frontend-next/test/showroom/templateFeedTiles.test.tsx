/**
 * Studio's template step shows each template as its business feed card, with
 * a Starter | Premium switch and a grid size control (owner, 14 Dec 2026),
 * and a site's cover picture is its top photo first (DECISIONS 2026-12-14).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

// One stable object, as Next gives while the address does not change.
const nav = vi.hoisted(() => ({ params: new URLSearchParams('step=2&category=Health%20%26%20Medical'), router: { replace: () => {}, push: () => {} } }));
vi.mock('next/navigation', () => ({
  useRouter: () => nav.router,
  useSearchParams: () => nav.params,
}));
const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: api }));
vi.mock('@/views/ShowroomCreate', () => ({ default: () => <div /> }));
vi.mock('@/components/showroom/BuilderPreview', () => ({ default: () => <div /> }));

import ShowroomWizard from '@/views/ShowroomWizard';
import BusinessSpotlight from '@/components/feed/BusinessSpotlight';
import { showroomCoverImage } from '@/lib/showroomCover';
import { smallSamplePhoto, templateFeedBusiness } from '@/lib/templateFeedPreview';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { GRID_STORAGE_KEY, gridBand } from '@/components/showroom/TemplateGridSize';

Element.prototype.scrollTo = function scrollTo() {};
Element.prototype.scrollIntoView = function scrollIntoView() {};
Object.defineProperty(window, 'matchMedia', {
  configurable: true,
  value: () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }),
});

const HERO = 'https://images.example.test/hero.jpg';
const ABOUT = 'https://images.example.test/about.jpg';
const GALLERY = 'https://images.example.test/gallery.jpg';

describe('cover picture (top photo, then About, then Gallery)', () => {
  it('uses the top photo first', () => {
    expect(showroomCoverImage({ heroImage: HERO, aboutImage: ABOUT, galleryImages: [{ url: GALLERY }] }, ['hero', 'about', 'gallery'])).toBe(HERO);
  });
  it('falls back to About, then the first gallery photo', () => {
    expect(showroomCoverImage({ aboutImage: ABOUT, galleryImages: [{ url: GALLERY }] })).toBe(ABOUT);
    expect(showroomCoverImage({ galleryImages: [{ url: 'javascript:alert(1)' }, { url: GALLERY }] })).toBe(GALLERY);
  });
  it('skips the top photo when the page does not show the top section, and unusable addresses', () => {
    expect(showroomCoverImage({ heroImage: HERO, aboutImage: ABOUT }, ['about'])).toBe(ABOUT);
    expect(showroomCoverImage({ heroImage: 'http://insecure.test/x.jpg' })).toBeUndefined();
    expect(showroomCoverImage({ heroImage: '//evil.test/x.jpg' })).toBeUndefined();
    expect(showroomCoverImage({})).toBeUndefined();
  });
});

describe('template feed card data', () => {
  it('loads sample photos small, and leaves other addresses alone', () => {
    const sample = 'https://images.unsplash.com/photo-1?ixid=abc&w=1600&q=80&nb-sample=1';
    expect(smallSamplePhoto(sample, 640)).toContain('w=640');
    expect(smallSamplePhoto(sample.replace('w=1600', 'w=200'), 640)).toContain('w=200');
    expect(smallSamplePhoto('https://images.unsplash.com/photo-1?w=1600', 640)).toContain('w=1600');
  });

  it('builds the card the published site would get', () => {
    const [starter] = getShowroomTemplateSamples('Eye Care & Optical', 'Health & Medical');
    const biz = templateFeedBusiness(starter, { templateId: 'eye-care-optical', category: 'Health & Medical' });
    expect(biz.business_name).toBe(String(starter.formData.title));
    expect(biz.business_category).toBe('Health & Medical');
    expect(biz.business_cover_url).toMatch(/^https:\/\/images\.unsplash\.com\/.*w=640.*nb-sample=1/);
    const sections = JSON.parse(biz.business_sections);
    expect(sections.map((s: { type: string }) => s.type)).toEqual(starter.activeSections);
    // No sample photo in the strip is loaded wider than the small size.
    const widths = [...biz.business_sections.matchAll(/[?&]w=(\d+)/g)].map((m) => Number(m[1]));
    expect(widths.every((w) => w <= 320)).toBe(true);
  });

  it('every template sample (300 types x 2) has a cover picture in the feed', () => {
    const missing: string[] = [];
    for (const c of BUSINESS_TAXONOMY) for (const s of c.subcategories) for (const type of s.types) {
      for (const sample of getShowroomTemplateSamples(type, c.name)) {
        const biz = templateFeedBusiness(sample, { templateId: type, category: c.name });
        if (!biz.business_cover_url) missing.push(`${type} (${sample.id})`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('Spotlight on a template sample', () => {
  it('never asks the server for products', () => {
    api.get.mockClear();
    render(<BusinessSpotlight sections={[]} spotlightMode={null} spotlightSectionIds={[]} themeColor="#2563EB" ownerId="" businessId={null} eager noProducts />);
    expect(api.get).not.toHaveBeenCalledWith('/api/products', expect.anything());
  });
});

describe('template step', () => {
  beforeEach(() => {
    window.localStorage.clear();
    api.get.mockReset();
    api.get.mockResolvedValue({ data: { enabled_for_user: true } });
  });

  const tileFor = (name: string) => screen.getAllByTestId('template-tile').find((t) => within(t).queryByRole('button', { name: new RegExp(`^${name}`) }))!;

  it('shows each template as a display-only feed card with its own sample', () => {
    render(<ShowroomWizard />);
    const tile = tileFor('Dental Clinic');
    const card = within(tile).getByTestId('template-feed-card');
    // Display-only except the Spotlight's tabs, arrows and dots (owner, 16 Dec 2026).
    expect(card.hasAttribute('inert')).toBe(false);
    expect(card.querySelector('h3')?.closest('[inert]')).not.toBeNull();
    expect(card.querySelector('ul')?.hasAttribute('inert')).toBe(true);
    expect(within(card).getByRole('link', { name: /See all/ }).hasAttribute('inert')).toBe(true);
    expect(card.querySelector('[role="tab"]')?.closest('[inert]')).toBeNull();
    expect(card.querySelector('h3')?.textContent).toBeTruthy();
    // The feed card's cover picture is the sample's top photo.
    expect(card.querySelector('img')?.getAttribute('src')).toMatch(/images\.unsplash\.com/);
    expect(api.get).not.toHaveBeenCalledWith('/api/products', expect.anything());
  });

  it('a tab switches the section shown without selecting the template; the card itself still selects it', () => {
    render(<ShowroomWizard />);
    const tile = tileFor('Dental Clinic');
    const card = within(tile).getByTestId('template-feed-card');
    const tabs = within(card).getAllByRole('tab');
    expect(tabs.length).toBeGreaterThan(1);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(tabs[1]);
    expect(within(card).getAllByRole('tab')[1]).toHaveAttribute('aria-selected', 'true');
    expect(within(tileFor('Dental Clinic')).getByRole('button', { name: /^Dental Clinic/ })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(card.querySelector('h3')!);
    expect(within(tileFor('Dental Clinic')).getByRole('button', { name: /^Dental Clinic/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('credits the photographers of the photos the card shows, and a credit link does not select the template', async () => {
    render(<ShowroomWizard />);
    const tile = tileFor('Dental Clinic');
    const credits = await within(tile).findByTestId('sample-photo-credits');
    expect(credits.textContent).toMatch(/^Photos?: .+ on Unsplash\.$/);
    const shown = Array.from(within(tile).getByTestId('template-feed-card').querySelectorAll('img'), (i) => i.getAttribute('src'));
    expect(shown.length).toBeGreaterThan(0);
    const links = within(credits).getAllByRole('link');
    expect(links.at(-1)).toHaveAttribute('href', 'https://unsplash.com/?utm_source=nodbusiness&utm_medium=referral');
    expect(links[0].getAttribute('href')).toMatch(/^https:\/\/unsplash\.com\/@/);
    fireEvent.click(links[0]);
    expect(within(tileFor('Dental Clinic')).getByRole('button', { name: /^Dental Clinic/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('Starter | Premium only switches the view; the name button selects the template', () => {
    render(<ShowroomWizard />);
    const tile = tileFor('Dental Clinic');
    const nameButton = within(tile).getByRole('button', { name: /^Dental Clinic/ });
    const premium = within(tile).getByRole('button', { name: 'Premium' });
    expect(within(tile).getByRole('button', { name: 'Starter' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(premium);
    expect(premium).toHaveAttribute('aria-pressed', 'true');
    expect(nameButton).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(nameButton);
    expect(within(tileFor('Dental Clinic')).getByRole('button', { name: /^Dental Clinic/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('lets the person choose how many templates fit in a row, within limits, and remembers it', () => {
    render(<ShowroomWizard />);
    const grid = screen.getByTestId('template-grid');
    // jsdom measures no width, so the window width (1024 px: laptop) is used.
    expect(gridBand(1024)).toBe('laptop');
    expect(screen.getByText('3 per row')).toBeInTheDocument();
    expect(grid.style.gridTemplateColumns).toBe('repeat(3, minmax(0px, 1fr))');

    const more = screen.getByRole('button', { name: 'Show more, smaller templates per row' });
    const fewer = screen.getByRole('button', { name: 'Show fewer, bigger templates per row' });
    for (let i = 0; i < 5; i++) fireEvent.click(more);
    expect(screen.getByText('6 per row')).toBeInTheDocument();
    expect(more).toBeDisabled();
    expect(JSON.parse(window.localStorage.getItem(GRID_STORAGE_KEY) ?? '{}')).toEqual({ laptop: 6 });

    for (let i = 0; i < 6; i++) fireEvent.click(fewer);
    expect(screen.getByText('2 per row')).toBeInTheDocument();
    expect(fewer).toBeDisabled();
    expect(grid.style.gridTemplateColumns).toBe('repeat(2, minmax(0px, 1fr))');
  });

  it('starts from the remembered size, and still works when storage is blocked', () => {
    window.localStorage.setItem(GRID_STORAGE_KEY, JSON.stringify({ laptop: 5 }));
    const { unmount } = render(<ShowroomWizard />);
    expect(screen.getByText('5 per row')).toBeInTheDocument();
    unmount();

    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    render(<ShowroomWizard />);
    expect(screen.getByText('3 per row')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show more, smaller templates per row' }));
    expect(screen.getByText('4 per row')).toBeInTheDocument();
    getItem.mockRestore();
    setItem.mockRestore();
  });
});
