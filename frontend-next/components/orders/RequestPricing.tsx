'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Trans, useTranslation } from 'react-i18next';
import client from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { apiErrorMessage } from '@/lib/apiErrorMessage';

interface Props {
  order: { id: string; quantity: number; currency?: string; listed_price_text?: string | null; business_id?: string | null;
    /** Room bookings: the per-night price the guest saw, and the stay length. */
    unit_price?: number | string | null; nights?: number | null;
    /** 'tour' is priced per person, 'rental' per day, 'room' per night. */
    product_type?: string | null;
    /** Education: on a class's waiting list (no place held yet). */
    waitlisted?: boolean | null;
    /** Agriculture: the amount in the item's unit (2.5 kg) and repeat deliveries; priced per unit, once. */
    amount?: number | string | null; unit?: string | null; deliveries?: number | null;
    /** A guest who has not yet opened the link in their confirmation email: the place is held only until then. */
    unconfirmed_until?: string | null };
  onUpdated: (order: Record<string, unknown>) => void;
}

/**
 * The seller's answer to a "Request to order": set the unit price (the buyer
 * can then pay) or decline. The listed price from the website is shown for
 * reference only. For a room booking the price is per night and starts at
 * the room's price; the total is price × nights × rooms. A car rental is the
 * same per day, and a tour seat booking per person (Hospitality review).
 */
