'use client';
/**
 * TileBoxes — "How many boxes?" on a tile or flooring card (Construction &
 * Trade audit F-010; builder A). The visitor types the floor area in m²; the
 * card shows the boxes needed with 10 % for cuts and breakage, rounded up.
 */
import React, { useId, useState } from 'react';
import { boxesFor } from '@/lib/construction';

export default function TileBoxes({ m2PerBox, name }: { m2PerBox: number; name: string }) {
  const id = useId();
  const [m2, setM2] = useState('');
  const boxes = boxesFor(Number(m2), m2PerBox);
  return (
    <div className="mt-2 space-y-1" data-testid="tile-boxes">
      <p className="text-xs text-muted-foreground">{m2PerBox.toLocaleString('en-US')} m² per box</p>
      <label htmlFor={id} className="block text-xs font-medium">Your floor area in m²</label>
      <input id={id} type="number" inputMode="decimal" min={0} value={m2} onChange={(e) => setM2(e.target.value)}
        aria-describedby={`${id}-result`} placeholder="For example: 24" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" />
      <p id={`${id}-result`} aria-live="polite" className="text-xs">
        {boxes > 0 ? <><strong>{boxes} box{boxes === 1 ? '' : 'es'}</strong> of {name || 'this tile'}, with 10% extra for cuts.</> : 'Type the area to see how many boxes you need.'}
      </p>
    </div>
  );
}
