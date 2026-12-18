/**
 * Typing on the page in Studio's Live preview (DECISIONS 2026-12-18, flag
 * studio_inline_text): a click on a section's words opens a typing box over
 * them; each change goes to the same field as the form; Enter keeps it, Esc
 * puts it back; a button's words open the box instead of the button.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }) } } }));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import { findTextElement, inlineTextFields, markInlineFields } from '@/lib/inlineTextFields';

class RO { observe() {} disconnect() {} unobserve() {} }

beforeEach(() => {
  (globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
  Element.prototype.scrollIntoView = vi.fn();
});

describe('which words can be typed in', () => {
  it('only plain text fields with something in them; never phone, email or links', () => {
    const keys = inlineTextFields('contact', { phone: '+251 91 234 5678', email: 'a@b.test', location: 'Bole', hours: '' }).map((f) => f.key);
    expect(keys).toContain('location');
    expect(keys).not.toContain('phone');
    expect(keys).not.toContain('email');
    const hero = inlineTextFields('hero', { title: 'Selam', subtitle: '', cta: 'Shop', heroImage: 'x.jpg' });
    expect(hero.map((f) => f.key)).toEqual(['title', 'cta']);
    expect(hero.every((f) => f.maxLength > 0)).toBe(true);
    expect(inlineTextFields('not-a-section', { title: 'x' })).toEqual([]);
  });

  it('finds the deepest element that shows exactly the text, outside the toolbar', () => {
    document.body.innerHTML = `<div id="root"><div id="bar"><span>Selam</span></div><section><h1><span id="t">Selam</span></h1><p id="p">Fresh  bread
      every morning</p><p>Selam and more</p></section></div>`;
    const root = document.getElementById('root')!;
    const bar = document.getElementById('bar');
    expect(findTextElement(root, 'Selam', bar)?.id).toBe('t');
    expect(findTextElement(root, 'Fresh bread every morning', bar)?.id).toBe('p');
    expect(findTextElement(root, 'Not here', bar)).toBeNull();
    expect(markInlineFields(root, [{ key: 'title', value: 'Selam' }, { key: 'subtitle', value: 'Fresh bread every morning' }], bar)).toBe(2);
    expect(document.getElementById('t')).toHaveAttribute('data-inline-field', 'title');
    expect(markInlineFields(root, [], bar)).toBe(0);
    expect(document.querySelector('[data-inline-field]')).toBeNull();
  });
});

function setup(withTyping = true) {
  const editing: PreviewEditing = {
    selectedKey: null, activeSections: ['hero'],
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onFieldChange: withTyping ? vi.fn() : undefined,
  };
  const data = { title: 'Selam Bakery', subtitle: 'Fresh bread every morning', cta: 'See our bread' };
  const utils = render(<BuilderPreview formData={data} activeSections={['hero']} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
  return { editing, ...utils };
}

describe('typing on the page', () => {
  it('a click on the business name opens a typing box; each change goes to the field; Enter keeps it', () => {
    const { editing, container } = setup();
    const title = container.querySelector('[data-inline-field="title"]') as HTMLElement;
    expect(title).toHaveTextContent('Selam Bakery');
    fireEvent.click(title);
    const box = screen.getByRole('textbox', { name: 'Business name, typing on the page' });
    expect(box).toHaveValue('Selam Bakery');
    expect(box).toHaveFocus();
    expect(title).toHaveAttribute('data-inline-editing');
    expect(screen.getByText('Enter to keep · Esc to undo')).toBeInTheDocument();
    fireEvent.change(box, { target: { value: 'Selam Cakes' } });
    expect(editing.onFieldChange).toHaveBeenLastCalledWith('title', 'Selam Cakes');
    expect(editing.onSelect).toHaveBeenCalledWith('hero');
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(screen.queryByTestId('inline-text-editor')).toBeNull();
    expect(title).not.toHaveAttribute('data-inline-editing');
  });

  it('Esc puts the words back as they were', () => {
    const { editing, container } = setup();
    fireEvent.click(container.querySelector('[data-inline-field="subtitle"]')!);
    const box = screen.getByTestId('inline-text-editor');
    fireEvent.change(box, { target: { value: 'Something else' } });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(editing.onFieldChange).toHaveBeenLastCalledWith('subtitle', 'Fresh bread every morning');
    expect(screen.queryByTestId('inline-text-editor')).toBeNull();
  });

  it('with Studio\'s revert, opening the box marks Undo and Esc reverts instead of changing', () => {
    const { editing, container } = setup();
    editing.onTypingStart = vi.fn();
    editing.onFieldRevert = vi.fn();
    fireEvent.click(container.querySelector('[data-inline-field="subtitle"]')!);
    expect(editing.onTypingStart).toHaveBeenCalledTimes(1);
    const box = screen.getByTestId('inline-text-editor');
    fireEvent.change(box, { target: { value: 'Something else' } });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(editing.onFieldRevert).toHaveBeenCalledWith('subtitle', 'Fresh bread every morning');
    expect(editing.onFieldChange).toHaveBeenCalledTimes(1);
  });

  it('one-line words stay on one line; the button opens the box instead of acting', () => {
    const { editing, container } = setup();
    const cta = container.querySelector('[data-inline-field="cta"]') as HTMLElement;
    expect(cta).toBeTruthy();
    fireEvent.click(cta);
    const box = screen.getByTestId('inline-text-editor');
    expect(box).toHaveAttribute('data-field', 'cta');
    fireEvent.change(box, { target: { value: 'Order\nnow' } });
    expect(editing.onFieldChange).toHaveBeenLastCalledWith('cta', 'Order now');
    fireEvent.blur(box);
    expect(screen.queryByTestId('inline-text-editor')).toBeNull();
  });

  it('flag off: words are not marked and a click opens nothing', () => {
    const { container } = setup(false);
    expect(container.querySelector('[data-inline-field]')).toBeNull();
    fireEvent.click(screen.getByText('Selam Bakery'));
    expect(screen.queryByTestId('inline-text-editor')).toBeNull();
  });
});

describe('typing the words of list entries (item names, descriptions, prices)', () => {
  const ITEMS = [
    { name: 'Linen shirt', desc: 'Sizes S–XXL', price: '500 ETB' },
    { name: 'Scarf', price: '500 ETB' },
  ];

  it('lists entry words only when asked, each with its entry and field', () => {
    expect(inlineTextFields('items', { itemsTitle: 'Things', items: ITEMS }).map((f) => f.key)).toEqual(['itemsTitle']);
    const all = inlineTextFields('items', { itemsTitle: 'Things', items: ITEMS }, true);
    expect(all.map((f) => f.key)).toEqual(['itemsTitle', 'items.0.name', 'items.0.desc', 'items.0.price', 'items.1.name', 'items.1.price']);
    expect(all.find((f) => f.key === 'items.1.price')).toEqual(expect.objectContaining({ field: 'items', index: 1, sub: 'price', value: '500 ETB' }));
  });

  it('two entries with the same price each get their own words on the page', () => {
    document.body.innerHTML = '<div id="root"><div><h3>Linen shirt</h3><div><p id="p1">500 ETB</p></div></div><div><h3>Scarf</h3><div><p id="p2">500 ETB</p></div></div></div>';
    const root = document.getElementById('root')!;
    markInlineFields(root, inlineTextFields('items', { items: ITEMS }, true));
    expect(document.getElementById('p1')).toHaveAttribute('data-inline-field', 'items.0.price');
    expect(document.getElementById('p2')).toHaveAttribute('data-inline-field', 'items.1.price');
  });

  function setupItems(listText: boolean) {
    const editing: PreviewEditing = {
      selectedKey: null, activeSections: ['items'],
      onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
      onFieldChange: vi.fn(), listText,
    };
    const utils = render(<BuilderPreview formData={{ itemsTitle: 'Things', items: ITEMS }} activeSections={['items']} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
    return { editing, ...utils };
  }

  it('typing the second item\'s price changes only that entry', () => {
    const { editing, container } = setupItems(true);
    fireEvent.click(container.querySelector('[data-inline-field="items.1.price"]')!);
    const box = screen.getByRole('textbox', { name: 'Price (Scarf), typing on the page' });
    expect(box).toHaveValue('500 ETB');
    fireEvent.change(box, { target: { value: '650 ETB' } });
    expect(editing.onFieldChange).toHaveBeenLastCalledWith('items', [ITEMS[0], { ...ITEMS[1], price: '650 ETB' }]);
    expect(ITEMS[1].price).toBe('500 ETB');
  });

  it('flag off: entry words are not typable; the heading still is', () => {
    const { container } = setupItems(false);
    expect(container.querySelector('[data-inline-field^="items."]')).toBeNull();
    expect(container.querySelector('[data-inline-field="itemsTitle"]')).toBeTruthy();
  });
});

