/**
 * dishTags.ts — labels an owner can put on a dish (Food & Beverage audit
 * F-007, F-008). Chosen by the owner, shown as chips on the menu; the
 * platform does not certify them. "Fasting (vegan)" powers the fasting filter;
 * "Alcohol 18+" adds the age note.
 */
export const DISH_TAGS = [
  'Fasting (vegan)', 'Vegetarian', 'Spicy', 'Contains nuts', 'Contains gluten', 'Contains dairy', 'Contains egg', 'Alcohol 18+',
] as const;
export type DishTag = (typeof DISH_TAGS)[number];
export const FASTING_TAG: DishTag = 'Fasting (vegan)';
export const ALCOHOL_TAG: DishTag = 'Alcohol 18+';

/** The known labels on a dish, whatever shape was saved (array or comma list). */
export function dishTags(value: unknown): DishTag[] {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const wanted = new Set(list.map((v) => String(v).trim().toLowerCase()));
  return DISH_TAGS.filter((t) => wanted.has(t.toLowerCase()));
}
