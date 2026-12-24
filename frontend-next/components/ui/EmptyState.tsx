/**
 * EmptyState — there is nothing to show yet, and nothing went wrong (audit
 * NB-341). Say what will appear here and, where possible, give the next step
 * as `children` (a link or button). A failed load is an ErrorState, never this.
 */
import React from 'react';

export interface EmptyStateProps {
  /** A lucide icon; decorative. */
  icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  title: React.ReactNode;
  message?: React.ReactNode;
  /** On a card, for pages where the list is the whole page. */
  card?: boolean;
  /** The next step. */
  children?: React.ReactNode;
  className?: string;
}

export default function EmptyState({ icon: Icon, title, message, card = false, children, className = '', ...rest }: EmptyStateProps & Omit<React.HTMLAttributes<HTMLDivElement>, 'title'>) {
  return (
    <div {...rest} className={`px-6 py-16 text-center ${card ? 'rounded-2xl border border-border/50 bg-card' : ''} ${className}`}>
      {Icon && <Icon className="mx-auto mb-3 h-12 w-12 text-muted-foreground/30" aria-hidden="true" />}
      <h2 className="font-display text-lg font-bold">{title}</h2>
      {message && <p className="mt-1 text-sm text-muted-foreground">{message}</p>}
      {children && <div className="mt-4 flex flex-col items-center gap-3">{children}</div>}
    </div>
  );
}
