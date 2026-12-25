'use client';
import React from 'react';
import { useTranslation } from 'react-i18next';

export interface StyleChoice { value: string; label: string; icon?: React.ReactNode; premium?: boolean }

/** One row of round choices in Studio, such as the background or the layout of a section. */
export default function StyleChoices({ id, title, choices, value, onChoose, children }: {
  id: string; title: string; choices: StyleChoice[]; value: string; onChoose: (value: string) => void; children?: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <fieldset data-testid={id} className="border-t border-border/40 pt-3">
      <legend className="float-left mb-1 w-full text-xs font-semibold text-muted-foreground">{title}</legend>
      <div className="clear-both flex flex-wrap gap-2">
        {choices.map((c) => (
          <label key={c.value || 'auto'} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-3 text-xs font-medium has-[:checked]:border-primary has-[:checked]:ring-1 has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary">
            <input type="radio" name={id} value={c.value} checked={value === c.value} onChange={() => onChoose(c.value)} className="sr-only" />
            {c.icon}
            {c.label}{' '}
            {c.premium && <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white">{t('billing.tier.premium')}</span>}
          </label>
        ))}
      </div>
      {children}
    </fieldset>
  );
}
