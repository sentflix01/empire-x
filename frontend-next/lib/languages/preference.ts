'use client';
/**
 * The visitor's chosen language and country for the language picker
 * (DECISIONS 2026-11-26).
 *
 * - The choice ({ lang, country }) is kept in localStorage by
 *   setChosenLanguage() in lib/i18n.ts; the app itself switches only between
 *   the translated languages (English, Amharic).
 * - The country for "Your area" comes, in order, from: the visitor's own
 *   location, only after they accept, looked up on the device and kept as a
 *   country code (coordinates are never stored or sent); the country in their
 *   profile's location text; the region of their browser language.
 */
import { useEffect, useState } from 'react';
import i18n, { LANGUAGE_PREF_EVENT, LANGUAGE_PREF_KEY, TRANSLATED_DISPLAY } from '@/lib/i18n';

export interface ChosenLanguage { lang: string; country: string | null; short: string; native: string }

const LOCATION_COUNTRY_KEY = 'nb_lang_country';
const LOCATION_ASKED_KEY = 'nb_lang_location_asked';

function safeGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function safeSet(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* storage blocked */ }
}

/** The chosen language, or null before the visitor has chosen one. */
export function readChosenLanguage(): ChosenLanguage | null {
  if (typeof window === 'undefined') return null;
  const raw = safeGet(LANGUAGE_PREF_KEY);
  if (raw) {
    try {
      const v = JSON.parse(raw) as Partial<ChosenLanguage>;
      if (typeof v.lang === 'string' && /^[a-z]{2,3}$/.test(v.lang)) {
        const fallback = TRANSLATED_DISPLAY[v.lang] ?? { short: v.lang.toUpperCase(), native: v.lang };
        return {
          lang: v.lang,
          country: typeof v.country === 'string' && /^[A-Z]{2}$/.test(v.country) ? v.country : null,
          short: typeof v.short === 'string' && v.short ? v.short.slice(0, 6) : fallback.short,
          native: typeof v.native === 'string' && v.native ? v.native.slice(0, 60) : fallback.native,
        };
      }
    } catch { /* ignore a broken value */ }
  }
  // Chosen before the picker existed, with the English ⇄ Amharic flip.
  const flipped = safeGet('empire_lang');
  return flipped === 'en' || flipped === 'am' ? { lang: flipped, country: flipped === 'am' ? 'ET' : null, ...TRANSLATED_DISPLAY[flipped] } : null;
}

/** The chosen language; null on the server and in the first render, so hydration matches. */
export function useChosenLanguage(): ChosenLanguage | null {
  const [chosen, setChosen] = useState<ChosenLanguage | null>(null);
  useEffect(() => {
    const update = () => setChosen(readChosenLanguage());
    update();
    window.addEventListener(LANGUAGE_PREF_EVENT, update);
    window.addEventListener('storage', update);
    i18n.on('languageChanged', update);
    return () => {
      window.removeEventListener(LANGUAGE_PREF_EVENT, update);
      window.removeEventListener('storage', update);
      i18n.off('languageChanged', update);
    };
  }, []);
  return chosen;
}

/** The country found from the visitor's location earlier, if they allowed it. */
export function readLocationCountry(): string | null {
  const v = safeGet(LOCATION_COUNTRY_KEY);
  return v && /^[A-Z]{2}$/.test(v) ? v : null;
}

/** Whether the visitor already answered "Suggest languages near you?". */
export function locationAsked(): boolean {
  return safeGet(LOCATION_ASKED_KEY) !== null;
}

export function declineLocation(): void {
  safeSet(LOCATION_ASKED_KEY, 'no');
}

/**
 * Asks the browser for the visitor's position (the browser shows its own
 * permission prompt), turns it into a country code on the device, and keeps
 * only that code. Resolves to null when refused, unavailable or at sea.
 */
export function detectCountryFromLocation(): Promise<string | null> {
  safeSet(LOCATION_ASKED_KEY, 'yes');
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { iso1A2Code } = await import('@rapideditor/country-coder');
          const code = iso1A2Code([coords.longitude, coords.latitude]);
          if (code && /^[A-Z]{2}$/.test(code)) { safeSet(LOCATION_COUNTRY_KEY, code); resolve(code); return; }
        } catch { /* lookup failed: fall back below */ }
        resolve(null);
      },
      () => resolve(null),
      { timeout: 10000, maximumAge: 60 * 60 * 1000 },
    );
  });
}
