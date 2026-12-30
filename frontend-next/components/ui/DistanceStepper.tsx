'use client'
/**
 * DistanceStepper — the compact form of DistanceRange, for a toolbar where a
 * whole card is too much: −, the distance, +. Tapping the distance opens a
 * small popup with the slider and "Anywhere". Used inside the Business feed's
 * "Near you" button, so it takes its colours from the parent.
 *
 * "Anywhere" sits past 100 km: + at 100 km goes there, and − leaves it for
 * `defaultKm`, so the buttons are never locked behind the checkbox.
 */
import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DISTANCE_MAX_KM, DISTANCE_MIN_KM, nextDistance, previousDistance, useSettledDistance } from '@/components/ui/DistanceRange';

interface Props {
  /** Kilometres, or null for "Anywhere". */
  value: number | null;
  onChange: (km: number | null) => void;
  /** Distance used when the viewer leaves "Anywhere". */
  defaultKm?: number;
  id?: string;
  /** Milliseconds to wait after the last change before reporting it. */
  settleMs?: number;
}

const FOCUS = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current';
const STEP = `flex h-9 w-8 shrink-0 items-center justify-center rounded-full hover:bg-white/15 aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-transparent ${FOCUS}`;

export default function DistanceStepper({ value, onChange, defaultKm = 10, id = 'distance-stepper', settleMs = 400 }: Props) {
  const { t } = useTranslation();
  const [km, choose] = useSettledDistance(value, onChange, settleMs);

  const anywhere = km === null;
  const atMin = km === DISTANCE_MIN_KM;
  const short = anywhere ? t('distance.anywhere', 'Anywhere') : `${km} km`;
  const label = anywhere ? short : `${t('distance.within', 'Within')} ${short}`;
  const howFar = t('distance.howFar', 'How far to look');

  // aria-disabled, not disabled: a button that switches off under the keyboard
  // user's finger would drop their focus to the top of the page.
  const closer = () => { if (!atMin) choose(anywhere ? defaultKm : previousDistance(km)); };
  const farther = () => { if (!anywhere) choose(km >= DISTANCE_MAX_KM ? null : nextDistance(km)); };

  return (
    <div className="inline-flex items-center" role="group" aria-label={howFar} data-testid="distance-stepper">
      <button type="button" onClick={closer} aria-disabled={atMin} aria-label={t('distance.closer', 'Closer')} className={STEP}>
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" aria-label={`${howFar}: ${label}`} className={`h-9 min-w-12 whitespace-nowrap rounded-full px-0.5 text-sm font-semibold tabular-nums hover:bg-white/15 ${FOCUS}`}>
            {short}
          </button>
        </PopoverTrigger>
        <PopoverContent data-hides-launchers="" align="start" sideOffset={8} collisionPadding={12} aria-label={howFar} className="w-72 rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <label htmlFor={id} className="text-muted-foreground">{howFar}</label>
            <span aria-hidden="true">{label}</span>
          </div>
          <input
            id={id} type="range" min={DISTANCE_MIN_KM} max={DISTANCE_MAX_KM} step={1} value={km ?? defaultKm}
            onChange={(e) => choose(Number(e.target.value))}
            aria-valuetext={label}
            className={`my-3 h-2 w-full cursor-pointer accent-primary ${anywhere ? 'opacity-50' : ''}`}
          />
          <label className="flex min-h-6 items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={anywhere} onChange={(e) => choose(e.target.checked ? null : defaultKm, true)} className="h-4 w-4 accent-primary" />
            {t('distance.anywhereToggle', 'Anywhere (no distance limit)')}
          </label>
        </PopoverContent>
      </Popover>
      <button type="button" onClick={farther} aria-disabled={anywhere} aria-label={t('distance.farther', 'Farther')} className={STEP}>
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
      <span className="sr-only" aria-live="polite" data-testid="distance-label">{label}</span>
    </div>
  );
}
