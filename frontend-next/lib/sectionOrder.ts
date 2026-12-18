/**
 * Section order helpers for dragging sections (flag studio_section_drag,
 * DECISIONS 2026-12-18, Step 4).
 *
 * The Sections list shows only the sections it knows ("on the page"); an
 * unknown or retired key from an old draft stays in activeSections but is
 * not shown. Positions here count the shown sections only, and unknown keys
 * keep their slots, the same rule as the Move up / Move down buttons.
 */

/**
 * Where a dragged row lands: `gap` is the gap the pointer is over (0 = before
 * the first row, n = after the last). Returns the row's new place, which is
 * `from` when the drop would not move it.
 */
export function placeFromGap(from: number, gap: number, count: number): number {
  const g = Math.max(0, Math.min(count, gap));
  const to = g > from ? g - 1 : g;
  return Math.max(0, Math.min(count - 1, to));
}

/**
 * The gap under a pointer at `y`, from the rows' top and bottom edges (in
 * the same coordinates as `y`, in order). Above a row's middle is the gap
 * before it.
 */
export function gapAt(y: number, rows: Array<{ top: number; bottom: number }>): number {
  for (let i = 0; i < rows.length; i += 1) {
    if (y < (rows[i].top + rows[i].bottom) / 2) return i;
  }
  return rows.length;
}

/**
 * Moves `key` to place `to` among the shown sections (those `isShown` keeps).
 * Keys not shown keep their slots. Returns the same array when nothing moves.
 */
export function moveSectionTo(
  active: string[],
  key: string,
  to: number,
  isShown: (key: string) => boolean,
): string[] {
  const shown = active.filter(isShown);
  const from = shown.indexOf(key);
  if (from === -1) return active;
  const target = Math.max(0, Math.min(shown.length - 1, to));
  if (target === from) return active;
  const next = [...shown];
  next.splice(from, 1);
  next.splice(target, 0, key);
  let n = 0;
  return active.map((k) => (isShown(k) ? next[n++] : k));
}

/**
 * Moves `key` to just before `before` (or to the end when `before` is null),
 * as a drop between two sections of the Live preview does. Returns the same
 * array when nothing moves.
 */
export function moveSectionBefore(active: string[], key: string, before: string | null): string[] {
  const from = active.indexOf(key);
  if (from === -1 || before === key) return active;
  if (before !== null && !active.includes(before)) return active;
  const rest = active.filter((k) => k !== key);
  const at = before === null ? rest.length : rest.indexOf(before);
  const next = [...rest.slice(0, at), key, ...rest.slice(at)];
  return next.every((k, i) => k === active[i]) ? active : next;
}
