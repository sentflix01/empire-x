'use client';
/**
 * OrderStatus — the buyer's private order page (/order/<token>), reached from
 * the link emailed at checkout. No account needed. Shows the order, the
 * seller's payment accounts and pickup address, and lets the buyer report a
 * direct payment (reference and optional receipt). Only the seller confirms.
 */
import { MEETING_MODE_LABEL, type MeetingMode } from '@/lib/professional';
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
import TransportLines from '@/components/transport/TransportLines';
import JobLines from '@/components/construction/JobLines';
import FarmLines from '@/components/agriculture/FarmLines';
import { orderAmount } from '@/lib/agriculture';
import { formatDay } from '@/lib/roomDates';
import { PaymentAccountList, type PaymentAccount } from '@/components/checkout/PurchaseModal';
import OrderBreakdown, { type BreakdownItem, type BreakdownOrder } from '@/components/orders/OrderBreakdown';

interface OrderView {
  order: {
    id: string; product_title: string; quantity: number; total_price: string | number; currency: string; status: string;
    listed_price_text?: string | null;
    business_id?: string | null;
    check_in?: string | null; check_out?: string | null; nights?: number | null; guests?: number | null; rooms?: number | null;
    payment_reference: string | null; has_receipt: boolean; payment_expires_at: string | null; created_at: string;
    unconfirmed_until?: string | null;
    items?: BreakdownItem[];
    product_type?: string | null; starts_at?: string | null; party_size?: number | null;
    staff_name?: string | null; deposit_amount?: string | number | null; gift_recipient_name?: string | null;
    ready_at?: string | null; event_date?: string | null; guest_count?: number | null;
    meeting_mode?: string | null; budget_text?: string | null; needed_by?: string | null;
    /** Education audit F-002 to F-005: class enrolments, the waiting list, school applications and who the place is for. */
    waitlisted?: boolean | null; learner_name?: string | null; learner_age?: string | null; learner_birth_date?: string | null; start_term?: string | null;
    /** Transport audit F-002 to F-006: the trip, vehicle, parcel, move, rental choice or vehicle enquiry. */
    transport_details?: Record<string, string | number | boolean | null> | null;
    job_details?: Record<string, unknown> | null;
    /** Agriculture audit F-002 to F-005: the amount in the item's unit and the repeat deliveries. */
    amount?: number | null; unit?: string | null; deliveries?: number | null;
  } & Partial<BreakdownOrder>;
  /** Beauty audit F-005: a gift order's code, shown by its last 4 characters only. */
  gift?: { kind: 'gift_card' | 'package'; code_last4: string; currency: string; balance: number | null; visits_left: number | null; expires_at: string; expired: boolean } | null;
  /** The paid period of a membership order; absent before it starts and after it was cancelled or given back. */
  membership?: { starts_at: string; ends_at: string } | null;
  business: { business_name?: string; business_contact_phone?: string | null; business_contact_email?: string | null; pickup_address?: string | null } | null;
  payment_accounts: PaymentAccount[];
  receipt_uploads: boolean;
}

/** Day-first dates, in Addis Ababa time, like the rest of the page ("19 Dec 2026"). */
function dayText(value: string, withTime = false): string {
  return new Date(value).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa', day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });
}

