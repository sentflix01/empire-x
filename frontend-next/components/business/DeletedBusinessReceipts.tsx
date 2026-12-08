'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { describePayment, formatBirr, formatDate, getDeletedBusinessReceipts, type SubscriptionPayment } from '@/lib/etbBilling';

type Row = SubscriptionPayment & { business_name: string | null };

/**
 * Paid plan receipts of businesses the owner has deleted. Those receipts are
 * kept (decision 2026-12-07) but no longer belong to any business's billing
 * history, so they are listed here. Renders nothing when there are none.
 */
export default function DeletedBusinessReceipts() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    let cancelled = false;
    getDeletedBusinessReceipts()
      .then((r) => { if (!cancelled) setRows(r); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  if (!rows.length) return null;
  return (
    <section aria-labelledby="deleted-receipts-title" className="space-y-3 rounded-2xl border border-border/50 bg-card p-5">
      <div>
        <h2 id="deleted-receipts-title" className="text-sm font-semibold text-foreground">{t('billingHistory.deletedTitle')}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{t('billingHistory.deletedHint')}</p>
      </div>
      <ul className="divide-y divide-border/60">
        {rows.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
            <div className="min-w-0">
              <p className="font-medium text-foreground">{p.business_name ?? t('billingHistory.deletedBusiness')}</p>
              <p className="text-xs text-muted-foreground">{describePayment(p)} · {formatDate(p.paid_at ?? p.created_at)}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">{formatBirr(p.amount)}</span>
              <Link href={`/business/subscription/receipt/${p.id}`} className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-secondary">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" /> {t('billingHistory.receipt')}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
