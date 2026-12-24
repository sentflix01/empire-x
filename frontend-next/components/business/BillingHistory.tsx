'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/paymentAccounts';
import { describePayment, formatBirr, formatDate, getPayments, type PaymentStatus, type SubscriptionPayment } from '@/lib/etbBilling';

// Labels are translation keys under billingHistory.status.*
const STATUS: Record<PaymentStatus, { cls: string }> = {
  paid: { cls: 'bg-success-subtle text-success-subtle-foreground' },
  pending: { cls: 'bg-warning-subtle text-warning-subtle-foreground' },
  failed: { cls: 'bg-destructive-subtle text-destructive' },
  expired: { cls: 'bg-secondary text-muted-foreground' },
};

/** The business's ETB plan payments, newest first, with receipts for paid ones. */
export default function BillingHistory({ businessId, refreshKey = 0 }: { businessId: string; refreshKey?: number }) {
  const { t } = useTranslation();
  const [payments, setPayments] = useState<SubscriptionPayment[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPayments(null);
    setFailed(false);
    getPayments(businessId)
      .then((rows) => { if (!cancelled) setPayments(rows); })
      .catch(() => { if (!cancelled) { setFailed(true); setPayments([]); } });
    return () => { cancelled = true; };
  }, [businessId, refreshKey]);

  return (
    <section aria-labelledby="billing-history-title" className="space-y-3 rounded-2xl border border-border/50 bg-card p-5">
      <h2 id="billing-history-title" className="text-sm font-semibold text-foreground">{t('billingHistory.title')}</h2>
      {payments === null ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {t('paymentAccounts.loading')}</p>
      ) : failed ? (
        <p className="text-sm text-muted-foreground">{t('billingHistory.loadFailed')}</p>
      ) : payments.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('billingHistory.empty')}</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-foreground">{describePayment(p)}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(p.paid_at ?? p.created_at)}
                  {p.status === 'paid' && p.period_end ? ` · ${t('billingHistory.activeUntil', { date: formatDate(p.period_end) })}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-foreground">{formatBirr(p.amount)}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[p.status]?.cls ?? ''}`}>{STATUS[p.status] ? t(`billingHistory.status.${p.status}`) : p.status}</span>
                {p.status === 'pending' && p.checkout_url && (
                  <a href={p.checkout_url} className="inline-flex items-center rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary-hover">
                    {t('billingHistory.continuePayment')}
                  </a>
                )}
                {p.status === 'paid' && (
                  <Link href={`/business/subscription/receipt/${p.id}`} className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-secondary">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" /> {t('billingHistory.receipt')}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
