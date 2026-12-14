'use client';
/**
 * Date of birth as three native selects (day, month, year) in a fieldset
 * (decision 2026-12-09 "App batch", part 1: minimum age 18).
 *
 * The field is neutral: it does not say what the minimum age is, and every
 * year up to this one can be chosen. The API checks the age; this field only
 * makes sure a whole, real date was picked. Dates are Gregorian, which the
 * hint says, because many people in Ethiopia also count in the Ethiopian
 * calendar.
 */
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface DateOfBirthFieldProps {
  /** Prefix for the element ids, so two fields can be on one page. */
  id: string;
  /**
   * Called on every change with YYYY-MM-DD once a whole, real date is chosen
   * (else ''), and what is wrong with it so far ('missing', 'invalid' or null).
   */
  onChange: (isoDate: string, problem: DateOfBirthProblem) => void;
  error?: string;
  /** Focus target for the parent's "first problem" handling. */
  firstSelectRef?: React.Ref<HTMLSelectElement>;
  disabled?: boolean;
}

const OLDEST_AGE = 120;

/** YYYY-MM-DD for a real calendar date, or '' when the parts are missing or impossible (31 April). */
export function isoDateOf(day: string, month: string, year: string): string {
  if (!day || !month || !year) return '';
  const [d, m, y] = [Number(day), Number(month), Number(year)];
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return '';
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export type DateOfBirthProblem = 'missing' | 'invalid' | null;

/** What is wrong with the chosen parts, for the form's own check before sending. */
export function dateOfBirthProblem(day: string, month: string, year: string): DateOfBirthProblem {
  if (!day || !month || !year) return 'missing';
  return isoDateOf(day, month, year) ? null : 'invalid';
}

const selectClass =
  'h-11 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';

export default function DateOfBirthField({ id, onChange, error, firstSelectRef, disabled }: DateOfBirthFieldProps) {
  const { t, i18n } = useTranslation();
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');

  const months = useMemo(() => {
    let format: Intl.DateTimeFormat;
    try { format = new Intl.DateTimeFormat(i18n.language || 'en', { month: 'long', timeZone: 'UTC' }); }
    catch { format = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }); }
    return Array.from({ length: 12 }, (_, i) => format.format(new Date(Date.UTC(2000, i, 1))));
  }, [i18n.language]);
  const years = useMemo(() => {
    const now = new Date().getUTCFullYear();
    return Array.from({ length: OLDEST_AGE + 1 }, (_, i) => String(now - i));
  }, []);

  const update = (next: { day?: string; month?: string; year?: string }) => {
    const d = next.day ?? day; const m = next.month ?? month; const y = next.year ?? year;
    if (next.day !== undefined) setDay(d);
    if (next.month !== undefined) setMonth(m);
    if (next.year !== undefined) setYear(y);
    onChange(isoDateOf(d, m, y), dateOfBirthProblem(d, m, y));
  };

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = error ? `${hintId} ${errorId}` : hintId;

  return (
    <fieldset aria-describedby={describedBy} data-page-guide={`${id}-field`}>
      <legend className="text-sm font-medium">{t('age.dobLabel', 'Date of birth')}</legend>
      <p id={hintId} className="mt-0.5 text-xs text-muted-foreground">
        {t('age.dobHint', 'Gregorian calendar (GC). We keep only the year.')}
      </p>
      <div className="mt-1.5 grid grid-cols-[1fr_1.6fr_1.2fr] gap-2">
        <div>
          <label htmlFor={`${id}-day`} className="block text-xs text-muted-foreground">{t('age.day', 'Day')}</label>
          <select
            ref={firstSelectRef}
            id={`${id}-day`}
            className={selectClass}
            value={day}
            autoComplete="bday-day"
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            onChange={(e) => update({ day: e.target.value })}
          >
            <option value="">{t('age.dayPlaceholder', 'Day')}</option>
            {Array.from({ length: 31 }, (_, i) => String(i + 1)).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-month`} className="block text-xs text-muted-foreground">{t('age.month', 'Month')}</label>
          <select
            id={`${id}-month`}
            className={selectClass}
            value={month}
            autoComplete="bday-month"
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            onChange={(e) => update({ month: e.target.value })}
          >
            <option value="">{t('age.monthPlaceholder', 'Month')}</option>
            {months.map((name, i) => <option key={name} value={String(i + 1)}>{name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-year`} className="block text-xs text-muted-foreground">{t('age.year', 'Year')}</label>
          <select
            id={`${id}-year`}
            className={selectClass}
            value={year}
            autoComplete="bday-year"
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            onChange={(e) => update({ year: e.target.value })}
          >
            <option value="">{t('age.yearPlaceholder', 'Year')}</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>
      {error && <p id={errorId} role="alert" className="mt-1.5 text-sm text-destructive">{error}</p>}
    </fieldset>
  );
}
