/**
 * The last words on the page (Step 10, flag studio_page_words, DECISIONS
 * 2026-12-21). Part 1: facts drawn inside a longer line ("2019 · 85,000 km ·
 * Diesel", "Licence no. 4512") are each drawn in their own element, so Studio's
 * Live preview can type over them like other words. The line reads the same.
 * With the flag off, Studio finds what it found before.
 * Part 2: words the page does not show (a room's rules, an item's choices, a
 * branch's phone) are in the section's or the item's Settings panel, and the
 * Words menu opens it at them instead of the form.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import axe from 'axe-core';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }), filter: vi.fn().mockResolvedValue([]) } } }));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import { FactSpansProvider, FactsLine, ValueIn } from '@/components/showroom/ValueText';
import { lotFacts, lotLine } from '@/lib/agriculture';
import { getSectionType } from '@/lib/builderSections';
import { itemPageWordFields, pageWordFields } from '@/lib/inlineSettings';
import { HeldValue } from '@/components/showroom/studio/SectionSettings';

class RO { observe() {} disconnect() {} unobserve() {} }
beforeEach(() => {
  (globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
  Element.prototype.scrollIntoView = vi.fn();
});

describe('facts drawn one by one', () => {
  it('in Studio, a line of facts reads as before, each fact in its own span', () => {
    const { container } = render(<FactSpansProvider on><p><FactsLine facts={['2019', '85,000 km', { text: '120 bags', value: '120' }]} /></p></FactSpansProvider>);
    expect(container.textContent).toBe('2019 · 85,000 km · 120 bags');
    const spans = Array.from(container.querySelectorAll('p > [data-fact]')).map((s) => s.textContent);
    expect(spans).toEqual(['2019', '85,000 km', '120 bags']);
    expect(container.querySelector('p > [data-fact] > [data-fact]')?.textContent).toBe('120');
  });

  it('in Studio, a value inside a sentence gets its own span; a sentence without it is drawn as it is', () => {
    const { container, rerender } = render(<FactSpansProvider on><p><ValueIn text="Licence no. 4512" value="4512" /></p></FactSpansProvider>);
    expect(container.textContent).toBe('Licence no. 4512');
    expect(container.querySelector('[data-fact]')?.textContent).toBe('4512');
    rerender(<FactSpansProvider on><p><ValueIn text="Licence pending" value="4512" /></p></FactSpansProvider>);
    expect(container.textContent).toBe('Licence pending');
    expect(container.querySelector('[data-fact]')).toBeNull();
  });

  it('on the published site the line is one piece of text, as before (screen readers read it as one)', () => {
    const { container } = render(<><p id="a"><FactsLine facts={['2019', { text: '120 bags', value: '120' }]} /></p><p id="b"><ValueIn text="Licence no. 4512" value="4512" /></p></>);
    for (const [id, text] of [['a', '2019 · 120 bags'], ['b', 'Licence no. 4512']]) {
      const p = container.querySelector(`#${id}`)!;
      expect(p.childNodes).toHaveLength(1);
      expect(p.textContent).toBe(text);
    }
    expect(container.querySelector('span')).toBeNull();
  });

  it('the coffee lot line is unchanged for orders, and its facts carry the values', () => {
    const item = { name: 'Gedeb', origin: 'Gedeb', grade: 'Grade 1', bags: '120', score: '87.5' };
    expect(lotLine(item)).toBe('Gedeb · Grade 1 · 120 bags · Score 87.5');
    expect(lotFacts(item)).toEqual(['Gedeb', 'Grade 1', { text: '120 bags', value: '120' }, { text: 'Score 87.5', value: '87.5' }]);
  });
});

const CARS = [
  { name: 'Toyota Vitz', price: '1,200,000 ETB', year: '2019', mileage: '85,000 km', fuel: 'Petrol', gearbox: 'Automatic', duty: 'Duty paid' },
  { name: 'Suzuki Dzire', price: '1,500,000 ETB', year: '2021', mileage: '40,000 km', fuel: 'Petrol', gearbox: 'Manual' },
];

function setup(pageWords: boolean, sectionKey = 'vehicles_for_sale', formData: Record<string, unknown> = { vehiclesTitle: 'Cars for sale', vehicles: CARS }) {
  const editing: PreviewEditing = {
    selectedKey: sectionKey, activeSections: [sectionKey],
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onFieldChange: vi.fn(), onTypingStart: vi.fn(), onFieldRevert: vi.fn(), listText: true, pageWords,
  };
  const utils = render(<BuilderPreview formData={formData} activeSections={[sectionKey]} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
  return { editing, ...utils };
}

describe('typing over a fact on the page', () => {
  it('each fact of each car can be typed over, and the second car\'s "Petrol" is its own', () => {
    const { container } = setup(true);
    for (const k of ['year', 'mileage', 'fuel', 'gearbox', 'duty']) {
      expect(container.querySelector(`[data-inline-field="vehicles.0.${k}"]`)?.textContent).toBe((CARS[0] as Record<string, string>)[k]);
    }
    const fuel0 = container.querySelector('[data-inline-field="vehicles.0.fuel"]');
    const fuel1 = container.querySelector('[data-inline-field="vehicles.1.fuel"]');
    expect(fuel1).toBeTruthy();
    expect(fuel1).not.toBe(fuel0);
  });

  it('typing the mileage changes only that car, through the same field as the form', () => {
    const { editing, container } = setup(true);
    fireEvent.click(container.querySelector('[data-inline-field="vehicles.1.mileage"]')!);
    const box = screen.getByRole('textbox', { name: /^Mileage \(Suzuki Dzire\)/ });
    expect(box).toHaveValue('40,000 km');
    fireEvent.change(box, { target: { value: '42,500 km' } });
    expect(editing.onFieldChange).toHaveBeenLastCalledWith('vehicles', [CARS[0], { ...CARS[1], mileage: '42,500 km' }]);
  });

  it('a value inside a sentence: a licence number', () => {
    const { container } = setup(true, 'certifications', { certsTitle: 'Licences', certs: [{ name: 'Trade licence', number: 'AA/12/4512', validUntil: '2027-06-30' }] });
    expect(container.querySelector('[data-inline-field="certs.0.number"]')?.textContent).toBe('AA/12/4512');
    expect(container.querySelector('[data-inline-field="certs.0.validUntil"]')?.textContent).toBe('2027-06-30');
  });

  it('flag off: the facts are not typed over, and the names and prices still are', () => {
    const { container } = setup(false);
    expect(container.querySelector('[data-inline-field="vehicles.0.mileage"]')).toBeNull();
    expect(container.querySelector('[data-inline-field="vehicles.0.name"]')).toBeTruthy();
    expect(container.querySelector('[data-inline-field="vehicles.0.price"]')).toBeTruthy();
    // The line is drawn as one piece of text, as on the published site.
    const line = screen.getAllByTestId('vehicle-facts')[0];
    expect(line).toHaveTextContent('2019 · 85,000 km · Petrol · Automatic · Duty paid');
    expect(line.querySelector('span')).toBeNull();
  });
});

describe('which words go in Settings (part 2)', () => {
  const none = () => false;
  it('a section: the words the page never shows, and filled words not on the page; never links or phones', () => {
    expect(pageWordFields('rooms', {}, none)).toEqual(['checkInTime', 'checkOutTime', 'stayPolicy']);
    // Filled words are in Settings until the page is seen to show them.
    expect(pageWordFields('rooms', { roomsTitle: 'Our rooms' }, none)).toEqual(['roomsTitle', 'checkInTime', 'checkOutTime', 'stayPolicy']);
    expect(pageWordFields('rooms', { roomsTitle: 'Our rooms' }, (k) => k === 'roomsTitle')).toEqual(['checkInTime', 'checkOutTime', 'stayPolicy']);
    expect(pageWordFields('contact', { phone: '+251911000000', whatsapp: '+251911000000', email: 'a@b.test' }, none)).toEqual([]);
    expect(pageWordFields('hero', {}, none)).toEqual([]);
  });

  it('an item: its choices and other words not on the page, any kind; groups the form hides stay hidden', () => {
    const items = getSectionType('items')!.fields.find((f) => f.key === 'items')!.itemFields;
    const keys = (on: Record<string, boolean>, item: Record<string, unknown> = {}) => itemPageWordFields('items', items, item, 0, none, on).map((f) => f.key);
    expect(keys({})).toEqual(expect.arrayContaining(['options', 'optionsLabel', 'minOrder', 'origin']));
    expect(keys({ choices: false })).not.toContain('options');
    expect(keys({ lot: false })).not.toContain('origin');
    // The price for each choice (part 3): the form's boxes, never shown on the page, after the choices.
    expect(keys({})).toContain('optionPrices');
    expect(keys({}).indexOf('optionPrices')).toBeGreaterThan(keys({}).indexOf('options'));
    expect(keys({ choices: false })).not.toContain('optionPrices');
    expect(itemPageWordFields('items', items, { name: 'Shirt' }, 0, (k) => k === 'items.0.name', {}).map((f) => f.key)).not.toContain('name');
    const branches = getSectionType('branches')!.fields.find((f) => f.type === 'repeater')!;
    expect(itemPageWordFields(branches.key, branches.itemFields, {}, 0, none).map((f) => f.key)).toEqual(['phone']);
  });
});

/** The same spies across renders. */
const spy = { onEdit: vi.fn(), onListChange: vi.fn(), onSettingChange: vi.fn() };
beforeEach(() => { spy.onEdit = vi.fn(); spy.onListChange = vi.fn(); spy.onSettingChange = vi.fn(); });

