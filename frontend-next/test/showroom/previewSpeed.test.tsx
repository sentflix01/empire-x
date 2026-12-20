/**
 * Typing speed in Studio (Step 7, DECISIONS 2026-12-20): a keystroke, or
 * choosing another section, redraws only what changed.
 * - the form redraws only the section whose values changed;
 * - the Live preview keeps an unchanged section's data and skips redrawing it;
 * - the chosen section reaches the frames through a store, so choosing another
 *   section leaves the preview itself alone;
 * - a frame looks for its words again when its page is redrawn, even when its
 *   data did not change (a catalogue that loads later).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }) } } }));

/** How often each section was drawn (by its type), and each photo field (by its id). */
const drawn: Record<string, number> = {};
vi.mock('@/components/showroom/SectionRenderer', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/components/showroom/SectionRenderer')>();
  const Real = real.default;
  return {
    ...real,
    default: function CountedSection(props: React.ComponentProps<typeof Real>) {
      const key = String((props.section as Record<string, unknown>).type);
      drawn[key] = (drawn[key] ?? 0) + 1;
      return <Real {...props} />;
    },
  };
});
vi.mock('@/components/showroom/PhotoField', () => ({
  default: function CountedPhoto({ id }: { id: string }) {
    drawn[id] = (drawn[id] ?? 0) + 1;
    return <span data-testid={id} />;
  },
}));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import BuilderForm from '@/components/showroom/BuilderForm';
import PreviewSectionFrame, { type PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import { createSelectionStore } from '@/lib/selectionStore';

const SECTIONS = ['hero', 'about'];
const DATA = { title: 'Selam Bakery', subtitle: 'Fresh bread', aboutTitle: 'Our story', aboutDesc: 'Since 2010' };

beforeEach(() => {
  for (const k of Object.keys(drawn)) delete drawn[k];
  Element.prototype.scrollIntoView = vi.fn();
});

describe('selection store', () => {
  it('tells its listeners when the chosen section changes, and only then', () => {
    const store = createSelectionStore('hero');
    const heard = vi.fn();
    const stop = store.subscribe(heard);
    store.set('hero');
    expect(heard).not.toHaveBeenCalled();
    store.set('about');
    expect(store.get()).toBe('about');
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
    store.set(null);
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe('Studio redraws only what changed', () => {
  it('the form redraws only the section whose values changed', () => {
    const onChange = vi.fn();
    const { rerender } = render(<BuilderForm activeSections={SECTIONS} formData={DATA} onChange={onChange} />);
    const hero = drawn['builder-hero-heroImage'];
    const about = drawn['builder-about-aboutImage'];
    expect(hero).toBeGreaterThan(0);
    rerender(<BuilderForm activeSections={SECTIONS} formData={{ ...DATA, aboutDesc: 'Since 2011' }} onChange={onChange} />);
    expect(drawn['builder-hero-heroImage']).toBe(hero);
    expect(drawn['builder-about-aboutImage']).toBe(about + 1);
  });

  it('the preview redraws only the section whose values changed', () => {
    const editing: PreviewEditing = {
      selectedKey: null, activeSections: SECTIONS,
      onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    };
    const props = { activeSections: SECTIONS, mode: 'desktop' as const, showWhatsapp: false, fontFamily: 'Inter', editing };
    const { rerender } = render(<BuilderPreview formData={DATA} {...props} />);
    const hero = drawn.hero;
    const about = drawn.about;
    rerender(<BuilderPreview formData={{ ...DATA, aboutDesc: 'Since 2011' }} {...props} />);
    expect(drawn.hero).toBe(hero);
    expect(drawn.about).toBe(about + 1);
  });

  it('choosing another section through the store moves the outline without redrawing the sections', () => {
    const selection = createSelectionStore('hero');
    const editing: PreviewEditing = {
      selectedKey: null, selection, activeSections: SECTIONS,
      onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    };
    const { container } = render(<BuilderPreview formData={DATA} activeSections={SECTIONS} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
    const frame = (k: string) => container.querySelector(`[data-preview-section="${k}"]`)!;
    expect(frame('hero')).toHaveAttribute('data-selected', 'true');
    expect(frame('about')).not.toHaveAttribute('data-selected');
    const before = { ...drawn };
    act(() => selection.set('about'));
    expect(frame('hero')).not.toHaveAttribute('data-selected');
    expect(frame('about')).toHaveAttribute('data-selected', 'true');
    expect(drawn.hero).toBe(before.hero);
    expect(drawn.about).toBe(before.about);
  });
});

describe('words on a redrawn page', () => {
  it('are found again when the page is redrawn, even with the same data', () => {
    const data = { type: 'hero', title: 'Selam Bakery' };
    const editing: PreviewEditing = {
      selectedKey: null, activeSections: ['hero'],
      onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
      onFieldChange: vi.fn(),
    };
    const frame = (children: React.ReactNode) => (
      <PreviewSectionFrame sectionKey="hero" data={data} index={0} count={1} editing={editing}>{children}</PreviewSectionFrame>
    );
    const { container, rerender } = render(frame(<p>Loading</p>));
    expect(container.querySelector('[data-inline-field]')).toBeNull();
    rerender(frame(<h1>Selam Bakery</h1>));
    expect(container.querySelector('h1')).toHaveAttribute('data-inline-field', 'title');
    // Redrawn with nothing changed on the page: the mark stays.
    rerender(frame(<h1>Selam Bakery</h1>));
    expect(container.querySelector('h1')).toHaveAttribute('data-inline-field', 'title');
  });
});
