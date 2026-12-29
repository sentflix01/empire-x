'use client';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

/** The Business tab of Edit Profile for someone without a business: how to start one. */
export default function StartBusinessCard() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="start-business-card" className="rounded-2xl border border-border/50 bg-card p-4">
      <h2 id="start-business-card" className="font-semibold">{t('myBusiness.startTitle')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t('myBusiness.startBody')}</p>
      <Button asChild size="sm" className="mt-4 rounded-full">
        <Link href="/business/create"><Plus className="mr-1 h-3 w-3" aria-hidden="true" />{t('myBusiness.start')}</Link>
      </Button>
    </section>
  );
}