function Harness({ sections, start, pageWords = true }: { sections: string[]; start: Record<string, unknown>; pageWords?: boolean }) {
  const [data, setData] = React.useState(start);
  const editing: PreviewEditing = {
    selectedKey: sections[0], activeSections: sections,
    onSelect: vi.fn(), onEdit: spy.onEdit, onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onFieldChange: (k, v) => setData((d) => ({ ...d, [k]: v })), onTypingStart: vi.fn(), onFieldRevert: vi.fn(), listText: true,
    addWords: true, wordsMenu: true, onListChange: (k, l) => { spy.onListChange(k, l); setData((d) => ({ ...d, [k]: l })); },
    onSettingChange: (k, v) => { spy.onSettingChange(k, v); setData((d) => ({ ...d, [k]: v })); }, pageWords,
  };
  return (
    <>
      <output data-testid="data">{JSON.stringify(data)}</output>
      <BuilderPreview formData={data} activeSections={sections} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />
    </>
  );
}
const saved = () => JSON.parse(screen.getByTestId('data').textContent ?? '{}');
const last = () => spy;

describe('words not on the page, in Settings (part 2)', () => {
  const ROOMS = { roomsTitle: 'Our rooms', roomsDesc: 'Breakfast included.', checkInTime: '14:00', stayPolicy: '' };

  it('a section\'s rules are in its Settings; typing saves them like the form', async () => {
    render(<Harness sections={['rooms']} start={ROOMS} />);
    const button = await screen.findByRole('button', { name: 'Settings for Rooms & booking' });
    act(() => { fireEvent.click(button); });
    const panel = screen.getByTestId('settings-panel');
    // The heading and the few words are on the page: not here.
    expect(within(panel).queryByLabelText('Section heading')).toBeNull();
    expect(within(panel).getByLabelText('Check-in from')).toHaveValue('14:00');
    fireEvent.change(within(panel).getByLabelText('Cancellation and payment rules'), { target: { value: 'Free cancellation up to 3 days before.' } });
    expect(saved().stayPolicy).toBe('Free cancellation up to 3 days before.');
    expect(last().onSettingChange).toHaveBeenLastCalledWith('stayPolicy', 'Free cancellation up to 3 days before.');
    const res = await axe.run(panel, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } });
    expect(res.violations.map((v) => v.id)).toEqual([]);
  });

  it('no "Add …" chip for words the page never shows: they are in Settings', () => {
    render(<Harness sections={['rooms']} start={ROOMS} />);
    expect(screen.queryByRole('button', { name: /^Add Cancellation and payment rules/ })).toBeNull();
  });

  it('the Words menu opens Settings at the words, with focus on them', async () => {
    render(<Harness sections={['rooms']} start={ROOMS} />);
    const words = screen.getByRole('button', { name: /^Words and links in / });
    act(() => { fireEvent.keyDown(words, { key: 'Enter' }); });
    const entry = screen.getAllByRole('menuitem').find((m) => /^Check-in from/.test(m.textContent ?? ''))!;
    expect(entry).toHaveTextContent('Not shown on the page: opens Settings');
    act(() => { fireEvent.click(entry); });
    const field = await screen.findByLabelText('Check-in from');
    await waitFor(() => expect(field).toHaveFocus());
    expect(last().onEdit).not.toHaveBeenCalled();
  });

  it('flag off: no Settings for a section with only words, and the Words menu opens the form as before', () => {
    render(<Harness sections={['rooms']} start={ROOMS} pageWords={false} />);
    expect(screen.queryByRole('button', { name: /^Settings for / })).toBeNull();
    expect(screen.getByRole('button', { name: /^Add Cancellation and payment rules/ })).toBeInTheDocument();
  });

  it('an item\'s choices are in its Settings; typing them is one Undo step, not one per key', async () => {
    const start = { itemsTitle: 'Shop', items: [{ name: 'Linen shirt', price: '900 ETB', options: 'S, M' }, { name: 'Scarf', price: '500 ETB' }] };
    render(<Harness sections={['items']} start={start} />);
    const name = screen.getAllByText('Linen shirt')[0];
    act(() => { fireEvent.click(name.closest('[data-preview-section]')!, { clientX: 1, clientY: 1 }); });
    act(() => { fireEvent.mouseOver(name); });
    const button = await screen.findByRole('button', { name: 'Settings for Linen shirt' });
    act(() => { fireEvent.click(button); });
    const panel = screen.getByTestId('settings-panel');
    const choices = within(panel).getByLabelText('Choices, separated by commas');
    expect(choices).toHaveValue('S, M');
    fireEvent.change(choices, { target: { value: 'S, M, L' } });
    expect(saved().items[0].options).toBe('S, M, L');
    expect(saved().items[1]).toEqual(start.items[1]);
    // Through the field change Studio merges (one Undo step for quick typing), not a list change.
    expect(last().onSettingChange).toHaveBeenLastCalledWith('items', expect.any(Array));
    expect(last().onListChange).not.toHaveBeenCalled();
  });
});

describe('typing in the panel while the preview catches up (part 2)', () => {
  it('the words typed stay while the field has focus, though the data arrives a step behind; then it follows the data', () => {
    const onChange = vi.fn();
    const field = (value: string) => (
      <HeldValue value={value} onChange={onChange}>
        {(v, set) => <input aria-label="Services" value={String(v ?? '')} onChange={(e) => set(e.target.value)} />}
      </HeldValue>
    );
    const { rerender } = render(field('City delivery'));
    const input = screen.getByLabelText('Services');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'P' } });
    rerender(field('City delivery')); // the preview's data, from before the key
    fireEvent.change(input, { target: { value: 'Pa' } });
    rerender(field('P'));
    expect(input).toHaveValue('Pa');
    expect(onChange).toHaveBeenLastCalledWith('Pa');
    fireEvent.blur(input);
    rerender(field('Pa'));
    expect(input).toHaveValue('Pa');
    rerender(field('City delivery')); // Undo, once the panel is left
    expect(input).toHaveValue('City delivery');
  });
});
