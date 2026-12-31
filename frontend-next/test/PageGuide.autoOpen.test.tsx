/**
 * Page guide defaults (audit F-031, owner decision 6 Nov 2026): the flag only
 * decides whether the guide opens by itself; the Page guide button always
 * works; the guide never opens by itself over a sign-in or password form, nor on
 * the landing page, where it covered "Start free" (owner, 14 Nov 2026); clicking
 * the dimmed backdrop closes it.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const http = vi.hoisted(() => ({ get: vi.fn() }));
const nav = vi.hoisted(() => ({ pathname: '/landing' }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname, useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));

import PageGuide from '@/components/PageGuide';

const flag = (on: boolean) => http.get.mockResolvedValue({ data: { enabled_for_user: on } });

beforeEach(() => {
  localStorage.clear();
  http.get.mockReset();
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) });
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); });

describe('page guide auto-open', () => {
  it('does not open by itself when the flag is off, but the button still works', async () => {
    nav.pathname = '/landing';
    flag(false);
    render(<><nav data-page-guide="landing-nav">Account</nav><PageGuide /></>);
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(localStorage.getItem('nodbusiness_page_guide_enabled')).toBe('true'));
    fireEvent.click(screen.getByRole('button', { name: 'Page guide' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it.each(['/login', '/register', '/forgot-password', '/reset-password', '/landing', '/'])('never opens by itself on %s, even with the flag on', async (path) => {
    nav.pathname = path;
    flag(true);
    render(<PageGuide />);
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens by itself on a first visit to other pages when the flag is on', async () => {
    nav.pathname = '/feed';
    flag(true);
    render(<><main data-page-guide="feed-content">Feed</main><PageGuide /></>);
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('waits for the page before it opens by itself, and never opens over an empty one', async () => {
    nav.pathname = '/feed';
    flag(true);
    const { rerender } = render(<><main>Loading</main><PageGuide /></>);
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 400));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByTestId('page-guide-backdrop')).toBeNull();
    rerender(<><main data-page-guide="feed-content">Feed</main><PageGuide /></>);
    expect(await screen.findByRole('heading', { name: 'Nodbusiness announcements' })).toBeTruthy();
  });

  it('waits while a menu or dialog is open, and opens once it is closed', async () => {
    nav.pathname = '/feed';
    flag(true);
    const page = (menu: boolean) => <><main data-page-guide="feed-content">Feed</main>{menu && <div role="dialog" aria-modal="true" aria-label="Quick actions" />}<PageGuide /></>;
    const { rerender } = render(page(true));
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 400));
    expect(screen.queryByTestId('page-guide-backdrop')).toBeNull();
    rerender(page(false));
    expect(await screen.findByTestId('page-guide-backdrop')).toBeTruthy();
  });

  it('closes when the dimmed backdrop is clicked, so it can never trap the page', async () => {
    nav.pathname = '/landing';
    flag(false);
    render(<><nav data-page-guide="landing-nav">Account</nav><PageGuide /></>);
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Page guide' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByTestId('page-guide-backdrop'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('stops opening by itself on other pages once someone skips a guide (audit D-20)', async () => {
    nav.pathname = '/feed';
    flag(true);
    const { unmount } = render(<><main data-page-guide="feed-content">Feed</main><PageGuide /></>);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Skip guide')!);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(localStorage.getItem('nodbusiness_page_guides_auto_off')).toBe('true');
    unmount();

    nav.pathname = '/marketplace';
    render(<><main id="main-content">Marketplace</main><PageGuide /></>);
    // The flag answer from the first page is reused (lib/useFeatureFlag.ts), not asked for again.
    await new Promise((r) => setTimeout(r, 50));
    expect(http.get).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    // The button still opens it.
    fireEvent.click(screen.getByRole('button', { name: 'Page guide' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('stops looking at the page once it unmounts', async () => {
    nav.pathname = '/feed';
    flag(false);
    const view = render(<PageGuide />);
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Page guide' }));
    const query = vi.spyOn(document, 'querySelectorAll');
    view.unmount();
    query.mockClear();
    await new Promise((r) => setTimeout(r, 350));
    expect(query).not.toHaveBeenCalled();
    query.mockRestore();
  });
});
