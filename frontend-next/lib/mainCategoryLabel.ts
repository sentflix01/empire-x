/**
 * The name to show for one of the ten main business categories.
 *
 * The English name ("Food & Beverage") is what is saved, put in links and
 * compared in code, so it never changes. Only the text on screen follows the
 * language, from `businessType.main` in the locale files.
 */
import type { TFunction } from 'i18next';

/** Saved category name (BUILDER_CATEGORY_META) → its key under businessType.main. */
export const MAIN_CATEGORY_KEYS: Readonly<Record<string, string>> = {
  'Business & Commerce': 'commerce',
  'Health & Medical': 'health',
  'Food & Beverage': 'food',
  'Construction & Trade': 'construction',
  'Transport & Logistics': 'transport',
  Education: 'education',
  'Professional Services': 'professional',
  'Agriculture & Farming': 'agriculture',
  'Hospitality & Tourism': 'hospitality',
  'Beauty & Personal Care': 'beauty',
};

/** Any other stored text (an older value, or one the owner typed) is shown as it is. */
export function mainCategoryLabel(name: string, t: TFunction): string {
  const key = Object.hasOwn(MAIN_CATEGORY_KEYS, name) ? MAIN_CATEGORY_KEYS[name] : undefined;
  return key ? t(`businessType.main.${key}`, { defaultValue: name }) : name;
}
