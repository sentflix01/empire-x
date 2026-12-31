/**
 * Business type names in the visitor's language (lib/businessTypeName.ts):
 * every listed name has its words in en.json and in approved Amharic, the
 * English name is still what is saved, and Amharic can be typed in the search.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import en from '@/locales/en.json';
import am from '@/locales/am.json';
import i18n from '@/lib/i18n';
import { BUSINESS_TAXONOMY, searchBusinessTypes } from '@/lib/businessTaxonomy';
import { BUSINESS_CATEGORIES } from '@/lib/businessTemplates';
import { businessTypeLabel } from '@/lib/businessTypeLabel';
import { foldForSearch, mainCategoryName, typeName, typeNameSlug } from '@/lib/businessTypeName';
import BusinessTypePicker from '@/components/business/BusinessTypePicker';

const types = BUSINESS_TAXONOMY.flatMap((c) => c.subcategories.flatMap((s) => s.types));
const byName = (names: string[]) => Object.fromEntries(names.map((n) => [typeNameSlug(n), n]));

describe('the words', () => {
  it('en.json says exactly the listed names, no more and no fewer', () => {
    expect(en.businessType.type).toEqual(byName(types));
    expect(en.businessType.main).toEqual(byName(BUSINESS_TAXONOMY.map((c) => c.name)));
    expect(en.businessType.older).toEqual(Object.fromEntries(BUSINESS_CATEGORIES.map((c) => [c.value, c.label])));
  });

  it('every name is translated to Amharic, and no two types read the same', () => {
    const words = am.businessType as unknown as Record<string, Record<string, string>>;
    for (const group of ['type', 'main', 'older'] as const) expect(Object.keys(words[group]).sort()).toEqual(Object.keys(en.businessType[group]).sort());
    expect(new Set(Object.values(words.type)).size).toBe(types.length);
  });
});

describe('in Amharic', () => {
  beforeEach(async () => { await i18n.changeLanguage('am'); if (!i18n.hasResourceBundle('am', 'translation')) i18n.addResourceBundle('am', 'translation', am); });
  afterEach(async () => { await i18n.changeLanguage('en'); });

  it('translates listed names and leaves what an owner typed', () => {
    expect(typeName(i18n.t, 'Dental Clinic')).toBe('የጥርስ ክሊኒክ');
    expect(typeName(i18n.t, "Men's Salon")).toBe('የወንዶች ፀጉር ቤት');
    expect(typeName(i18n.t, 'dental clinic')).toBe('dental clinic');
    expect(typeName(i18n.t, 'Mobile Phone Repair')).toBe('Mobile Phone Repair');
    expect(typeName(i18n.t, 'የሞባይል ጥገና')).toBe('የሞባይል ጥገና');
    expect(mainCategoryName(i18n.t, 'Education')).toBe('ትምህርት');
    expect(businessTypeLabel({ business_category: 'shop' }, i18n.t)).toBe('የኦንላይን ሱቅ');
  });

  it('finds a type by its Amharic name, with either spelling of a sound, and still by English', () => {
    const names = { type: (n: string) => typeName(i18n.t, n), group: (s: { key: string }) => i18n.t(`businessType.sub.${s.key}`), category: (n: string) => mainCategoryName(i18n.t, n) };
    const first = (q: string) => searchBusinessTypes(q, 8, names)[0]?.type;
    expect(first('የጥርስ ክሊኒክ')).toBe('Dental Clinic');
    expect(first('ቡና ቤት')).toBe('Coffee Shop');
    expect(first('ጠጉር')).toBeUndefined();
    expect(first('የጸጉር ሳሎን')).toBe('Hair Salon');
    expect(first('የሰርግ አዳራሽ')).toBe('Wedding Venue');
    expect(first('dental')).toBe('Dental Clinic');
    expect(foldForSearch('ሐኀሠዐፀ')).toBe('ሀሀሰአጸ');
  });

  it('shows Amharic in the picker and saves the English name', () => {
    const onChange = vi.fn();
    render(<BusinessTypePicker value={{ category: '', subcategory: '', type: '' }} onChange={onChange} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'የጸጉር ሳሎን' } });
    const option = screen.getAllByRole('option')[0];
    expect(option).toHaveTextContent('የፀጉር ሳሎን');
    fireEvent.click(option);
    expect(onChange).toHaveBeenCalledWith({ category: 'Beauty & Personal Care', subcategory: 'hair-barber', type: 'Hair Salon' });
  });
});
