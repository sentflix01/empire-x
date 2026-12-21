'use client';
/**
 * Grid size for Studio's template step (owner, 14 Dec 2026): each person
 * chooses how many template cards fit in a row: fewer, bigger cards to read
 * one, or more, smaller cards to compare many.
 *
 * Limits depend on the space the grid has, so cards never get unusably small:
 *   phone  (< 560 px):    1 to 3, starts at 1
 *   tablet (< 900 px):    2 to 5, starts at 2
 *   laptop (< 1300 px):   2 to 6, starts at 3
 *   wide   (>= 1300 px):  3 to 8, starts at 4
 * The choice is remembered per size band on this device (browser storage,
 * a convenience only: without storage the starting size is used).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/showroomWizard';
import { LayoutGrid, Minus, Plus } from 'lucide-react';

export type GridBand = 'phone' | 'tablet' | 'laptop' | 'wide';

export const GRID_LIMITS: Record<GridBand, { min: number; max: number; start: number }> = {
  phone: { min: 1, max: 3, start: 1 },
  tablet: { min: 2, max: 5, start: 2 },
  laptop: { min: 2, max: 6, start: 3 },
  wide: { min: 3, max: 8, start: 4 },
};

export const GRID_STORAGE_KEY = 'nb.studio.templateColumns';

export function gridBand(width: number): GridBand {
  if (width < 560) return 'phone';
  if (width < 900) return 'tablet';
  if (width < 1300) return 'laptop';
  return 'wide';
}

const clamp = (band: GridBand, n: number) => Math.min(GRID_LIMITS[band].max, Math.max(GRID_LIMITS[band].min, Math.round(n)));

function readSaved(): Partial<Record<GridBand, number>> {
  try {
    const raw = window.localStorage.getItem(GRID_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch { return {}; }
}

function save(all: Partial<Record<GridBand, number>>) {
  try { window.localStorage.setItem(GRID_STORAGE_KEY, JSON.stringify(all)); } catch { /* storage blocked: not remembered */ }
}

/**
 * The columns for the grid in `ref`, the limits for its width, and setters.
 * Before the grid is measured (and without ResizeObserver) the window width is used.
 */
export function useTemplateGridColumns(ref: React.RefObject<HTMLElement | null>) {
  const [band, setBand] = useState<GridBand>('laptop');
  const [chosen, setChosen] = useState<Partial<Record<GridBand, number>>>({});

  useEffect(() => { setChosen(readSaved()); }, []);

  useEffect(() => {
    const el = ref.current;
    const measure = () => {
      const w = el?.getBoundingClientRect().width || (typeof window !== 'undefined' ? window.innerWidth : 1024);
      setBand(gridBand(w));
    };
    measure();
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  const limits = GRID_LIMITS[band];
  const columns = clamp(band, chosen[band] ?? limits.start);
  const setColumns = useCallback((n: number) => {
    setChosen((prev) => {
      const next = { ...prev, [band]: clamp(band, n) };
      save(next);
      return next;
    });
  }, [band]);

  return { columns, limits, band, setColumns };
}

export function GridSizeControl({ columns, min, max, onChange }: { columns: number; min: number; max: number; onChange: (n: number) => void }) {
  const { t } = useTranslation();
  const btn = 'flex h-7 w-7 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div role="group" aria-label={t('showroomWizard.gridSize', 'Templates per row')} className="flex items-center gap-1 rounded-full border border-border/60 bg-white px-1 py-0.5 dark:bg-card">
      <LayoutGrid className="ml-1 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
      <button type="button" className={btn} disabled={columns <= min} onClick={() => onChange(columns - 1)}
        aria-label={t('showroomWizard.fewerPerRow', 'Show fewer, bigger templates per row')}>
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span aria-live="polite" className="min-w-[4.5rem] text-center text-xs font-semibold tabular-nums">
        {t('showroomWizard.perRow', { count: columns, defaultValue: '{{count}} per row' })}
      </span>
      <button type="button" className={btn} disabled={columns >= max} onClick={() => onChange(columns + 1)}
        aria-label={t('showroomWizard.morePerRow', 'Show more, smaller templates per row')}>
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
