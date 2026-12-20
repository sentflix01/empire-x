/**
 * Dragging a list item on Studio's Live preview by its grip (Step 8, flag
 * studio_item_drag, DECISIONS 2026-12-20): where a drop lands in a column and
 * in a grid, one list change per drop, Esc cancels, and no grip without the
 * flag. On a touch screen the drag starts after a short press, so a swipe
 * over the grip still scrolls (Step 8 part 2). The Move earlier / Move later
 * buttons stay (inlineListItems.test.tsx).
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
import { ITEM_HOLD_MS, itemGapAt, moveItemBefore, placeAfterMove } from '@/lib/previewItemDrag';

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
  window.scrollBy = vi.fn();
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

describe('dragging an item with a finger', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] }); });
  afterEach(() => { vi.useRealTimers(); });
  const touchDown = (i: number, y: number) => fireEvent.pointerDown(grip(i), { clientX: 280, clientY: y, pointerId: 1, button: 0, pointerType: 'touch' });
  const touchMove = () => {
    const e = new Event('touchmove', { bubbles: true, cancelable: true });
    act(() => { window.dispatchEvent(e); });
    return e.defaultPrevented;
  };

  it('a short press lifts the item; then the finger moves it, not the page', () => {
    const { editing } = setup();
    touchDown(0, 10);
    move(281, 12); // a finger never rests perfectly still
    expect(touchMove()).toBe(false); // not lifted yet: the page may still scroll
    expect(document.querySelector('[data-item-drop-line]')).toBeNull();
    act(() => { vi.advanceTimersByTime(ITEM_HOLD_MS); });
    expect(document.querySelector('[data-item-dragging]')).not.toBeNull();
    expect(touchMove()).toBe(true);
    move(150, 280);
    up();
    expect(editing.onListChange).toHaveBeenCalledWith('items', [ITEMS[1], ITEMS[2], ITEMS[0]]);
    expect(screen.getByText('Linen shirt moved to place 3 of 3.')).toBeInTheDocument();
  });

  it('a swipe that starts on the grip scrolls: no drag, no change, nothing said', () => {
    const { editing } = setup();
    touchDown(0, 10);
    move(280, 60);
    act(() => { vi.advanceTimersByTime(ITEM_HOLD_MS * 2); });
    expect(document.querySelector('[data-item-dragging]')).toBeNull();
    expect(touchMove()).toBe(false);
    move(150, 280);
    up();
    expect(editing.onListChange).not.toHaveBeenCalled();
    expect(screen.queryByText(/moved to place|stays in place/)).toBeNull();
  });

  it('a grip near the screen edge does not scroll the page until the finger moves', () => {
    setup();
    // The preview's scroll box: 600 px high at the top of the screen; record what it is asked to scroll.
    let box: HTMLElement | null = grip(0);
    while (box && box.style.overflow !== 'auto') box = box.parentElement;
    if (!box) throw new Error('no scroll box');
    const rect = Element.prototype.getBoundingClientRect;
    const scroll = box;
    Element.prototype.getBoundingClientRect = function boxRect(this: Element) {
      return this === scroll ? ({ left: 0, right: 400, top: 0, bottom: 600, width: 400, height: 600, x: 0, y: 0, toJSON: () => ({}) } as DOMRect) : rect.call(this);
    };
    const steps: number[] = [];
    Object.defineProperty(scroll, 'scrollTop', { configurable: true, get: () => 0, set: (v: number) => { steps.push(v); } });
    touchDown(0, 10); // within the top edge
    act(() => { vi.advanceTimersByTime(ITEM_HOLD_MS + 200); });
    expect(document.querySelector('[data-item-dragging]')).not.toBeNull();
    expect(steps).toEqual([]);
    move(280, 40);
    act(() => { vi.advanceTimersByTime(100); });
    expect(steps.length).toBeGreaterThan(0);
    expect(steps[0]).toBeLessThan(0);
    up();
  });

  it('a quick tap on the grip does nothing', () => {
    const { editing } = setup();
    touchDown(1, 110);
    up();
    act(() => { vi.advanceTimersByTime(ITEM_HOLD_MS * 2); });
    expect(document.querySelector('[data-item-dragging]')).toBeNull();
    expect(editing.onListChange).not.toHaveBeenCalled();
  });
});
