/**
 * Business type picker values (frontend-next/lib/businessTaxonomy.ts).
 *
 * business_main_category must be one of the 10 Showroom Studio categories;
 * business_subcategory is a slug; business_type is the listed type name or
 * the owner's own words ("Not listed"), so it is only checked as plain text.
 * Decision: project-brain/DECISIONS.md, 2026-11-25.
 */
export const MAIN_CATEGORIES: readonly string[] = Object.freeze([
  'Business & Commerce',
  'Health & Medical',
  'Food & Beverage',
  'Construction & Trade',
  'Transport & Logistics',
  'Education',
  'Professional Services',
  'Agriculture & Farming',
  'Hospitality & Tourism',
  'Beauty & Personal Care',
]);

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Checks the picker fields present in a create/update body; returns an error message or null. Trims business_type in place. */
export function businessTypeFieldError(fields: Record<string, unknown>): string | null {
  // An empty value means "not chosen": store NULL.
  for (const key of ['business_main_category', 'business_subcategory', 'business_type']) {
    if (fields[key] === '') fields[key] = null;
  }
  const { business_main_category: main, business_subcategory: sub, business_type: type } = fields;
  if (main !== undefined && main !== null && !(typeof main === 'string' && MAIN_CATEGORIES.includes(main))) {
    return 'business_main_category must be one of the listed business categories';
  }
  if (sub !== undefined && sub !== null && sub !== '' && !(typeof sub === 'string' && sub.length <= 100 && SLUG.test(sub))) {
    return 'business_subcategory must be a lowercase slug';
  }
  if (type !== undefined && type !== null) {
    if (typeof type !== 'string' || type.trim().length > 100) return 'business_type must be text of at most 100 characters';
    fields.business_type = type.trim();
  }
  return null;
}
