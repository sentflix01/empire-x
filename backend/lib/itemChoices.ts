/**
 * Choices on a website item (reference-sites review, Dec 2026): a shop lists
 * up to two option lists on an item ("Size: S, M, L" and "Colour: Black,
 * Navy"), the buyer picks one of each, and the server checks the pick against
 * the item as saved on the website (never what the browser says the list is).
 * Frontend copy: frontend-next/lib/itemChoices.ts.
 */

export const MAX_CHOICES_PER_LIST = 30;
const MAX_LEN = 40;

export interface ChoiceList { label: string; values: string[] }

const clean = (v: unknown, max = MAX_LEN): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** The option lists an item offers: label and the comma-separated values. */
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

/**
 * The buyer's picks, checked: one value from each list, exactly as listed.
 * Returns the picks in list order, or an error to show.
 */
export function checkChoices(item: Record<string, unknown>, picked: unknown): { choices: Array<{ label: string; value: string }> } | { error: string } {
  const lists = itemChoiceLists(item);
  if (!lists.length) return { choices: [] };
  const given = picked && typeof picked === 'object' && !Array.isArray(picked) ? picked as Record<string, unknown> : {};
  const choices: Array<{ label: string; value: string }> = [];
  for (const list of lists) {
    const value = clean(given[list.label]);
    if (!value) return { error: `Choose the ${list.label.toLowerCase()}` };
    const match = list.values.find((v) => v.toLowerCase() === value.toLowerCase());
    if (!match) return { error: `${value} is not a ${list.label.toLowerCase()} this item comes in` };
    choices.push({ label: list.label, value: match });
  }
  return { choices };
}

/** "Linen shirt (Size: M · Colour: Black)", within the order title's 200 characters. */
export function titleWithChoices(title: string, choices: Array<{ label: string; value: string }>): string {
  if (!choices.length) return title;
  const suffix = ` (${choices.map((c) => `${c.label}: ${c.value}`).join(' · ')})`;
  return (title.slice(0, 200 - suffix.length) + suffix).slice(0, 200);
}
