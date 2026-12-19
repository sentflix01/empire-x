/**
 * List items on the page in Studio's Live preview (Step 3, flag
 * studio_inline_list_items, DECISIONS 2026-12-18): each item of the chosen or
 * pointed-at section gets Move earlier, Move later, Copy and Delete (asks
 * first). The whole new list is saved through the same field as the form.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }), filter: vi.fn().mockResolvedValue([]) } } }));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import BuilderForm from '@/components/showroom/BuilderForm';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import { copyItem, emptyItem, findItemElements, itemName, listFieldOf, moveItem, removeItem } from '@/lib/inlineListItems';

class RO { observe() {} disconnect() {} unobserve() {} }

beforeEach(() => {
  (globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
  Element.prototype.scrollIntoView = vi.fn();
});

const ITEMS = [
  { name: 'Linen shirt', desc: 'Sizes S–XXL', price: '500 ETB' },
  { name: 'Scarf', price: '500 ETB' },
  { name: 'Leather bag', price: '2,400 ETB' },
];

describe('list changes', () => {
  it('moves, copies and removes one item, leaving the list it was given alone', () => {
    const list = ITEMS.map((x) => ({ ...x }));
    expect(moveItem(list, 1, -1).map(itemName)).toEqual(['Scarf', 'Linen shirt', 'Leather bag']);
    expect(moveItem(list, 1, 1).map(itemName)).toEqual(['Linen shirt', 'Leather bag', 'Scarf']);
    expect(moveItem(list, 0, -1)).toBe(list);
    expect(moveItem(list, 2, 1)).toBe(list);
    const copied = copyItem(list, 0);
    expect(copied.map(itemName)).toEqual(['Linen shirt', 'Linen shirt', 'Scarf', 'Leather bag']);
    expect(copied[1]).toEqual(list[0]);
    expect(copied[1]).not.toBe(list[0]); // a real copy: changing it later leaves the original
    expect(removeItem(list, 1).map(itemName)).toEqual(['Linen shirt', 'Leather bag']);
    expect(removeItem(list, 9)).toBe(list);
    expect(list.map(itemName)).toEqual(['Linen shirt', 'Scarf', 'Leather bag']);
  });

  it('names an item by its name, title, question or caption', () => {
    expect(itemName({ question: ' Do you deliver? ' })).toBe('Do you deliver?');
    expect(itemName({ price: '5' })).toBeUndefined();
    expect(listFieldOf('items')).toEqual(expect.objectContaining({ key: 'items' }));
    expect(listFieldOf('hero')).toBeNull();
  });

  it('finds each item\'s whole card, even when two items share a price', () => {
    document.body.innerHTML = `<div id="root"><h2>Things</h2><div id="grid">
      <article id="c0"><div><h3>Linen shirt</h3><p>Sizes S–XXL</p></div><p>500 ETB</p></article>
      <article id="c1"><div><h3>Scarf</h3></div><p>500 ETB</p></article>
      <article id="c2"><div><h3>Leather bag</h3></div><p>2,400 ETB</p></article></div></div>`;
    const boxes = findItemElements(document.getElementById('root')!, 'items', { itemsTitle: 'Things', items: ITEMS });
    expect([0, 1, 2].map((i) => boxes.get(i)?.id)).toEqual(['c0', 'c1', 'c2']);
  });

  it('leaves out an item with nothing on the page', () => {
    document.body.innerHTML = '<div id="root"><article id="c0"><h3>Linen shirt</h3></article><article id="c1"><h3>Scarf</h3></article></div>';
    const boxes = findItemElements(document.getElementById('root')!, 'items', { items: [ITEMS[0], {}, ITEMS[1]] });
    expect(boxes.get(0)?.id).toBe('c0');
    expect(boxes.has(1)).toBe(false);
    expect(boxes.get(2)?.id).toBe('c1');
  });
});

function setup(over: Partial<PreviewEditing> = {}) {
  const editing: PreviewEditing = {
    selectedKey: 'items', activeSections: ['items'],
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onListChange: vi.fn(), ...over,
  };
  const utils = render(<BuilderPreview formData={{ itemsTitle: 'Things', items: ITEMS }} activeSections={['items']} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
  return { editing, ...utils };
}

describe('item buttons on the page', () => {
  it('each item of the chosen section has its own buttons, named after it', () => {
    setup();
    const bar = screen.getByRole('toolbar', { name: 'Item: Scarf' });
    expect(within(bar).getByRole('button', { name: 'Move Scarf earlier' })).toBeEnabled();
    expect(within(bar).getByRole('button', { name: 'Move Scarf later' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Move Linen shirt earlier' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Leather bag later' })).toBeDisabled();
    expect(screen.getAllByRole('toolbar', { name: /^Item: / })).toHaveLength(3);
  });

  it('an item toolbar never starts left of the section (a narrow card on a 320 px screen)', () => {
    setup(); // jsdom has no layout: every card's right edge is at 0
    for (const bar of screen.getAllByRole('toolbar', { name: /^Item: / })) {
      // 4 buttons of 34 px + padding: its left edge (after the -100% shift) is at 4 px or more.
      expect(parseFloat(bar.style.left)).toBe(4 * 34 + 8);
    }
  });

  it('Move later saves the whole list with the item one place on, and says so', () => {
    const { editing } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Move Linen shirt later' }));
    expect(editing.onListChange).toHaveBeenCalledWith('items', [ITEMS[1], ITEMS[0], ITEMS[2]]);
    expect(editing.onSelect).toHaveBeenCalledWith('items');
    expect(screen.getByText('Linen shirt moved to place 2 of 3.')).toBeInTheDocument();
  });

  it('Copy puts a copy right after the item', () => {
    const { editing } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Copy Scarf' }));
    expect(editing.onListChange).toHaveBeenCalledWith('items', [ITEMS[0], ITEMS[1], ITEMS[1], ITEMS[2]]);
    expect(screen.getByText('Scarf copied. The copy is right after it.')).toBeInTheDocument();
  });

  it('Delete asks first; Cancel keeps the item, Delete item removes only it', () => {
    const { editing } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Scarf' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Scarf?' });
    expect(dialog).toHaveTextContent('It leaves your page. Undo brings it back.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(editing.onListChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Scarf' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete item' }));
    expect(editing.onListChange).toHaveBeenCalledWith('items', [ITEMS[0], ITEMS[2]]);
  });

  it('a click on the item buttons does not open typing or choose another thing', () => {
    const { editing } = setup({ onFieldChange: vi.fn(), listText: true });
    fireEvent.click(screen.getByRole('button', { name: 'Copy Scarf' }));
    expect(screen.queryByTestId('inline-text-editor')).toBeNull();
    expect(editing.onEdit).not.toHaveBeenCalled();
  });

  it('after a move the focus stays with the item, on the same button in its new place', () => {
    const { editing, rerender } = setup();
    const later = screen.getByRole('button', { name: 'Move Linen shirt later' });
    later.focus();
    fireEvent.click(later);
    const moved = (editing.onListChange as ReturnType<typeof vi.fn>).mock.calls[0][1];
    rerender(<BuilderPreview formData={{ itemsTitle: 'Things', items: moved }} activeSections={['items']} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
    expect(screen.getByRole('button', { name: 'Move Linen shirt later' })).toHaveFocus();
    expect(screen.getByRole('toolbar', { name: 'Item: Linen shirt' })).toHaveAttribute('data-item-toolbar', '1');
  });

  it('"Add" under the list adds an empty item at the end and opens it to fill in', () => {
    const { editing, container } = setup({ onOpenItem: vi.fn() });
    const add = container.querySelector<HTMLButtonElement>('[data-item-add]')!;
    expect(add).toHaveAccessibleName(/^Add /);
    fireEvent.click(add);
    expect(editing.onListChange).toHaveBeenCalledWith('items', [...ITEMS, emptyItem('items')]);
    expect(editing.onOpenItem).toHaveBeenCalledWith('items', 'items', 3, expect.anything());
    expect(screen.getByText('A new item was added at the end. Fill it in on the form.')).toBeInTheDocument();
    expect(Object.values(emptyItem('items')).every((v) => v === '')).toBe(true);
  });

  it('a section not chosen or pointed at shows no item buttons', () => {
    setup({ selectedKey: null });
    expect(screen.queryByRole('toolbar', { name: /^Item: / })).toBeNull();
  });

  it('flag off, or a list from a data source: no item buttons', () => {
    const { unmount } = setup({ onListChange: undefined });
    expect(screen.queryByRole('toolbar', { name: /^Item: / })).toBeNull();
    unmount();
    setup({ lockedLists: ['items'] });
    expect(screen.queryByRole('toolbar', { name: /^Item: / })).toBeNull();
  });
});

describe('Move and Copy in the form too', () => {
  function form(onListChange?: (k: string, l: unknown[]) => void) {
    const onChange = vi.fn();
    render(<BuilderForm activeSections={['items']} formData={{ items: ITEMS }} onChange={onChange} onListChange={onListChange} />);
    return onChange;
  }

  it('each item has Move up, Move down and Copy; Studio saves each as its own step', () => {
    const onListChange = vi.fn();
    const onChange = form(onListChange);
    expect(screen.getAllByRole('button', { name: /^Move .* 1 up$/ })[0]).toBeDisabled();
    expect(screen.getAllByRole('button', { name: /^Move .* 3 down$/ })[0]).toBeDisabled();
    fireEvent.click(screen.getAllByRole('button', { name: /^Move .* 2 up$/ })[0]);
    expect(onListChange).toHaveBeenLastCalledWith('items', [ITEMS[1], ITEMS[0], ITEMS[2]]);
    fireEvent.click(screen.getAllByRole('button', { name: /^Copy .* 3$/ })[0]);
    expect(onListChange).toHaveBeenLastCalledWith('items', [...ITEMS, ITEMS[2]]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('without Studio\'s handler, the change goes through onChange', () => {
    const onChange = form();
    fireEvent.click(screen.getAllByRole('button', { name: /^Move .* 1 down$/ })[0]);
    expect(onChange).toHaveBeenCalledWith('items', [ITEMS[1], ITEMS[0], ITEMS[2]]);
  });
});
