/**
 * Choices on a website item (reference-sites review, Dec 2026): up to two
 * option lists ("Size: S, M, L", "Colour: Black, Navy"); the buyer picks one
 * of each. The server checks the pick against the saved item.
 * Backend copy: backend/lib/itemChoices.ts.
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
    // Only the first list (`options`) takes prices; a lone second list never does.
    const prices = valuesKey === 'options' ? pricesFor(item, values) : undefined;
    lists.push(prices ? { label, values, prices } : { label, values });
  }
  return lists;
}

/** The price the owner set for the picked value of the first list, if any. */
export function priceForPicks(lists: ChoiceList[], picks: Record<string, string>): string | null {
  const first = lists[0];
  if (!first?.prices) return null;
  const value = picks[first.label];
  return value ? first.prices[value] ?? null : null;
}
