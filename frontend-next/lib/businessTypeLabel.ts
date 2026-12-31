/**
 * The one label to show for "what kind of business is this" on cards, lists
 * and profiles. Stored values are never shown raw ("shop", "course"):
 *
 *   business_type ("Dental Clinic")
 *   → business_main_category ("Health & Medical")
 *   → the older business_category's label ("Online Shop")
 *   → any other stored text, title-cased ("retail" → "Retail").
 *
 * Listed names are shown in the visitor's language (lib/businessTypeName.ts);
 * a type the owner typed is shown as written.
 *
 * Kept apart from lib/businessTaxonomy.ts so list screens don't load the
 * whole 300-type taxonomy just to print a label.
 */
import type { TFunction } from 'i18next';
import { getCategoryByValue } from '@/lib/businessTemplates';
import { mainCategoryName, typeName } from '@/lib/businessTypeName';

export interface BusinessTypeFields {
  business_type?: string | null;
  business_main_category?: string | null;
  business_category?: string | null;
}

function clean(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

export function businessTypeLabel(biz: BusinessTypeFields | null | undefined, t: TFunction): string {
  if (!biz) return '';
  const type = clean(biz.business_type);
  if (type) return typeName(t, type);
  const main = clean(biz.business_main_category);
  if (main) return mainCategoryName(t, main);
  const legacy = clean(biz.business_category);
  if (!legacy) return '';
  const known = getCategoryByValue(legacy);
  if (known) return t(`businessType.older.${known.value}`, { defaultValue: known.label });
  // A stored key such as "retail" or "real_estate": make it readable.
  if (/^[a-z0-9_-]+$/.test(legacy)) return legacy.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return mainCategoryName(t, legacy);
}
