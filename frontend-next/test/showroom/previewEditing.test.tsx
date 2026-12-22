/**
 * Editing from Studio's Live preview (owner, 17 Dec 2026; flag
 * studio_preview_editing): each preview section has Edit, Move, Delete (asks
 * first) and Add below; the list, the form and the preview stay in step; and
 * "Hide form" hides only the form, with Edit then opening that one section.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, act, waitFor } from '@testing-library/react';
import React from 'react';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
const noSubscribe = () => () => {};

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', is_demo: false } }) }));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    Business: { filter: vi.fn().mockResolvedValue([]), update: vi.fn(), create: vi.fn() },
    Showroom: { create: vi.fn(), update: vi.fn() },
    UserProfile: { filter: vi.fn().mockResolvedValue([]), update: vi.fn() },
  },
}));
const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn(), default: http }));
vi.mock('@/components/showroom/BuilderForm', () => ({
  default: ({ activeSections }: { activeSections: string[] }) => (
    <div data-testid="form">
      {activeSections.map((k) => (
        <div key={k} id={`builder-section-${k}`} tabIndex={-1}><label>{k} field<input aria-label={`${k} field`} /></label></div>
      ))}
    </div>
  ),
}));
// The preview as a row of buttons that call what Studio handed it.
let lastEditing: PreviewEditing | undefined;
vi.mock('@/components/showroom/BuilderPreview', () => ({
  default: function MockPreview({ activeSections, editing }: { activeSections: string[]; editing?: PreviewEditing }) {
    lastEditing = editing;
    // Studio hands the chosen section over in a store (Step 7); the frames listen to it.
    const store = editing?.selection;
    const chosen = React.useSyncExternalStore(store?.subscribe ?? noSubscribe, () => store?.get() ?? editing?.selectedKey ?? null);
    return (
      <div data-testid="preview" data-selected={chosen ?? ''}>
        <output data-testid="order">{activeSections.join(',')}</output>
        {editing && activeSections.map((k) => (
          <span key={k} data-preview-section={k}>
            <button type="button" onClick={(e) => editing.onEdit(k, e.currentTarget)}>edit {k}</button>
            <button type="button" onClick={() => editing.onSelect(k)}>select {k}</button>
          </span>
        ))}
      </div>
    );
  },
}));
// The feed spotlight, with only its "Fill it in" (after its own save).
vi.mock('@/components/showroom/studio/FeedSpotlightPanel', () => ({
  default: ({ activeSections, onFillSection }: { activeSections: string[]; onFillSection?: (k: string) => void }) => (
    <button type="button" onClick={() => onFillSection?.(activeSections[1])}>Fill it in</button>
  ),
}));

import ShowroomCreate from '@/views/ShowroomCreate';

function setWidth(width: number) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => {
      const min = Number(/min-width:\s*(\d+)/.exec(query)?.[1] ?? 0);
      const max = Number(/max-width:\s*(\d+)/.exec(query)?.[1] ?? Infinity);
      return { matches: width >= min && width <= max, media: query, addEventListener: () => {}, removeEventListener: () => {} };
    },
  });
}
const order = () => screen.getByTestId('order').textContent!.split(',');

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('nb_studio_form_hidden', '0'); // these tests use the form; it starts hidden (Step 13)
  lastEditing = undefined;
  Element.prototype.scrollIntoView = vi.fn();
  http.get.mockReset().mockRejectedValue(new Error('offline')); // flags keep their fallback (on)
});

describe('Studio: editing from the Live preview', () => {
  it('"Hide form" hides only the form; the Sections list stays; the choice is remembered', () => {
    setWidth(1440);
    const { unmount } = render(<ShowroomCreate />);
    expect(screen.getByTestId('form')).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Hide form' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle);
    expect(screen.queryByTestId('form')).toBeNull();
    expect(screen.getByRole('complementary', { name: 'Sections' })).toBeInTheDocument();
    expect(screen.getByTestId('preview')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show form' })).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem('nb_studio_form_hidden')).toBe('1');
    unmount();
    render(<ShowroomCreate />);
    expect(screen.queryByTestId('form')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show form' }));
    expect(screen.getByTestId('form')).toBeInTheDocument();
  });

  it('with the form hidden, Edit opens only that section; Esc closes it and focus goes back', async () => {
    setWidth(1440);
    render(<ShowroomCreate />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide form' }));
    const key = order()[1];
    const opener = screen.getByRole('button', { name: `edit ${key}` });
    opener.focus();
    fireEvent.click(opener);
    const panel = screen.getByTestId('preview-edit-panel');
    expect(within(panel).getByLabelText(`${key} field`)).toBeInTheDocument();
    expect(within(panel).getAllByRole('textbox')).toHaveLength(1);
    await waitFor(() => expect(within(panel).getByLabelText(`${key} field`)).toHaveFocus());
    fireEvent.keyDown(panel, { key: 'Escape' });
    expect(screen.queryByTestId('preview-edit-panel')).toBeNull();
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('with the form shown, Edit brings that section of the form into view', async () => {
    vi.useFakeTimers();
    try {
      setWidth(1440);
      render(<ShowroomCreate />);
      const key = order()[1];
      fireEvent.click(screen.getByRole('button', { name: `edit ${key}` }));
      act(() => { vi.advanceTimersByTime(200); });
      expect(screen.getByLabelText(`${key} field`)).toHaveFocus();
      expect(screen.getByTestId('preview')).toHaveAttribute('data-selected', key);
    } finally { vi.useRealTimers(); }
  });

  it('Add below puts the new section right after, and Undo takes it away', () => {
    setWidth(1440);
    render(<ShowroomCreate />);
    const before = order();
    const newKey = ['faq', 'team', 'gallery', 'video'].find((k) => !before.includes(k))!;
    act(() => lastEditing!.onAddAfter(before[0], newKey));
    expect(order()).toEqual([before[0], newKey, ...before.slice(1)]);
    expect(screen.getByTestId('preview')).toHaveAttribute('data-selected', newKey);
    fireEvent.click(screen.getByRole('button', { name: /Undo/ }));
    expect(order()).toEqual(before);
  });

  it('Delete (after the preview asked) and Move change the same list; Undo brings a section back', () => {
    setWidth(1440);
    render(<ShowroomCreate />);
    const before = order();
    act(() => lastEditing!.onMove(before[1], -1));
    expect(order().slice(0, 2)).toEqual([before[1], before[0]]);
    act(() => lastEditing!.onRemove(before[1]));
    expect(order()).not.toContain(before[1]);
    fireEvent.click(screen.getByRole('button', { name: /Undo/ }));
    expect(order()).toContain(before[1]);
  });

  it('choosing a section in the list outlines it in the preview, and the other way round', () => {
    setWidth(1440);
    render(<ShowroomCreate />);
    const key = order()[0];
    const list = screen.getByRole('complementary', { name: 'Sections' });
    const row = within(list).getAllByRole('button', { name: /^Show .* in the preview$/ })[0];
    fireEvent.click(row);
    expect(screen.getByTestId('preview')).toHaveAttribute('data-selected', key);
    expect(row).toHaveAttribute('aria-current', 'true');
    const second = order()[1];
    fireEvent.click(screen.getByRole('button', { name: `select ${second}` }));
    expect(within(list).getAllByRole('button', { name: /^Show .* in the preview$/ })[1]).toHaveAttribute('aria-current', 'true');
  });

  it('on a tablet with the form hidden: the left side shows Sections, or the section opened with Edit', () => {
    setWidth(768);
    render(<ShowroomCreate />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide form' }));
    expect(screen.queryByRole('tab', { name: /Edit/ })).toBeNull();
    expect(screen.getByRole('region', { name: 'On your page' })).toBeInTheDocument();
    const key = order()[0];
    fireEvent.click(screen.getByRole('button', { name: `edit ${key}` }));
    expect(screen.getByTestId('preview-edit-panel')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close the section form' }));
    expect(screen.getByRole('region', { name: 'On your page' })).toBeInTheDocument();
  });

  it('on a phone: Edit in the preview opens the Edit tab at that section; no "Hide form"', async () => {
    vi.useFakeTimers();
    try {
      setWidth(320);
      render(<ShowroomCreate />);
      fireEvent.click(screen.getByRole('tab', { name: /Preview/ }));
      expect(screen.queryByRole('button', { name: 'Hide form' })).toBeNull();
      const key = order()[1];
      fireEvent.click(screen.getByRole('button', { name: `edit ${key}` }));
      act(() => { vi.advanceTimersByTime(200); });
      expect(screen.getByRole('tab', { name: /Edit/ })).toHaveAttribute('aria-selected', 'true');
    } finally { vi.useRealTimers(); }
  });

  it('typing on the page changes the same field as the form, and Undo takes it back', () => {
    setWidth(1440);
    render(<ShowroomCreate />);
    const undo = screen.getByRole('button', { name: /Undo/ });
    expect(undo).toBeDisabled();
    act(() => lastEditing!.onFieldChange!('title', 'Selam Cakes'));
    expect(screen.getByText('Selam Cakes')).toBeInTheDocument(); // the Studio header shows the business name
    fireEvent.click(undo);
    expect(screen.queryByText('Selam Cakes')).toBeNull();
  });

  it('Esc after typing on the page leaves Undo as it was (no empty or cancelled step)', () => {
    vi.useFakeTimers();
    try {
      setWidth(1440);
      render(<ShowroomCreate />);
      const undo = screen.getByRole('button', { name: /Undo/ });
      // An earlier change, so Undo has one step before typing starts.
      act(() => lastEditing!.onFieldChange!('title', 'Selam Cakes'));
      act(() => { vi.advanceTimersByTime(2000); });
      act(() => lastEditing!.onTypingStart!());
      act(() => lastEditing!.onFieldChange!('title', 'Selam Cakes and Bread'));
      act(() => { vi.advanceTimersByTime(2000); }); // a pause: typing again would start a new Undo step
      act(() => lastEditing!.onFieldChange!('title', 'Selam Cakes and Breads'));
      act(() => lastEditing!.onFieldRevert!('title', 'Selam Cakes'));
      expect(screen.getByText('Selam Cakes')).toBeInTheDocument();
      // One Undo now takes back the earlier change, not the cancelled typing.
      fireEvent.click(undo);
      expect(screen.queryByText(/Selam Cakes/)).toBeNull();
      expect(undo).toBeDisabled();
    } finally { vi.useRealTimers(); }
  });

  it('a pending scroll to a section stops when Studio closes', () => {
    vi.useFakeTimers();
    try {
      setWidth(1440);
      const { unmount } = render(<ShowroomCreate />);
      const scrolls = () => spy.mock.calls.filter(([s]) => String(s).startsWith('[data-preview-section=')).length;
      const spy = vi.spyOn(document, 'querySelector');
      act(() => lastEditing!.onMove(order()[1], -1)); // schedules a scroll to the moved section
      unmount(); // Studio closes before it runs (CI hit this as "document is not defined")
      act(() => { vi.advanceTimersByTime(2000); });
      expect(scrolls()).toBe(0);
      spy.mockRestore();
    } finally { vi.useRealTimers(); }
  });

  it('a list item moved, copied or deleted on the page is its own Undo step, even right after typing', () => {
    setWidth(1440);
    render(<ShowroomCreate />);
    const undo = screen.getByRole('button', { name: /Undo/ });
    act(() => lastEditing!.onFieldChange!('items', [{ name: 'Scarf' }]));
    act(() => lastEditing!.onListChange!('items', [{ name: 'Scarf' }, { name: 'Scarf' }]));
    fireEvent.click(undo);
    expect(undo).toBeEnabled(); // the typing is still there to undo
    fireEvent.click(undo);
    expect(undo).toBeDisabled();
  });

  it('list items flag off: no item buttons on the page; typing and photos stay', async () => {
    http.get.mockImplementation(async (url: string) => ({ data: { enabled_for_user: !url.endsWith('/studio-inline-list-items') } }));
    setWidth(1440);
    render(<ShowroomCreate />);
    await waitFor(() => expect(lastEditing?.onListChange).toBeUndefined());
    expect(lastEditing?.onFieldChange).toBeDefined();
    expect(lastEditing?.onPhotoChange).toBeDefined();
  });

  it('a section dragged in the Sections list moves on the page as one Undo step', () => {
    if (typeof window.PointerEvent === 'undefined') {
      (window as unknown as { PointerEvent: unknown }).PointerEvent = class extends MouseEvent {
        pointerId: number; pointerType: string;
        constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 1; this.pointerType = init.pointerType ?? 'mouse'; }
      };
    }
    setWidth(1440);
    render(<ShowroomCreate />);
    const before = order();
    const first = document.querySelector('[data-section-grip]') as HTMLElement;
    expect(first).not.toBeNull();
    const rows = Array.from(first.closest('ol')!.children) as HTMLElement[];
    rows.forEach((li, i) => {
      li.getBoundingClientRect = () => ({ top: i * 50, bottom: i * 50 + 50, left: 0, right: 300, width: 300, height: 50, x: 0, y: i * 50, toJSON: () => ({}) });
    });
    const box = first.closest('.overflow-y-auto') as HTMLElement;
    box.getBoundingClientRect = () => ({ top: -500, bottom: 5000, left: 0, right: 300, width: 300, height: 5500, x: 0, y: -500, toJSON: () => ({}) });
    fireEvent.pointerDown(first, { clientY: 25, pointerId: 1, button: 0 });
    act(() => { window.dispatchEvent(new window.PointerEvent('pointermove', { clientY: rows.length * 50 + 10, pointerId: 1 })); });
    act(() => { window.dispatchEvent(new window.PointerEvent('pointerup', { pointerId: 1 })); });
    expect(order()).toEqual([...before.slice(1), before[0]]);
    const undo = screen.getByRole('button', { name: /Undo/ });
    fireEvent.click(undo);
    expect(order()).toEqual(before);
    expect(undo).toBeDisabled();
  });

  it('a section dragged on the Live preview lands before the one dropped on, as one Undo step', () => {
    setWidth(1440);
    render(<ShowroomCreate />);
    const before = order();
    const last = before[before.length - 1];
    act(() => lastEditing!.onReorder!(last, before[0]));
    expect(order()).toEqual([last, ...before.slice(0, -1)]);
    expect(screen.getByTestId('preview')).toHaveAttribute('data-selected', last);
    const undo = screen.getByRole('button', { name: /Undo/ });
    fireEvent.click(undo);
    expect(order()).toEqual(before);
    expect(undo).toBeDisabled();
  });

  it('on a phone the preview offers no dragging (the Sections list does)', () => {
    setWidth(390);
    render(<ShowroomCreate />);
    expect(lastEditing).toBeDefined();
    expect(lastEditing!.onReorder).toBeUndefined();
  });

  it('section drag flag off: no grips; the arrows stay', async () => {
    http.get.mockImplementation(async (url: string) => ({ data: { enabled_for_user: !url.endsWith('/studio-section-drag') } }));
    setWidth(1440);
    render(<ShowroomCreate />);
    await waitFor(() => expect(document.querySelector('[data-section-grip]')).toBeNull());
    expect(lastEditing?.onReorder).toBeUndefined();
    expect(screen.getAllByRole('button', { name: /^Move .* down$/ }).length).toBeGreaterThan(0);
  });

  it('"Add …": a slow first keystroke joins the stand-in, so one Undo leaves the words empty again', () => {
    vi.useFakeTimers();
    try {
      setWidth(1440);
      render(<ShowroomCreate />);
      const undo = screen.getByRole('button', { name: /Undo/ });
      expect(undo).toBeDisabled();
      act(() => lastEditing!.onTypingStart!());
      act(() => lastEditing!.onFieldStandIn!('title', 'Business name\u2060'));
      act(() => { vi.advanceTimersByTime(5000); }); // the owner thinks before typing
      act(() => lastEditing!.onFieldChange!('title', 'Selam Cakes'));
      expect(screen.getByText('Selam Cakes')).toBeInTheDocument();
      fireEvent.click(undo);
      expect(screen.queryByText(/Selam Cakes|Business name/)).toBeNull();
      expect(undo).toBeDisabled();
    } finally { vi.useRealTimers(); }
  });

  it('"Add …": a draft saved while the typing box is open never holds the stand-in', () => {
    vi.useFakeTimers();
    try {
      setWidth(1440);
      render(<ShowroomCreate />);
      act(() => lastEditing!.onFieldChange!('subtitle', 'Fresh bread'));
      act(() => lastEditing!.onTypingStart!());
      act(() => lastEditing!.onFieldStandIn!('title', 'Business name\u2060'));
      act(() => { vi.advanceTimersByTime(3000); }); // the draft autosaves
      const drafts = Object.keys(localStorage).map((k) => { try { return JSON.parse(localStorage.getItem(k)!); } catch { return null; } })
        .filter((d) => d && d.formData);
      expect(drafts.length).toBeGreaterThan(0);
      for (const d of drafts) {
        expect(d.formData.subtitle).toBe('Fresh bread');
        expect(String(d.formData.title ?? '')).not.toContain('\u2060');
      }
    } finally { vi.useRealTimers(); }
  });

  it('a contact detail or link saved on the page is its own Undo step, even when saved quickly after another', () => {
    setWidth(1440);
    render(<ShowroomCreate />);
    const undo = screen.getByRole('button', { name: /Undo/ });
    expect(lastEditing!.onDetailChange).toBeDefined();
    // Any top-level field goes through the same handler; the title is the one this stand-in preview shows.
    act(() => lastEditing!.onDetailChange!('title', 'Selam Cakes'));
    act(() => lastEditing!.onDetailChange!('title', 'Selam Bakery'));
    expect(screen.getByText('Selam Bakery')).toBeInTheDocument();
    fireEvent.click(undo);
    expect(screen.getByText('Selam Cakes')).toBeInTheDocument();
    fireEvent.click(undo);
    expect(screen.queryByText(/Selam Cakes|Selam Bakery/)).toBeNull();
    expect(undo).toBeDisabled();
  });

  it('words menu flag off: no Words button; typing on the page stays', async () => {
    http.get.mockImplementation(async (url: string) => ({ data: { enabled_for_user: !url.endsWith('/studio-words-menu') } }));
    setWidth(1440);
    render(<ShowroomCreate />);
    await waitFor(() => expect(lastEditing?.wordsMenu).toBe(false));
    expect(lastEditing?.onFieldChange).toBeDefined();
  });

  it('contact details flag off: links on the page are not changed there', async () => {
    http.get.mockImplementation(async (url: string) => ({ data: { enabled_for_user: !url.endsWith('/studio-inline-details') } }));
    setWidth(1440);
    render(<ShowroomCreate />);
    await waitFor(() => expect(lastEditing?.onDetailChange).toBeUndefined());
    expect(lastEditing?.onFieldChange).toBeDefined();
  });

  it('missing words flag off: no "Add …" on the page; typing stays', async () => {
    http.get.mockImplementation(async (url: string) => ({ data: { enabled_for_user: !url.endsWith('/studio-add-missing-words') } }));
    setWidth(1440);
    render(<ShowroomCreate />);
    await waitFor(() => expect(lastEditing?.addWords).toBe(false));
    expect(lastEditing?.onFieldStandIn).toBeUndefined();
    expect(lastEditing?.onFieldChange).toBeDefined();
  });

  it('a photo changed on the page goes to the same field as the form, with Undo', () => {
    setWidth(1440);
    render(<ShowroomCreate />);
    const undo = screen.getByRole('button', { name: /Undo/ });
    expect(undo).toBeDisabled();
    act(() => lastEditing!.onPhotoChange!('heroImage', 'https://cdn.example.test/new.jpg'));
    expect(undo).toBeEnabled();
  });

  it('items flag off: entry words are not typable; headings and photos stay', async () => {
    http.get.mockImplementation(async (url: string) => ({ data: { enabled_for_user: !url.endsWith('/studio-inline-items') } }));
    setWidth(1440);
    render(<ShowroomCreate />);
    await waitFor(() => expect(lastEditing?.listText).toBe(false));
    expect(lastEditing?.onFieldChange).toBeDefined();
    expect(lastEditing?.onPhotoChange).toBeDefined();
  });

  it('photos flag off: no photo buttons, typing and section tools stay', async () => {
    http.get.mockImplementation(async (url: string) => ({ data: { enabled_for_user: !url.endsWith('/studio-inline-photos') } }));
    setWidth(1440);
    render(<ShowroomCreate />);
    await waitFor(() => expect(lastEditing?.onPhotoChange).toBeUndefined());
    expect(lastEditing?.onFieldChange).toBeDefined();
  });

  it('typing flag off: the section tools stay, typing on the page does not', async () => {
    http.get.mockImplementation(async (url: string) => ({ data: { enabled_for_user: !url.endsWith('/studio-inline-text') } }));
    setWidth(1440);
    render(<ShowroomCreate />);
    await waitFor(() => expect(lastEditing?.onFieldChange).toBeUndefined());
    expect(lastEditing?.onRemove).toBeDefined();
  });

  it('flag off: the preview is view-only and there is no "Hide form"', async () => {
    http.get.mockImplementation(async (url: string) => ({ data: { enabled_for_user: !url.endsWith('/studio-preview-editing') } }));
    setWidth(1440);
    render(<ShowroomCreate />);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Hide form' })).toBeNull());
    expect(lastEditing).toBeUndefined();
    expect(screen.getByTestId('form')).toBeInTheDocument();
  });
});

/**
 * Step 13 (owner, 21 Dec 2026; flag studio_form_hidden_default): on a computer
 * or tablet Studio opens with the form hidden. The owner's own choice wins.
 */
