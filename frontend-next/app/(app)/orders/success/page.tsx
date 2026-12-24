'use client';
/**
 * Return page after an online payment (Stripe session_id or Chapa tx_ref).
 *
 * Audit NB-320: it said "Payment Confirmed!" whatever happened (even with no
 * reference at all) and showed USD when an order had no currency. It now reads
 * the order status from the API and says paid only when the order is paid;
 * otherwise it says the payment is still being confirmed, was not found, or
 * that there is no payment to show. Platform checkout is retired (DECISIONS
 * 2026-10-16 §1), so this page serves payments started before then.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import '@/lib/english/orderSuccess';
import client from '@/lib/api/client';
import { CheckCircle, Clock, HelpCircle, Package, Loader2, ArrowRight, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { paymentStateFor, type PaymentState } from '@/lib/paymentState';

interface OrderSummary {
  id: string;
  product_title: string;
  total_price: number;
  currency: string | null;
  quantity: number;
  status: string;
}

function money(amount: number, currency: string | null | undefined): string {
  const n = Number(amount).toLocaleString(undefined, { maximumFractionDigits: 2 });
  return currency ? `${n} ${currency}` : n;
}

export default function OrderSuccessPage() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const txRef = searchParams.get('tx_ref');

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [state, setState] = useState<PaymentState>(sessionId || txRef ? 'loading' : 'no_reference');

  const load = useCallback(async () => {
    if (!sessionId && !txRef) { setState('no_reference'); return; }
    setState('loading');
    try {
      if (sessionId) {
        const r = await client.get(`/api/orders/session/${encodeURIComponent(sessionId)}`);
        const data: OrderSummary[] = Array.isArray(r.data) ? r.data : r.data ? [r.data] : [];
        setOrders(data);
        setState(paymentStateFor(data.map((o) => o.status)));
      } else if (txRef) {
        const r = await client.get(`/api/orders/chapa/status/${encodeURIComponent(txRef)}`);
        setState(paymentStateFor([(r.data as { status?: string | null })?.status]));
      }
    } catch {
      setState('error');
    }
  }, [sessionId, txRef]);

  useEffect(() => { void load(); }, [load]);

  const total = orders.reduce((s, o) => s + Number(o.total_price), 0);
  const heading = {
    loading: t('orderSuccess.checking'),
    paid: t('orderSuccess.paidTitle'),
    pending: t('orderSuccess.pendingTitle'),
    not_paid: t('orderSuccess.notPaidTitle'),
    not_found: t('orderSuccess.notFoundTitle'),
    no_reference: t('orderSuccess.noReferenceTitle'),
    error: t('orderSuccess.errorTitle'),
  }[state];
  const body = {
    loading: '',
    paid: t('orderSuccess.paidBody'),
    pending: t('orderSuccess.pendingBody'),
    not_paid: t('orderSuccess.notPaidBody'),
    not_found: t('orderSuccess.notFoundBody'),
    no_reference: t('orderSuccess.noReferenceBody'),
    error: t('orderSuccess.errorBody'),
  }[state];
  const Icon = state === 'paid' ? CheckCircle : state === 'pending' || state === 'loading' ? Clock : HelpCircle;

  return (
    <div className="max-w-lg mx-auto px-4 py-12 text-center">
      <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 ${state === 'paid' ? 'bg-success-subtle' : 'bg-secondary'}`}>
        {state === 'loading'
          ? <Loader2 className="w-10 h-10 animate-spin text-primary" aria-hidden="true" />
          : <Icon className={`w-10 h-10 ${state === 'paid' ? 'text-success' : 'text-muted-foreground'}`} aria-hidden="true" />}
      </div>

      <div role="status" aria-live="polite">
        <h1 className="font-display text-3xl font-bold mb-2">{heading}</h1>
        {body && <p className="text-muted-foreground mb-8">{body}</p>}
      </div>

      {(state === 'pending' || state === 'error') && (
        <Button variant="outline" className="mb-8 rounded-full" onClick={() => { void load(); }}>
          {t('orderSuccess.checkAgain')}
        </Button>
      )}

      {orders.length > 0 && state !== 'loading' && (
        <div className="bg-card rounded-2xl border border-border/50 p-5 mb-8 text-left space-y-3">
          <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">{t('orderSuccess.summary')}</h2>
          {orders.map(order => (
            <div key={order.id} className="flex items-start justify-between gap-3 py-2 border-b border-border/30 last:border-0">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary-subtle flex items-center justify-center shrink-0">
                  <Package className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-medium">{order.product_title}</p>
                  <p className="text-xs text-muted-foreground">{t('orderSuccess.quantity', { count: order.quantity })}</p>
                </div>
              </div>
              <p className="text-sm font-bold text-primary shrink-0">{money(order.total_price, order.currency)}</p>
            </div>
          ))}
          {orders.length > 1 && (
            <div className="flex justify-between pt-1 font-bold text-base">
              <span>{t('orderSuccess.total')}</span>
              <span className="text-primary">{money(total, orders[0]?.currency)}</span>
            </div>
          )}
        </div>
      )}

      {state === 'paid' && (
        <div className="bg-secondary/40 rounded-2xl p-5 mb-8 text-left">
          <h2 className="font-semibold text-sm mb-3">{t('orderSuccess.nextTitle')}</h2>
          <ol className="space-y-2 text-sm text-muted-foreground list-decimal pl-5">
            <li>{t('orderSuccess.next1')}</li>
            <li>{t('orderSuccess.next2')}</li>
            <li>{t('orderSuccess.next3')}</li>
          </ol>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <Button asChild className="flex-1 h-11 rounded-full bg-primary hover:bg-primary-hover font-semibold">
          <Link href="/orders">
            <Package className="w-4 h-4 mr-2" aria-hidden="true" />
            {t('orderSuccess.viewOrders')} <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild variant="outline" className="flex-1 h-11 rounded-full">
          <Link href="/marketplace">
            <ShoppingBag className="w-4 h-4 mr-2" aria-hidden="true" />
            {t('orderSuccess.continueShopping')}
          </Link>
        </Button>
      </div>
    </div>
  );
}
