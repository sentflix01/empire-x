'use client';
import Link from 'next/link';
import { Plus, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

/** A business page for someone without a business: how to start one. */
export default function StartBusiness() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-xl pb-8 pt-6 text-center">
      <Store className="mx-auto mb-3 h-12 w-12 text-primary" aria-hidden="true" />
      <h1 data-page-guide="start-business-heading" className="font-display text-2xl font-bold">{t('myBusiness.startTitle')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('myBusiness.startBody')}</p>
      <ol data-page-guide="start-business-steps" className="mx-auto mt-5 max-w-sm list-inside list-decimal space-y-2 rounded-2xl border border-border/50 bg-card p-4 text-left text-sm">
        <li>{t('myBusiness.step1')}</li>
        <li>{t('myBusiness.step2')}</li>
        <li>{t('myBusiness.step3')}</li>
      </ol>
      <Button asChild className="mt-5 rounded-full"><Link data-page-guide="start-business-button" href="/business/create"><Plus className="mr-1 h-4 w-4" aria-hidden="true" />{t('myBusiness.start')}</Link></Button>
    </div>
  );
}
