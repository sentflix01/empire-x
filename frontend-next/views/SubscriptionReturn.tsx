'use client';
/**
 * /business/subscription/return — where Chapa sends the owner after paying.
 * Polls the payment, which the backend re-verifies with Chapa, so the plan
 * activates even when Chapa's webhook is late ("Checking your payment").
 */
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import ErrorBoundary from '@/components/ErrorBoundary';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { formatBirr, formatDate, getPaymentStatus, getTestMode, type PaymentStatusResult } from '@/lib/etbBilling';
import TestModeHelper from '@/components/business/TestModeHelper';

const POLL_MS = 2500;
/** After this long without confirmation, stop polling and explain what happens next. */
const GIVE_UP_MS = 2 * 60 * 1000;

function SubscriptionReturn() {
  const { t } = useTranslation();
  const params = useSearchParams();
  const txRef = params.get('tx_ref') ?? '';
  const [result, setResult] = useState<PaymentStatusResult | null>(null);
  const [error, setError] = useState('');
  const [timedOut, setTimedOut] = useState(false);
  const started = useRef(Date.now());
  const [testMode, setTestMode] = useState(false);
  const [checkNow, setCheckNow] = useState(0);
  useEffect(() => { void getTestMode().then((m) => setTestMode(m.ETB)); }, []);

  useEffect(() => {
    if (!txRef) { setError(t('payReturn.noRef')); return; }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      try {
        const res = await getPaymentStatus(txRef);
        if (cancelled) return;
        setResult(res);
        setError('');
        if (res.status === 'pending') {
          if (Date.now() - started.current > GIVE_UP_MS) { setTimedOut(true); return; }
          timer = setTimeout(check, POLL_MS);
        }
      } catch (err) {
        if (cancelled) return;
        setError(apiErrorMessage(err, t('payReturn.checkFailed')));
        if (Date.now() - started.current <= GIVE_UP_MS) timer = setTimeout(check, POLL_MS * 2);
      }
    };
    void check();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [txRef, checkNow, t]);

  // "Check again" restarts polling; "Continue payment" reopens Chapa's page.
  const checkAgain = () => { started.current = Date.now(); setTimedOut(false); setCheckNow((n) => n + 1); };
  const unfinished = result?.status === 'pending' && result.checkout_url ? (
    <div className="space-y-3 text-left">
      <p className="text-sm text-muted-foreground">{t('payReturn.unfinished')}</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <a href={result.checkout_url} className="inline-flex justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{t('billingHistory.continuePayment')}</a>
        <button type="button" onClick={checkAgain} className="inline-flex justify-center rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary">{t('payReturn.checkAgain')}</button>
      </div>
      {testMode && <TestModeHelper provider="chapa" />}
    </div>
  ) : null;

  const businessId = result?.business_id ?? params.get('businessId') ?? '';
  const planHref = `/business/subscription${businessId ? `?businessId=${encodeURIComponent(businessId)}` : ''}`;

  return (
    <div className="mx-auto max-w-md space-y-5 py-8">
      {result?.status === 'paid' ? (
        <div className="space-y-4 rounded-2xl border border-success/30 bg-card p-6 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-success" aria-hidden="true" />
          <h1 data-page-guide="pay-return-status" className="font-display text-2xl font-bold text-foreground">{t('payReturn.received')}</h1>
          <p className="text-sm text-muted-foreground">
            <Trans i18nKey="payReturn.activeUntil" values={{ plan: t(`billing.tier.${result.tier}`), date: formatDate(result.period_end) }} components={{ b: <strong className="text-foreground" /> }} />
          </p>
          <dl className="grid grid-cols-2 gap-y-1 rounded-xl bg-secondary/50 p-3 text-left text-sm">
            <dt className="text-muted-foreground">{t('payReturn.amount')}</dt><dd className="text-right font-semibold text-foreground">{formatBirr(result.amount)}</dd>
            <dt className="text-muted-foreground">{t('billingHistory.receipt')}</dt><dd className="text-right text-foreground">{result.receipt_number}</dd>
          </dl>
          {result.draft_id && result.draft_status === 'published' && (
            <p className="text-sm text-foreground">{t('payReturn.published')}</p>
          )}
          {result.draft_id && result.draft_status === 'draft' && (
            <p className="text-sm text-foreground" data-testid="draft-not-published">
              Your website is saved but not published yet. Open it in Studio, replace any sample photos and confirm the
              &quot;Before you publish&quot; topics, then publish.
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            {result.draft_id && result.draft_status === 'published' && (
              <Link href={`/showrooms/${result.draft_id}`} className="inline-flex justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{t('payReturn.viewWebsite')}</Link>
            )}
            {result.draft_id && result.draft_status === 'draft' && (
              <Link href={`/showroom/create?edit=${result.draft_id}`} className="inline-flex justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">Finish in Studio</Link>
            )}
            <Link data-page-guide="pay-return-receipt" href={`/business/subscription/receipt/${result.payment_id}`} className="inline-flex justify-center rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary">{t('orders.viewReceipt')}</Link>
            <Link data-page-guide="pay-return-plan" href={planHref} className="inline-flex justify-center rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary">{t('receipt.backToPlan')}</Link>
          </div>
        </div>
      ) : result && (result.status === 'failed' || result.status === 'expired') ? (
        <div className="space-y-4 rounded-2xl border border-destructive/30 bg-card p-6 text-center">
          <XCircle className="mx-auto h-12 w-12 text-destructive" aria-hidden="true" />
          <h1 data-page-guide="pay-return-status" className="font-display text-2xl font-bold text-foreground">{t('payReturn.failedTitle')}</h1>
          <p className="text-sm text-muted-foreground">{result.draft_id ? t('payReturn.failedTextDraft') : t('payReturn.failedText')}</p>
          <Link data-page-guide="pay-return-plan" href={planHref} className="inline-flex justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{t('orders.tryAgain')}</Link>
        </div>
      ) : timedOut ? (
        <div className="space-y-4 rounded-2xl border border-border bg-card p-6 text-center">
          <Clock className="mx-auto h-12 w-12 text-primary" aria-hidden="true" />
          <h1 data-page-guide="pay-return-status" className="font-display text-2xl font-bold text-foreground">{t('payReturn.waitingTitle')}</h1>
          <p className="text-sm text-muted-foreground">
            {t('payReturn.waitingText')}
          </p>
          {unfinished}
          <Link data-page-guide="pay-return-plan" href={planHref} className="inline-flex justify-center rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary">{t('receipt.backToPlan')}</Link>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-border bg-card p-6 text-center" role="status" aria-live="polite">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" aria-hidden="true" />
          <h1 data-page-guide="pay-return-status" className="font-display text-xl font-bold text-foreground">{t('payReturn.checkingTitle')}</h1>
          <p className="text-sm text-muted-foreground">{t('payReturn.checkingText')}</p>
          {error && <p className="text-xs text-muted-foreground">{error}</p>}
          {unfinished}
        </div>
      )}
    </div>
  );
}

export default function SubscriptionReturnPage() {
  return <ErrorBoundary><SubscriptionReturn /></ErrorBoundary>;
}
