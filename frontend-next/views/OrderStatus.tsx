'use client';
/**
 * OrderStatus — the buyer's private order page (/order/<token>), reached from
 * the link emailed at checkout. No account needed. Shows the order, the
 * seller's payment accounts and pickup address, and lets the buyer report a
 * direct payment (reference and optional receipt). Only the seller confirms.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Clock, Loader2, MapPin, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Trans, useTranslation } from 'react-i18next';
import client, { apiFetch } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/AuthContext';
import RateBusinessPrompt from '@/components/orders/RateBusinessPrompt';
import { formatDay } from '@/lib/roomDates';
import { PaymentAccountList, type PaymentAccount } from '@/components/checkout/PurchaseModal';

interface OrderView {
  order: {
    id: string; product_title: string; quantity: number; total_price: string | number; currency: string; status: string;
    listed_price_text?: string | null;
    business_id?: string | null;
    check_in?: string | null; check_out?: string | null; nights?: number | null; guests?: number | null; rooms?: number | null;
    payment_reference: string | null; has_receipt: boolean; payment_expires_at: string | null; created_at: string;
  };
  business: { business_name?: string; business_contact_phone?: string | null; business_contact_email?: string | null; pickup_address?: string | null } | null;
  payment_accounts: PaymentAccount[];
  receipt_uploads: boolean;
}

// Labels are translation keys under orderStatus.status.*
const STATUS_TONE: Record<string, 'wait' | 'ok' | 'bad'> = {
  requested: 'wait', awaiting_payment: 'wait', payment_reported: 'wait',
  paid: 'ok', confirmed: 'ok', processing: 'ok', shipped: 'ok', delivered: 'ok', completed: 'ok',
  expired: 'bad', cancelled: 'bad',
};

export default function OrderStatus() {
  const { t } = useTranslation();
  const params = useParams();
  const token = String(Array.isArray(params?.token) ? params.token[0] : params?.token ?? '');
  const [view, setView] = useState<OrderView | null>(null);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const { user } = useAuth();

  const load = useCallback(async () => {
    try {
      const { data } = await client.get<OrderView>(`/api/direct-orders/link/${encodeURIComponent(token)}`);
      setView(data);
    } catch (err: any) {
      setError(err?.status === 404 ? t('orderStatus.invalidLink') : t('orderStatus.loadFailed'));
    }
  }, [token, t]);

  useEffect(() => { if (token) load(); }, [token, load]);

  const reportPayment = async () => {
    setSending(true);
    try {
      const form = new FormData();
      if (reference.trim()) form.append('payment_reference', reference.trim());
      if (receipt) form.append('receipt', receipt);
      const res = await apiFetch(`/api/direct-orders/link/${encodeURIComponent(token)}/report-payment`, { method: 'POST', body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(body.error ?? t('orderStatus.reportFailed')); return; }
      toast.success(t('orderStatus.reported'));
      setReceipt(null);
      await load();
    } finally {
      setSending(false);
    }
  };

  if (error) return <main id="main-content" className="mx-auto max-w-md p-6 text-center"><p>{error}</p><Link href="/landing" className="text-primary underline">{t('orderStatus.goHome')}</Link></main>;
  if (!view) return <main id="main-content" className="flex min-h-[50vh] items-center justify-center"><Loader2 className="w-6 h-6 animate-spin" /></main>;

  const { order, business } = view;
  const tone = STATUS_TONE[order.status];
  const status = { label: tone ? t(`orderStatus.status.${order.status}`) : order.status, tone: tone ?? 'wait' };
  const canReport = ['awaiting_payment', 'payment_reported'].includes(order.status);
  const isRequest = order.status === 'requested';
  const isStay = !!order.check_in;
  const Icon = status.tone === 'ok' ? CheckCircle2 : status.tone === 'bad' ? XCircle : Clock;

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-md space-y-4 p-4 outline-none">
      <h1 className="text-xl font-bold">{isStay ? t('orderStatus.titleBooking') : isRequest ? t('orderStatus.titleRequest') : t('orderStatus.titleOrder')}</h1>
      <section className="rounded-2xl border border-border/50 bg-card p-4 space-y-1">
        <p className="font-medium">{order.check_in ? order.product_title : `${order.quantity}× ${order.product_title}`}</p>
        {order.check_in && order.check_out && (
          <p className="text-sm" data-testid="order-stay">
            {formatDay(order.check_in)} → {formatDay(order.check_out)} · {t('orderStatus.nights', { count: order.nights ?? 0 })} · {t('orderStatus.rooms', { count: order.rooms ?? 0 })} · {t('orderStatus.guests', { count: order.guests ?? 0 })}
          </p>
        )}
        {isRequest && isStay ? (
          <p className="text-sm"><Trans i18nKey="orderStatus.totalHotel" values={{ amount: `${Number(order.total_price).toLocaleString()} ${order.currency}` }} components={{ b: <strong /> }} /></p>
        ) : isRequest ? (
          <p className="text-sm">{order.listed_price_text
            ? <Trans i18nKey="orderStatus.priceTbcListed" values={{ price: order.listed_price_text }} components={{ b: <strong /> }} />
            : <Trans i18nKey="orderStatus.priceTbc" components={{ b: <strong /> }} />}</p>
        ) : (
          <p className="text-sm"><Trans i18nKey="orderStatus.total" values={{ amount: `${Number(order.total_price).toLocaleString()} ${order.currency}` }} components={{ b: <strong /> }} /></p>
        )}
        <p className="text-sm text-muted-foreground">{t('orderStatus.from', { seller: business?.business_name ?? t('checkout.theSeller') })}</p>
        <p className={`mt-2 flex items-center gap-2 text-sm font-medium ${status.tone === 'ok' ? 'text-success' : status.tone === 'bad' ? 'text-destructive' : 'text-primary'}`}>
          <Icon className="w-4 h-4" /> {status.label}
        </p>
        {isRequest && (
          <p className="text-xs text-muted-foreground">
            {isStay
              ? (order.payment_expires_at ? t('orderStatus.stayHeldUntil', { date: new Date(order.payment_expires_at).toLocaleString() }) : t('orderStatus.stayHeld'))
              : (order.payment_expires_at ? t('orderStatus.requestWaitUntil', { date: new Date(order.payment_expires_at).toLocaleDateString() }) : t('orderStatus.requestWait'))}
          </p>
        )}
        {canReport && order.payment_expires_at && (
          <p className="text-xs text-muted-foreground">{t('orderStatus.expiresOn', { date: new Date(order.payment_expires_at).toLocaleDateString() })}</p>
        )}
      </section>

      {canReport && (
        <section className="rounded-2xl border border-border/50 bg-card p-4 space-y-3">
          <h2 className="font-semibold">{t('checkout.payDirectly')}</h2>
          <PaymentAccountList accounts={view.payment_accounts} />
          <p className="text-xs text-muted-foreground">{t('orderStatus.neverHolds')}</p>
          <div className="space-y-2 border-t border-border/40 pt-3">
            <Label htmlFor="payment-reference">{t('orderStatus.reference')}</Label>
            <Input id="payment-reference" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} placeholder={order.payment_reference ?? t('orderStatus.referencePlaceholder')} className="h-11" />
            {view.receipt_uploads && (
              <>
                <Label htmlFor="payment-receipt">{t('orderStatus.receipt')}</Label>
                <Input id="payment-receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} />
              </>
            )}
            <Button onClick={reportPayment} disabled={sending} className="w-full rounded-full">
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : order.status === 'payment_reported' ? t('orderStatus.updatePayment') : t('orderStatus.paid')}
            </Button>
          </div>
        </section>
      )}

      {user && order.status === 'completed' && order.business_id && (
        <RateBusinessPrompt businessId={order.business_id} businessName={business?.business_name} />
      )}

      {(business?.pickup_address || business?.business_contact_phone || business?.business_contact_email) && (
        <section className="rounded-2xl border border-border/50 bg-card p-4 space-y-1 text-sm">
          <h2 className="font-semibold">{t('orderStatus.sellerContact')}</h2>
          {business?.pickup_address && <p><MapPin className="inline w-4 h-4 mr-1" />{t('checkout.pickup', { address: business.pickup_address })}</p>}
          {business?.business_contact_phone && <p>{t('orderStatus.phone', { phone: business.business_contact_phone })}</p>}
          {business?.business_contact_email && <p>{t('orderStatus.email', { email: business.business_contact_email })}</p>}
        </section>
      )}

      <p className="text-center text-xs text-muted-foreground">{t('orderStatus.keepPrivate')}</p>
    </main>
  );
}
