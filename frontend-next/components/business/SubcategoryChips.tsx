'use client';
import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/businessType';
import type { BusinessSubcategory } from '@/lib/businessTaxonomy';

/** Value used by the optional "All" chip. */
export const ALL_SUBCATEGORIES = '';

interface Props {
  legend: string;
  /** Hide the legend visually (it is still read by screen readers). */
  legendHidden?: boolean;
  subcategories: BusinessSubcategory[];
  value: string;
  onChange: (key: string) => void;
  /** Show an "All" chip first, with this many items. */
  allCount?: number;
}

/**
 * The subcategory chip row shared by the Business Type picker and Showroom
 * Studio's template step, so both browse the 300 types the same way.
 * A native radio group: arrow keys move between chips.
 */
export default function SubcategoryChips({ legend, legendHidden, subcategories, value, onChange, allCount }: Props) {
  const { t } = useTranslation();
  const name = useId();
  const chips = [
    ...(allCount !== undefined ? [{ key: ALL_SUBCATEGORIES, label: t('businessType.all'), count: allCount }] : []),
    ...subcategories.map((s) => ({ key: s.key, label: t(`businessType.sub.${s.key}`, { defaultValue: s.label }), count: s.types.length })),
  ];
  return (
    <fieldset className="min-w-0">
      <legend className={legendHidden ? 'sr-only' : 'mb-2 text-xs font-medium text-muted-foreground'}>{legend}</legend>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {chips.map((chip) => {
          const checked = value === chip.key;
          return (
            <label
              key={chip.key || 'all'}
              className={`relative shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${checked ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/40'}`}
            >
              <input type="radio" name={name} value={chip.key} checked={checked} onChange={() => onChange(chip.key)} className="sr-only" />
              {chip.label} <span className={checked ? undefined : 'text-muted-foreground'}>({chip.count})</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
