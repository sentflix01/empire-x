/**
 * Settings on Studio's Live preview (Step 9 part 1, flag studio_inline_settings,
 * DECISIONS 2026-12-20): a section with switches, dates or opening hours gets a
 * Settings button in its toolbar that opens them with the form's controls; a
 * change goes to Studio as that field's new value. A sheet on the phone layout.
 * Part 2: each list item's settings from its own toolbar, saved as the whole
 * new list (one Undo step), with the form's groups hidden as the form hides them.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import axe from 'axe-core';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: {
  filterPage: vi.fn().mockResolvedValue({ items: [] }),
  // The owner's catalogue, for "Sell as product".
  filter: vi.fn().mockResolvedValue([{ id: 'p-teff', title: 'Teff flour 1 kg', price: 95, currency: 'ETB', status: 'active' }]),
} } }));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import { SECTION_TYPES } from '@/lib/builderSections';
import { itemSettingsFields, settingsFields } from '@/lib/inlineSettings';

const DATA = { title: 'Selam Taxi', subtitle: 'Day and night', heroCall: true, aboutTitle: 'Our story', aboutDesc: 'Since 2010', offerTitle: '20% off', offerEnds: '2027-01-15' };
const SECTIONS = ['hero', 'about', 'offer'];

function setup(over: Partial<PreviewEditing> = {}) {
  const editing: PreviewEditing = {
    selectedKey: null, activeSections: SECTIONS,
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onSettingChange: vi.fn(), ...over,
  };
  const utils = render(<BuilderPreview formData={DATA} activeSections={SECTIONS} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
  return { editing, ...utils };
}
const toolbar = (name: RegExp) => screen.getByRole('toolbar', { name });

const realRect = Element.prototype.getBoundingClientRect;
beforeEach(() => { Element.prototype.scrollIntoView = vi.fn(); Element.prototype.getBoundingClientRect = realRect; });

describe('which fields are settings', () => {
  it('switches, dates and opening hours; words, photos and lists are changed on the page', () => {
    const keys = (k: string) => settingsFields(SECTION_TYPES.find((s) => s.key === k)?.fields).map((f) => f.key);
    expect(keys('hero')).toEqual(['heroCall', 'heroWhatsApp']);
    expect(keys('offer')).toEqual(['offerEnds']);
    expect(keys('hours')).toEqual(['openingHours']);
    expect(keys('inventory_catalog')).toEqual(['showStock']);
    expect(keys('about')).toEqual([]);
    expect(settingsFields(undefined)).toEqual([]);
  });
});

describe('Settings in a section toolbar', () => {
  it('only sections with settings get the button, named after the section', () => {
    setup();
    expect(within(toolbar(/^Top of your page/)).getByRole('button', { name: 'Settings for Top of your page' })).toBeInTheDocument();
    expect(within(toolbar(/^Today's offer/)).getByRole('button', { name: "Settings for Today's offer" })).toBeInTheDocument();
    expect(within(toolbar(/^About/)).queryByRole('button', { name: /^Settings for/ })).toBeNull();
  });

  it('no button without the flag (Studio leaves onSettingChange out)', () => {
    setup({ onSettingChange: undefined });
    expect(screen.queryByRole('button', { name: /^Settings for/ })).toBeNull();
  });

  it('opens the switches as the form shows them, with their state, and a change goes to Studio', async () => {
    const { editing } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Settings for Top of your page' }));
    const panel = await screen.findByTestId('settings-panel');
    const call = within(panel).getByRole('switch', { name: 'Add a Call now button' });
    const whatsapp = within(panel).getByRole('switch', { name: 'Add a WhatsApp button' });
    expect(call).toHaveAttribute('aria-checked', 'true');
    expect(whatsapp).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(whatsapp);
    expect(editing.onSettingChange).toHaveBeenCalledWith('heroWhatsApp', true);
    expect(editing.onSelect).toHaveBeenCalledWith('hero');
    expect(screen.getByRole('dialog', { name: 'Settings: Top of your page' })).toBeInTheDocument();
    const results = await axe.run(screen.getByRole('dialog'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  it('a date: the offer\'s last day', async () => {
    const { editing } = setup();
    fireEvent.click(screen.getByRole('button', { name: "Settings for Today's offer" }));
    const panel = await screen.findByTestId('settings-panel');
    const day = within(panel).getByLabelText('Last day');
    expect(day).toHaveValue('2027-01-15');
    fireEvent.change(day, { target: { value: '2027-01-31' } });
    expect(editing.onSettingChange).toHaveBeenCalledWith('offerEnds', '2027-01-31');
  });

  it('on the phone layout the settings open in a sheet with a title and a close button', async () => {
    setup({ settingsSheet: true });
    fireEvent.click(screen.getByRole('button', { name: 'Settings for Top of your page' }));
    const sheet = await screen.findByRole('dialog', { name: 'Settings: Top of your page' });
    expect(within(sheet).getByRole('switch', { name: 'Add a Call now button' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });
});

const ITEMS = [
  { name: 'Teff flour', price: '90 ETB', unit: 'kg', availability: 'now' },
  { name: 'Honey', price: '600 ETB' },
];
const NAMES = ITEMS.map((i) => i.name);

function setupItems(over: Partial<PreviewEditing> = {}) {
  // Each card 100 px high; an element holding one item's name is that item's card (jsdom has no layout).
  Element.prototype.getBoundingClientRect = function rect(this: Element) {
    const own = NAMES.filter((n) => (this.textContent ?? '').includes(n));
    const i = own.length === 1 ? NAMES.indexOf(own[0]) : -1;
    const r = i >= 0 ? { left: 0, right: 300, top: i * 100, bottom: i * 100 + 90 } : { left: 0, right: 300, top: -1000, bottom: 5000 };
    return { ...r, width: r.right - r.left, height: r.bottom - r.top, x: r.left, y: r.top, toJSON: () => ({}) } as DOMRect;
  };
  const editing: PreviewEditing = {
    selectedKey: 'items', activeSections: ['items'],
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onListChange: vi.fn(), onSettingChange: vi.fn(), ...over,
  };
  const view = (e: PreviewEditing) => <BuilderPreview formData={{ itemsTitle: 'Things', items: ITEMS }} activeSections={['items']} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={e} />;
  const utils = render(view(editing));
  return Object.assign(editing, { rerenderWith: (more: Partial<PreviewEditing>) => utils.rerender(view({ ...editing, ...more })) });
}

describe('an item\'s settings', () => {
  it('the product it sells, choices, dates, switches and labels; groups the form hides stay hidden', () => {
    const items = SECTION_TYPES.find((s) => s.key === 'items')!.fields.find((f) => f.type === 'repeater')!.itemFields;
    expect(itemSettingsFields(items).map((f) => f.key)).toEqual(['product_id', 'unit', 'availability', 'availableFrom', 'repeatable', 'askFirst', 'exportLot']);
    expect(itemSettingsFields(items, { sell: false }).map((f) => f.key)).toEqual(['product_id', 'exportLot']);
    expect(itemSettingsFields(items, { sell: false, lot: false }).map((f) => f.key)).toEqual(['product_id']);
    const dishes = SECTION_TYPES.find((s) => s.key === 'menu')!.fields.find((f) => f.type === 'repeater')!.itemFields;
    expect(itemSettingsFields(dishes).map((f) => f.key)).toEqual(['tags', 'product_id']);
  });

  it('each item toolbar has Settings; a change saves the whole list with only that item changed', async () => {
    const editing = setupItems();
    fireEvent.click(await screen.findByRole('button', { name: 'Settings for Teff flour' }));
    const panel = await screen.findByTestId('settings-panel');
    const unit = within(panel).getByLabelText('Sold by');
    expect(unit).toHaveValue('kg');
    expect(document.querySelectorAll('#items-0-unit').length).toBe(0); // its own ids, not the form's
    fireEvent.change(within(panel).getByLabelText('Availability'), { target: { value: 'preorder' } });
    expect(editing.onListChange).toHaveBeenLastCalledWith('items', [{ ...ITEMS[0], availability: 'preorder' }, ITEMS[1]]);
    fireEvent.click(within(panel).getByRole('switch', { name: 'Ask before buying (no Buy button)' }));
    expect(editing.onListChange).toHaveBeenLastCalledWith('items', [{ ...ITEMS[0], askFirst: true }, ITEMS[1]]);
    expect(editing.onSelect).toHaveBeenCalledWith('items');
    expect(screen.getByRole('dialog', { name: 'Settings: Teff flour' })).toBeInTheDocument();
    const results = await axe.run(screen.getByRole('dialog'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  it('a hidden item toolbar takes no clicks, so it cannot catch a tap meant for the shown one', async () => {
    setupItems();
    await screen.findByRole('button', { name: 'Settings for Teff flour' });
    const bars = Array.from(document.querySelectorAll<HTMLElement>('[data-item-toolbar]'));
    expect(bars).toHaveLength(2);
    for (const bar of bars) expect(bar.className).toContain('pointer-events-none');
    fireEvent.click(screen.getByText('Honey'));
    expect(document.querySelector<HTMLElement>('[data-item-toolbar="1"]')!.className).not.toContain('pointer-events-none');
    expect(document.querySelector<HTMLElement>('[data-item-toolbar="0"]')!.className).toContain('pointer-events-none');
  });

  it('on a section not chosen yet, the first tap on an item shows that item\'s buttons', async () => {
    const editing = setupItems({ selectedKey: null });
    expect(document.querySelector('[data-item-toolbar]')).toBeNull();
    fireEvent.click(screen.getByText('Honey'));
    expect(editing.onSelect).toHaveBeenCalledWith('items');
    editing.rerenderWith({ selectedKey: 'items' }); // Studio chooses the section
    const bar = await screen.findByRole('toolbar', { name: 'Item: Honey' });
    expect(bar.className).not.toContain('pointer-events-none');
    expect(screen.getByRole('toolbar', { name: 'Item: Teff flour' }).className).toContain('pointer-events-none');
  });

  it('after a tap, a "mouse leave" the browser sends for the finger does not hide the item\'s buttons', async () => {
    setupItems();
    await screen.findByRole('toolbar', { name: 'Item: Honey' });
    const honey = screen.getByText('Honey');
    const frame = honey.closest('[data-preview-section]') as HTMLElement;
    fireEvent.pointerDown(honey, { pointerType: 'touch' });
    fireEvent.click(honey);
    fireEvent.mouseLeave(frame);
    expect(screen.getByRole('toolbar', { name: 'Item: Honey' }).className).not.toContain('pointer-events-none');
    // A mouse that leaves the section does hide them.
    fireEvent.pointerDown(honey, { pointerType: 'mouse' });
    fireEvent.mouseLeave(frame);
    expect(screen.getByRole('toolbar', { name: 'Item: Honey' }).className).toContain('pointer-events-none');
  });

  it('"Sell as product" links the item to one of the owner\'s catalogue products', async () => {
    const editing = setupItems();
    fireEvent.click(await screen.findByRole('button', { name: 'Settings for Honey' }));
    const panel = await screen.findByTestId('settings-panel');
    const pick = within(panel).getByLabelText('Sell as product (optional)');
    await within(pick).findByRole('option', { name: /Teff flour 1 kg · 95 ETB/ });
    fireEvent.change(pick, { target: { value: 'p-teff' } });
    expect(editing.onListChange).toHaveBeenLastCalledWith('items', [ITEMS[0], { ...ITEMS[1], product_id: 'p-teff' }]);
  });

  it('no item Settings without the flag', async () => {
    setupItems({ onSettingChange: undefined });
    await screen.findByRole('button', { name: /^Move Teff flour later/ });
    expect(screen.queryByRole('button', { name: 'Settings for Teff flour' })).toBeNull();
  });
});

/**
 * Step 11 (flag studio_settings_beside, DECISIONS 2026-12-21): on a computer
 * or tablet the panel opens beside its section, over the form column, when a
 * whole panel fits there, so it does not cover the page it changes. jsdom has
 * no layout, so the section's place is given; the browser test checks the rest.
 */
