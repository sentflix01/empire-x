/**
 * The English words loaded so far (audit NB-333). Every page gets
 * locales/en/core.json; the other groups arrive with the code that shows them:
 *
 *   import '@/lib/english/orders';   // in every file that uses 'orders.*' keys
 *
 * The import runs before the component renders, on the server and in the
 * browser, so there is no loading state and no flash of raw keys.
 * test/i18n/englishSplit.test.ts fails when the import is missing.
 */
import i18n from 'i18next';
import core from '@/locales/en/core.json';

export const english: Record<string, unknown> = { ...core };

/** Adds one top-level group. Called by the generated lib/english/<group>.ts files. */
export function addEnglish(group: string, text: Record<string, unknown>): void {
  english[group] = text;
  // Before init, lib/i18n.ts passes `english` as the starting resource.
  // Silent: nothing on screen uses these words yet, so nothing needs to redraw.
  if (i18n.isInitialized) i18n.addResourceBundle('en', 'translation', { [group]: text }, false, true, { silent: true, skipCopy: true });
}
