import i18n from 'i18next';

/**
 * Translate outside React components (helpers that return text): the app's
 * language when i18next has started, otherwise the English given here, so
 * helpers and their tests keep working without the i18n setup.
 */
export function tx(key: string, english: string, vars?: Record<string, unknown>): string {
  if (!i18n.isInitialized) return english.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => String(vars?.[k] ?? ''));
  return String(i18n.t(key, { defaultValue: english, ...vars }));
}

/** A date in the app's language; in English exactly the text given. */
export function txDate(date: Date, english: string, options: Intl.DateTimeFormatOptions): string {
  const language = i18n.isInitialized ? i18n.language || 'en' : 'en';
  return language.startsWith('en') ? english : date.toLocaleDateString(language, options);
}
