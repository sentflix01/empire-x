/**
 * The last words on the page (Step 10, flag studio_page_words, DECISIONS
 * 2026-12-21). Part 1: facts drawn inside a longer line ("2019 · 85,000 km ·
 * Diesel", "Licence no. 4512") are each drawn in their own element, so Studio's
 * Live preview can type over them like other words. The line reads the same.
 * With the flag off, Studio finds what it found before.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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
