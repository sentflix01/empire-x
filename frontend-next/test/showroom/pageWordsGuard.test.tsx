/**
 * Guard for "every field can be changed without the form" (Step 10 part 3,
 * flag studio_page_words, DECISIONS 2026-12-21). Every section Studio offers is
 * drawn in the Live preview with words in all its fields. Each field must have
 * a way to be changed on the page:
 *  - words: typed over where the page shows them; if the page does not draw a
 *    field, it must be listed in OFF_PAGE_WORDS / OFF_PAGE_ITEM_WORDS, so it is
 *    in the Settings panel even when empty;
 *  - a section's phone, email or link: its own box (Step 5);
 *  - photos, lists, switches, dates, hours, choices, products, labels: the
 *    photo buttons, the item buttons and the Settings panels (Steps 2, 3, 9);
 *  - hidden fields are set elsewhere (Style).
 * A new field, field type or section that breaks this fails here, with its
 * name, so the page and the form stay equal.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }), filter: vi.fn().mockResolvedValue([]) } } }));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import { RETIRED_SECTION_TYPES, SECTION_TYPES } from '@/lib/builderSections';
import { fieldRule } from '@/lib/builderFieldRules';
import { ITEM_SETTING_TYPES, OFF_PAGE_ITEM_WORDS, OFF_PAGE_WORDS, SETTING_TYPES } from '@/lib/inlineSettings';

class RO { observe() {} disconnect() {} unobserve() {} }
beforeAll(() => {
  (globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
  Element.prototype.scrollIntoView = vi.fn();
});

/** Words to type that look like the field's kind, unique per field and item. */
const words = (key: string, label: string, i = 0) => {
  const kind = fieldRule(key, label).kind;
  if (kind === 'phone') return `+25191100000${i}`;
  if (kind === 'email') return `owner${i}@example.test`;
  if (kind === 'url') return `https://example.test/${key}/${i}`;
  return `Qx ${key} ${i} zv`;
};

const SECTIONS = SECTION_TYPES.filter((s) => !RETIRED_SECTION_TYPES.has(s.key));

/** Ways other than typing: the field types the page's buttons and panels change. */
const SECTION_TYPES_HANDLED = new Set<string>(['image', 'repeater', 'hidden', ...SETTING_TYPES]);
const ITEM_TYPES_HANDLED = new Set<string>(['image', ...ITEM_SETTING_TYPES, 'choicePrices']);

function draw(sectionKey: string) {
  const sec = SECTIONS.find((s) => s.key === sectionKey)!;
  const data: Record<string, unknown> = {};
  for (const f of sec.fields) {
    if (f.type === 'text' || f.type === 'textarea') data[f.key] = words(f.key, f.label);
    if (f.type === 'repeater') {
      data[f.key] = [0, 1].map((i) => Object.fromEntries((f.itemFields ?? [])
        .filter((x) => x.type === 'text' || x.type === 'textarea').map((x) => [x.key, words(x.key, x.label, i)])));
    }
  }
  const editing: PreviewEditing = {
    selectedKey: sectionKey, activeSections: [sectionKey],
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onFieldChange: vi.fn(), onTypingStart: vi.fn(), onFieldRevert: vi.fn(), listText: true, onPhotoChange: vi.fn(),
    onListChange: vi.fn(), onOpenItem: vi.fn(), addWords: true, wordsMenu: true, onDetailChange: vi.fn(),
    onSettingChange: vi.fn(), pageWords: true,
  };
  const { container, unmount } = render(<BuilderPreview formData={data} activeSections={[sectionKey]} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
  const root = container.querySelector(`[data-preview-section="${sectionKey}"]`) as HTMLElement;
  return { sec, root, unmount };
}

describe('every field of every section can be changed without the form', () => {
  it('the off-page lists name real fields', () => {
    const bad: string[] = [];
    for (const [sectionKey, keys] of Object.entries(OFF_PAGE_WORDS)) {
      const sec = SECTIONS.find((s) => s.key === sectionKey);
      for (const k of keys) if (!sec?.fields.some((f) => f.key === k && (f.type === 'text' || f.type === 'textarea'))) bad.push(`${sectionKey}.${k}`);
    }
    for (const [listKey, keys] of Object.entries(OFF_PAGE_ITEM_WORDS)) {
      const lists = SECTIONS.flatMap((s) => s.fields).filter((f) => f.key === listKey && f.type === 'repeater');
      for (const k of keys) if (!lists.some((l) => l.itemFields?.some((x) => x.key === k))) bad.push(`${listKey}[].${k}`);
    }
    expect(bad).toEqual([]);
  });

  it('every field type has a way on the page', () => {
    const bad: string[] = [];
    for (const s of SECTIONS) for (const f of s.fields) {
      if (f.type !== 'text' && f.type !== 'textarea' && !SECTION_TYPES_HANDLED.has(f.type)) bad.push(`${s.key}.${f.key} (${f.type})`);
      for (const x of f.itemFields ?? []) {
        if (x.type !== 'text' && x.type !== 'textarea' && !ITEM_TYPES_HANDLED.has(x.type)) bad.push(`${s.key}.${f.key}[].${x.key} (${x.type})`);
      }
    }
    expect(bad).toEqual([]);
  });

  it.each(SECTIONS.map((s) => s.key))('%s: words the page does not draw are in Settings', async (sectionKey) => {
    const { sec, root, unmount } = draw(sectionKey);
    await new Promise((r) => setTimeout(r, 0));
    const missing: string[] = [];
    for (const f of sec.fields) {
      if (f.type !== 'text' && f.type !== 'textarea') continue;
      if (fieldRule(f.key, f.label).kind !== 'text') continue; // its own box (Step 5)
      if (root.querySelector(`[data-inline-field="${f.key}"]`)) continue;
      if (OFF_PAGE_WORDS[sectionKey]?.includes(f.key)) continue;
      missing.push(`${f.key} ("${f.label}")`);
    }
    for (const f of sec.fields) {
      if (f.type !== 'repeater') continue;
      for (const x of f.itemFields ?? []) {
        if (x.type !== 'text' && x.type !== 'textarea') continue;
        if (root.querySelector(`[data-inline-field="${f.key}.0.${x.key}"]`)) continue;
        if (OFF_PAGE_ITEM_WORDS[f.key]?.includes(x.key)) continue;
        missing.push(`${f.key}[].${x.key} ("${x.label}")`);
      }
    }
    unmount();
    // Not drawn and not listed: an empty one could only be changed in the form. Draw it, or list it.
    expect(missing).toEqual([]);
  });
});
