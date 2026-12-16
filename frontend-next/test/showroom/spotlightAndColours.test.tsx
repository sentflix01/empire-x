/**
 * Studio audit 2026-11-14 (owner's report on the Feed Spotlight and colours):
 * - every chosen section is offered only if the strip can draw it, can be
 *   reordered, and is flagged when it has no content yet;
 * - a change is saved even when the panel closes at once; a failed save says so;
 * - the preview counts the tabs that will really show;
 * - spotlight tabs work with the keyboard;
 * - owners can pick any colours; the site's own colours show as selected;
 * - the hero button stays readable on a light colour.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, within, waitFor } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

const api = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiFetch: api.apiFetch, default: { get: vi.fn().mockResolvedValue({ data: { products: [] } }) } }));

import FeedSpotlightPanel from '@/components/showroom/studio/FeedSpotlightPanel';
import FeedSpotlightPreview from '@/components/showroom/studio/FeedSpotlightPreview';
import BusinessSpotlight from '@/components/feed/BusinessSpotlight';
import { StyleMenu } from '@/components/showroom/studio/StudioMenus';
import SectionRenderer from '@/components/showroom/SectionRenderer';
import { contrastRatio } from '@/lib/contrast';

const sections = [
  { type: 'hero', title: 'Selam' },
  { type: 'about', aboutDesc: 'Family shop since 1998' },
  { type: 'items', items: [{ name: 'Scarf', price: '850 ETB' }] },
  { type: 'stats', stats: [{ number: '500+', label: 'Customers served' }] },
  { type: 'faq', faqs: [] },
  { type: 'rooms', roomsTitle: 'Rooms' },
  { type: 'contact', phone: '+251911000000' },
];
const active = sections.map((s) => s.type);

beforeEach(() => { api.apiFetch.mockReset(); api.apiFetch.mockResolvedValue({ ok: true, status: 200 }); });

describe('FeedSpotlightPanel', () => {
  const renderPanel = (props: Partial<React.ComponentProps<typeof FeedSpotlightPanel>> = {}) => render(
    <FeedSpotlightPanel showroomId="s1" activeSections={active} sections={sections} initialMode="carousel"
      initialSectionIds={['about', 'items']} initialCarouselCount={1} themeColor="#2563eb"
      onClose={vi.fn()} onSaved={vi.fn()} onPreviewChange={vi.fn()} {...props} />,
  );

  it('offers only sections the strip can draw, and flags empty ones', () => {
    renderPanel();
    const labels = screen.getAllByRole('checkbox').map((c) => c.closest('label')?.textContent ?? '');
    // Rooms can be a tab since 15 Dec 2026 (every section a template uses); it says what it needs.
    expect(labels.find((l) => /Rooms/.test(l))).toMatch(/No content yet\. Write what every room has\./);
    // What the card already shows is never offered.
    expect(labels.some((l) => /Contact/.test(l))).toBe(false);
    expect(labels.some((l) => /Hero|Top of page/.test(l))).toBe(false);
    expect(labels.find((l) => /Questions/.test(l))).toMatch(/No content yet\. Add at least one question\./);
  });

  // Owner, 16 Nov 2026: ticking an empty section looked like it did nothing.
  it('says what an empty ticked section needs and opens it with "Fill it in" after saving', async () => {
    const onFillSection = vi.fn(); const onClose = vi.fn();
    renderPanel({ onFillSection, onClose, initialSectionIds: ['about', 'faq'] });
    fireEvent.click(screen.getByRole('button', { name: 'Fill in Questions & answers' }));
    await waitFor(() => expect(onFillSection).toHaveBeenCalledWith('faq'));
    expect(api.apiFetch).toHaveBeenCalledWith('/api/showrooms/s1/spotlight', expect.objectContaining({ method: 'PATCH' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('explains an expired or unwritten offer', () => {
    const withOffer = [...sections, { type: 'offer', offerTitle: '', offerEnds: '2026-10-28' }];
    renderPanel({ activeSections: withOffer.map((x) => x.type), sections: withOffer, initialSectionIds: ['offer'] });
    expect(screen.getByTestId('spotlight-missing-offer').textContent).toMatch(/Write the offer/);
  });

  it("reorders chosen tabs and tells the preview the owner's order", () => {
    const onPreviewChange = vi.fn();
    renderPanel({ onPreviewChange });
    fireEvent.click(screen.getByRole('button', { name: /Move Things you sell earlier/ }));
    expect(onPreviewChange).toHaveBeenLastCalledWith('carousel', ['items', 'about']);
  });

  const tick = (label: RegExp) => fireEvent.click(screen.getAllByRole('checkbox').find((c) => label.test(c.closest('label')?.textContent ?? ''))!);

  it('saves only when the owner presses Save, then closes', async () => {
    const onClose = vi.fn(); const onSaved = vi.fn();
    renderPanel({ onClose, onSaved });
    const save = screen.getByRole('button', { name: /^Save$/ });
    expect((save as HTMLButtonElement).disabled).toBe(true); // nothing changed yet
    tick(/Our numbers/);
    expect(api.apiFetch).not.toHaveBeenCalled(); // no auto-save
    expect(screen.getByTestId('spotlight-status').textContent).toMatch(/not saved yet/);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Save$/ })); });
    expect(api.apiFetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(api.apiFetch.mock.calls[0][1].body));
    expect(body.spotlight_section_ids).toEqual(['about', 'items', 'stats']);
    expect(onSaved).toHaveBeenCalledWith('carousel', ['about', 'items', 'stats'], 1);
    expect(onClose).toHaveBeenCalled();
  });

  it('Cancel restores the saved choice in the preview and saves nothing', () => {
    const onClose = vi.fn(); const onPreviewChange = vi.fn();
    renderPanel({ onClose, onPreviewChange });
    tick(/Our numbers/);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onPreviewChange).toHaveBeenLastCalledWith('carousel', ['about', 'items']);
    expect(api.apiFetch).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('asks before closing with unsaved changes, and closes at once when there are none', () => {
    const onClose = vi.fn();
    const { unmount } = renderPanel({ onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Close Feed Spotlight' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount(); onClose.mockClear();
    renderPanel({ onClose });
    tick(/Our numbers/);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog', { name: /Save your changes/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close Feed Spotlight' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(api.apiFetch).not.toHaveBeenCalled();
  });

  it('keeps the choice in Studio when the site is not saved yet', async () => {
    const onSaved = vi.fn(); const onClose = vi.fn();
    renderPanel({ showroomId: undefined, onSaved, onClose });
    tick(/Our numbers/);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Save/ })); });
    expect(api.apiFetch).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalledWith('carousel', ['about', 'items', 'stats'], 1);
    expect(onClose).toHaveBeenCalled();
  });

  it('reports a refused save, stays open, and offers Try again', async () => {
    api.apiFetch.mockResolvedValue({ ok: false, status: 422 });
    const onClose = vi.fn();
    renderPanel({ onClose });
    tick(/Our numbers/);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Save$/ })); });
    expect(await screen.findByText(/Could not save/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('FeedSpotlightPreview', () => {
  it('counts the tabs that will really show and names the empty ones', () => {
    render(<FeedSpotlightPreview sections={sections} spotlightMode="carousel" spotlightSectionIds={['about', 'items', 'stats', 'faq']}
      themeColor="#2563eb" themeColor2="#7c3aed" businessName="Selam" ownerId="o1" />);
    // Owner, 17 Nov 2026: the preview shows every ticked section as a tab; empty ones are dashed.
    expect(screen.getByText('4 tabs')).toBeTruthy();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['About', 'Items', 'Numbers', 'FAQ (no content yet)']);
    fireEvent.click(screen.getByRole('tab', { name: /FAQ/ }));
    expect(screen.getByTestId('spotlight-todo-faq').textContent).toMatch(/Add at least one question/);
    expect(screen.getByTestId('spotlight-empty-note').textContent).toMatch(/visitors see .See more on our page. there/);
  });

  it('"Fill it in" on a dashed tab opens that section', () => {
    const onFillSection = vi.fn();
    render(<FeedSpotlightPreview sections={sections} spotlightMode="carousel" spotlightSectionIds={['faq', 'about']}
      themeColor="#2563eb" businessName="Selam" ownerId="o1" onFillSection={onFillSection} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fill in FAQ' }));
    expect(onFillSection).toHaveBeenCalledWith('faq');
  });

  it('draws the sections it is given as they are now (the latest content, not samples)', () => {
    const latest = [{ type: 'items', itemsTitle: 'Things you sell', items: [{ name: 'Linen dress, new season', price: 'ETB 3,100' }] }];
    render(<FeedSpotlightPreview sections={latest} spotlightMode="single" spotlightSectionIds={['items']}
      themeColor="#2563eb" businessName="Selam" ownerId="o1" />);
    expect(screen.getByText('Linen dress, new season')).toBeTruthy();
    expect(screen.queryByText('Product One')).toBeNull();
  });

  it('says when the live site does not have these changes yet', () => {
    const { rerender } = render(<FeedSpotlightPreview sections={sections} spotlightMode="carousel" spotlightSectionIds={['about']}
      themeColor="#2563eb" businessName="Selam" ownerId="o1" />);
    expect(screen.queryByTestId('spotlight-unpublished-note')).toBeNull();
    rerender(<FeedSpotlightPreview sections={sections} spotlightMode="carousel" spotlightSectionIds={['about']}
      themeColor="#2563eb" businessName="Selam" ownerId="o1" unpublishedChanges />);
    expect(screen.getByTestId('spotlight-unpublished-note').textContent).toMatch(/Tap Update/);
  });
});

describe('BusinessSpotlight tabs', () => {
  // Owner, 17 Nov 2026: the feed shows every ticked tab, like the preview.
  it('shows visitors every ticked tab: an empty one says "See more on our page", never a dashed card', () => {
    render(<BusinessSpotlight sections={sections} spotlightMode="carousel" spotlightSectionIds={['faq', 'about']}
      themeColor="#2563eb" ownerId="o1" eager visitHref="/showroom/selam" />);
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['FAQ', 'About']);
    expect(screen.queryByTestId('spotlight-todo-faq')).toBeNull();
    expect(screen.getByTestId('spotlight-visit-faq').textContent).toMatch(/See more on our page/);
    expect(screen.getByRole('link', { name: /Visit/ }).getAttribute('href')).toBe('/showroom/selam');
  });

  it('shows the business description in an empty About tab, as the website does', () => {
    render(<BusinessSpotlight sections={[{ type: 'about', aboutDesc: '' }, { type: 'faq', faqs: [{ question: 'Open Sunday?', answer: 'Yes' }] }]}
      spotlightMode="carousel" spotlightSectionIds={['about', 'faq']} themeColor="#2563eb" ownerId="o1" eager
      profile={{ business_description: 'Premium toys for children.' }} />);
    expect(screen.getByText('Premium toys for children.')).toBeTruthy();
  });

  it('plays the video inside the card when its picture is pressed', () => {
    const video = [{ type: 'video', vidTitle: 'Our story', vidUrl: 'https://youtu.be/ooQfMOk-7Rk' }];
    const { container } = render(<BusinessSpotlight sections={video} spotlightMode="single" spotlightSectionIds={['video']}
      themeColor="#2563eb" ownerId="o1" eager />);
    expect(container.querySelector('img')?.getAttribute('src')).toContain('i.ytimg.com/vi/ooQfMOk-7Rk');
    fireEvent.click(screen.getByRole('button', { name: 'Play video: Our story' }));
    const frame = container.querySelector('iframe');
    expect(frame?.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/ooQfMOk-7Rk?autoplay=1&rel=0');
    expect(frame?.getAttribute('title')).toBe('Our story');
  });

  it("shows every chosen section with content in the owner's order, and the arrow keys move between tabs", () => {
    render(<BusinessSpotlight sections={sections} spotlightMode="carousel" spotlightSectionIds={['about', 'items', 'stats']}
      themeColor="#2563eb" ownerId="o1" eager />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['About', 'Items', 'Numbers']);
    expect(screen.getByRole('tabpanel')).toBeTruthy();
    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Items' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Items' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Numbers' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Numbers' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'About' }).getAttribute('aria-selected')).toBe('true');
  });
});

describe('StyleMenu colours', () => {
  const baseProps = { font: 'Inter', onFont: vi.fn(), darkEditor: false, onDarkEditor: vi.fn(), whatsapp: false, onWhatsapp: vi.fn(), previewMode: 'desktop' as const, onPreviewMode: vi.fn() };
  const open = (colors: [string, string], onColors = vi.fn()) => {
    render(<StyleMenu {...baseProps} colors={colors} onColors={onColors} />);
    fireEvent.click(screen.getByRole('button', { name: /Style/ }));
    return onColors;
  };

  it("shows a template's own colours as selected", () => {
    open(['#b8860b', '#d4a843']);
    expect(screen.getByTestId('custom-colour-swatch')).toBeTruthy();
  });

  it('picks colours by sight and name, no code needed (owner, 15 Nov 2026)', () => {
    const onColors = open(['#2563EB', '#7C3AED']);
    expect(screen.getByTestId('main-colour-name').textContent).toBe('Blue');
    expect(screen.getByTestId('second-colour-name').textContent).toBe('Purple');
    // No colour codes on show until asked for.
    expect(screen.queryByLabelText('Main colour code')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Change main colour/ }));
    const grid = screen.getByRole('radiogroup', { name: 'Main colour: pick a colour' });
    fireEvent.click(within(grid).getByRole('radio', { name: 'Deep teal' }));
    expect(onColors).toHaveBeenLastCalledWith('#0f766e', '#7C3AED');
    // The device's full picker for any other colour.
    fireEvent.change(screen.getByLabelText('Main colour: any other colour'), { target: { value: '#ff6600' } });
    expect(onColors).toHaveBeenLastCalledWith('#ff6600', '#7C3AED');
  });

  it('arrow keys move through the colours', () => {
    const onColors = open(['#2563EB', '#7C3AED']);
    fireEvent.click(screen.getByRole('button', { name: /Change main colour/ }));
    const current = screen.getByRole('radio', { name: 'Blue' });
    expect(current.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(current, { key: 'ArrowRight' });
    expect(onColors).toHaveBeenLastCalledWith('#7c3aed', '#7C3AED');
  });

  it('a brand colour code is still possible, folded away and checked', () => {
    const onColors = open(['#2563EB', '#7C3AED']);
    fireEvent.click(screen.getByRole('button', { name: /Change second colour/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Have a brand colour code?' }));
    const code = screen.getByLabelText('Second colour code');
    fireEvent.change(code, { target: { value: '#12' } });
    expect(code.getAttribute('aria-invalid')).toBe('true');
    fireEvent.blur(code);
    expect(onColors).not.toHaveBeenCalled();
    fireEvent.change(code, { target: { value: '222222' } });
    fireEvent.keyDown(code, { key: 'Enter' });
    expect(onColors).toHaveBeenLastCalledWith('#2563EB', '#222222');
  });

  it('offers a single colour', () => {
    const onColors = open(['#2563EB', '#7C3AED']);
    fireEvent.click(screen.getByRole('switch', { name: 'Use one colour' }));
    expect(onColors).toHaveBeenLastCalledWith('#2563EB', '#2563EB');
  });

  it('explains how a light colour stays readable', () => {
    open(['#ffe066', '#fff3b0']);
    expect(screen.getByText(/light colour/)).toBeTruthy();
  });
});

describe('hero on a light colour', () => {
  it('keeps the button text readable (WCAG AA)', () => {
    render(<SectionRenderer section={{ type: 'hero', title: 'Sunny', cta: 'Order now', heroBg: '#ffe066', heroBg2: '#fff3b0' } as any} sectionIndex={0} profile={{}} ctaTarget="#section-1" />);
    const button = screen.getByRole('link', { name: 'Order now' });
    expect(button.querySelector('button')).toBeNull();
    const color = button.style.color;
    const hex = color.startsWith('#') ? color : `#${(color.match(/\d+/g) ?? []).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
    expect(contrastRatio(hex, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });
});
