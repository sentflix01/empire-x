/**
 * Typing on the page in Studio's Live preview (DECISIONS 2026-12-18, flag
 * studio_inline_text). The page is drawn by the published site's own
 * SectionRenderer, so Studio does not change how sections draw their text:
 * it finds, inside a section, the element that shows a field's text and
 * opens a typing box over it. The text is still saved through the same
 * field as the form ("Your words and photos").
 *
 * Only plain words: one-line and multi-line text fields whose rule is text
 * (not phone, email or link, which the form checks as you type), with
 * something in them (an empty field has nothing on the page to click).
 */
import { getSectionType } from '@/lib/builderSections';
import { fieldRule } from '@/lib/builderFieldRules';

export interface InlineField {
  /** Unique in the section: the field ("title"), or list, entry and field ("items.0.price"). */
  key: string;
  /** The section field it is saved in (the list, for words of a list entry). */
  field: string;
  /** In a list: the entry and its field. */
  index?: number;
  sub?: string;
  label: string;
  multiline: boolean;
  maxLength: number;
}

/**
 * The words of a section that can be typed in on the page, with their current
 * text: the section's own fields and, with `lists`, the words of each list
 * entry (an item's name, description and price; a plan; a question …).
 */
export function inlineTextFields(sectionKey: string, data: Record<string, unknown>, lists = false): Array<InlineField & { value: string }> {
  const sec = getSectionType(sectionKey);
  if (!sec) return [];
  const out: Array<InlineField & { value: string }> = [];
  for (const f of sec.fields) {
    if (f.type === 'text' || f.type === 'textarea') {
      const rule = fieldRule(f.key, f.label);
      const value = data[f.key];
      if (rule.kind !== 'text' || typeof value !== 'string' || !value.trim()) continue;
      out.push({ key: f.key, field: f.key, label: f.label, multiline: f.type === 'textarea', maxLength: rule.maxLength, value });
    } else if (lists && f.type === 'repeater' && Array.isArray(data[f.key])) {
      const subs = (f.itemFields ?? []).filter((x) => (x.type === 'text' || x.type === 'textarea') && fieldRule(x.key, x.label).kind === 'text');
      (data[f.key] as unknown[]).forEach((item, index) => {
        if (!item || typeof item !== 'object') return;
        for (const x of subs) {
          const value = (item as Record<string, unknown>)[x.key];
          if (typeof value !== 'string' || !value.trim()) continue;
          out.push({ key: `${f.key}.${index}.${x.key}`, field: f.key, index, sub: x.key, label: x.label,
            multiline: x.type === 'textarea', maxLength: fieldRule(x.key, x.label).maxLength, value });
        }
      });
    }
  }
  return out;
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * The element in `root` that shows exactly `value`: the deepest one whose
 * whole text is the value, outside `skip` (the section toolbar). Null when
 * the section shows the text differently (shortened, joined with other text)
 * or not at all: then the form is the way to change it.
 */
export function findTextElement(root: HTMLElement, value: string, skip?: Element | null, used?: Set<Element>): HTMLElement | null {
  const want = norm(value);
  if (!want) return null;
  let found: HTMLElement | null = null;
  const walk = (el: Element) => {
    if (skip && (el === skip || skip.contains(el))) return;
    if (!(el instanceof HTMLElement)) return;
    if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return;
    const text = norm(el.textContent ?? '');
    if (text !== want) {
      // The value is a part of this element's text: look inside it.
      if (text.includes(want)) for (const c of Array.from(el.children)) { if (!found) walk(c); }
      return;
    }
    // Already used for other words with the same text (two items at the same price): the next one.
    if (used && Array.from(used).some((u) => el === u || el.contains(u))) return;
    // The whole text matches: prefer a child that also matches on its own.
    found = el;
    for (const c of Array.from(el.children)) {
      if (norm(c.textContent ?? '') === want) { walk(c); return; }
    }
  };
  for (const c of Array.from(root.children)) { if (!found) walk(c); }
  return found;
}

/** Mark each typable text in a section with data-inline-field (cleared first). Returns how many. */
export function markInlineFields(root: HTMLElement, fields: Array<{ key: string; value: string }>, skip?: Element | null): number {
  root.querySelectorAll('[data-inline-field]').forEach((el) => el.removeAttribute('data-inline-field'));
  let n = 0;
  const used = new Set<Element>();
  for (const f of fields) {
    const el = findTextElement(root, f.value, skip, used);
    if (el) { el.setAttribute('data-inline-field', f.key); used.add(el); n++; }
  }
  return n;
}

/**
 * The section's own words that are empty (flag studio_add_missing_words,
 * DECISIONS 2026-12-18, Step 5): plain-word fields with nothing in them, so
 * nothing on the page to click. Studio offers "Add …" for each on the chosen
 * section. Words of list entries are left out (a new entry is added with
 * "Add item"); phone, email and link fields are left out (their own checks).
 */
export function emptyTextFields(sectionKey: string, data: Record<string, unknown>): InlineField[] {
  const sec = getSectionType(sectionKey);
  if (!sec) return [];
  const out: InlineField[] = [];
  for (const f of sec.fields) {
    if (f.type !== 'text' && f.type !== 'textarea') continue;
    const rule = fieldRule(f.key, f.label);
    if (rule.kind !== 'text') continue;
    const value = data[f.key];
    if (value !== undefined && value !== null && (typeof value !== 'string' || value.trim())) continue;
    out.push({ key: f.key, field: f.key, label: f.label, multiline: f.type === 'textarea', maxLength: rule.maxLength });
  }
  return out;
}

/** Ends a stand-in ("Add …"): an invisible word joiner, never typed by owners. */
export const STAND_IN_MARK = '\u2060';

/** The stand-in put into an empty field while its typing box is open. */
export function standInFor(label: string): string {
  return `${label}${STAND_IN_MARK}`;
}

/**
 * The form's values with any stand-in left empty, for saving a draft or
 * publishing: a stand-in only lives while its typing box is open and must
 * never be stored or shown on the live site.
 */
export function withoutStandIns<T extends Record<string, unknown>>(data: T): T {
  let out: T | null = null;
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === 'string' && v.endsWith(STAND_IN_MARK)) {
      out ??= { ...data };
      (out as Record<string, unknown>)[k] = '';
    }
  }
  return out ?? data;
}
