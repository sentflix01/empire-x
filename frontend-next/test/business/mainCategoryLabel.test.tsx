/** The ten main categories read in the chosen language; the saved value stays English. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import i18n, { ensureLanguage } from '@/lib/i18n';
import BusinessTypePicker from '@/components/business/BusinessTypePicker';
import { MAIN_CATEGORY_NAMES } from '@/lib/businessTaxonomy';
import { businessTypeLabel } from '@/lib/businessTypeLabel';
import { MAIN_CATEGORY_KEYS, mainCategoryLabel } from '@/lib/mainCategoryLabel';

afterEach(async () => { await i18n.changeLanguage('en'); });

describe('main category names', () => {
  it('covers every category, and English shows the saved name', () => {
    expect(Object.keys(MAIN_CATEGORY_KEYS)).toEqual([...MAIN_CATEGORY_NAMES]);
    for (const name of MAIN_CATEGORY_NAMES) expect(mainCategoryLabel(name, i18n.t)).toBe(name);
  });

  it('has an Amharic name for each, and leaves other text alone', async () => {
    await ensureLanguage('am');
    await i18n.changeLanguage('am');
    for (const name of MAIN_CATEGORY_NAMES) expect(mainCategoryLabel(name, i18n.t)).toMatch(/^[\u1200-\u137f\s]+$/);
    expect(mainCategoryLabel('My own category', i18n.t)).toBe('My own category');
    expect(businessTypeLabel({ business_main_category: 'Food & Beverage' }, i18n.t)).toBe('ምግብ እና መጠጥ');
    expect(businessTypeLabel({ business_type: 'Coffee Shop', business_main_category: 'Food & Beverage' }, i18n.t)).toBe('Coffee Shop');
  });

  it('shows Amharic in the picker but saves the English value', async () => {
    await ensureLanguage('am');
    await i18n.changeLanguage('am');
    const onChange = vi.fn();
    render(<BusinessTypePicker value={{ category: '', subcategory: '', type: '' }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: /ምግብ እና መጠጥ/ }));
    expect(onChange).toHaveBeenCalledWith({ category: 'Food & Beverage', subcategory: '', type: '' });
  });
});
