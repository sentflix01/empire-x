'use client';
/**
 * "To send, add your name, a phone number." under a form's send button while
 * it is disabled. The 300-type build run (11 Dec 2026) found visitor forms
 * whose button stayed grey with no reason given (a solar quote needed a
 * ticked load, a school application the consent box).
 */
import React from 'react';
import { useTranslation } from 'react-i18next';

/** The labels whose check failed, in order: `missing([[!name, 'your name'], …])`. */
export function missing(checks: ReadonlyArray<readonly [boolean, string]>): string[] {
  return checks.filter(([gap]) => gap).map(([, label]) => label);
}

export default function MissingHint({ items, className = '' }: { items: string[]; className?: string }) {
  const { t } = useTranslation();
  // Always rendered, so screen readers hear the change (an aria-live region must exist before it changes).
  return (
    <p aria-live="polite" data-testid="form-missing" className={`text-xs text-muted-foreground empty:hidden ${className}`}>
      {items.length ? t('site.missing.prefix', { items: items.join(t('site.missing.separator')) }) : ''}
    </p>
  );
}
