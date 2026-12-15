/**
 * TransportLines — the trip, vehicle, parcel, move, rental choice or vehicle
 * enquiry stored with an order (Transport & Logistics audit F-002 to F-006),
 * for the owner's Orders and the customer's order page. Nothing when empty.
 */
import React from 'react';
import { transportLines, type TransportDetails } from '@/lib/transport';

export default function TransportLines({ details, className = 'text-xs text-muted-foreground' }: { details?: unknown; className?: string }) {
  const lines = details && typeof details === 'object' ? transportLines(details as TransportDetails) : [];
  if (!lines.length) return null;
  return (
    <ul className={`space-y-0.5 ${className}`} data-testid="transport-details">
      {lines.map((l) => <li key={l}>{l}</li>)}
    </ul>
  );
}
