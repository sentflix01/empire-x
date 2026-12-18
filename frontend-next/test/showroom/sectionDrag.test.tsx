/**
 * Step 4 (DECISIONS 2026-12-18): drag sections to a new place in the
 * Sections list by a grip (flag studio_section_drag).
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

import SectionsPanel from '@/components/showroom/studio/SectionsPanel';
import PreviewSectionFrame, { type PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import { gapAt, moveSectionBefore, moveSectionTo, placeFromGap } from '@/lib/sectionOrder';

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

const plan = { label: 'Free', price: 0, tier: 'freemium' };
const ROW = 50;

function setup(onReorder?: (key: string, to: number) => void) {
  const utils = render(
    <SectionsPanel activeSections={['hero', 'about', 'gallery', 'contact']} onToggle={() => {}} onMove={() => {}}
      completion={0} plan={plan} onReorder={onReorder} />,
  );
  const rows = Array.from(utils.container.querySelectorAll('ol > li')) as HTMLElement[];
  rows.forEach((li, i) => {
    li.getBoundingClientRect = () => ({ top: i * ROW, bottom: i * ROW + ROW, left: 0, right: 300, width: 300, height: ROW, x: 0, y: i * ROW, toJSON: () => ({}) });
  });
  const box = rows[0]?.closest('.overflow-y-auto') as HTMLElement | null;
  if (box) box.getBoundingClientRect = () => ({ top: -500, bottom: 2000, left: 0, right: 300, width: 300, height: 2500, x: 0, y: -500, toJSON: () => ({}) });
  return { ...utils, rows };
}

const grip = (key: string) => document.querySelector(`[data-section-grip="${key}"]`) as HTMLElement;
const move = (y: number) => act(() => { window.dispatchEvent(new window.PointerEvent('pointermove', { clientY: y, pointerId: 1 })); });
const up = () => act(() => { window.dispatchEvent(new window.PointerEvent('pointerup', { pointerId: 1 })); });

describe('section order helpers', () => {
  it('finds the gap under the pointer from row middles', () => {
    const rows = [0, 1, 2].map((i) => ({ top: i * 10, bottom: i * 10 + 10 }));
    expect(gapAt(-5, rows)).toBe(0);
    expect(gapAt(4, rows)).toBe(0);
    expect(gapAt(6, rows)).toBe(1);
    expect(gapAt(26, rows)).toBe(3);
  });

  it('turns a gap into the row\'s new place', () => {
    expect(placeFromGap(0, 3, 4)).toBe(2);
    expect(placeFromGap(0, 4, 4)).toBe(3);
    expect(placeFromGap(2, 0, 4)).toBe(0);
    expect(placeFromGap(1, 1, 4)).toBe(1);
    expect(placeFromGap(1, 2, 4)).toBe(1);
  });

  it('moves a section among the shown ones and keeps unknown keys in their slots', () => {
    const shown = (k: string) => k !== 'old';
    expect(moveSectionTo(['a', 'old', 'b', 'c'], 'c', 0, shown)).toEqual(['c', 'old', 'a', 'b']);
    expect(moveSectionTo(['a', 'old', 'b', 'c'], 'a', 2, shown)).toEqual(['b', 'old', 'c', 'a']);
    const same = ['a', 'b'];
    expect(moveSectionTo(same, 'a', 0, shown)).toBe(same);
    expect(moveSectionTo(same, 'zzz', 1, shown)).toBe(same);
  });
});

describe('Sections list drag', () => {
  it('shows no grip when dragging is off', () => {
    setup(undefined);
    expect(document.querySelector('[data-section-grip]')).toBeNull();
    // The arrows are still there.
    expect(screen.getByRole('button', { name: 'Move About us up' })).toBeInTheDocument();
  });

  it('keeps the grip out of the keyboard and screen-reader path', () => {
    setup(vi.fn());
    const g = grip('hero');
    expect(g).toHaveAttribute('aria-hidden', 'true');
    expect(g.tabIndex).toBe(-1);
    expect(g).toHaveAttribute('title', 'Drag to move Top of your page');
  });

  it('drags a section down to a new place, shows a drop line and announces it', () => {
    const onReorder = vi.fn();
    setup(onReorder);
    fireEvent.pointerDown(grip('hero'), { clientY: 25, pointerId: 1, button: 0, pointerType: 'mouse' });
    expect(document.querySelector('[data-dragging]')).not.toBeNull();
    move(160); // over Contact's top half: the gap before Contact
    expect(document.querySelector('[data-drop-line]')).not.toBeNull();
    up();
    expect(onReorder).toHaveBeenCalledWith('hero', 2);
    expect(screen.getByRole('status')).toHaveTextContent('Top of your page moved to place 3 of 4.');
    expect(document.querySelector('[data-dragging]')).toBeNull();
  });

  it('drags a section to the very end and up to the top', () => {
    const onReorder = vi.fn();
    setup(onReorder);
    fireEvent.pointerDown(grip('about'), { clientY: 75, pointerId: 1, button: 0, pointerType: 'touch' });
    move(400);
    up();
    expect(onReorder).toHaveBeenLastCalledWith('about', 3);
    fireEvent.pointerDown(grip('contact'), { clientY: 175, pointerId: 1, button: 0, pointerType: 'pen' });
    move(-20);
    up();
    expect(onReorder).toHaveBeenLastCalledWith('contact', 0);
  });

  it('does nothing when dropped where it started', () => {
    const onReorder = vi.fn();
    setup(onReorder);
    fireEvent.pointerDown(grip('about'), { clientY: 75, pointerId: 1, button: 0 });
    move(90);
    expect(document.querySelector('[data-drop-line]')).toBeNull();
    up();
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('Esc cancels the drag and stops other Esc handlers', () => {
    const onReorder = vi.fn();
    const outer = vi.fn();
    setup(onReorder);
    document.addEventListener('keydown', outer);
    fireEvent.pointerDown(grip('hero'), { clientY: 25, pointerId: 1, button: 0 });
    move(160);
    act(() => { fireEvent.keyDown(document.body, { key: 'Escape' }); });
    up();
    expect(onReorder).not.toHaveBeenCalled();
    expect(outer).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Top of your page stays in place 1.');
    document.removeEventListener('keydown', outer);
  });

  it('ignores a right click and a second finger', () => {
    const onReorder = vi.fn();
    setup(onReorder);
    fireEvent.pointerDown(grip('hero'), { clientY: 25, pointerId: 1, button: 2, pointerType: 'mouse' });
    expect(document.querySelector('[data-dragging]')).toBeNull();
    fireEvent.pointerDown(grip('hero'), { clientY: 25, pointerId: 1, button: 0, pointerType: 'touch' });
    act(() => { window.dispatchEvent(new window.PointerEvent('pointermove', { clientY: 400, pointerId: 2 })); });
    act(() => { window.dispatchEvent(new window.PointerEvent('pointerup', { pointerId: 2 })); });
    expect(onReorder).not.toHaveBeenCalled();
    up();
    expect(onReorder).not.toHaveBeenCalled(); // dropped where it started
  });
});

describe('moveSectionBefore', () => {
  it('puts the section before another, or at the end', () => {
    const a = ['hero', 'about', 'gallery', 'contact'];
    expect(moveSectionBefore(a, 'contact', 'hero')).toEqual(['contact', 'hero', 'about', 'gallery']);
    expect(moveSectionBefore(a, 'hero', 'contact')).toEqual(['about', 'gallery', 'hero', 'contact']);
    expect(moveSectionBefore(a, 'hero', null)).toEqual(['about', 'gallery', 'contact', 'hero']);
  });
  it('returns the same list when nothing moves', () => {
    const a = ['hero', 'about', 'gallery'];
    expect(moveSectionBefore(a, 'about', 'gallery')).toBe(a);
    expect(moveSectionBefore(a, 'about', 'about')).toBe(a);
    expect(moveSectionBefore(a, 'gallery', null)).toBe(a);
    expect(moveSectionBefore(a, 'zzz', 'hero')).toBe(a);
    expect(moveSectionBefore(a, 'hero', 'zzz')).toBe(a);
  });
});

describe('Live preview drag', () => {
  const KEYS = ['hero', 'about', 'gallery', 'contact'];
  const H = 200;

  function preview(onReorder?: PreviewEditing['onReorder']) {
    const editing: PreviewEditing = {
      selectedKey: null, activeSections: KEYS,
      onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
      onReorder,
    };
    const ui = (keys: string[]) => (
      <div style={{ overflowY: 'auto' }} data-testid="box">
        <div>
          {keys.map((k, i) => (
            <PreviewSectionFrame key={k} sectionKey={k} index={i} count={keys.length} editing={editing}>
              <p>{k} content</p>
            </PreviewSectionFrame>
          ))}
        </div>
      </div>
    );
    const utils = render(ui(KEYS));
    const rect = (top: number, h: number) => ({ top, bottom: top + h, left: 0, right: 800, width: 800, height: h, x: 0, y: top, toJSON: () => ({}) });
    const place = () => {
      Array.from(document.querySelectorAll('[data-preview-section]')).forEach((f, i) => {
        (f as HTMLElement).getBoundingClientRect = () => rect(i * H, H);
      });
      screen.getByTestId('box').getBoundingClientRect = () => rect(-1000, 5000);
    };
    place();
    return { ...utils, rerenderWith: (keys: string[]) => { utils.rerender(ui(keys)); place(); } };
  }
  const pgrip = (k: string) => document.querySelector(`[data-preview-section="${k}"] [data-preview-grip]`) as HTMLElement;

  it('shows no grip when dragging is not offered (flag off, or a phone)', () => {
    preview(undefined);
    expect(document.querySelector('[data-preview-grip]')).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Move .* up$/ }).length).toBe(4);
  });

  it('the grip is for pointers only and sits in the section toolbar', () => {
    preview(vi.fn());
    const g = pgrip('about');
    expect(g).toHaveAttribute('aria-hidden', 'true');
    expect(g.tabIndex).toBe(-1);
    expect(g.closest('[role="toolbar"]')).not.toBeNull();
  });

  it('drags a section up before another, with a drop line, and announces its new place', () => {
    const onReorder = vi.fn();
    const { rerenderWith } = preview(onReorder);
    fireEvent.pointerDown(pgrip('contact'), { clientY: 3 * H + 20, pointerId: 1, button: 0 });
    expect(document.querySelector('[data-preview-section="contact"]')).toHaveAttribute('data-dragging');
    move(H + 50); // the top half of About: the gap before it
    const line = document.querySelector('[data-preview-drop-line]') as HTMLElement;
    expect(line.style.display).toBe('block');
    expect(line.style.top).toBe(`${H - 2}px`);
    up();
    expect(onReorder).toHaveBeenCalledWith('contact', 'about');
    expect(document.querySelector('[data-preview-drop-line]')).toBeNull();
    expect(document.querySelector('[data-dragging]')).toBeNull();
    rerenderWith(['hero', 'contact', 'about', 'gallery']);
    expect(document.querySelector('[data-preview-section="contact"] [data-drag-note]')).toHaveTextContent('Contact moved to place 2 of 4.');
  });

  it('drags a section down to the end', () => {
    const onReorder = vi.fn();
    preview(onReorder);
    fireEvent.pointerDown(pgrip('hero'), { clientY: 20, pointerId: 1, button: 0, pointerType: 'pen' });
    move(4 * H + 30);
    up();
    expect(onReorder).toHaveBeenCalledWith('hero', null);
  });

  it('a drop next to where it started, Esc, a right click or another finger moves nothing', () => {
    const onReorder = vi.fn();
    const outer = vi.fn();
    preview(onReorder);
    fireEvent.pointerDown(pgrip('about'), { clientY: H + 20, pointerId: 1, button: 0 });
    move(2 * H + 50); // the gap right under About: the same place
    expect((document.querySelector('[data-preview-drop-line]') as HTMLElement).style.display).toBe('none');
    up();
    document.addEventListener('keydown', outer);
    fireEvent.pointerDown(pgrip('about'), { clientY: H + 20, pointerId: 1, button: 0 });
    move(3 * H + 150);
    act(() => { fireEvent.keyDown(document.body, { key: 'Escape' }); });
    up();
    expect(outer).not.toHaveBeenCalled();
    document.removeEventListener('keydown', outer);
    expect(document.querySelector('[data-preview-section="about"] [data-drag-note]')).toHaveTextContent('About us stays in place 2.');
    fireEvent.pointerDown(pgrip('about'), { clientY: H + 20, pointerId: 1, button: 2, pointerType: 'mouse' });
    expect(document.querySelector('[data-dragging]')).toBeNull();
    fireEvent.pointerDown(pgrip('about'), { clientY: H + 20, pointerId: 1, button: 0, pointerType: 'touch' });
    act(() => { window.dispatchEvent(new window.PointerEvent('pointermove', { clientY: 0, pointerId: 2 })); });
    act(() => { window.dispatchEvent(new window.PointerEvent('pointerup', { pointerId: 2 })); });
    expect(document.querySelector('[data-dragging]')).not.toBeNull();
    up();
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('a drag in progress ends cleanly when the preview closes', () => {
    const onReorder = vi.fn();
    const { unmount } = preview(onReorder);
    fireEvent.pointerDown(pgrip('hero'), { clientY: 20, pointerId: 1, button: 0 });
    expect(document.querySelector('[data-preview-drop-line]')).not.toBeNull();
    unmount();
    expect(document.querySelector('[data-preview-drop-line]')).toBeNull();
    up();
    expect(onReorder).not.toHaveBeenCalled();
  });
});
