'use client';
/**
 * Website texts (/business/website?business=<id>): change the words, prices and
 * photos of one business's published website without opening the Studio.
 * Opened from My business. It used to be inside Edit Profile (DECISIONS 2026-12-29).
 */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ErrorBoundary from '@/components/ErrorBoundary';
import WebsiteSectionsPanel from '@/components/profile/WebsiteSectionsPanel';

function BusinessWebsite() {
  const { t } = useTranslation();
  const business = useSearchParams().get('business') ?? '';
  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-8">
      <Link href={business ? `/business?business=${encodeURIComponent(business)}` : '/business'}
        className="inline-flex min-h-6 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t('myBusiness.title')}
      </Link>
      <h1 data-page-guide="website-header" className="font-display text-2xl font-bold">{t('myBusiness.websiteTexts')}</h1>
      <div className="rounded-2xl border border-border/50 bg-card p-4">
        <WebsiteSectionsPanel businessId={business || undefined} />
      </div>
    </div>
  );
}

export default function BusinessWebsitePage() {
  return <ErrorBoundary><BusinessWebsite /></ErrorBoundary>;
}
