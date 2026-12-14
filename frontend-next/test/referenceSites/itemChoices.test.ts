/**
 * Item choices (size, colour): the Studio and checkout read an item's lists
 * exactly as the server checks them (backend/lib/itemChoices.ts).
 */
import { describe, it, expect } from 'vitest';
import { itemChoiceLists, priceForPicks } from '@/lib/itemChoices';

// The server copy is loaded by path at run time, not imported statically: the Vercel preview builds
// frontend-next/ alone (no backend/), and `next build` type-checks test files as well.
const SERVER_ITEM_CHOICES = 'itemChoices';
const { itemChoiceLists: serverLists } =
  (await import(`../../../backend/lib/${SERVER_ITEM_CHOICES}.ts`)) as Pick<typeof import('@/lib/itemChoices'), 'itemChoiceLists'>;

const ITEMS: Array<Record<string, unknown>> = [
  { optionsLabel: 'Size', options: 'S, M, L, M, ', options2Label: 'Colour', options2: 'Black,Navy' },
  { options: 'Red, Blue' },
  { options2: 'Only the second' },
  { optionsLabel: 'Size', options: 'S, M', options2Label: 'size', options2: '38, 40' },
  { options: 'a', options2Label: 'Option', options2: 'b' },
  { optionsLabel: '  Fit  ', options: 's, S, m , M', options2Label: '', options2: '' },
  { optionsLabel: 'Length', options: Array.from({ length: 40 }, (_, i) => `${i + 1} m`).join(', ') },
  { name: 'Plain' },
  { optionsLabel: 'Size', options: '4 L, 20 L', optionPrices: { '4 l': ' 1,100  ETB ', '20 L': '4,800 ETB', '50 L': '9,000 ETB' }, options2Label: 'Colour', options2: 'White', },
  { options: 'Small, Large', optionPrices: 'not an object' },
  { options: 'A', options2: 'B', optionPrices: { B: '10 ETB' } },
];

describe('item choices', () => {
  it.each(ITEMS.map((item, i) => [i, item] as const))('item %i reads the same as on the server', (_, item) => {
    expect(itemChoiceLists(item)).toEqual(serverLists(item));
  });

  it('gives two lists with the same label different labels, so both picks are kept', () => {
    expect(itemChoiceLists(ITEMS[3]).map((l) => l.label)).toEqual(['Size', 'size 2']);
    expect(itemChoiceLists(ITEMS[4]).map((l) => l.label)).toEqual(['Option', 'Option 2']);
  });

  it('shows one button for values that differ only in case', () => {
    expect(itemChoiceLists(ITEMS[5])).toEqual([{ label: 'Fit', values: ['s', 'm'] }]);
  });
});

describe('price per size (owner decision 11 Dec 2026)', () => {
  it('attaches the prices to the first list only, for values still listed', () => {
    expect(itemChoiceLists(ITEMS[8])[0]).toEqual({ label: 'Size', values: ['4 L', '20 L'], prices: { '4 L': '1,100 ETB', '20 L': '4,800 ETB' } });
    expect(itemChoiceLists(ITEMS[8])[1].prices).toBeUndefined();
    expect(itemChoiceLists(ITEMS[9])[0].prices).toBeUndefined();
    expect(itemChoiceLists(ITEMS[10]).every((l) => !l.prices)).toBe(true);
    // A lone second list never takes prices (ninth review).
    expect(itemChoiceLists({ options2Label: 'Size', options2: '4 L', optionPrices: { '4 L': '1 ETB' } })[0].prices).toBeUndefined();
  });

  it('gives the price of the picked size, or nothing when none is set', () => {
    const lists = itemChoiceLists(ITEMS[8]);
    expect(priceForPicks(lists, { Size: '20 L', Colour: 'White' })).toBe('4,800 ETB');
    expect(priceForPicks(lists, {})).toBeNull();
    expect(priceForPicks(itemChoiceLists(ITEMS[0]), { Size: 'S' })).toBeNull();
  });
});
