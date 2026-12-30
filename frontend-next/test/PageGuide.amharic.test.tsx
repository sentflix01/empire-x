/**
 * Page tours read their text from locales/<lang>.json (tours.*), so they
 * follow the chosen language like every other screen and can be translated
 * through the language/ workbooks.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from '@/lib/i18n';
import am from '@/locales/am.json';
import en from '@/locales/en.json';

const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));

import PageGuide from '@/components/PageGuide';

describe('PageGuide language', () => {
  beforeEach(async () => {
    localStorage.clear();
    http.get.mockReset().mockResolvedValue({ data: { enabled_for_user: false } });
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) });
    HTMLElement.prototype.scrollIntoView = vi.fn();
    await i18n.changeLanguage('am');
  });

  afterEach(async () => { cleanup(); await i18n.changeLanguage('en'); });

  it('shows the Amharic tour text and buttons when the app is in Amharic', async () => {
    render(
      <>
        <nav data-page-guide="landing-nav">Account</nav>
        <div data-page-guide="landing-preferences">Preferences</div>
        <PageGuide />
      </>,
    );
    fireEvent.click(await screen.findByRole('button', { name: am.tours.launcher }));
    expect(await screen.findByRole('heading', { name: am.tours.steps.landingNav.title })).toBeTruthy();
    expect(screen.getByText(am.tours.steps.landingNav.description)).toBeTruthy();
    expect(screen.getByRole('button', { name: am.tours.next })).toBeTruthy();
    expect(am.tours.steps.landingNav.title).not.toBe(en.tours.steps.landingNav.title);
  });
});
