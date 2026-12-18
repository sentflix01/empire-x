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
