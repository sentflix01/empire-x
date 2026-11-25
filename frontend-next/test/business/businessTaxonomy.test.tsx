/**
 * Business type picker (owner request 2026-11-25): the 10 Showroom Studio
 * categories, each split into subcategories that hold its 30 business types,
 * then website layouts that fit the chosen type.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React, { useState } from 'react';
import { BUILDER_CATEGORY_META, BUILDER_TEMPLATES } from '@/lib/builderSections';
import {
  BUSINESS_TAXONOMY, findSubcategoryForType, layoutsFor, legacyCategoryFor, mainCategoryFromLegacy, searchBusinessTypes,
} from '@/lib/businessTaxonomy';
import { BUSINESS_LAYOUTS, layoutCard, parseLayoutTemplateId } from '@/lib/businessLayouts';
import { getCategoryByValue } from '@/lib/businessTemplates';
import BusinessTypePicker, { type BusinessTypeValue } from '@/components/business/BusinessTypePicker';

describe('business taxonomy', () => {
  it('has the 10 Showroom Studio categories in the same order', () => {
    expect(BUSINESS_TAXONOMY.map((c) => c.name)).toEqual(BUILDER_CATEGORY_META.map((m) => m.cat));
  });

  it.each(BUILDER_CATEGORY_META.map((m) => [m.cat] as const))('%s: every Studio type is in exactly one subcategory', (cat) => {
    const category = BUSINESS_TAXONOMY.find((c) => c.name === cat)!;
    const grouped = category.subcategories.flatMap((s) => s.types);
    expect([...grouped].sort()).toEqual([...BUILDER_TEMPLATES[cat]].sort());
    expect(new Set(grouped).size).toBe(grouped.length);
    expect(category.subcategories.length).toBeGreaterThanOrEqual(4);
    expect(category.subcategories.length).toBeLessThanOrEqual(6);
    expect(new Set(category.subcategories.map((s) => s.key)).size).toBe(category.subcategories.length);
  });

  it('offers known layouts for every subcategory', () => {
    for (const c of BUSINESS_TAXONOMY) for (const s of c.subcategories) {
      expect(s.layouts.length).toBeGreaterThanOrEqual(3);
      for (const l of s.layouts) expect(BUSINESS_LAYOUTS[l]).toBeDefined();
    }
  });

  it('finds a type by name, by keyword and by part of a word', () => {
    expect(searchBusinessTypes('dental')[0]).toMatchObject({ type: 'Dental Clinic', category: 'Health & Medical' });
    expect(searchBusinessTypes('Coffee Shop')[0].type).toBe('Coffee Shop');
    expect(searchBusinessTypes('barbershop').map((r) => r.type)).toContain('Hair Salon');
    expect(searchBusinessTypes('a')).toEqual([]);
  });

  it('maps between the main category and the older business_category', () => {
    expect(legacyCategoryFor('Education')).toBe('course');
    expect(legacyCategoryFor('Business & Commerce', 'Real Estate Agency')).toBe('realestate');
    for (const c of BUSINESS_TAXONOMY) expect(getCategoryByValue(legacyCategoryFor(c.name))).toBeDefined();
    expect(mainCategoryFromLegacy('course')).toBe('Education');
    expect(mainCategoryFromLegacy('Hospitality & Tourism')).toBe('Hospitality & Tourism');
    expect(findSubcategoryForType('Health & Medical', 'Dental Clinic')?.key).toBe('clinics-specialists');
    expect(layoutsFor('Food & Beverage', 'restaurants-cafes')[0]).toBe('menu');
  });

  it('builds layout cards named after the business type', () => {
    const card = layoutCard('booking', 'Dental Clinic');
    expect(parseLayoutTemplateId(card.id)).toBe('booking');
    expect(card.sections[0]).toMatchObject({ type: 'hero', title: 'Dental Clinic' });
    expect(parseLayoutTemplateId('course_mini')).toBeNull();
    expect(parseLayoutTemplateId('layout:nope')).toBeNull();
  });
});

function Harness({ initial, onChange }: { initial: BusinessTypeValue; onChange?: (v: BusinessTypeValue) => void }) {
  const [value, setValue] = useState(initial);
  return <BusinessTypePicker value={value} onChange={(v) => { setValue(v); onChange?.(v); }} />;
}
const empty = { category: '', subcategory: '', type: '' };

describe('BusinessTypePicker', () => {
  it('picks a type by browsing category, subcategory and type', () => {
    const onChange = vi.fn();
    render(<Harness initial={empty} onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: /Health & Medical/ }));
    expect(onChange).toHaveBeenLastCalledWith({ category: 'Health & Medical', subcategory: '', type: '' });
    fireEvent.click(screen.getByRole('radio', { name: /Therapy & Mental Health/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Physiotherapy' }));
    expect(onChange).toHaveBeenLastCalledWith({ category: 'Health & Medical', subcategory: 'therapy-mental-health', type: 'Physiotherapy' });
    expect(screen.getByTestId('business-type-summary')).toHaveTextContent('Health & Medical › Therapy & Mental Health › Physiotherapy');
  });

  it('picks a type straight from search', () => {
    const onChange = vi.fn();
    render(<Harness initial={empty} onChange={onChange} />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search business types' }), { target: { value: 'dental' } });
    fireEvent.click(screen.getByRole('button', { name: /Dental Clinic/ }));
    expect(onChange).toHaveBeenLastCalledWith({ category: 'Health & Medical', subcategory: 'clinics-specialists', type: 'Dental Clinic' });
  });

  it('accepts a type that is not listed', () => {
    const onChange = vi.fn();
    render(<Harness initial={{ category: 'Education', subcategory: '', type: '' }} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/Not listed/), { target: { value: '  Chess Club ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use this' }));
    expect(onChange).toHaveBeenLastCalledWith({ category: 'Education', subcategory: 'other', type: 'Chess Club' });
  });

  it('shows a saved choice as a summary and reopens it on Change', () => {
    render(<Harness initial={{ category: 'Food & Beverage', subcategory: 'restaurants-cafes', type: 'Coffee Shop' }} />);
    fireEvent.click(screen.getByRole('button', { name: /Change/ }));
    expect(screen.getByRole('radio', { name: /Restaurants & Cafés/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Coffee Shop' })).toBeChecked();
  });
});

describe('search ranking', () => {
  it('lists only name matches when there are some', () => {
    const types = searchBusinessTypes('coffee').map((r) => r.type);
    expect(types).toEqual(expect.arrayContaining(['Coffee Shop', 'Coffee Farm', 'Coffee Export', 'Coffee Tour']));
    expect(types).not.toContain('Cereal Farming');
  });
});
