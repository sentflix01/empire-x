'use client';
/**
 * The visitor's chosen language and country for the language picker
 * (DECISIONS 2026-11-26).
 *
 * - The choice ({ lang, country }) is kept in localStorage by
 *   setChosenLanguage() in lib/i18n.ts; the app itself switches only between
 *   the translated languages (English, Amharic).
 * - The country for "Your area" comes, in order, from:
 *   1. the device's location, looked up on the device and kept only as a
 *      country code (coordinates are never stored or sent). When the visitor
 *      has already allowed location for this site, this runs by itself;
 *      otherwise only after they tap "Use my location";
 *   2. their network's country (app/geo/country, from Vercel's edge);
 *   3. the country in their profile's location text.
 *   The browser's language region (en-US) is never used: most browsers say
 *   "US" wherever the visitor is (owner report, 27 Nov 2026).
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

export type LocationPermission = 'granted' | 'denied' | 'prompt' | 'unknown';

/** Whether this site may already read the location, without asking (Permissions API). */
export async function locationPermission(): Promise<LocationPermission> {
  try {
    const status = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    return status ? (status.state as LocationPermission) : 'unknown';
  } catch {
    return 'unknown';
  }
}

export type LocationFailure = 'denied' | 'unavailable' | 'timeout' | 'unsupported' | 'lookup';
export type LocationResult = { country: string } | { country: null; failure: LocationFailure };

/**
 * Reads the visitor's position (the browser asks first if it hasn't been
 * allowed yet), turns it into a country code on the device, and keeps only
 * that code. On failure, says why, so the picker can explain it.
 */
export function detectCountryFromLocation(): Promise<LocationResult> {
  safeSet(LOCATION_ASKED_KEY, 'yes');
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve({ country: null, failure: 'unsupported' });
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { iso1A2Code } = await import('@rapideditor/country-coder');
          const code = iso1A2Code([coords.longitude, coords.latitude]);
          if (code && /^[A-Z]{2}$/.test(code)) { safeSet(LOCATION_COUNTRY_KEY, code); resolve({ country: code }); return; }
        } catch { /* lookup failed: reported below */ }
        resolve({ country: null, failure: 'lookup' });
      },
      (err) => resolve({ country: null, failure: err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable' }),
      // Laptops locate by Wi-Fi, which can take several seconds.
      { timeout: 15000, maximumAge: 30 * 60 * 1000 },
    );
  });
}

const NETWORK_COUNTRY_KEY = 'nb_net_country';

/** The country of the visitor's network (Vercel edge), once per browser session; null when unknown. */
export async function networkCountry(): Promise<string | null> {
  try {
    const cached = sessionStorage.getItem(NETWORK_COUNTRY_KEY);
    if (cached !== null) return /^[A-Z]{2}$/.test(cached) ? cached : null;
  } catch { /* storage blocked */ }
  try {
    const res = await fetch('/geo/country', { cache: 'no-store' });
    const { country } = (await res.json()) as { country?: unknown };
    const code = typeof country === 'string' && /^[A-Z]{2}$/.test(country) ? country : null;
    try { sessionStorage.setItem(NETWORK_COUNTRY_KEY, code ?? ''); } catch { /* storage blocked */ }
    return code;
  } catch {
    return null;
  }
}
