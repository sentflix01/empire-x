/**
 * Choices on a website item (reference-sites review, Dec 2026): a shop lists
 * up to two option lists on an item ("Size: S, M, L" and "Colour: Black,
 * Navy"), the buyer picks one of each, and the server checks the pick against
 * the item as saved on the website (never what the browser says the list is).
 * Frontend copy: frontend-next/lib/itemChoices.ts.
 */

export const MAX_CHOICES_PER_LIST = 30;
const MAX_LEN = 40;

/**
 * `prices`: the price of each value of the first list, when the owner set one
 * (price per size, owner decision 11 Dec 2026), e.g. { "4 L": "1,100 ETB" }.
 */
export interface ChoiceList { label: string; values: string[]; prices?: Record<string, string> }

const MAX_PRICE_LEN = 60;

/** Prices the owner set per value of the first list (`optionPrices`), only for values still listed. */
function pricesFor(item: Record<string, unknown>, values: string[]): Record<string, string> | undefined {
  const raw = item.optionPrices;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const given = raw as Record<string, unknown>;
  const byLower = new Map(Object.keys(given).map((k) => [k.replace(/\s+/g, ' ').trim().toLowerCase(), k]));
  const prices: Record<string, string> = {};
  for (const v of values) {
    const key = byLower.get(v.toLowerCase());
    const price = key === undefined ? '' : clean(given[key], MAX_PRICE_LEN);
    if (price) prices[v] = price;
  }
  return Object.keys(prices).length ? prices : undefined;
}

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
    // Only the first list (`options`) takes prices; a lone second list never does.
    const prices = valuesKey === 'options' ? pricesFor(item, values) : undefined;
    lists.push(prices ? { label, values, prices } : { label, values });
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

/** The price the owner set for the picked value of the first list, if any. */
export function priceForPicks(lists: ChoiceList[], picks: Record<string, string>): string | null {
  const first = lists[0];
  if (!first?.prices) return null;
  const value = picks[first.label];
  return value ? first.prices[value] ?? null : null;
}
