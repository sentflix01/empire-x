/** The type or category a business is shown with, on the Analytics switcher, the map and the older category pickers. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n, { ensureLanguage } from '@/lib/i18n';
import en from '@/locales/en.json';
import BusinessSwitcher from '@/components/analytics/BusinessSwitcher';
import LegacyCategoryPicker from '@/components/business/LegacyCategoryPicker';
import MapResultCard from '@/components/map/MapResultCard';
import { BUSINESS_CATEGORIES } from '@/lib/businessTemplates';
import { businessTypeLabel } from '@/lib/businessTypeLabel';

const salon = { id: 'a', owner_id: 'o', business_name: 'Hana', business_category: 'shop', business_main_category: 'Beauty & Personal Care', business_type: 'Hair Salon' };

describe('older category names', () => {
  it('has the English name of every one', () => {
    expect(en.businessType.older).toEqual(Object.fromEntries(BUSINESS_CATEGORIES.map((c) => [c.value, c.label])));
  });
});

describe('in English', () => {
  it('the map card never shows the saved code', () => {
    render(<MapResultCard business={{ ...salon, offers: [], offer_count: 0 } as never} selected={false} onSelect={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.getByText('Hana')).toBeInTheDocument();
    expect(screen.queryByText('shop')).toBeNull();
  });
});

describe('in Amharic', () => {
  beforeAll(async () => { await ensureLanguage('am'); await i18n.changeLanguage('am'); });
  afterAll(async () => { await i18n.changeLanguage('en'); });

  it('the Analytics switcher shows the type, or the older category without one', () => {
    render(<BusinessSwitcher businesses={[salon, { id: 'b', business_name: 'Abel', business_category: 'shop' }]} selectedId="a" onSelect={vi.fn()} />);
    expect(screen.getByText('የፀጉር ሳሎን')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('የኦንላይን ሱቅ')).toBeInTheDocument();
  });

  it('the older category picker keeps the saved value', () => {
    const onChange = vi.fn();
    render(<LegacyCategoryPicker category="" template="" hideTemplates onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'የኦንላይን ሱቅ' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ category: 'shop' }));
  });

  it('shows any other saved text as it was', () => {
    expect(businessTypeLabel({ business_category: 'real_estate' }, i18n.t)).toBe('Real Estate');
  });
});
