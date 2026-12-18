/**
 * Step 5 part 1 (DECISIONS 2026-12-18, flag studio_add_missing_words): the
 * chosen section offers "Add …" for its empty words; a tap opens the typing
 * box, empty, where the words will show.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React, { useState } from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }), filter: vi.fn().mockResolvedValue([]) } } }));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import { emptyTextFields, standInFor, withoutStandIns } from '@/lib/inlineTextFields';

class RO { observe() {} disconnect() {} unobserve() {} }
beforeEach(() => {
  (globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
  Element.prototype.scrollIntoView = vi.fn();
});

const STAND_IN = 'One line about you\u2060';

describe('emptyTextFields', () => {
  it('lists the section\'s own empty plain words only', () => {
    const keys = emptyTextFields('hero', { title: 'Selam', subtitle: '', cta: '   ' }).map((f) => f.key);
    expect(keys).toContain('subtitle');
    expect(keys).toContain('cta');
    expect(keys).not.toContain('title');
    const contact = emptyTextFields('contact', {}).map((f) => f.key);
    expect(contact).not.toContain('phone');
    expect(contact).not.toContain('email');
    expect(emptyTextFields('not-a-section', {})).toEqual([]);
  });

  it('a stand-in is never saved: withoutStandIns empties it and leaves the rest as it was', () => {
    const data = { title: 'Selam', subtitle: standInFor('One line about you'), cta: 'Shop' };
    expect(standInFor('One line about you')).toBe(STAND_IN);
    expect(withoutStandIns(data)).toEqual({ title: 'Selam', subtitle: '', cta: 'Shop' });
    expect(data.subtitle).toBe(STAND_IN); // not changed in place
    const clean = { title: 'Selam' };
    expect(withoutStandIns(clean)).toBe(clean);
  });
});

const spies = () => ({
  onSelect: vi.fn<(key: string) => void>(),
  onEdit: vi.fn<(key: string, opener: HTMLElement | null) => void>(),
  onFieldChange: vi.fn<(key: string, value: unknown) => void>(),
  onFieldRevert: vi.fn<(key: string, value: unknown) => void>(),
  onFieldStandIn: vi.fn<(key: string, value: unknown) => void>(),
  onTypingStart: vi.fn<() => void>(),
});

type Spies = ReturnType<typeof spies>;

/** The preview with Studio's field handlers, kept in state like Studio does. */
function Harness({ spy, addWords = true, selected = 'hero', sections = ['hero'], start }: {
  spy: Spies; addWords?: boolean; selected?: string | null; sections?: string[]; start?: Record<string, unknown>;
}) {
  const [data, setData] = useState<Record<string, unknown>>(start ?? { title: 'Selam Bakery', subtitle: '', cta: 'See our bread' });
  const set = (k: string, v: unknown) => setData((d) => ({ ...d, [k]: v }));
  const editing: PreviewEditing = {
    selectedKey: selected, activeSections: sections,
    onSelect: spy.onSelect, onEdit: spy.onEdit, onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onFieldChange: (k, v) => { spy.onFieldChange(k, v); set(k, v); },
    onFieldRevert: (k, v) => { spy.onFieldRevert(k, v); set(k, v); },
    onFieldStandIn: (k, v) => { spy.onFieldStandIn(k, v); set(k, v); },
    onTypingStart: spy.onTypingStart,
    addWords,
  };
  return (
    <>
      <output data-testid="subtitle">{String(data.subtitle ?? '')}</output>
      <BuilderPreview formData={data} activeSections={sections} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />
    </>
  );
}

describe('"Add …" on the page', () => {
  it('shows a chip for each empty word on the chosen section only', () => {
    const spy = spies();
    const { rerender } = render(<Harness spy={spy} />);
    const group = screen.getByRole('group', { name: 'Empty words in Top of your page' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add One line about you' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Business name' })).toBeNull();
    rerender(<Harness spy={spy} selected={null} />);
    expect(screen.queryByRole('group', { name: /Empty words/ })).toBeNull();
    rerender(<Harness spy={spy} addWords={false} />);
    expect(screen.queryByRole('group', { name: /Empty words/ })).toBeNull();
  });

  it('a tap opens the typing box, empty, where the words will show; typing fills the field; Enter keeps it', () => {
    const spy = spies();
    render(<Harness spy={spy} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add One line about you' }));
    expect(spy.onTypingStart).toHaveBeenCalled();
    expect(spy.onFieldStandIn).toHaveBeenCalledWith('subtitle', STAND_IN);
    const box = screen.getByRole('textbox', { name: 'One line about you, typing on the page' });
    expect(box).toHaveValue('');
    expect(box).toHaveAttribute('placeholder', 'One line about you');
    expect(box).toHaveFocus();
    // The stand-in on the page is hidden under the box.
    expect(document.querySelector('[data-inline-editing]')).toHaveTextContent('One line about you');
    // No chips while typing.
    expect(screen.queryByRole('group', { name: /Empty words/ })).toBeNull();
    fireEvent.change(box, { target: { value: 'Fresh bread every morning' } });
    expect(spy.onFieldChange).toHaveBeenLastCalledWith('subtitle', 'Fresh bread every morning');
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(screen.queryByTestId('inline-text-editor')).toBeNull();
    expect(screen.getByTestId('subtitle')).toHaveTextContent('Fresh bread every morning');
    expect(spy.onFieldRevert).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Add One line about you' })).toBeNull();
    // Focus is not left on the page's body: it goes to the section's tools.
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.closest('[data-preview-section="hero"]')).not.toBeNull();
  });

  it('Esc leaves the words empty with no Undo step, and the chip comes back', () => {
    const spy = spies();
    render(<Harness spy={spy} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add One line about you' }));
    const box = screen.getByRole('textbox', { name: /typing on the page/ });
    fireEvent.change(box, { target: { value: 'Half typed' } });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(spy.onFieldRevert).toHaveBeenLastCalledWith('subtitle', '');
    expect(screen.getByTestId('subtitle')).toHaveTextContent('');
    expect(screen.getByRole('button', { name: 'Add One line about you' })).toHaveFocus();
  });

  it('closing the box with nothing typed leaves the words empty', () => {
    const spy = spies();
    render(<Harness spy={spy} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add One line about you' }));
    fireEvent.blur(screen.getByRole('textbox', { name: /typing on the page/ }));
    expect(spy.onFieldRevert).toHaveBeenLastCalledWith('subtitle', '');
    expect(screen.getByTestId('subtitle')).toHaveTextContent('');
  });

  it('words the section does not show on its own open the form instead, with nothing left behind', () => {
    const spy = spies();
    render(<Harness spy={spy} selected="team" sections={['team']} start={{ teamTitle: '', members: [] }} />);
    const chip = screen.getByRole('button', { name: 'Add Section heading' });
    act(() => { fireEvent.click(chip); });
    expect(spy.onFieldStandIn).toHaveBeenCalledWith('teamTitle', 'Section heading\u2060');
    expect(spy.onFieldRevert).toHaveBeenLastCalledWith('teamTitle', '');
    expect(spy.onEdit).toHaveBeenCalledWith('team', chip);
    expect(screen.queryByTestId('inline-text-editor')).toBeNull();
    expect(screen.getByText('Section heading is filled in on the form for this section.')).toBeInTheDocument();
  });
});
