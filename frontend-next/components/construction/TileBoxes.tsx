'use client';
/**
 * TileBoxes — "How many boxes?" on a tile or flooring card (Construction &
 * Trade audit F-010; builder A). The visitor types the floor area in m²; the
 * card shows the boxes needed with 10 % for cuts and breakage, rounded up.
 */
import React, { useId, useState } from 'react';
import { boxesFor } from '@/lib/construction';
import { useTranslation } from 'react-i18next';

export default function TileBoxes({ m2PerBox, name }: { m2PerBox: number; name: string }) {
  const { t } = useTranslation();
  const id = useId();
  const [m2, setM2] = useState('');
  const boxes = boxesFor(Number(m2), m2PerBox);
  return (
    <div className="mt-2 space-y-1" data-testid="tile-boxes">
      <p className="text-xs text-muted-foreground">{t('site.tiles.perBox', { size: m2PerBox.toLocaleString('en-US') })}</p>
      <label htmlFor={id} className="block text-xs font-medium">{t('site.tiles.area')}</label>
      <input id={id} type="number" inputMode="decimal" min={0} value={m2} onChange={(e) => setM2(e.target.value)}
        aria-describedby={`${id}-result`} placeholder={t('site.tiles.placeholder')} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" />
      <p id={`${id}-result`} aria-live="polite" className="text-xs">
        {boxes > 0 ? <><strong>{t('site.tiles.boxes', { count: boxes })}</strong> {t('site.tiles.ofName', { name: name || t('site.tiles.thisTile') })}</> : t('site.tiles.typeArea')}
      </p>
    </div>
  );
}