describe('Step 11: the Settings panel beside its section', () => {
  const rect = (left: number) => ({ left, top: 200, right: left + 500, bottom: 500, width: 500, height: 300, x: left, y: 200, toJSON: () => ({}) }) as DOMRect;
  const placeSections = (left: number) => {
    Element.prototype.getBoundingClientRect = function (this: Element) {
      return this.matches('[data-preview-section]') ? rect(left) : rect(0);
    };
  };
  const openHero = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Settings for Top of your page' }));
    return screen.getByRole('dialog');
  };

  it('fits beside the section only when a whole panel fits before it', async () => {
    const { besidePlace } = await import('@/components/showroom/studio/SectionSettings');
    expect(besidePlace(rect(608), 1440)).toBe('left'); // 608 − 12 − 352 = 244
    expect(besidePlace(rect(372), 1440)).toBe('left'); // exactly 8 left at the edge
    expect(besidePlace(rect(371), 1440)).toBeNull();
    expect(besidePlace(rect(40), 1440)).toBeNull(); // the preview alone
    expect(besidePlace(rect(350), 360)).toBe('left'); // a narrow window: a narrower panel (328)
    expect(besidePlace(rect(347), 360)).toBeNull();
    expect(besidePlace(null, 1440)).toBeNull();
  });

  it('opens beside the section when there is room', () => {
    placeSections(608);
    setup({ settingsBeside: true });
    expect(openHero()).toHaveAttribute('data-placement', 'beside');
  });

  it('opens below the button without room, and with the flag off', () => {
    placeSections(40);
    const { unmount } = setup({ settingsBeside: true });
    expect(openHero()).toHaveAttribute('data-placement', 'below');
    unmount();
    placeSections(608);
    setup({ settingsBeside: false });
    expect(openHero()).toHaveAttribute('data-placement', 'below');
  });

  it('the phone layout keeps its sheet', () => {
    placeSections(608);
    setup({ settingsBeside: true, settingsSheet: true });
    expect(openHero()).not.toHaveAttribute('data-placement');
  });
});
