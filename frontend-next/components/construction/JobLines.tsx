/**
 * JobLines — the visit, project, solar, guard, equipment-hire or property
 * enquiry details stored with an order (Construction & Trade audit F-002 to
 * F-009), for the owner's Orders and the customer's order page. Nothing when empty.
 */
import React from 'react';
import { jobLines, type JobDetails } from '@/lib/construction';
import { isFarmDetails } from '@/lib/agriculture';

export default function JobLines({ details, className = 'text-xs text-muted-foreground' }: { details?: unknown; className?: string }) {
  // Farm orders keep their details in the same column; FarmLines shows them.
  const lines = details && typeof details === 'object' && !isFarmDetails(details) ? jobLines(details as JobDetails) : [];
  if (!lines.length) return null;
  return (
    <ul className={`space-y-0.5 ${className}`} data-testid="job-details">
      {lines.map((l) => <li key={l}>{l}</li>)}
    </ul>
  );
}
