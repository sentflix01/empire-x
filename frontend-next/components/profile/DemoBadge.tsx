// @ts-check
import React from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/profile';

/**
 * DemoBadge — small badge that marks AI-generated demo/seed accounts.
 *
 * Usage:
 *   {profile.is_seed && <DemoBadge />}
 */
export function DemoBadge() {
  const { t } = useTranslation();
  return (
    <span
      aria-label={t('profile.demoAccountShort')}
      className="bg-primary-subtle text-primary-subtle-foreground text-xs font-semibold px-1.5 py-0.5 rounded"
    >
      {t('shell.demo')}
    </span>
  );
}
