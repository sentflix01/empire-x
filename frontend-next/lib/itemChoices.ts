/**
 * Choices on a website item (reference-sites review, Dec 2026): up to two
 * option lists ("Size: S, M, L", "Colour: Black, Navy"); the buyer picks one
 * of each. The server checks the pick against the saved item.
 * Backend copy: backend/lib/itemChoices.ts.
 */
export const MAX_CHOICES_PER_LIST = 30;
const MAX_LEN = 40;

export interface ChoiceList { label: string; values: string[] }

const clean = (v: unknown, max = MAX_LEN): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** The option lists an item offers. */
export function itemChoiceLists(item: Record<string, unknown>): ChoiceList[] {
  const lists: ChoiceList[] = [];
  for (const [labelKey, valuesKey, fallback] of [['optionsLabel', 'options', 'Option'], ['options2Label', 'options2', 'Option 2']] as const) {
    const values = [...new Set(String(item[valuesKey] ?? '').split(',').map((v) => clean(v)).filter(Boolean))].slice(0, MAX_CHOICES_PER_LIST);
    if (values.length) lists.push({ label: clean(item[labelKey]) || fallback, values });
  }
  return lists;
}
