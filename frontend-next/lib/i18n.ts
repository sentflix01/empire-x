/**
 * i18n.ts — Internationalization setup (English + Amharic + Swahili + French)
 *
 * Usage in any component:
 *   import { useTranslation } from 'react-i18next';
 *   const { t, i18n } = useTranslation();
 *   t('nav.home')              // "Home" / "መነሻ" / "Nyumbani" / "Accueil"
 *   i18n.changeLanguage('am')  // switch to Amharic
 *
 * Swahili (sw) and French (fr) are stub translations — missing keys fall back
 * to English automatically via fallbackLng. Replace stub values with full
 * translations before marketing to those markets.
 */
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { english } from '@/lib/english';

// Only English (the fallback) ships with the pages, each page with the groups it
// uses (lib/english, audit NB-333); the other languages are fetched when someone picks them (new-user audit NU-12: all four files were
// in every visitor's first download).
const LOADERS: Record<string, () => Promise<{ default: Record<string, unknown> }>> = {
  am: () => import('@/locales/am.json'),
  sw: () => import('@/locales/sw.json'),
  fr: () => import('@/locales/fr.json'),
};

let allEnglish: Promise<void> | null = null;
/** Loads the complete English file once; only a missing lib/english import leads here. */
export function loadAllEnglish(missingKey: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  allEnglish ??= import('@/locales/en.json').then((mod) => {
    if (process.env.NODE_ENV !== 'production') console.warn(`"${missingKey}" was not loaded; import its lib/english group in the file that uses it.`);
    i18n.addResourceBundle('en', 'translation', mod.default, false, true);
  }).catch(() => { allEnglish = null; }); // offline: the next missing key tries again
  return allEnglish;
}

// Every page starts in English, on the server and in the browser's first render,
// so React can hydrate the server HTML. The visitor's saved or browser language is
// applied right after hydration by applySavedLanguage() (app/providers.tsx).
// Starting in the saved language made the first browser render differ from the
// server's English and every page failed to hydrate (decision 2026-11-25).
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: english },
    },
    partialBundledLanguages: true,
    fallbackLng: 'en',
    lng: 'en',
    interpolation: { escapeValue: false },
    // Safety net: a screen that forgot to import its English (lib/english)
    // would show raw keys. Fetch all of it once and redraw.
    saveMissing: true,
    missingKeyHandler: (_lngs, _ns, key, _fallback, _update, options) => {
      const group = /^([a-zA-Z]\w*)\.\S+$/.exec(key)?.[1];
      if (group && !(group in english) && (options as { defaultValue?: unknown } | undefined)?.defaultValue === undefined) void loadAllEnglish(key);
    },
    react: { bindI18nStore: 'added' },
    detection: {
      order: ['localStorage', 'navigator'],
      // Read only: starting in English must not overwrite the saved choice.
      // toggleLanguage() saves the owner's pick itself.
      caches: [],
      lookupLocalStorage: 'empire_lang',
    },
  });

// Keep <html lang> in step with the chosen language, so screen readers read the
// page in the right language (WCAG 3.1.1).
if (typeof document !== 'undefined') {
  const syncLang = (lng: string) => { document.documentElement.lang = (lng || 'en').split('-')[0]; };
  i18n.on('languageChanged', syncLang);
  if (i18n.language) syncLang(i18n.language);
}

/** Loads a language's words if needed, then shows them. Resolves when they are on screen. */
export async function ensureLanguage(lng: string): Promise<void> {
  const base = (lng || 'en').split('-')[0];
  const load = LOADERS[base];
  if (!load || i18n.hasResourceBundle(base, 'translation')) return;
  const mod = await load();
  i18n.addResourceBundle(base, 'translation', mod.default ?? mod, true, true, { silent: true });
  // Re-render with the new words if this is still the chosen language.
  if ((i18n.language || '').split('-')[0] === base) await i18n.changeLanguage(i18n.language);
}
i18n.on('languageChanged', (lng) => { void ensureLanguage(lng); });
if (i18n.language) void ensureLanguage(i18n.language);

export default i18n;

export const getCurrentLang = () => i18n.language;

/** Supported languages for the language switcher. */
export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'am', label: 'አማ', name: 'አማርኛ' },
  { code: 'sw', label: 'SW', name: 'Kiswahili' },
  { code: 'fr', label: 'FR', name: 'Français' },
] as const;

/** The supported language code for a detected value such as "am-ET" or ["fr-FR", "en"]; English when none fits. */
export function supportedLanguage(detected: string | readonly string[] | undefined | null): string {
  const codes: readonly string[] = SUPPORTED_LANGUAGES.map((l) => l.code);
  const list = Array.isArray(detected) ? detected : detected ? [detected] : [];
  for (const value of list) {
    const base = String(value).toLowerCase().split('-')[0];
    if (codes.includes(base)) return base;
  }
  return 'en';
}

/**
 * Switches to the visitor's language (saved choice, else the browser's) after
 * the page has hydrated. Call once on mount; it does nothing for English.
 */
export async function applySavedLanguage(): Promise<void> {
  if (typeof window === 'undefined') return;
  let detected: string | readonly string[] | undefined;
  try {
    detected = i18n.services.languageDetector?.detect();
  } catch {
    detected = undefined; // storage blocked (private mode): stay in English
  }
  const lng = supportedLanguage(detected);
  if (lng === (i18n.language || 'en').split('-')[0]) return;
  // Load the words first, so the page switches once, straight into the full language.
  await ensureLanguage(lng);
  await i18n.changeLanguage(lng);
}

/** Languages the app is translated into today; any other choice is shown in English. */
export const TRANSLATED_LANGUAGES = ['en', 'am'] as const;

/** Where the language picker keeps the chosen language and its country (lib/languages/preference.ts). */
export const LANGUAGE_PREF_KEY = 'nb_language_pref';
/** Fired on window when the chosen language changes, so the top-bar button updates. */
export const LANGUAGE_PREF_EVENT = 'nb:language-pref';

/**
 * Records the chosen language (any of the picker's languages) and shows the
 * app in it when it is translated, else in English, so <html lang> always
 * names the language actually on screen.
 */
export interface ChosenLanguageDisplay { short: string; native: string }

/** Display for the two translated languages, so the flip needs no language data. */
export const TRANSLATED_DISPLAY: Record<string, ChosenLanguageDisplay> = {
  en: { short: 'EN', native: 'English' },
  am: { short: 'አማ', native: 'አማርኛ' },
};

export async function setChosenLanguage(lang: string, country: string | null, display?: ChosenLanguageDisplay): Promise<void> {
  const shown = (TRANSLATED_LANGUAGES as readonly string[]).includes(lang) ? lang : 'en';
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('empire_lang', shown);
      localStorage.setItem(LANGUAGE_PREF_KEY, JSON.stringify({ lang, country, ...(display ?? TRANSLATED_DISPLAY[lang] ?? {}) }));
    } catch { /* storage blocked: the choice lasts for this page only */ }
    window.dispatchEvent(new Event(LANGUAGE_PREF_EVENT));
  }
  if (shown !== (i18n.language || 'en').split('-')[0]) {
    await ensureLanguage(shown);
    await i18n.changeLanguage(shown);
  }
}

/** The quick English ⇄ አማርኛ flip (landing page, Settings, the picker's top row). */
export const toggleLanguage = () => {
  const next = i18n.language === 'en' ? 'am' : 'en';
  void setChosenLanguage(next, next === 'am' ? 'ET' : null);
};
