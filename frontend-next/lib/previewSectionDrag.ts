/**
 * Dragging a section on Studio's Live preview by the grip in its toolbar
 * (flag studio_section_drag, DECISIONS 2026-12-18, Step 4 part 2).
 *
 * The preview's sections are the `[data-preview-section]` frames under one
 * parent. While the pointer moves, a line (fixed to the screen) shows the gap
 * the section will land in, and the preview scrolls near its top and bottom
 * edges. The drop says which section it lands before (null: at the end).
 * Esc or a cancelled pointer ends it without a move. Pointer events cover
 * mouse, pen and touch; the grip is only offered where it can be used.
 */
import { gapAt } from '@/lib/sectionOrder';

/** Pixels from the preview's top or bottom edge where a drag scrolls it. */
export const PREVIEW_EDGE = 64;

export interface PreviewDragOptions {
  frame: HTMLElement;
  pointerId: number;
  startY: number;
  /** The drop moved the section: it now sits before `before` (null: at the end). */
  onDrop: (before: string | null) => void;
  /** Esc, a cancelled pointer, or a drop where it started. */
  onCancel: (byEsc: boolean) => void;
}

/** The nearest ancestor that scrolls up and down (the preview's own box). */
export function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if (o === 'auto' || o === 'scroll') return p;
  }
  return null;
}

/** The section frames next to `frame`, in page order. */
export function siblingFrames(frame: HTMLElement): HTMLElement[] {
  const parent = frame.parentElement;
  if (!parent) return [frame];
  return Array.from(parent.children).filter((c): c is HTMLElement => c instanceof HTMLElement && c.hasAttribute('data-preview-section'));
}

/** Starts a drag; returns a function that ends it without a move. */
export function startPreviewDrag({ frame, pointerId, startY, onDrop, onCancel }: PreviewDragOptions): () => void {
  const frames = siblingFrames(frame);
  const from = frames.indexOf(frame);
  const box = scrollParent(frame);
  let y = startY;
  let gap = from;
  let frameReq = 0;
  let done = false;

  const line = document.createElement('div');
  line.setAttribute('aria-hidden', 'true');
  line.setAttribute('data-preview-drop-line', '');
  line.className = 'pointer-events-none fixed z-50 h-1 rounded-full bg-primary shadow-lg';
  line.style.display = 'none';
  document.body.appendChild(line);
  frame.setAttribute('data-dragging', '');
  const prevCursor = document.body.style.cursor;
  document.body.style.cursor = 'grabbing';

  const place = () => {
    const rects = frames.map((f) => f.getBoundingClientRect());
    gap = gapAt(y, rects);
    if (gap === from || gap === from + 1) { line.style.display = 'none'; return; }
    const area = box?.getBoundingClientRect() ?? rects[0];
    const top = gap < rects.length ? rects[gap].top : rects[rects.length - 1].bottom;
    line.style.display = 'block';
    line.style.left = `${area.left + 8}px`;
    line.style.width = `${Math.max(0, area.width - 16)}px`;
    line.style.top = `${top - 2}px`;
  };

  const end = () => {
    done = true;
    cancelAnimationFrame(frameReq);
    window.removeEventListener('pointermove', onMoveEvt);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancelEvt);
    window.removeEventListener('keydown', onKey, true);
    line.remove();
    frame.removeAttribute('data-dragging');
    document.body.style.cursor = prevCursor;
  };
  const finish = (drop: boolean, byEsc = false) => {
    if (done) return;
    end();
    if (drop && gap !== from && gap !== from + 1) {
      onDrop(gap < frames.length ? frames[gap].getAttribute('data-preview-section') : null);
    } else onCancel(byEsc);
  };

  function onMoveEvt(e: PointerEvent) { if (e.pointerId !== pointerId) return; y = e.clientY; place(); }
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
