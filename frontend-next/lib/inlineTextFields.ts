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
  key: string;
  label: string;
  multiline: boolean;
  maxLength: number;
}

/** The fields of a section that can be typed in on the page, with their current text. */
export function inlineTextFields(sectionKey: string, data: Record<string, unknown>): Array<InlineField & { value: string }> {
  const sec = getSectionType(sectionKey);
  if (!sec) return [];
  return sec.fields.flatMap((f) => {
    if (f.type !== 'text' && f.type !== 'textarea') return [];
    const rule = fieldRule(f.key, f.label);
    if (rule.kind !== 'text') return [];
    const value = data[f.key];
    if (typeof value !== 'string' || !value.trim()) return [];
    return [{ key: f.key, label: f.label, multiline: f.type === 'textarea', maxLength: rule.maxLength, value }];
  });
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * The element in `root` that shows exactly `value`: the deepest one whose
 * whole text is the value, outside `skip` (the section toolbar). Null when
 * the section shows the text differently (shortened, joined with other text)
 * or not at all: then the form is the way to change it.
 */
export function findTextElement(root: HTMLElement, value: string, skip?: Element | null): HTMLElement | null {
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
    const el = findTextElement(root, f.value, skip);
    if (el && !used.has(el)) { el.setAttribute('data-inline-field', f.key); used.add(el); n++; }
  }
  return n;
}
