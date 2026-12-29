'use client';
import Link from 'next/link';
import { Plus, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { Business } from '@/lib/api/entities';

/**
 * The Business tab of Edit Profile for someone with business records: a link
 * to each business's own form. The form that used to be here saved to an older
 * copy on the profile, so changes did not reach the business (audit PB-1).
 */
export default function BusinessEditLinks({ businesses }: { businesses: Business[] }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="business-edit-links" className="rounded-2xl border border-border/50 bg-card p-4">
      <h2 id="business-edit-links" className="font-semibold">{t('myBusiness.details')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {businesses.length ? t('editProfile.businessEachHasForm') : t('myBusiness.startBody')}
      </p>
      <ul className="mt-3 space-y-2">
        {businesses.map((b) => (
          <li key={b.id} className="flex items-center gap-3 rounded-xl border border-border/50 px-3 py-2">
            <Store className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{b.business_name}</span>
            <Button asChild size="sm" variant="outline" className="rounded-full">
              <Link href={`/business/edit?id=${encodeURIComponent(b.id)}`} aria-label={`${t('common.edit')}: ${b.business_name ?? ''}`}>{t('common.edit')}</Link>
            </Button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        {businesses.length > 0 && (
          <Button asChild size="sm" className="rounded-full"><Link href="/business">{t('myBusiness.title')}</Link></Button>
        )}
        <Button asChild size="sm" variant={businesses.length ? 'outline' : 'default'} className="rounded-full">
          <Link href="/business/create"><Plus className="mr-1 h-3 w-3" aria-hidden="true" />{businesses.length ? t('myBusiness.addAnother') : t('myBusiness.start')}</Link>
        </Button>
      </div>
    </section>
  );
}
