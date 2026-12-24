'use client';
/** One line that says which plan a tool comes with, with a link to the plans. */
import React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import '@/lib/english/billing';

export default function PlanNote({ text, tier, businessId, testId }: { text: string; tier: 'premium' | 'pro'; businessId?: string | null; testId?: string }) {
  const { t } = useTranslation();
  const query = new URLSearchParams({ ...(businessId ? { businessId } : {}), requiredTier: tier, reason: 'feature' });
  return (
    <p role="status" data-testid={testId} className="rounded-xl border border-primary/50 bg-primary/10 p-3 text-sm">
      {text} <Link href={`/business/subscription?${query.toString()}`} className="font-semibold text-foreground underline">{t('billing.seePlans')}</Link>
    </p>
  );
}
