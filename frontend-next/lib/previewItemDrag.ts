/**
 * Dragging a list item (a product, a menu item, a plan, a question …) on
 * Studio's Live preview by the grip in its toolbar (flag studio_item_drag,
 * DECISIONS 2026-12-20, Step 8). The Move earlier / Move later buttons stay
 * as the way without dragging (WCAG 2.2 SC 2.5.7).
 *
 * Items are laid out in a column (questions, plans) or a grid (product
 * cards), so a drop is placed by the item nearest the pointer: in a row with
 * other items, its left or right half; alone on its row, its top or bottom
 * half. A line (fixed to the screen) shows where the item will land, the
 * preview scrolls near its top and bottom edges, and Esc or a cancelled
 * pointer ends the drag without a move.
 */
import { PREVIEW_EDGE, scrollParent } from '@/lib/previewSectionDrag';

export interface Box { left: number; right: number; top: number; bottom: number }

/** Where a drop lands: the gap before item `gap` (`gap` = n is after the last), and how the line is drawn. */
export interface ItemGap {
  gap: number;
  /** "across": a vertical line beside an item in a row; "down": a horizontal line above or below it. */
  axis: 'across' | 'down';
  /** The line, in the same coordinates as the boxes. */
  line: { left: number; top: number; length: number };
}

const centre = (b: Box) => ({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 });
/** How far a point is from a box (0 inside it). */
function distance(x: number, y: number, b: Box): number {
  const dx = Math.max(b.left - x, 0, x - b.right);
  const dy = Math.max(b.top - y, 0, y - b.bottom);
  return Math.hypot(dx, dy);
}

/** The gap under a pointer at (x, y), from the drawn items' boxes in list order. */
export function itemGapAt(x: number, y: number, boxes: Box[]): ItemGap | null {
  if (!boxes.length) return null;
  let near = 0;
  for (let i = 1; i < boxes.length; i += 1) if (distance(x, y, boxes[i]) < distance(x, y, boxes[near])) near = i;
  const b = boxes[near];
  const c = centre(b);
  // Other items whose height covers this one's middle share its row.
  const inRow = boxes.some((o, i) => i !== near && o.top <= c.y && o.bottom >= c.y);
  if (inRow) {
    const before = x < c.x;
    return { gap: before ? near : near + 1, axis: 'across', line: { left: before ? b.left - 4 : b.right + 2, top: b.top, length: b.bottom - b.top } };
  }
  const before = y < c.y;
  return { gap: before ? near : near + 1, axis: 'down', line: { left: b.left, top: before ? b.top - 4 : b.bottom + 2, length: b.right - b.left } };
}

/**
 * The list with item `from` moved so it sits before item `before` (list
 * indexes; `before` = the list's length puts it at the end). Returns the same
 * list when nothing moves.
 */
export function moveItemBefore<T>(list: T[], from: number, before: number): T[] {
  if (from < 0 || from >= list.length) return list;
  const b = Math.max(0, Math.min(list.length, before));
  const to = b > from ? b - 1 : b;
  if (to === from) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** The new place of item `from` after `moveItemBefore(list, from, before)`. */
export function placeAfterMove(from: number, before: number, count: number): number {
  const b = Math.max(0, Math.min(count, before));
  return b > from ? b - 1 : b;
}

export interface ItemDragOptions {
  /** The drawn items of the list: list index and element, in list order. */
  items: Array<[number, HTMLElement]>;
  /** The list index of the item dragged. */
  from: number;
  /** How many items the list has (some may not be drawn). */
  count: number;
  pointerId: number;
  startX: number;
  startY: number;
  /** The drop moves the item: it now sits before list item `before` (`count`: at the end). */
  onDrop: (before: number) => void;
  /** Esc, a cancelled pointer, or a drop where it started. */
  onCancel: (byEsc: boolean) => void;
}

/** Starts a drag; returns a function that ends it without a move. */
export function startItemDrag({ items, from, count, pointerId, startX, startY, onDrop, onCancel }: ItemDragOptions): () => void {
  const dragged = items.find(([i]) => i === from)?.[1];
  const box = dragged ? scrollParent(dragged) : null;
  let x = startX;
  let y = startY;
  let before = from; // a list index; `from` or `from + 1` means no move
  let frameReq = 0;
  let done = false;

  const line = document.createElement('div');
  line.setAttribute('aria-hidden', 'true');
  line.setAttribute('data-item-drop-line', '');
  line.className = 'pointer-events-none fixed z-50 rounded-full bg-primary shadow-lg';
  line.style.display = 'none';
  document.body.appendChild(line);
  dragged?.setAttribute('data-item-dragging', '');
  const prevOpacity = dragged?.style.opacity ?? '';
  if (dragged) dragged.style.opacity = '0.5';
  const prevCursor = document.body.style.cursor;
  document.body.style.cursor = 'grabbing';

  const place = () => {
    const found = itemGapAt(x, y, items.map(([, el]) => el.getBoundingClientRect()));
    if (!found) return;
    // A gap among the drawn items, as a list index.
    before = found.gap < items.length ? items[found.gap][0] : items[items.length - 1][0] + 1;
    if (before === from || before === from + 1) { line.style.display = 'none'; return; }
    line.style.display = 'block';
    line.style.left = `${found.line.left}px`;
    line.style.top = `${found.line.top}px`;
    line.style.width = found.axis === 'across' ? '4px' : `${Math.max(0, found.line.length)}px`;
    line.style.height = found.axis === 'across' ? `${Math.max(0, found.line.length)}px` : '4px';
  };

  const end = () => {
    done = true;
    cancelAnimationFrame(frameReq);
    window.removeEventListener('pointermove', onMoveEvt);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancelEvt);
    window.removeEventListener('keydown', onKey, true);
    line.remove();
    if (dragged) { dragged.removeAttribute('data-item-dragging'); dragged.style.opacity = prevOpacity; }
    document.body.style.cursor = prevCursor;
  };
  const finish = (drop: boolean, byEsc = false) => {
    if (done) return;
    end();
    if (drop && before !== from && before !== from + 1) onDrop(Math.min(before, count));
    else onCancel(byEsc);
  };

  function onMoveEvt(e: PointerEvent) { if (e.pointerId !== pointerId) return; x = e.clientX; y = e.clientY; place(); }
  function onUp(e: PointerEvent) { if (e.pointerId === pointerId) finish(true); }
  function onCancelEvt(e: PointerEvent) { if (e.pointerId === pointerId) finish(false); }
  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    // Esc ends the drag only; Studio's own Esc handlers do not also run.
    e.preventDefault();
    e.stopPropagation();
    finish(false, true);
  }
  // Near the preview's top or bottom edge it scrolls, faster closer in.
  const tick = () => {
    if (box) {
      const r = box.getBoundingClientRect();
      let step = 0;
      if (y < r.top + PREVIEW_EDGE) step = -Math.ceil(((r.top + PREVIEW_EDGE - y) / PREVIEW_EDGE) * 16);
      else if (y > r.bottom - PREVIEW_EDGE) step = Math.ceil(((y - (r.bottom - PREVIEW_EDGE)) / PREVIEW_EDGE) * 16);
      if (step) { box.scrollTop += step; place(); }
    }
    frameReq = requestAnimationFrame(tick);
  };

  window.addEventListener('pointermove', onMoveEvt);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancelEvt);
  window.addEventListener('keydown', onKey, true);
  frameReq = requestAnimationFrame(tick);
  place();
  return () => { if (!done) end(); };
}