const STATUS_TEXT: Record<string, { label: string; tone: 'wait' | 'ok' | 'bad' }> = {
  requested: { label: 'Request sent — waiting for the business to confirm the price', tone: 'wait' },
  awaiting_payment: { label: 'Waiting for your payment', tone: 'wait' },
  payment_reported: { label: 'Payment reported — waiting for the business to confirm', tone: 'wait' },
  paid: { label: 'Payment confirmed by the business', tone: 'ok' },
  confirmed: { label: 'Confirmed by the business', tone: 'ok' },
  processing: { label: 'Being prepared', tone: 'ok' },
  shipped: { label: 'On its way', tone: 'ok' },
  delivered: { label: 'Delivered', tone: 'ok' },
  completed: { label: 'Completed', tone: 'ok' },
  expired: { label: 'Expired — the payment was not confirmed in time', tone: 'bad' },
  cancelled: { label: 'Cancelled', tone: 'bad' },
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
  // Cancelling asks once more: the button sits next to the payment details (300-type run, 12 Dec).
  const [confirmCancel, setConfirmCancel] = useState(false);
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

  // A guest opened the link in their confirmation email: it carries ?confirm=<code> (backend lib/bookingHolds.ts).
  // The code leaves the address bar at once, so it is not kept in history or shared with the page link.
  useEffect(() => {
    if (!token || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const code = url.searchParams.get('confirm');
    if (!code) return;
    url.searchParams.delete('confirm');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    (async () => {
      try {
        await client.post(`/api/direct-orders/link/${encodeURIComponent(token)}/confirm-contact`, { code });
        toast.success(t('orderStatus.contactConfirmed'));
      } catch (err: any) {
        toast.error(err?.error ?? t('orderStatus.contactConfirmFailed'));
      } finally {
        await load();
      }
    })();
  }, [token, load, t]);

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

  const cancelBooking = async () => {
    setSending(true);
    try {
      await client.post(`/api/direct-orders/link/${encodeURIComponent(token)}/cancel`);
      toast.success('Your booking is cancelled');
      await load();
    } catch (err: any) {
      toast.error(err?.error ?? 'Could not cancel the booking');
    } finally {
      setSending(false);
    }
  };

  if (error) return <main id="main-content" className="mx-auto max-w-md p-6 text-center"><p data-page-guide="page-notice">{error}</p><Link data-page-guide="page-notice-action" href="/landing" className="text-primary underline">{t('orderStatus.goHome')}</Link></main>;
  if (!view) return <main id="main-content" className="flex min-h-[50vh] items-center justify-center"><Loader2 className="w-6 h-6 animate-spin" /></main>;

  const { order, business } = view;
  const deposit = order.deposit_amount ? Number(order.deposit_amount) : null;
  // A booking paid at the visit is 'confirmed'; one with a deposit waits for the deposit only (Beauty audit F-004).
  // A job application is not priced (Professional Services audit F-005).
  const APPLICATION_STATUS: Record<string, { label: string; tone: 'wait' | 'ok' | 'bad' }> = {
    requested: { label: 'Application sent — the business will contact you if they would like to talk', tone: 'wait' },
    cancelled: { label: 'Not taken forward', tone: 'bad' },
    expired: { label: 'Closed — no answer within 30 days', tone: 'bad' },
  };
  // A school application (Education audit F-004) is not priced either; an enrolment may wait on a waiting list (F-003).
  const ADMISSION_STATUS: Record<string, { label: string; tone: 'wait' | 'ok' | 'bad' }> = {
    requested: { label: 'Application sent — the school will contact you', tone: 'wait' },
    cancelled: { label: 'No place offered', tone: 'bad' },
    expired: { label: 'Closed — no answer within 60 days', tone: 'bad' },
  };
  // A vehicle enquiry (Transport audit F-005): the seller calls back; nothing is ordered.
  const ENQUIRY_STATUS: Record<string, { label: string; tone: 'wait' | 'ok' | 'bad' }> = {
    requested: { label: 'Sent — the business will call you', tone: 'wait' },
    cancelled: { label: 'Closed by the business', tone: 'bad' },
    expired: { label: 'Closed — no answer within 14 days', tone: 'bad' },
  };
  const tripBooking = order.product_type === 'appointment' && !!order.transport_details && 'pickup' in order.transport_details;
  const status = order.product_type === 'enquiry' && ENQUIRY_STATUS[order.status]
    ? ENQUIRY_STATUS[order.status]
    : order.product_type === 'application' && APPLICATION_STATUS[order.status]
    ? APPLICATION_STATUS[order.status]
    : order.product_type === 'admission' && ADMISSION_STATUS[order.status]
    ? ADMISSION_STATUS[order.status]
    : order.product_type === 'enrolment' && order.waitlisted && order.status === 'requested'
    ? { label: 'On the waiting list — no place is held yet', tone: 'wait' as const }
    : order.product_type === 'enrolment' && order.status === 'requested'
    ? { label: 'Place held — the school confirms your enrolment', tone: 'wait' as const }
    : order.product_type === 'enrolment' && order.status === 'confirmed'
    ? { label: 'You have a place', tone: 'ok' as const }
    : order.product_type === 'appointment' && order.status === 'confirmed'
    ? { label: tripBooking ? 'Booked — you pay the driver' : 'Booked — you pay at the visit', tone: 'ok' as const }
    : order.product_type === 'appointment' && deposit && order.status === 'awaiting_payment'
      ? { label: 'Waiting for your deposit', tone: 'wait' as const }
      : order.product_type === 'appointment' && deposit && order.status === 'paid'
        ? { label: 'Deposit confirmed — the rest at the visit', tone: 'ok' as const }
        : STATUS_TEXT[order.status]
          ? { label: t(`orderStatus.status.${order.status}`, STATUS_TEXT[order.status].label), tone: STATUS_TEXT[order.status].tone }
          : { label: order.status, tone: 'wait' as const };
  const canReport = ['awaiting_payment', 'payment_reported'].includes(order.status);
  const isRequest = order.status === 'requested';
  const isStay = !!order.check_in;
  // A booked time (Health & Medical audit F-003): the guest can cancel before it, while unpaid.
  const isAppointment = order.product_type === 'appointment';
  const canCancelBooking = isAppointment && !!order.starts_at && new Date(order.starts_at).getTime() > Date.now()
    && ['requested', 'awaiting_payment', 'payment_reported', 'confirmed'].includes(order.status);
  // Education (review 2026-12-09): a learner cancels an enrolment, or leaves a waiting list, before the class starts.
  const isEnrolment = order.product_type === 'enrolment';
  const canCancelEnrolment = isEnrolment && ['requested', 'awaiting_payment', 'confirmed'].includes(order.status)
    && (!order.event_date || String(order.event_date).slice(0, 10) >= new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Addis_Ababa' }));
  const isGift = order.product_type === 'gift';
  const isMembership = order.product_type === 'membership';
  // Food audit F-002, F-004, F-006: a menu order's ready time; a catering request's date and guests.
  const isMenu = order.product_type === 'menu';
  const isCatering = order.product_type === 'catering';
  // Hospitality audit F-002, F-004, F-005: tour seats, a venue date request, a vehicle rented by the day.
  const isTour = order.product_type === 'tour';
  const isEvent = order.product_type === 'event';
  const isRental = order.product_type === 'rental';
  // Professional Services audit F-002, F-005: a quote request and a job application.
  const isQuote = order.product_type === 'quote';
  const isApplication = order.product_type === 'application';
  const isAdmission = order.product_type === 'admission';
  const longDay = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00+03:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const addisTime = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const Icon = status.tone === 'ok' ? CheckCircle2 : status.tone === 'bad' ? XCircle : Clock;

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-md space-y-4 p-4 outline-none">
      <h1 className="text-xl font-bold">{isStay || isAppointment || isTour ? 'Your booking' : isGift ? 'Your gift card' : isCatering ? 'Your catering request' : isEvent ? 'Your date request' : isQuote ? 'Your quote request' : isApplication ? 'Your job application' : isEnrolment ? 'Your enrolment' : isAdmission ? 'Your application' : isRequest ? 'Your request' : 'Your order'}</h1>
      <section className="rounded-2xl border border-border/50 bg-card p-4 space-y-1">
        <p className="font-medium">{order.check_in || isAppointment || isTour || isEvent || isQuote || isApplication || isEnrolment || isAdmission || (order.item_count ?? 1) > 1 ? order.product_title : orderAmount(order) ? `${orderAmount(order)} · ${order.product_title}` : `${order.quantity}× ${order.product_title}`}</p>
        {isAppointment && order.starts_at && (
          <p className="text-sm" data-testid="order-appointment">
            {new Date(order.starts_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} (Addis Ababa time)
            {(order.party_size ?? 1) > 1 ? ` · ${order.party_size} people` : ''}
            {order.staff_name ? ` · with ${order.staff_name}` : ''}
            {order.meeting_mode && order.meeting_mode in MEETING_MODE_LABEL ? ` · ${MEETING_MODE_LABEL[order.meeting_mode as MeetingMode]}` : ''}
          </p>
        )}
        {isMenu && (
          <p className="text-sm" data-testid="order-ready">
            {order.delivery_method === 'delivery' ? 'Delivery' : 'Pickup'}{order.ready_at ? ` · ready ${addisTime(order.ready_at)} (Addis Ababa time)` : ' · as soon as possible'}
          </p>
        )}
        {isTour && order.event_date && (
          <p className="text-sm" data-testid="order-tour">
            Leaves on {new Date(`${String(order.event_date).slice(0, 10)}T12:00:00+03:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · {order.guest_count ?? 1} {order.guest_count === 1 ? 'person' : 'people'}
          </p>
        )}
        {(isCatering || isEvent) && order.event_date && (
          <p className="text-sm" data-testid="order-catering">
            Event on {new Date(`${String(order.event_date).slice(0, 10)}T12:00:00+03:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}{order.guest_count ? ` · ${order.guest_count} guests` : ''}
          </p>
        )}
        {isEnrolment && (
          <p className="text-sm" data-testid="order-enrolment">
            {order.event_date ? `Starts ${longDay(String(order.event_date))}` : ''}{order.learner_name ? `${order.event_date ? ' · ' : ''}for ${order.learner_name}${order.learner_age ? ` (${order.learner_age})` : ''}` : ''}
          </p>
        )}
        {isAppointment && order.learner_name && <p className="text-sm" data-testid="order-learner">For {order.learner_name}{order.learner_age ? ` (${order.learner_age})` : ''}</p>}
        {isAdmission && (
          <p className="text-sm" data-testid="order-admission">
            For {order.learner_name ?? 'your child'}{order.learner_birth_date ? `, born ${longDay(String(order.learner_birth_date))}` : ''}{order.start_term ? ` · starting ${order.start_term}` : ''}
          </p>
        )}
        <TransportLines details={order.transport_details} className="text-sm" />
        <JobLines details={order.job_details} className="text-sm" />
        <FarmLines details={order.job_details} className="text-sm" />
        {isQuote && (order.budget_text || order.needed_by) && (
          <p className="text-sm" data-testid="order-quote">
            {order.budget_text ? `Budget ${order.budget_text}` : ''}{order.budget_text && order.needed_by ? ' · ' : ''}{order.needed_by ? `needed by ${new Date(`${String(order.needed_by).slice(0, 10)}T12:00:00+03:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}
          </p>
        )}
        {isGift && (
          <p className="text-sm" data-testid="order-gift">
            {order.gift_recipient_name ? `For ${order.gift_recipient_name}. ` : ''}
            {view.gift
              ? <>Code ending <strong>{view.gift.code_last4}</strong> (emailed to you) · {view.gift.kind === 'gift_card' ? `${Number(view.gift.balance ?? 0).toLocaleString()} ${view.gift.currency} left` : `${view.gift.visits_left ?? 0} visit${view.gift.visits_left === 1 ? '' : 's'} left`} · {view.gift.expired ? 'expired' : `valid until ${dayText(view.gift.expires_at)}`}</>
              : 'The code is emailed to you when the business confirms your payment.'}
          </p>
        )}
        {isMembership && <p className="text-sm" data-testid="order-membership">{view.membership ? t('orderStatus.membershipPeriod', { from: dayText(view.membership.starts_at), to: dayText(view.membership.ends_at) })
          : ['awaiting_payment', 'payment_reported'].includes(order.status) ? t('orderStatus.membership') : t('orderStatus.membershipOff')}</p>}
        {order.check_in && order.check_out && (
          <p className="text-sm" data-testid="order-stay">
            {isRental
              ? <>Pick-up {formatDay(order.check_in)} → return {formatDay(order.check_out)} · {order.nights} day{order.nights === 1 ? '' : 's'} · {order.rooms} {order.job_details ? 'machine' : 'vehicle'}{order.rooms === 1 ? '' : 's'}</>
              : <>{formatDay(order.check_in)} → {formatDay(order.check_out)} · {order.nights} night{order.nights === 1 ? '' : 's'} · {order.rooms} room{order.rooms === 1 ? '' : 's'} · {order.guests} guest{order.guests === 1 ? '' : 's'}</>}
          </p>
        )}
        {isRequest && (isStay || isTour) ? (
          <p className="text-sm">Total: <strong>{Number(order.total_price).toLocaleString()} {order.currency}</strong> ({isTour ? 'the operator' : isRental ? 'the business' : 'the hotel'} confirms the price)</p>
        ) : isAdmission ? (
          <p className="text-sm">{isRequest ? 'The school will contact you to arrange a visit or offer a place. Nothing is paid now.' : 'This application is closed.'}</p>
        ) : isEnrolment && isRequest && order.waitlisted ? (
          <p className="text-sm">If a place frees up, the school offers it to you and we email you. Nothing is paid now.</p>
        ) : isEnrolment && isRequest ? (
          <p className="text-sm">Price: <strong>{Number(order.total_price) > 0 ? `${Number(order.total_price).toLocaleString()} ${order.currency}` : 'to be confirmed by the school'}</strong>{order.listed_price_text ? ` (listed as ${order.listed_price_text})` : ''}. The school confirms first; then this page shows how to pay.</p>
        ) : isApplication ? (
          <p className="text-sm" data-testid="order-application">{isRequest ? 'The business will contact you if they would like to talk. Applications close after 30 days without an answer.' : 'This application is closed.'}</p>
        ) : isRequest ? (
          <p className="text-sm">{order.listed_price_text
            ? <Trans i18nKey="orderStatus.priceTbcListed" values={{ price: order.listed_price_text }} components={{ b: <strong /> }} />
            : <Trans i18nKey="orderStatus.priceTbc" components={{ b: <strong /> }} />}</p>
        ) : (
          <>
            <OrderBreakdown order={order} items={order.items} />
            <p className="text-sm"><Trans i18nKey="orderStatus.total" values={{ amount: `${Number(order.total_price).toLocaleString()} ${order.currency}` }} components={{ b: <strong /> }} /></p>
          </>
        )}
        <p className="text-sm text-muted-foreground">{t('orderStatus.from', { seller: business?.business_name ?? 'the business' })}</p>
        {order.unconfirmed_until && new Date(order.unconfirmed_until).getTime() > Date.now() && (
          <p role="status" className="rounded-md border border-primary/40 bg-primary/5 p-3 text-sm" data-testid="order-unconfirmed">
            {t('orderStatus.confirmContact', { time: new Date(order.unconfirmed_until).toLocaleTimeString('en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit' }) })}
          </p>
        )}
        <p data-page-guide="order-link-status" className={`mt-2 flex items-center gap-2 text-sm font-medium ${status.tone === 'ok' ? 'text-success' : status.tone === 'bad' ? 'text-destructive' : 'text-primary'}`}>
          <Icon className="w-4 h-4" /> {status.label}
        </p>
        {isMenu && order.status === 'awaiting_payment' && (
          <p className="text-xs text-muted-foreground">Pay the business with the details below, or {order.delivery_method === 'delivery' ? 'on delivery' : 'when you collect it'}.</p>
        )}
        {isAppointment && order.status === 'awaiting_payment' && (
          <p className="text-xs text-muted-foreground" data-testid="order-deposit">
            {deposit
              ? <>Pay the deposit of <strong>{deposit.toLocaleString()} {order.currency}</strong> to the business with the details below{order.payment_expires_at ? ` by ${new Date(order.payment_expires_at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}` : ''}, or the time is released. The rest is paid at the visit.</>
              : 'Pay the business with the details below, or as they tell you at your visit.'}
          </p>
        )}
        {(canCancelEnrolment || canCancelBooking) && (confirmCancel ? (
          <div className="mt-2 rounded-xl border p-3 text-sm" role="group" aria-label="Confirm cancelling" data-testid="cancel-confirm">
            <p>{canCancelEnrolment && order.waitlisted ? 'Leave the waiting list?' : canCancelEnrolment ? 'Cancel this enrolment?' : 'Cancel this booking?'} This cannot be undone.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="destructive" size="sm" className="rounded-full" disabled={sending} onClick={() => void cancelBooking()}>{canCancelEnrolment && order.waitlisted ? 'Yes, leave' : 'Yes, cancel'}</Button>
              <Button variant="outline" size="sm" className="rounded-full" disabled={sending} onClick={() => setConfirmCancel(false)}>Keep it</Button>
            </div>
          </div>
        ) : (
          <Button data-page-guide="order-link-cancel" variant="outline" size="sm" className="mt-2 rounded-full" disabled={sending} onClick={() => setConfirmCancel(true)} data-testid={canCancelEnrolment ? 'cancel-enrolment' : undefined}>
            {canCancelEnrolment ? (order.waitlisted ? 'Leave the waiting list' : 'Cancel this enrolment') : 'Cancel this booking'}
          </Button>
        ))}
        {isAppointment && !canCancelBooking && ['paid', 'confirmed'].includes(order.status) && !!order.starts_at && new Date(order.starts_at).getTime() > Date.now() && (
          <p className="text-xs text-muted-foreground" data-testid="change-booking">To change or cancel, contact the business.</p>
        )}
        {isRequest && (
          <p className="text-xs text-muted-foreground">
            {isStay
              ? <>Your rooms are held while the hotel answers. Nothing is charged now. When the hotel confirms, this page shows how to pay them{order.payment_expires_at ? `. Without an answer, the hold ends on ${dayText(order.payment_expires_at, true)}` : ''}.</>
              : (order.payment_expires_at ? t('orderStatus.requestWaitUntil', { date: dayText(order.payment_expires_at) }) : t('orderStatus.requestWait'))}
          </p>
        )}
        {/* A deposit booking already says the exact time it is held until (above). */}
        {canReport && order.payment_expires_at && !(isAppointment && deposit) && (
          <p className="text-xs text-muted-foreground">{t('orderStatus.expiresOn', { date: dayText(order.payment_expires_at) })}</p>
        )}
      </section>

      {canReport && (
        <section className="rounded-2xl border border-border/50 bg-card p-4 space-y-3">
          <h2 data-page-guide="order-link-pay" className="font-semibold">{t('checkout.payDirectly')}</h2>
          <PaymentAccountList accounts={view.payment_accounts} />
          <p className="text-xs text-muted-foreground">{t('orderStatus.neverHolds')}</p>
          <div className="space-y-2 border-t border-border/40 pt-3">
            <Label data-page-guide="order-link-reference" htmlFor="payment-reference">{t('orderStatus.reference')}</Label>
            <Input id="payment-reference" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} placeholder={order.payment_reference ?? t('orderStatus.referencePlaceholder')} className="h-11" />
            {view.receipt_uploads && (
              <>
                <Label htmlFor="payment-receipt">{t('orderStatus.receipt')}</Label>
                <Input id="payment-receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} />
              </>
            )}
            <Button data-page-guide="order-link-report" onClick={reportPayment} disabled={sending} className="w-full rounded-full">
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
          <h2 data-page-guide="order-link-seller" className="font-semibold">{t('orderStatus.sellerContact')}</h2>
          {business?.pickup_address && <p><MapPin className="inline w-4 h-4 mr-1" />{t('checkout.pickup', { address: business.pickup_address })}</p>}
          {business?.business_contact_phone && <p>{t('orderStatus.phone', { phone: business.business_contact_phone })}</p>}
          {business?.business_contact_email && <p>{t('orderStatus.email', { email: business.business_contact_email })}</p>}
        </section>
      )}

      <p data-page-guide="order-link-private" className="text-center text-xs text-muted-foreground">{t('orderStatus.keepPrivate')}</p>
    </main>
  );
}
