/**
 * List items on the page in Studio's Live preview (Step 3, flag
 * studio_inline_list_items, DECISIONS 2026-12-18). A section's list (its
 * products, menu items, plans, team members, questions …) is drawn by the
 * published site's own SectionRenderer, which Studio does not change. So
 * Studio finds each item on the page from what it shows, its words and its
 * photo (the same search as typing and photos on the page), and places the
 * item's buttons (Move, Copy, Delete) over it.
 *
 * Every change makes a new list and saves it through the same field as the
 * form, so the form, the preview and Undo stay in step.
 */
import { getSectionType } from '@/lib/builderSections';
import { findTextElement, inlineTextFields } from '@/lib/inlineTextFields';
import { findPhotoElements, photoSlots } from '@/lib/inlinePhotos';

export type ListItem = Record<string, unknown>;

/** The section's list field (a section has at most one), or null. */
export function listFieldOf(sectionKey: string): { key: string; label: string } | null {
  const f = getSectionType(sectionKey)?.fields.find((x) => x.type === 'repeater');
  return f ? { key: f.key, label: f.label } : null;
}

/** What an item is called on its buttons: its name, title, question or caption, if it has one. */
export function itemName(item: unknown): string | undefined {
  if (!item || typeof item !== 'object') return undefined;
  const o = item as ListItem;
  const v = [o.name, o.title, o.question, o.caption, o.label].find((x) => typeof x === 'string' && x.trim());
  return typeof v === 'string' ? v.trim() : undefined;
}

/** A new, empty item for the section's list, as the form's "Add" makes it (switches left off). */
export function emptyItem(sectionKey: string): ListItem {
  const f = getSectionType(sectionKey)?.fields.find((x) => x.type === 'repeater');
  const item: ListItem = {};
  for (const x of f?.itemFields ?? []) if ((x.type as string) !== 'toggle') item[x.key] = '';
  return item;
}

/** The list with item `index` moved one place earlier (-1) or later (1). Unchanged at either end. */
export function moveItem<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const to = index + dir;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** The list with a copy of item `index` right after it (its photo and product link kept). */
export function copyItem<T>(list: T[], index: number): T[] {
  if (index < 0 || index >= list.length) return list;
  const copy = JSON.parse(JSON.stringify(list[index] ?? {})) as T;
  return [...list.slice(0, index + 1), copy, ...list.slice(index + 1)];
}

/** The list without item `index`. */
export function removeItem<T>(list: T[], index: number): T[] {
  if (index < 0 || index >= list.length) return list;
  return [...list.slice(0, index), ...list.slice(index + 1)];
}

/**
 * The element that draws each item of the section's list, by item. An item
 * is found from the elements that show its words and its photo; its box is
 * the largest element around them that holds nothing of another item or of
 * the section's own heading and photos. Items with nothing on the page (an
 * empty item) are left out: the form is the way to them.
 */
export function findItemElements(root: HTMLElement, sectionKey: string, data: Record<string, unknown>, skip?: Element | null): Map<number, HTMLElement> {
  const out = new Map<number, HTMLElement>();
  const list = listFieldOf(sectionKey);
  if (!list || !Array.isArray(data[list.key])) return out;

  // Where each piece is drawn, in page order (the same search as typing and photos).
  const anchors = new Map<number, HTMLElement[]>();
  const sectionAnchors: HTMLElement[] = [];
  const used = new Set<Element>();
  for (const f of inlineTextFields(sectionKey, data, true)) {
    const el = findTextElement(root, f.value, skip, used);
    if (!el) continue;
    used.add(el);
    if (f.field === list.key && f.index !== undefined) anchors.set(f.index, [...(anchors.get(f.index) ?? []), el]);
    else sectionAnchors.push(el);
  }
  for (const { slot, img } of findPhotoElements(root, photoSlots(sectionKey, data), skip)) {
    if (slot.field === list.key && slot.index !== undefined) anchors.set(slot.index, [...(anchors.get(slot.index) ?? []), img]);
    else sectionAnchors.push(img);
  }

  const holdsOther = (el: Element, index: number) =>
    sectionAnchors.some((a) => el.contains(a)) || Array.from(anchors).some(([i, els]) => i !== index && els.some((a) => el.contains(a)));

  for (const [index, els] of anchors) {
    // The nearest element around all of this item's pieces …
    let box: HTMLElement | null = els[0];
    while (box && box !== root && !els.every((a) => box!.contains(a))) box = box.parentElement;
    if (!box || box === root || holdsOther(box, index)) continue;
    // … then as far out as it stays this item's alone (the whole card).
    while (box.parentElement && box.parentElement !== root && !holdsOther(box.parentElement, index)) box = box.parentElement;
    out.set(index, box);
  }
  return out;
}
