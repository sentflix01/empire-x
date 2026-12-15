/**
 * FarmLines — the amount and unit, pick-up or delivery day, repeat, animals,
 * field, export quote or lot request stored with an order (Agriculture &
 * Farming audit F-002 to F-011), for the owner's Orders and the customer's
 * order page. Nothing when empty.
 */
import React from 'react';
import { farmLines } from '@/lib/agriculture';

export default function FarmLines({ details, className = 'text-xs text-muted-foreground' }: { details?: unknown; className?: string }) {
  const lines = details && typeof details === 'object' ? farmLines(details as Record<string, unknown>) : [];
  if (!lines.length) return null;
  return (
    <ul className={`space-y-0.5 ${className}`} data-testid="farm-details">
      {lines.map((l) => <li key={l}>{l}</li>)}
    </ul>
  );
}
