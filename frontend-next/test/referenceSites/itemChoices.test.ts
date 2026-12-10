/**
 * Item choices (size, colour): the Studio and checkout read an item's lists
 * exactly as the server checks them (backend/lib/itemChoices.ts).
 */
import { describe, it, expect } from 'vitest';
import { itemChoiceLists } from '@/lib/itemChoices';
import { itemChoiceLists as serverLists } from '../../../backend/lib/itemChoices';

const ITEMS: Array<Record<string, unknown>> = [
  { optionsLabel: 'Size', options: 'S, M, L, M, ', options2Label: 'Colour', options2: 'Black,Navy' },
  { options: 'Red, Blue' },
  { options2: 'Only the second' },
  { optionsLabel: 'Size', options: 'S, M', options2Label: 'size', options2: '38, 40' },
  { options: 'a', options2Label: 'Option', options2: 'b' },
  { optionsLabel: '  Fit  ', options: 's, S, m , M', options2Label: '', options2: '' },
  { optionsLabel: 'Length', options: Array.from({ length: 40 }, (_, i) => `${i + 1} m`).join(', ') },
  { name: 'Plain' },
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