describe('Studio: the form starts hidden on computers and tablets', () => {
  const flags = (off: string[]) => http.get.mockImplementation((url: string) => (
    url.startsWith('/api/flags/')
      ? Promise.resolve({ data: { enabled_for_user: !off.some((f) => url.endsWith(`/${f}`)) } })
      : Promise.reject(new Error('offline'))));
  beforeEach(async () => {
    localStorage.clear();
    (await import('@/lib/useFeatureFlag')).clearFeatureFlagCache();
  });

  it.each([['a computer', 1440], ['a tablet', 768]])('on %s: Sections and the preview, with "Show form" to bring it back', (_name, width) => {
    setWidth(width);
    const { unmount } = render(<ShowroomCreate />);
    expect(screen.queryByTestId('form')).toBeNull(); // from the first draw: it does not flash up
    expect(screen.getByRole('region', { name: 'On your page' })).toBeInTheDocument();
    expect(screen.getByTestId('preview')).toBeInTheDocument();
    expect(localStorage.getItem('nb_studio_form_hidden')).toBeNull(); // a default is not a choice
    fireEvent.click(screen.getAllByRole('button', { name: 'Show form' })[0]);
    expect(localStorage.getItem('nb_studio_form_hidden')).toBe('0');
    unmount();
    render(<ShowroomCreate />);
    expect(screen.getByRole('button', { name: 'Hide form' })).toBeInTheDocument(); // the choice wins
  });

  it('on a phone nothing changes: Edit is still a tab with the form', () => {
    setWidth(320);
    render(<ShowroomCreate />);
    fireEvent.click(screen.getByRole('tab', { name: /Edit/ }));
    expect(screen.getByTestId('form')).toBeInTheDocument();
  });

  it('flag off: the form shows, unless the owner hid it', async () => {
    flags(['studio-form-hidden-default']);
    setWidth(1440);
    const { unmount } = render(<ShowroomCreate />);
    expect(await screen.findByTestId('form')).toBeInTheDocument();
    unmount();
    localStorage.setItem('nb_studio_form_hidden', '1');
    render(<ShowroomCreate />);
    expect(screen.queryByTestId('form')).toBeNull();
  });

  it('with editing on the page off, the form always shows: it is the only way to edit', async () => {
    flags(['studio-preview-editing']);
    setWidth(1440);
    render(<ShowroomCreate />);
    expect(await screen.findByTestId('form')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show form' })).toBeNull();
  });

  it.each([['a computer', 1440], ['a tablet', 768]])('"Fill it in" from the feed spotlight opens that section on %s, with no form on screen', async (_name, width) => {
    setWidth(width);
    render(<ShowroomCreate />);
    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    fireEvent.click(await screen.findByRole('button', { name: /spotlight/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Fill it in' }));
    const key = order()[1];
    const field = within(screen.getByTestId('preview-edit-panel')).getByLabelText(`${key} field`);
    await waitFor(() => expect(field).toHaveFocus());
    expect(screen.queryByRole('button', { name: 'Fill it in' })).toBeNull();
  });
});

/** Step 13, part 2: "Click or tap anything on the page to change it.", once. */
describe('Studio: the one-time hint above the preview', () => {
  const SEEN = 'nb_studio_page_hint_seen';
  const hint = () => screen.queryByTestId('studio-page-hint');
  const reopen = (unmount: () => void) => { unmount(); return render(<ShowroomCreate />); };
  beforeEach(async () => {
    localStorage.clear();
    (await import('@/lib/useFeatureFlag')).clearFeatureFlagCache();
    setWidth(1440);
  });

  it('"Got it" closes it for good and leaves the form hidden; focus moves to "Show form"', () => {
    const { unmount } = render(<ShowroomCreate />);
    expect(hint()).toHaveTextContent('Click or tap anything on the page to change it.');
    fireEvent.click(within(hint()!).getByRole('button', { name: 'Got it' }));
    expect(hint()).toBeNull();
    expect(screen.queryByTestId('form')).toBeNull();
    expect(screen.getByRole('button', { name: 'Show form' })).toHaveFocus();
    expect(localStorage.getItem('nb_studio_form_hidden')).toBeNull(); // closing a hint is not a choice about the form
    reopen(unmount);
    expect(hint()).toBeNull();
  });

  it('its "Show form" shows the form, closes the hint and moves focus to "Hide form"', () => {
    render(<ShowroomCreate />);
    fireEvent.click(within(hint()!).getByRole('button', { name: 'Show form' }));
    expect(screen.getByTestId('form')).toBeInTheDocument();
    expect(hint()).toBeNull();
    const toggle = screen.getByRole('button', { name: 'Hide form' });
    expect(toggle).toHaveFocus();
    fireEvent.click(toggle);
    expect(hint()).toBeNull();
  });

  it.each([
    ['typing', () => lastEditing!.onFieldChange!('title', 'Selam')],
    ['a photo', () => lastEditing!.onPhotoChange!('heroImage', '')],
    ['a contact detail', () => lastEditing!.onDetailChange!('phone', '')],
    ['a list item', () => lastEditing!.onListChange!('items', [])],
    ['a setting', () => lastEditing!.onSettingChange!('heroCallButton', true)],
  ])('after a first change on the page (%s) it stays put, then is gone the next time', (_name, change) => {
    const { unmount } = render(<ShowroomCreate />);
    expect(localStorage.getItem(SEEN)).toBeNull();
    act(() => { change(); });
    expect(hint()).toBeInTheDocument(); // the page must not jump under someone typing
    reopen(unmount);
    expect(hint()).toBeNull();
  });

  it('comes back until it was answered: only opening Studio does not use it up', () => {
    const { unmount } = render(<ShowroomCreate />);
    reopen(unmount);
    expect(hint()).toBeInTheDocument();
  });

  it('is not shown to an owner who already chose, or on a phone', () => {
    localStorage.setItem('nb_studio_form_hidden', '1');
    const { unmount } = render(<ShowroomCreate />);
    expect(hint()).toBeNull();
    localStorage.clear();
    setWidth(320);
    reopen(unmount);
    fireEvent.click(screen.getByRole('tab', { name: /Preview/ }));
    expect(hint()).toBeNull();
  });

  it('is not shown while words cannot be typed on the page (studio_inline_text off)', async () => {
    http.get.mockImplementation((url: string) => Promise.resolve({ data: { enabled_for_user: !url.endsWith('/studio-inline-text') } }));
    render(<ShowroomCreate />);
    await waitFor(() => expect(hint()).toBeNull());
    expect(screen.queryByTestId('form')).toBeNull();
  });
});
