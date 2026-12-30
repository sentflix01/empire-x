import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

import PageGuide from '@/components/PageGuide';

describe('PageGuide', () => {
  beforeEach(() => {
    localStorage.clear();
    http.get.mockReset().mockResolvedValue({ data: { enabled_for_user: true } });
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) });
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => { cleanup(); });

  it('opens from the Page guide button and advances the page walkthrough', async () => {
    // The landing tour has 10 steps. Render the first two targets. On the landing
    // page it no longer opens by itself (owner, 14 Nov 2026): visitors open it.
    render(
      <>
        <nav data-page-guide="landing-nav">Account</nav>
        <div data-page-guide="landing-preferences">Preferences</div>
        <div data-page-guide="landing-actions">Explore actions</div>
        <PageGuide />
      </>
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Page guide' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    // Step 1: landing-nav → "Your account options"
    expect(screen.getByRole('heading', { name: 'Your account options' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    // Step 2: landing-preferences → "Display preferences"
    expect(screen.getByRole('heading', { name: 'Display preferences' })).toBeTruthy();
    // Skip the rest of the tour (use the skip text button, not the × close button)
    fireEvent.click(screen.getAllByRole('button', { name: 'Skip guide' })[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // New per-tour key
    expect(localStorage.getItem('nodbusiness-tour-LANDING-done')).toBe('true');
  });

  // Safari scrolls a focused element into view; the hidden launcher sits at the end of the page, so closing the
  // guide used to jump the visitor to the footer (landing e2e, WebKit, 27 Dec 2026).
  it('gives focus back to its launcher without scrolling the page when it closes', async () => {
    render(
      <>
        <nav data-page-guide="landing-nav">Account</nav>
        <PageGuide />
      </>
    );
    const launcher = await screen.findByRole('button', { name: 'Page guide' });
    fireEvent.click(launcher);
    expect(await screen.findByRole('dialog')).toBeTruthy();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    fireEvent.click(screen.getAllByRole('button', { name: 'Skip guide' })[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(launcher);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    focus.mockRestore();
  });

  it('does not scroll the page for a step in a fixed header that is already in view', async () => {
    const box = (top: number) => () => ({ top, bottom: top + 40, left: 10, right: 200, width: 190, height: 40, x: 10, y: top, toJSON: () => ({}) }) as DOMRect;
    render(
      <>
        <header style={{ position: 'fixed' }}><nav data-page-guide="landing-nav">Account</nav></header>
        <div data-page-guide="landing-preferences">Preferences</div>
        <PageGuide />
      </>
    );
    const nav = screen.getByText('Account');
    nav.getBoundingClientRect = box(10);
    fireEvent.click(await screen.findByRole('button', { name: 'Page guide' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
    // A step in the page itself is still brought into view.
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(1));
  });

  it('still scrolls to a step that is out of view inside a fixed menu', async () => {
    render(<><aside style={{ position: 'fixed' }}><nav data-page-guide="landing-nav">Account</nav></aside><PageGuide /></>);
    screen.getByText('Account').getBoundingClientRect = () => ({ top: 5000, bottom: 5040, left: 0, right: 10, width: 10, height: 40, x: 0, y: 5000, toJSON: () => ({}) }) as DOMRect;
    fireEvent.click(await screen.findByRole('button', { name: 'Page guide' }));
    await waitFor(() => expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalled());
  });

  it('does not open automatically after the person has completed the guide', async () => {
    // Per-tour key suppresses auto-start
    localStorage.setItem('nodbusiness-tour-LANDING-done', 'true');
    render(
      <>
        <nav data-page-guide="landing-nav">Account</nav>
        <div data-page-guide="landing-actions">Explore actions</div>
        <PageGuide />
      </>
    );

    await waitFor(() => expect(http.get).toHaveBeenCalledWith('/api/flags/page-guided-tours'));
    expect(screen.queryByRole('dialog')).toBeNull();
    // Manual launch via the launcher button still works
    fireEvent.click(screen.getByRole('button', { name: 'Page guide' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('respects legacy nodbusiness-page-guide-seen key for LANDING tour', async () => {
    // Legacy key set → should NOT auto-open the landing tour
    localStorage.setItem('nodbusiness-page-guide-seen', 'true');
    render(
      <>
        <nav data-page-guide="landing-nav">Account</nav>
        <PageGuide />
      </>
    );

    await waitFor(() => expect(http.get).toHaveBeenCalledWith('/api/flags/page-guided-tours'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
