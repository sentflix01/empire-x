import { checkChoices, itemChoiceLists, titleWithChoices } from '../lib/itemChoices';

describe('item choices (reference-sites review, Dec 2026)', () => {
  const shirt = { name: 'Linen shirt', optionsLabel: 'Size', options: 'S, M, L, M, ', options2Label: 'Colour', options2: 'Black,Navy' };

  it('reads up to two lists, trimmed and without repeats', () => {
    expect(itemChoiceLists(shirt)).toEqual([{ label: 'Size', values: ['S', 'M', 'L'] }, { label: 'Colour', values: ['Black', 'Navy'] }]);
    expect(itemChoiceLists({ options: 'Red, Blue' })).toEqual([{ label: 'Option', values: ['Red', 'Blue'] }]);
    expect(itemChoiceLists({ name: 'Plain' })).toEqual([]);
  });

  it('accepts one listed value per list, matched without case', () => {
    expect(checkChoices(shirt, { Size: 'm', Colour: 'NAVY' })).toEqual({ choices: [{ label: 'Size', value: 'M' }, { label: 'Colour', value: 'Navy' }] });
  });

  it('refuses a missing or unlisted value, and ignores choices on items without lists', () => {
    expect(checkChoices(shirt, { Size: 'M' })).toEqual({ error: 'Choose the colour' });
    expect(checkChoices(shirt, { Size: 'XXL', Colour: 'Black' })).toEqual({ error: 'XXL is not a size this item comes in' });
    expect(checkChoices(shirt, 'M')).toEqual({ error: 'Choose the size' });
    expect(checkChoices({ name: 'Plain' }, { Size: 'M' })).toEqual({ choices: [] });
  });

  it('adds the picks to the order title within 200 characters', () => {
    expect(titleWithChoices('Linen shirt', [{ label: 'Size', value: 'M' }, { label: 'Colour', value: 'Black' }])).toBe('Linen shirt (Size: M · Colour: Black)');
    const long = titleWithChoices('x'.repeat(200), [{ label: 'Size', value: 'M' }]);
    expect(long).toHaveLength(200);
    expect(long.endsWith('(Size: M)')).toBe(true);
    expect(titleWithChoices('Plain', [])).toBe('Plain');
  });
});

import { itemRules, requestTerms } from '../lib/agriculture';

describe('fabric by the metre (reference-sites review, Dec 2026)', () => {
  const rules = itemRules({ unit: 'metre', minOrder: '1' });
  const on = { units: true, repeats: false, exportLots: false };
  it('accepts 2.5 metres', () => {
    expect(requestTerms({ amount: 2.5 }, rules, on)).toMatchObject({ amount: 2.5 });
  });
  it('refuses less than the minimum', () => {
    expect(requestTerms({ amount: 0.5 }, rules, on)).toMatchObject({ status: 422, code: 'BELOW_MINIMUM' });
  });
});
