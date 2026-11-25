/**
 * Every page starts in English so React can hydrate the server's English
 * HTML; the saved or browser language is applied after mount (2026-11-25:
 * with Amharic saved, every page failed to hydrate).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

type I18nModule = typeof import('@/lib/i18n');

async function freshI18n(): Promise<I18nModule> {
  vi.resetModules();
  return import('@/lib/i18n');
}

function setBrowserLanguages(languages: string[]) {
  Object.defineProperty(window.navigator, 'languages', { configurable: true, get: () => languages });
  Object.defineProperty(window.navigator, 'language', { configurable: true, get: () => languages[0] ?? '' });
}

beforeEach(() => { localStorage.clear(); setBrowserLanguages(['en-US']); });
afterEach(() => { localStorage.clear(); });

describe('language on page load', () => {
  it('starts in English even with Amharic saved, then switches after mount', async () => {
    localStorage.setItem('empire_lang', 'am');
    const { default: i18n, applySavedLanguage } = await freshI18n();
    expect(i18n.language).toBe('en');
    expect(localStorage.getItem('empire_lang')).toBe('am'); // not overwritten by the English start
    await applySavedLanguage();
    expect(i18n.language).toBe('am');
    expect(i18n.hasResourceBundle('am', 'translation')).toBe(true);
    expect(document.documentElement.lang).toBe('am');
  });

  it("uses the browser's language when nothing is saved", async () => {
    setBrowserLanguages(['fr-FR', 'en']);
    const { default: i18n, applySavedLanguage } = await freshI18n();
    await applySavedLanguage();
    expect(i18n.language).toBe('fr');
  });

  it('stays in English for a language the app does not have', async () => {
    setBrowserLanguages(['de-DE']);
    const { default: i18n, applySavedLanguage } = await freshI18n();
    await applySavedLanguage();
    expect(i18n.language).toBe('en');
  });
});

describe('supportedLanguage', () => {
  it('maps detected values to a supported code', async () => {
    const { supportedLanguage } = await freshI18n();
    expect(supportedLanguage('am-ET')).toBe('am');
    expect(supportedLanguage(['de', 'SW-ke'])).toBe('sw');
    expect(supportedLanguage(undefined)).toBe('en');
    expect(supportedLanguage([])).toBe('en');
  });
});
