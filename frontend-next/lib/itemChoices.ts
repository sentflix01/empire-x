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
    // One button per value: "s" and "S" are the same pick, as the server matches picks without case.
    const seen = new Set<string>();
    const values = String(item[valuesKey] ?? '').split(',').map((v) => clean(v))
      .filter((v) => v && !seen.has(v.toLowerCase()) && seen.add(v.toLowerCase()))
      .slice(0, MAX_CHOICES_PER_LIST);
    if (!values.length) continue;
    // Picks are keyed by label, so two lists never share one ("Size" and "Size" become "Size" and "Size 2").
    let label = clean(item[labelKey]) || fallback;
    if (lists.some((l) => l.label.toLowerCase() === label.toLowerCase())) label = `${label} 2`;
    lists.push({ label, values });
  }
  return lists;
}
