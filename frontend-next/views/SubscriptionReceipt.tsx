'use client';
/** /business/subscription/receipt/[id] — a paid ETB plan payment's receipt, with PDF download. */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ErrorBoundary from '@/components/ErrorBoundary';
import BrandLogo from '@/components/brand/BrandLogo';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { describePayment, formatBirr, formatDate, getReceipt, type SubscriptionReceipt as Receipt } from '@/lib/etbBilling';
import { generateSubscriptionReceipt } from '@/lib/generateSubscriptionReceipt';

function SubscriptionReceipt() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!id) return;
    getReceipt(id).then(setReceipt).catch((err) => setError(apiErrorMessage(err, t('receipt.notFound'))));
  }, [id, t]);

  if (error) {
    return (
      <div className="mx-auto max-w-md space-y-3 py-10 text-center">
        <p data-page-guide="page-notice" className="text-sm text-muted-foreground">{error}</p>
        <Link data-page-guide="page-notice-action" href="/business/subscription" className="text-sm font-medium text-primary hover:underline">{t('receipt.backToPlan')}</Link>
      </div>
    );
  }
  if (!receipt) {
    return <div className="flex justify-center py-20"><Loader2 className="h-7 w-7 animate-spin text-primary" aria-label={t('receipt.loading')} /></div>;
  }

  const rows: Array<[string, string]> = [
    [t('receipt.business'), receipt.business_name],
    [t('receipt.plan'), describePayment(receipt)],
    [t('receipt.activeFrom'), formatDate(receipt.period_start)],
    [t('receipt.activeUntil'), formatDate(receipt.period_end)],
    [t('receipt.paidOn'), formatDate(receipt.paid_at)],
    [t('receipt.paidWith'), receipt.provider === 'chapa' ? t('receipt.chapa') : receipt.provider],
    [t('receipt.reference'), receipt.provider_ref],
  ];

  return (
    <div className="mx-auto max-w-lg space-y-4 py-4">
      <Link href={receipt.business_id ? `/business/subscription?businessId=${encodeURIComponent(receipt.business_id)}` : '/business/subscription'} className="inline-flex items-center gap-1.5 text-sm text-foreground/80 hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t('receipt.backToPlan')}
      </Link>
      <article className="overflow-hidden rounded-2xl border border-border bg-card">
        <header className="flex items-center justify-between gap-3 bg-primary px-5 py-4 text-primary-foreground">
          <div className="flex items-center gap-3">
            <BrandLogo size={36} className="h-9 w-9" />
            <div>
              <p className="font-display text-lg font-bold">Nodbusiness</p>
              <p className="text-xs opacity-90">{t('receipt.subtitle')}</p>
            </div>
          </div>
          <div data-page-guide="receipt-number" className="text-right">
            <p className="text-xs uppercase tracking-wide opacity-90">{t('billingHistory.receipt')}</p>
            <p className="font-mono text-sm font-semibold">{receipt.receipt_number}</p>
          </div>
        </header>
        <dl className="divide-y divide-border/60 px-5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-2.5 text-sm">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="break-all text-right text-foreground">{value}</dd>
            </div>
          ))}
          <div data-page-guide="receipt-total" className="flex justify-between gap-4 py-3">
            <dt className="font-semibold text-foreground">{t('receipt.total')}</dt>
            <dd className="text-lg font-bold text-foreground">{formatBirr(receipt.amount)}</dd>
          </div>
        </dl>
        <p className="px-5 pb-4 text-xs text-muted-foreground">{t('receipt.prepaidNote')}</p>
      </article>
      <button
        data-page-guide="receipt-download"
        type="button"
        onClick={async () => { setDownloading(true); try { await generateSubscriptionReceipt(receipt); } finally { setDownloading(false); } }}
        disabled={downloading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
      >
        {downloading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />} {t('receipt.download')}
      </button>
    </div>
  );
}

export default function SubscriptionReceiptPage() {
  return <ErrorBoundary><SubscriptionReceipt /></ErrorBoundary>;
}
