/**
 * Dragging a list item on Studio's Live preview by its grip (Step 8, flag
 * studio_item_drag, DECISIONS 2026-12-20): where a drop lands in a column and
 * in a grid, one list change per drop, Esc cancels, and no grip without the
 * flag. The Move earlier / Move later buttons stay (inlineListItems.test.tsx).
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }), filter: vi.fn().mockResolvedValue([]) } } }));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import InlineItemControls from '@/components/showroom/studio/InlineItemControls';
import { itemGapAt, moveItemBefore, placeAfterMove } from '@/lib/previewItemDrag';

class RO { observe() {} disconnect() {} unobserve() {} }

// jsdom has no PointerEvent; a MouseEvent with a pointerId is enough here.
beforeAll(() => {
  if (typeof window.PointerEvent === 'undefined') {
    class PointerEventShim extends MouseEvent {
      pointerId: number;
      pointerType: string;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
        this.pointerType = init.pointerType ?? 'mouse';
      }
    }
    (window as unknown as { PointerEvent: unknown }).PointerEvent = PointerEventShim;
  }
});

const ITEMS = [
  { name: 'Linen shirt', price: '500 ETB' },
  { name: 'Scarf', price: '300 ETB' },
  { name: 'Leather bag', price: '2,400 ETB' },
];
const NAMES = ITEMS.map((i) => i.name);
const realRect = Element.prototype.getBoundingClientRect;

beforeEach(() => {
  (globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
  Element.prototype.scrollIntoView = vi.fn();
  // A column of cards 100 px high: an element with one item's name is that item's card (or inside it).
  Element.prototype.getBoundingClientRect = function rect(this: Element) {
    const text = this.textContent ?? '';
    const own = NAMES.filter((n) => text.includes(n));
    const i = own.length === 1 ? NAMES.indexOf(own[0]) : -1;
    const r = i >= 0 ? { left: 0, right: 300, top: i * 100, bottom: i * 100 + 90 } : { left: 0, right: 300, top: -1000, bottom: 5000 };
    return { ...r, width: r.right - r.left, height: r.bottom - r.top, x: r.left, y: r.top, toJSON: () => ({}) } as DOMRect;
  };
});
afterEach(() => { Element.prototype.getBoundingClientRect = realRect; });

function setup(over: Partial<PreviewEditing> = {}) {
  const editing: PreviewEditing = {
    selectedKey: 'items', activeSections: ['items'],
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onListChange: vi.fn(), itemDrag: true, ...over,
  };
  const utils = render(<BuilderPreview formData={{ itemsTitle: 'Things', items: ITEMS }} activeSections={['items']} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
  return { editing, ...utils };
}

const grip = (i: number) => document.querySelector(`[data-item-grip="${i}"]`) as HTMLElement;
const move = (x: number, y: number) => act(() => { window.dispatchEvent(new window.PointerEvent('pointermove', { clientX: x, clientY: y, pointerId: 1 })); });
const up = () => act(() => { window.dispatchEvent(new window.PointerEvent('pointerup', { pointerId: 1 })); });

describe('where a dragged item lands', () => {
  const column = [0, 1, 2].map((i) => ({ left: 0, right: 300, top: i * 100, bottom: i * 100 + 90 }));
  const grid = [0, 1, 2, 3].map((i) => ({ left: (i % 2) * 200, right: (i % 2) * 200 + 180, top: Math.floor(i / 2) * 100, bottom: Math.floor(i / 2) * 100 + 90 }));

  it('in a column, by the top or bottom half of the nearest item', () => {
    expect(itemGapAt(150, 20, column)?.gap).toBe(0);
    expect(itemGapAt(150, 60, column)?.gap).toBe(1);
    expect(itemGapAt(150, 120, column)?.gap).toBe(1);
    expect(itemGapAt(150, 290, column)).toEqual(expect.objectContaining({ gap: 3, axis: 'down' }));
    expect(itemGapAt(150, 95, column)?.gap).toBe(1); // between two cards: the nearer one's half
  });

  it('in a grid, by the left or right half of the nearest card in its row', () => {
    expect(itemGapAt(20, 40, grid)).toEqual(expect.objectContaining({ gap: 0, axis: 'across' }));
    expect(itemGapAt(150, 40, grid)?.gap).toBe(1);
    expect(itemGapAt(210, 140, grid)?.gap).toBe(3);
    expect(itemGapAt(370, 140, grid)?.gap).toBe(4);
    expect(itemGapAt(0, 0, [])).toBeNull();
  });

  it('moves an item before another, or to the end, and leaves the list alone when it stays', () => {
    const list = ['a', 'b', 'c', 'd'];
    expect(moveItemBefore(list, 0, 3)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItemBefore(list, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveItemBefore(list, 1, 4)).toEqual(['a', 'c', 'd', 'b']);
    expect(moveItemBefore(list, 1, 1)).toBe(list);
    expect(moveItemBefore(list, 1, 2)).toBe(list);
    expect(placeAfterMove(0, 3, 4)).toBe(2);
    expect(placeAfterMove(3, 0, 4)).toBe(0);
    expect(list).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('dragging an item on the page', () => {
  it('each item toolbar starts with a grip, hidden from screen readers (the buttons move it too)', () => {
    setup();
    for (const i of [0, 1, 2]) {
      expect(grip(i)).toHaveAttribute('aria-hidden', 'true');
      expect(grip(i)).toHaveAttribute('title', `Drag to move ${NAMES[i]}`);
    }
  });

  it('no grip without the flag, or with one item', () => {
    const { unmount } = setup({ itemDrag: false });
    expect(grip(0)).toBeNull();
    unmount();
    render(<InlineItemControls items={[{ index: 0, name: 'Scarf', right: 300, top: 0 }]} count={1} active={0} onAction={vi.fn()} onGrip={vi.fn()} />);
    expect(grip(0)).toBeNull();
  });

  it('a drop below the last item moves it to the end, as one list change, and says so', () => {
    const { editing } = setup();
    fireEvent.pointerDown(grip(0), { clientX: 280, clientY: 10, pointerId: 1, button: 0, pointerType: 'mouse' });
    move(150, 280);
    expect(document.querySelector('[data-item-drop-line]')).not.toBeNull();
    up();
    expect(editing.onListChange).toHaveBeenCalledTimes(1);
    expect(editing.onListChange).toHaveBeenCalledWith('items', [ITEMS[1], ITEMS[2], ITEMS[0]]);
    expect(screen.getByText('Linen shirt moved to place 3 of 3.')).toBeInTheDocument();
    expect(document.querySelector('[data-item-drop-line]')).toBeNull();
  });

  it('a drop where it started changes nothing; Esc cancels and says it stays', () => {
    const { editing } = setup();
    fireEvent.pointerDown(grip(1), { clientX: 280, clientY: 110, pointerId: 1, button: 0, pointerType: 'mouse' });
    move(150, 120);
    up();
    expect(editing.onListChange).not.toHaveBeenCalled();

    fireEvent.pointerDown(grip(2), { clientX: 280, clientY: 210, pointerId: 1, button: 0, pointerType: 'pen' });
    move(150, 10);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    up();
    expect(editing.onListChange).not.toHaveBeenCalled();
    expect(screen.getByText('Leather bag stays in place 3.')).toBeInTheDocument();
  });

  it('a right-button press does not start a drag', () => {
    const { editing } = setup();
    fireEvent.pointerDown(grip(0), { clientX: 280, clientY: 10, pointerId: 1, button: 2, pointerType: 'mouse' });
    move(150, 280);
    up();
    expect(editing.onListChange).not.toHaveBeenCalled();
  });
});
