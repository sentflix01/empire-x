/**
 * Business type picker (owner request 2026-11-25): the 10 Showroom Studio
 * categories, each split into subcategories that hold its 30 business types,
 * then website layouts that fit the chosen type.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import en from '@/locales/en.json';
import { businessTypeLabel } from '@/lib/businessTypeLabel';
import React, { useState } from 'react';
import { BUILDER_CATEGORY_META, BUILDER_TEMPLATES } from '@/lib/builderSections';
import {
  BUSINESS_TAXONOMY, POPULAR_TYPES, findSubcategoryForType, layoutsFor, legacyCategoryFor, mainCategoryFromLegacy, searchBusinessTypes,
} from '@/lib/businessTaxonomy';
import { BUSINESS_LAYOUTS, layoutCard, parseLayoutTemplateId } from '@/lib/businessLayouts';
import { getCategoryByValue } from '@/lib/businessTemplates';
import '@/lib/i18n'; // real English wording, so missing keys show up as failures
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
    fireEvent.change(screen.getByRole('combobox', { name: 'Search business types' }), { target: { value: 'dental' } });
    fireEvent.click(screen.getByRole('option', { name: /Dental Clinic/ }));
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

describe('BusinessTypePicker keyboard and focus', () => {
  it('moves focus to Change after a pick, and back to search after Change', () => {
    render(<Harness initial={{ category: 'Health & Medical', subcategory: '', type: '' }} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Dental Clinic' }));
    const change = screen.getByRole('button', { name: /Change business type/ });
    expect(change).toHaveFocus();
    fireEvent.click(change);
    expect(screen.getByRole('combobox', { name: 'Search business types' })).toHaveFocus();
  });

  it('does not take focus when a saved value loads', () => {
    render(<Harness initial={{ category: 'Food & Beverage', subcategory: 'restaurants-cafes', type: 'Coffee Shop' }} />);
    expect(screen.getByRole('button', { name: /Change business type/ })).not.toHaveFocus();
  });

  it('follows the combobox pattern: arrows move, Enter picks, Escape clears', () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(<form onSubmit={onSubmit}><Harness initial={empty} onChange={onChange} /></form>);
    const box = screen.getByRole('combobox', { name: 'Search business types' });
    fireEvent.change(box, { target: { value: 'coffee' } });
    expect(box).toHaveAttribute('aria-expanded', 'true');
    const options = screen.getAllByRole('option');
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(box).toHaveAttribute('aria-activedescendant', options[1].id);
    expect(options[1]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(box, { key: 'ArrowUp' });
    fireEvent.keyDown(box, { key: 'ArrowUp' });
    expect(box).toHaveAttribute('aria-activedescendant', options[options.length - 1].id);
    fireEvent.keyDown(box, { key: 'Home' });
    const first = options[0].textContent ?? '';
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(first).toContain(onChange.mock.lastCall?.[0].type);
  });

  it('clears the search with Escape and says when nothing matches', () => {
    render(<Harness initial={empty} />);
    const box = screen.getByRole('combobox', { name: 'Search business types' });
    fireEvent.change(box, { target: { value: 'zzzz' } });
    expect(screen.getByRole('status')).toHaveTextContent('No business type found.');
    expect(screen.getByText(/No match for/)).toBeInTheDocument();
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(box).toHaveValue('');
  });

  it('marks the matched text in a result', () => {
    render(<Harness initial={empty} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Search business types' }), { target: { value: 'dent' } });
    const marks = Array.from(document.querySelectorAll('mark')).map((m) => m.textContent);
    expect(marks).toContain('Dent');
  });
});

describe('businessTypeLabel', () => {
  it('prefers the type, then the main category, then the older category label', () => {
    expect(businessTypeLabel({ business_type: 'Dental Clinic', business_main_category: 'Health & Medical', business_category: 'health' })).toBe('Dental Clinic');
    expect(businessTypeLabel({ business_main_category: 'Education', business_category: 'course' })).toBe('Education');
    expect(businessTypeLabel({ business_category: 'course' })).toBe('Course / Education');
  });

  it('never shows a raw key', () => {
    expect(businessTypeLabel({ business_category: 'real_estate' })).toBe('Real Estate');
    expect(businessTypeLabel({ business_category: 'Hospitality & Tourism' })).toBe('Hospitality & Tourism');
    expect(businessTypeLabel({ business_type: '  ', business_category: '' })).toBe('');
    expect(businessTypeLabel(null)).toBe('');
  });
});

describe('search order', () => {
  it('puts the type owners most often mean first', () => {
    expect(searchBusinessTypes('coffee')[0].type).toBe('Coffee Shop');
    expect(searchBusinessTypes('clinic')[0].type).toBe('Medical Clinic');
  });

  it('lists only real types as popular, once each', () => {
    const all = new Set(BUSINESS_TAXONOMY.flatMap((c) => c.subcategories.flatMap((s) => s.types)));
    for (const t of POPULAR_TYPES) expect(all.has(t)).toBe(true);
    expect(new Set(POPULAR_TYPES).size).toBe(POPULAR_TYPES.length);
  });
});

describe('translations', () => {
  const bt = (en as { businessType: { sub: Record<string, string>; layout: Record<string, { name: string; desc: string }> } }).businessType;

  it('has an English label for every subcategory, matching the taxonomy', () => {
    for (const c of BUSINESS_TAXONOMY) for (const s of c.subcategories) expect(bt.sub[s.key]).toBe(s.label);
    expect(Object.keys(bt.sub)).toHaveLength(49);
  });

  it('has English wording for every layout, matching lib/businessLayouts.ts', () => {
    for (const l of Object.values(BUSINESS_LAYOUTS)) expect(bt.layout[l.id]).toEqual({ name: l.name, desc: l.desc });
  });

  it('sends every businessType string to the Amharic review sheet', () => {
    const leaves = (o: object, prefix: string): string[] => Object.entries(o).flatMap(([k, v]) =>
      typeof v === 'string' ? [`${prefix}.${k}`] : leaves(v as object, `${prefix}.${k}`));
    const csv = fs.readFileSync(path.join(process.cwd(), 'locales/review/am-2026-11-25.csv'), 'utf8');
    const keys = new Set(csv.split('\n').slice(1).map((line) => line.split(',')[0]).filter(Boolean));
    expect([...keys].sort()).toEqual(leaves(bt, 'businessType').sort());
  });
});
