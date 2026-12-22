/**
 * When Publish stops, the field it stopped on opens with the focus in it
 * (Step 13, part 3; flag studio_show_problems). The real form is used here.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', is_demo: false } }) }));
const showroom = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    Business: { filter: vi.fn().mockResolvedValue([]), update: vi.fn(), create: vi.fn() },
    Showroom: showroom,
    Product: { filter: vi.fn().mockResolvedValue([]) },
    UserProfile: { filter: vi.fn().mockResolvedValue([]), update: vi.fn() },
  },
}));
const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn(), default: http }));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), info: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/components/showroom/BuilderPreview', () => ({ default: () => <div data-testid="preview" /> }));

import ShowroomCreate from '@/views/ShowroomCreate';
import { clearFeatureFlagCache } from '@/lib/useFeatureFlag';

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
// A template with example words and sample photos: Publish refuses it as it is.
const open = () => render(<ShowroomCreate templateParamOverride="Courier Service" categoryParamOverride="Transport & Logistics" />);
const publish = () => fireEvent.click(screen.getByRole('button', { name: /^Publish/ }));

beforeEach(() => {
  localStorage.clear();
  clearFeatureFlagCache();
  toast.error.mockClear();
  showroom.create.mockReset();
  Element.prototype.scrollIntoView = vi.fn();
  http.get.mockReset().mockRejectedValue(new Error('offline'));
});

describe('Publish opens the field it stopped on', () => {
  it.each([['a computer', 1440], ['a tablet', 768]])('%s, form hidden: that section opens in its own panel, focus in the field, Esc goes back to Publish', async (_n, width) => {
    setWidth(width);
    open();
    expect(screen.queryByTestId('preview-edit-panel')).toBeNull();
    publish();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(showroom.create).not.toHaveBeenCalled();
    const panel = await screen.findByTestId('preview-edit-panel');
    await waitFor(() => expect(panel.contains(document.activeElement)).toBe(true));
    await waitFor(() => expect(document.activeElement).not.toBe(panel));
    // Pressing Publish again with the panel open goes back to the field.
    const field = document.activeElement as HTMLElement;
    publish();
    await waitFor(() => expect(field).toHaveFocus());
    fireEvent.keyDown(field, { key: 'Escape' });
    await waitFor(() => expect(screen.getByRole('button', { name: /^Publish/ })).toHaveFocus());
  });

  it('form shown: the field in the form takes the focus, with no extra panel', async () => {
    localStorage.setItem('nb_studio_form_hidden', '0');
    setWidth(1440);
    open();
    publish();
    await waitFor(() => expect(document.activeElement?.closest('[id^="builder-section-"]')).not.toBeNull());
    expect(screen.queryByTestId('preview-edit-panel')).toBeNull();
  });

  it('a phone: the Edit tab opens at the field', async () => {
    setWidth(320);
    open();
    fireEvent.click(screen.getByRole('tab', { name: /Preview/ }));
    publish();
    await waitFor(() => expect(document.activeElement?.closest('[id^="builder-section-"]')).not.toBeNull());
    expect(screen.getByRole('tab', { name: /Edit/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('"% filled" opens a list, and a row puts the focus in its field', async () => {
    setWidth(1440);
    open();
    fireEvent.click(screen.getByRole('button', { name: /% filled/ }));
    const list = screen.getByTestId('left-to-do');
    const rows = within(list).getAllByRole('button');
    fireEvent.click(rows[rows.length - 1]);
    const panel = await screen.findByTestId('preview-edit-panel');
    await waitFor(() => expect(panel.contains(document.activeElement) && document.activeElement !== panel).toBe(true));
    expect(screen.queryByTestId('left-to-do')).toBeNull();
  });

  it('flag off: only the message, and "% filled" is plain text', async () => {
    http.get.mockImplementation((u: string) => Promise.resolve({ data: { enabled_for_user: !u.endsWith('/studio-show-problems') } }));
    setWidth(1440);
    open();
    await waitFor(() => expect(screen.queryByRole('button', { name: /% filled/ })).toBeNull());
    publish();
    expect(toast.error).toHaveBeenCalledTimes(1);
    await new Promise((r) => setTimeout(r, 200));
    expect(screen.queryByTestId('preview-edit-panel')).toBeNull();
  });
});