export default function RequestPricing({ order, onUpdated }: Props) {
  const { t } = useTranslation();
  const isStay = Number(order.nights) > 0;
  const isTour = order.product_type === 'tour';
  // A job application has no price (Professional Services audit F-005): contact the person, or close it.
  const isApplication = order.product_type === 'application';
  // A school application has no price either (Education audit F-004): offer a place, or say none is available.
  const isAdmission = order.product_type === 'admission';
  // A vehicle enquiry has no price (Transport audit F-005): call the customer back, or close it.
  const isEnquiry = order.product_type === 'enquiry';
  // A class enrolment is confirmed at the class's price (Education audit F-002); the waiting list first needs a place.
  const isEnrolment = order.product_type === 'enrolment';
  const waitlisted = isEnrolment && !!order.waitlisted;
  const perUnit = isTour ? 'person' : order.product_type === 'rental' ? 'day' : isStay ? 'night' : null;
  const [price, setPrice] = useState((perUnit || isEnrolment) && Number(order.unit_price) > 0 ? String(Number(order.unit_price)) : '');
  const [busy, setBusy] = useState<'price' | 'decline' | 'offer' | null>(null);
  const [needsAccount, setNeedsAccount] = useState(false);
  const unit = Number(price);
  const valid = Number.isFinite(unit) && unit > 0;
  const currency = order.currency ?? 'ETB';
  // The server's total: price × (amount or quantity) × nights × deliveries (Agriculture audit F-002, F-005).
  const farmAmount = Number(order.amount) > 0 ? Number(order.amount) : null;
  const deliveries = Number(order.deliveries) > 1 ? Number(order.deliveries) : 1;
  const multiplier = (farmAmount ?? order.quantity) * (isStay ? Number(order.nights) : 1) * deliveries;
  const unitLabel = perUnit ? `Price per ${perUnit}` : order.unit ? `Price per ${order.unit}` : isEnrolment ? 'Price per place' : t('requestPricing.perItem');

  const setOrderPrice = async () => {
    if (!valid || busy) return;
    setBusy('price');
    try {
      const { data } = await client.post(`/api/direct-orders/${order.id}/set-price`, { unit_price: unit });
      onUpdated(data.order);
      toast.success(t('requestPricing.confirmed'));
    } catch (err) {
      if ((err as { code?: string } | null)?.code === 'NO_PAYMENT_ACCOUNTS') setNeedsAccount(true);
      toast.error(apiErrorMessage(err, t('requestPricing.setFailed')));
    } finally {
      setBusy(null);
    }
  };

  const decline = async () => {
    if (busy) return;
    setBusy('decline');
    try {
      const { data } = await client.post(`/api/direct-orders/${order.id}/decline-request`, {});
      onUpdated(data.order);
      toast.success(isEnquiry ? 'Enquiry closed. The customer has been told.' : isAdmission ? 'Marked as no place offered. The parent has been told.' : isApplication ? 'Marked as not taken forward. The applicant has been told.' : t('requestPricing.declined'));
    } catch (err) {
      toast.error(apiErrorMessage(err, t('requestPricing.declineFailed')));
    } finally {
      setBusy(null);
    }
  };

  const offer = async () => {
    if (busy) return;
    setBusy('offer');
    try {
      const { data } = await client.post(`/api/direct-orders/${order.id}/offer-place`, {});
      onUpdated(data.order);
      toast.success('Place offered. The learner has been told.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not offer the place'));
    } finally {
      setBusy(null);
    }
  };

  if (waitlisted) {
    return (
      <div className="w-full space-y-2 rounded-xl border border-primary/30 bg-primary-subtle/60 p-3 text-sm" data-testid="waitlist-actions">
        <p className="text-foreground">On the waiting list: no place is held. When a place frees up (or you make the class bigger on the Classes page), offer it here.</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" className="h-8 rounded-full text-xs" onClick={offer} disabled={!!busy}>
            {busy === 'offer' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Offer the place'}
          </Button>
          <Button size="sm" variant="ghost" className="h-8 rounded-full text-xs text-destructive" onClick={decline} disabled={!!busy}>
            {busy === 'decline' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Remove from the list'}
          </Button>
        </div>
      </div>
    );
  }

  if (isAdmission) {
    return (
      <div className="w-full space-y-2 rounded-xl border border-primary/30 bg-primary-subtle/60 p-3 text-sm" data-testid="admission-actions">
        <p className="text-foreground">Contact the parent with the details below to arrange a visit or offer a place. If you cannot offer one, let them know so they are not left waiting; unanswered applications close after 60 days.</p>
        <Button size="sm" variant="ghost" className="h-8 rounded-full text-xs text-destructive" onClick={decline} disabled={!!busy}>
          {busy === 'decline' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'No place available'}
        </Button>
      </div>
    );
  }

  if (isEnquiry) {
    return (
      <div className="w-full space-y-2 rounded-xl border border-primary/30 bg-primary-subtle/60 p-3 text-sm" data-testid="enquiry-actions">
        <p className="text-foreground">Call the customer back with the details below to answer or agree a viewing time. Nothing is ordered or reserved; unanswered enquiries close after 14 days.</p>
        <Button size="sm" variant="ghost" className="h-8 rounded-full text-xs text-destructive" onClick={decline} disabled={!!busy}>
          {busy === 'decline' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Close the enquiry'}
        </Button>
      </div>
    );
  }

  if (isApplication) {
    return (
      <div className="w-full space-y-2 rounded-xl border border-primary/30 bg-primary-subtle/60 p-3 text-sm" data-testid="application-actions">
        <p className="text-foreground">Contact the applicant with the details below if you would like to talk. If not, let them know so they are not left waiting; unanswered applications close after 30 days.</p>
        <Button size="sm" variant="ghost" className="h-8 rounded-full text-xs text-destructive" onClick={decline} disabled={!!busy}>
          {busy === 'decline' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Not taken forward'}
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-2 rounded-xl border border-primary/30 bg-primary-subtle/60 p-3 text-sm">
      {order.unconfirmed_until && new Date(order.unconfirmed_until).getTime() > Date.now() && (
        <p role="status" className="font-medium" data-testid="request-unconfirmed">
          {t('requestPricing.unconfirmed', { time: new Date(order.unconfirmed_until).toLocaleTimeString('en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit' }) })}
        </p>
      )}
      <p className="text-foreground">
        {!isEnrolment && !perUnit
          ? (order.listed_price_text
            ? <Trans i18nKey="requestPricing.introListed" values={{ price: order.listed_price_text }} components={{ b: <strong /> }} />
            : t('requestPricing.intro'))
          : <>{isEnrolment ? 'Confirm this enrolment at the class price, or lower it' : `Confirm this booking at the price per ${perUnit}, or lower it`}{order.listed_price_text ? <> (your website lists <strong>{order.listed_price_text}</strong>)</> : null}.</>}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5">
          <span className="sr-only">{t('requestPricing.inCurrency', { label: unitLabel, currency })}</span>
          <input
            type="number" min="0" step="0.01" inputMode="decimal" value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder={`${unitLabel} (${currency})`}
            className="h-9 w-40 rounded-lg border border-border bg-background px-2.5 text-sm text-foreground"
          />
        </label>
        {valid && multiplier !== 1 && (
          <span className="text-xs text-muted-foreground">{t('requestPricing.total', { amount: `${(Math.round(unit * multiplier * 100) / 100).toLocaleString()} ${currency}` })}</span>
        )}
        <Button size="sm" className="h-8 rounded-full text-xs" onClick={setOrderPrice} disabled={!valid || !!busy}>
          {busy === 'price' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t('requestPricing.confirm')}
        </Button>
        <Button size="sm" variant="ghost" className="h-8 rounded-full text-xs text-destructive" onClick={decline} disabled={!!busy}>
          {busy === 'decline' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t('requestPricing.decline')}
        </Button>
      </div>
      {needsAccount && (
        <p className="text-xs text-foreground">
          <Trans i18nKey="requestPricing.needsAccount" components={{ a: <Link href={order.business_id ? `/business/edit?id=${encodeURIComponent(order.business_id)}#payment-accounts` : '/businesses'} className="font-medium text-primary underline" /> }} />
        </p>
      )}
    </div>
  );
}
