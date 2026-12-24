'use client'
import RateBusinessPrompt from '@/components/orders/RateBusinessPrompt';
import React, { useState, useEffect } from "react";
import SafeImage from '@/components/ui/SafeImage';
import Link from "next/link";
import { entities, type Order } from "@/lib/api/entities";
import { useAuth } from "@/lib/AuthContext";
import client from "@/lib/api/client";
import {
  ShoppingBag, Package, Clock, CheckCircle, XCircle,
  Truck, FileDown, RotateCcw, MapPin, ChevronDown, ChevronUp,
  Plus, AlertCircle, Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fromNow } from "@/lib/date";
import { useTranslation } from 'react-i18next';
import PageSkeleton from '@/components/ui/PageSkeleton';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import '@/lib/english/checkout';
import '@/lib/english/orderStatus';
import '@/lib/english/orders';
import { generateInvoice } from "@/lib/generateInvoice";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { resendGiftCode } from "@/lib/api/gifts";
import ErrorBoundary from '@/components/ErrorBoundary';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { formatDay } from '@/lib/roomDates';
import RequestPricing from '@/components/orders/RequestPricing';
import TransportLines from '@/components/transport/TransportLines';
import JobLines from '@/components/construction/JobLines';
import FarmLines from '@/components/agriculture/FarmLines';
import { orderAmount } from '@/lib/agriculture';
import OrderNotes from '@/components/orders/OrderNotes';
import { MEETING_MODE_LABEL, type MeetingMode } from '@/lib/professional';
import { MessageCircle, type LucideIcon } from 'lucide-react';
import { useStartChat } from '@/lib/messaging';
import OrderBreakdown from '@/components/orders/OrderBreakdown';
import { confirmAction } from '@/lib/confirmAction';
import { useRouter, useSearchParams } from 'next/navigation';
import { TODO_NAMES, type TodoName } from '@/lib/api/businessOverview';

const STATUS_CONFIG: Record<string, { label: string; icon: LucideIcon; color: string }> = {
  pending:    { label: 'orders.status.pending',    icon: Clock,        color: "text-warning bg-warning-subtle border-warning/30" },
  paid:       { label: 'orders.status.paid',       icon: CheckCircle,  color: "text-success bg-success-subtle border-success/30" },
  processing: { label: 'orders.status.processing', icon: Package,      color: "text-primary bg-primary-subtle border-primary/30" },
  completed:  { label: 'orders.status.completed',  icon: CheckCircle,  color: "text-muted-foreground bg-secondary border-border" },
  cancelled:  { label: 'orders.status.cancelled',  icon: XCircle,      color: "text-destructive bg-destructive-subtle border-destructive/30" },
  // Direct payment (buyer pays the seller; only the seller confirms)
  requested:        { label: 'orders.status.requested', icon: Clock, color: "text-primary bg-primary-subtle border-primary/30" },
  awaiting_payment: { label: 'orders.status.awaiting_payment', icon: Clock,       color: "text-warning bg-warning-subtle border-warning/30" },
  payment_reported: { label: 'orders.status.payment_reported', icon: Clock,       color: "text-primary bg-primary-subtle border-primary/30" },
  expired:          { label: 'orders.status.expired',          icon: XCircle,     color: "text-muted-foreground bg-secondary border-border" },
  confirmed:        { label: 'orders.status.confirmed',        icon: CheckCircle, color: "text-success bg-success-subtle border-success/30" },
  shipped:          { label: 'orders.status.shipped',          icon: Package,     color: "text-primary bg-primary-subtle border-primary/30" },
  delivered:        { label: 'orders.status.delivered',        icon: CheckCircle, color: "text-success bg-success-subtle border-success/30" },
};

// Seller next steps, matching the backend SELLER_TRANSITIONS.
const NEXT_STATUS: Record<string, string> = { pending: "confirmed", paid: "processing", confirmed: "processing", processing: "shipped", shipped: "delivered" };
// Labels are translation keys under orders.next.*
const NEXT_LABEL = new Set(['confirmed', 'processing', 'shipped', 'delivered', 'completed']);

// Saved in English (the backend stores the step); only the label is translated.
const DELIVERY_STEPS = ["Packed", "Picked Up", "In Transit", "Out for Delivery", "Delivered"];
const STEP_KEY: Record<string, string> = { "Packed": "packed", "Picked Up": "pickedUp", "In Transit": "inTransit", "Out for Delivery": "outForDelivery", "Delivered": "delivered" };

// Saved in English for the seller; only the label is translated.
const RETURN_REASONS: [string, string][] = [
  ["Wrong item received", "wrongItem"],
  ["Item damaged or defective", "damaged"],
  ["Item not as described", "notAsDescribed"],
  ["Changed my mind", "changedMind"],
  ["Duplicate order", "duplicate"],
  ["Other", "other"],
];

/* ── Delivery Timeline ──────────────────────────────────────────────────── */
// Services end when they have happened, not when shipped (owner decision 12 Dec 2026); the server allows paid → completed for these.
const SERVICE_ORDER_KINDS = new Set(["room", "rental", "tour", "event", "catering", "quote"]);

// Requests that never get a price: the badge must not say "price to confirm".
const NO_PRICE_KINDS = new Set(["application", "admission", "enquiry"]);
/** Nothing is delivered for these, so the card has no delivery tracking (300-type run, 14 Dec). */
const NOT_DELIVERED_KINDS = new Set([...SERVICE_ORDER_KINDS, "appointment", "enrolment", "admission", "application", "enquiry", "gift"]);

function DeliveryTimeline({ orderId, isSeller }: { orderId: string; isSeller: boolean }) {
  const { t } = useTranslation();
  const [updates, setUpdates]     = useState<any[]>([]);
  const [loading, setLoading]     = useState(true);
  const [adding, setAdding]       = useState(false);
  const [status, setStatus]       = useState("Packed");
  const [note, setNote]           = useState("");
  const [location, setLocation]   = useState("");
  const [saving, setSaving]       = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  // Backend contract (audit F-003): GET /api/delivery/order/:orderId, POST /api/delivery.
  // No state updates after the timeline closes (a late answer used to set
  // state on an unmounted component).
  const live = React.useRef(true);
  React.useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const load = React.useCallback(() => {
    setLoading(true);
    setLoadFailed(false);
    client.get(`/api/delivery/order/${orderId}`)
      .then(r => { if (live.current) setUpdates(Array.isArray(r.data) ? r.data : []); })
      .catch(() => { if (live.current) setLoadFailed(true); })
      .finally(() => { if (live.current) setLoading(false); });
  }, [orderId]);

  useEffect(() => { load(); }, [load]);

  const addUpdate = async () => {
    setSaving(true);
    try {
      const { data } = await client.post("/api/delivery", {
        order_id: orderId,
        status,
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(location.trim() ? { location: location.trim() } : {}),
      });
      setUpdates(prev => [...prev, data]);
      setNote(""); setLocation(""); setAdding(false);
    } catch (err) {
      toast.error(apiErrorMessage(err, t('orders.failedUpdate')));
    }
    setSaving(false);
  };

  if (loading) return (
    <LoadingState className="py-4" />
  );

  const latestStatus = updates[updates.length - 1]?.status;
  const stepLabel = (s: string) => (STEP_KEY[s] ? t(`orders.step.${STEP_KEY[s]}`) : s);
  const latestIdx    = DELIVERY_STEPS.indexOf(latestStatus ?? "");

  return (
    <div className="mt-3 pt-3 border-t border-border/40">
      <p className="text-xs font-semibold text-muted-foreground mb-3 flex items-center gap-1.5">
        <Truck className="w-3.5 h-3.5" /> {t('orders.deliveryTracking')}
      </p>

      {/* Progress steps */}
      <div className="relative flex items-center justify-between mb-4">
        <div className="absolute left-0 right-0 top-3 h-0.5 bg-border/40" />
        <div
          className="absolute left-0 top-3 h-0.5 bg-primary transition-all"
          style={{ width: latestIdx >= 0 ? `${(latestIdx / (DELIVERY_STEPS.length - 1)) * 100}%` : "0%" }}
        />
        {DELIVERY_STEPS.map((step, i) => {
          const done = i <= latestIdx;
          return (
            <div key={step} className="relative flex flex-col items-center gap-1 z-10">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${done ? "bg-primary text-white" : "bg-border/40 text-muted-foreground"}`}>
                {done ? "✓" : i + 1}
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap hidden sm:block">{stepLabel(step)}</span>
            </div>
          );
        })}
      </div>

      {/* Timeline entries */}
      {updates.length > 0 && (
        <div className="space-y-2 mb-3">
          {updates.map((u, i) => (
            <div key={u.id} className="flex gap-2.5 items-start">
              <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${i === updates.length - 1 ? "bg-primary" : "bg-border"}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{stepLabel(u.status)}</span>
                  <span className="text-xs text-muted-foreground shrink-0">{fromNow(u.created_at)}</span>
                </div>
                {u.note && <p className="text-xs text-muted-foreground">{u.note}</p>}
                {u.location && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <MapPin className="w-2.5 h-2.5" />{u.location}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {loadFailed && (
        <p role="alert" className="text-xs text-destructive mb-3">
          {t('orders.deliveryLoadFailed')}{" "}
          <button type="button" onClick={load} className="underline font-medium">{t('orders.tryAgain')}</button>
        </p>
      )}

      {!loadFailed && updates.length === 0 && (
        <p className="text-xs text-muted-foreground mb-3">{t('orders.noDeliveryUpdates')}</p>
      )}

      {/* Seller: add update */}
      {isSeller && !loadFailed && latestStatus !== "Delivered" && (
        <>
          {!adding ? (
            <button
              onClick={() => setAdding(true)}
              className="flex items-center gap-1.5 text-xs text-primary hover:text-primary font-medium"
            >
              <Plus className="w-3.5 h-3.5" /> {t('orders.addUpdate')}
            </button>
          ) : (
            <div className="space-y-2 mt-2">
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="w-full text-xs border border-border/50 rounded-lg px-2.5 py-1.5 bg-card outline-none focus:ring-1 focus:ring-primary/40"
              >
                {DELIVERY_STEPS.map(s => <option key={s} value={s}>{stepLabel(s)}</option>)}
              </select>
              <input
                aria-label={t('orders.notePlaceholder')}
                placeholder={t('orders.notePlaceholder')}
                value={note}
                onChange={e => setNote(e.target.value)}
                className="w-full text-xs border border-border/50 rounded-lg px-2.5 py-1.5 bg-card outline-none focus:ring-1 focus:ring-primary/40"
              />
              <input
                aria-label={t('orders.locationPlaceholder')}
                placeholder={t('orders.locationPlaceholder')}
                value={location}
                onChange={e => setLocation(e.target.value)}
                className="w-full text-xs border border-border/50 rounded-lg px-2.5 py-1.5 bg-card outline-none focus:ring-1 focus:ring-primary/40"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={addUpdate} disabled={saving}
                  className="h-7 text-xs rounded-full bg-primary hover:bg-primary-hover text-white">
                  {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : t('orders.save')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setAdding(false)}
                  className="h-7 text-xs rounded-full">{t('common.cancel')}</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ── Return Request Form ─────────────────────────────────────────────────── */
function ReturnRequestForm({ order, onSubmitted }: { order: any; onSubmitted: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason]   = useState(RETURN_REASONS[0][0]);
  const [details, setDetails] = useState("");
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState("");

  const submit = async () => {
    setError("");
    setSaving(true);
    try {
      await client.post("/api/returns", { order_id: order.id, reason, details });
      onSubmitted();
    } catch (err: any) {
      setError(apiErrorMessage(err, t('orders.submitFailed')));
    }
    setSaving(false);
  };

  return (
    <div className="mt-3 pt-3 border-t border-border/40 space-y-2">
      <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
        <RotateCcw className="w-3.5 h-3.5" /> {t('orders.returnRequest')}
      </p>
      <select
        value={reason}
        onChange={e => setReason(e.target.value)}
        className="w-full text-xs border border-border/50 rounded-lg px-2.5 py-1.5 bg-card outline-none focus:ring-1 focus:ring-primary/40"
      >
        {RETURN_REASONS.map(([value, key]) => <option key={value} value={value}>{t(`orders.returnReason.${key}`)}</option>)}
      </select>
      <textarea
        aria-label={t('orders.additionalDetails')}
                placeholder={t('orders.additionalDetails')}
        value={details}
        onChange={e => setDetails(e.target.value)}
        rows={2}
        className="w-full text-xs border border-border/50 rounded-lg px-2.5 py-1.5 bg-card outline-none focus:ring-1 focus:ring-primary/40 resize-none"
      />
      {error && (
        <p className="text-xs text-destructive flex items-center gap-1">
          <AlertCircle className="w-3 h-3" />{error}
        </p>
      )}
      <div className="flex gap-2">
        <Button size="sm" onClick={submit} disabled={saving}
          className="h-7 text-xs rounded-full bg-primary hover:bg-primary-hover text-white">
          {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : t('orders.submitRequest')}
        </Button>
      </div>
    </div>
  );
}

/* ── Return Status Badge ────────────────────────────────────────────────── */
function ReturnBadge({ orderId, isSeller }: { orderId: string; isSeller: boolean }) {
  const { t } = useTranslation();
  const [returns, setReturns] = useState<any[]>([]);
  const [loaded, setLoaded]   = useState(false);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    client.get(`/api/returns?role=${isSeller ? "seller" : "buyer"}`)
      .then(r => {
        const mine = (r.data || []).filter((rr: any) => rr.order_id === orderId);
        if (active) setReturns(mine);
      })
      .catch(() => {})
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [orderId, isSeller]);

  if (!loaded || returns.length === 0) return null;
  const latest = returns[0];

  const returnStatusColors: Record<string, string> = {
    pending:  "text-warning bg-warning-subtle border-warning/30",
    approved: "text-success bg-success-subtle border-success/30",
    refunded: "text-success bg-success-subtle border-success/30",
    rejected: "text-destructive bg-destructive-subtle border-destructive/30",
  };

  return (
    <Badge variant="outline" className={`text-xs ${returnStatusColors[latest.status] ?? ""}`}>
      <RotateCcw className="w-2.5 h-2.5 mr-1" />
      {t('orders.returnBadge', { status: returnStatusColors[latest.status] ? t(`orders.returnStatus.${latest.status}`) : latest.status })}
    </Badge>
  );
}

/* ── Seller: approve/reject return ─────────────────────────────────────── */
function SellerReturnActions({ orderId, onActioned }: { orderId: string; onActioned: () => void }) {
  const { t } = useTranslation();
  const [returns, setReturns]         = useState<any[]>([]);
  const [loaded, setLoaded]           = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [saving, setSaving]           = useState(false);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    client.get(`/api/returns?role=seller`)
      .then(r => {
        if (active) setReturns((r.data || []).filter((rr: any) => rr.order_id === orderId && rr.status === "pending"));
      })
      .catch(() => {})
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [orderId]);

  if (!loaded || returns.length === 0) return null;
  const rr = returns[0];

  const act = async (status: "approved" | "rejected") => {
    setSaving(true);
    try {
      await client.put(`/api/returns/${rr.id}`, {
        status,
        refund_amount: status === "approved" ? parseFloat(refundAmount) || rr.total_price : undefined,
      });
      onActioned();
    } catch { toast.error(t('orders.returnUpdateFailed')); }
    setSaving(false);
  };

  return (
    <div className="mt-3 pt-3 border-t border-border/40">
      <p className="text-xs font-semibold text-primary flex items-center gap-1.5 mb-2">
        <AlertCircle className="w-3.5 h-3.5" /> {t('orders.pendingReturn')}
      </p>
      <p className="text-xs text-muted-foreground mb-1">{t('orders.reason')} <span className="font-medium text-foreground">{rr.reason}</span></p>
      {rr.details && <p className="text-xs text-muted-foreground mb-2">{rr.details}</p>}
      <input
        type="number"
        aria-label={t('orders.refundPlaceholder', { amount: `${rr.total_price} ${rr.currency || "USD"}` })}
        placeholder={t('orders.refundPlaceholder', { amount: `${rr.total_price} ${rr.currency || "USD"}` })}
        value={refundAmount}
        onChange={e => setRefundAmount(e.target.value)}
        className="w-full text-xs border border-border/50 rounded-lg px-2.5 py-1.5 bg-card outline-none focus:ring-1 focus:ring-primary/40 mb-2"
      />
      <div className="flex gap-2">
        <Button size="sm" onClick={() => act("approved")} disabled={saving}
          className="h-7 text-xs rounded-full bg-success hover:bg-success/90 text-white">
          {t('orders.approveReturn')}
        </Button>
        <Button size="sm" onClick={() => act("rejected")} disabled={saving}
          variant="destructive" className="h-7 text-xs rounded-full">
          {t('orders.reject')}
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t('orders.approvalNote')}</p>
    </div>
  );
}

/* ── Main Orders Page ────────────────────────────────────────────────────── */
function Orders() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [orders, setOrders]   = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab]         = useState<OrderTab>("selling");
  const userId = user?.id;
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [showReturn, setShowReturn] = useState<Record<string, boolean>>({});
  // Map of user_id → display_name for orders counterparty
  const [nameMap, setNameMap] = useState<Record<string, string>>({});
  const chat = useStartChat();
  // My business opens the orders it counted: ?tab=selling&todo=payments&business=<id>.
  const router = useRouter();
  const query = useSearchParams();
  const salesLink = query.get('tab') === 'selling';
  const todo: TodoName | undefined = salesLink ? TODO_NAMES.find((name) => name === query.get('todo')) : undefined;
  const onlyBusiness = (salesLink && query.get('business')) || undefined;
  const filtered = Boolean(todo || onlyBusiness);
  // An order card in a chat links to /orders?order=<id>: show it.
  const [focusOrder] = useState(() => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('order')));
  useEffect(() => {
    // Wait for the list to show: the orders arrive while it is still loading (names are looked up first).
    if (!focusOrder || !orders.length || loading) return;
    const el = document.getElementById(`order-${focusOrder}`);
    if (el) { el.scrollIntoView({ block: 'center' }); setExpanded(e => ({ ...e, [focusOrder]: true })); }
    else if (tab === 'selling') { setTab('buying'); loadOrders(user, 'buying'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusOrder, orders, loading]);
  /** Buyer: the business (with this order's card). Seller: the customer about this order. */
  const messageAbout = (order: Order) => {
    const counterpart = isSelling ? order.buyer_id : order.seller_id;
    if (!counterpart) return;
    void chat.start(order.business_id
      ? { businessId: order.business_id, context: { kind: 'order', id: order.id }, customerId: isSelling ? order.buyer_id ?? undefined : undefined }
      : { userId: counterpart });
  };

  useEffect(() => {
    if (!userId) return;
    // Someone who sells nothing (most visitors) opens on their purchases, not an empty "My Sales" (300-type run, 14 Dec).
    // Also with an order link (?order=…): the focus effect below only runs once a list has orders (video 3 capture, 14 Dec).
    void loadOrders({ id: userId }, "selling").then((count) => {
      if (count === 0 && !salesLink) { setTab("buying"); void loadOrders({ id: userId }, "buying"); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, salesLink, todo, onlyBusiness]);

  /** Loads one tab; returns how many orders it has (-1 when loading failed). */
  const loadOrders = async (u: { id?: string } | null, mode: OrderTab): Promise<number> => {
    if (!u?.id) return -1;
    let count = -1;
    setLoading(true);
    setLoadError('');
    try {
      const filter = mode === "selling"
        ? { seller_id: u.id, ...(todo ? { todo } : {}), ...(onlyBusiness ? { business_id: onlyBusiness } : {}) }
        : { buyer_id: u.id };
      const data = await entities.Order.filter(filter, "-created_at", 100);
      setOrders(data);
      count = data.length;
      // Resolve counterparty names (seller names for buying tab, buyer names already in order)
      if (data.length > 0) {
        const ids = [...new Set(data.map(o => mode === "selling" ? o.buyer_id : o.seller_id).filter((id): id is string => Boolean(id)))];
        if (ids.length) {
          try {
            const res = await Promise.all(ids.map(uid =>
              client.get(`/api/profiles?user_id=${uid}&limit=1`).then(r => ({
                id: uid,
                name: Array.isArray(r.data) && r.data[0] ? (r.data[0].display_name || r.data[0].business_name || '') : ''
              })).catch(() => ({ id: uid, name: '' }))
            ));
            const map: Record<string, string> = {};
            res.forEach(r => { if (r.name) map[r.id] = r.name; });
            setNameMap(map);
          } catch { /* silenced */ }
        }
      }
    } catch (err: any) {
      setLoadError(err?.error || err?.message || t('orders.loadFailed'));
    }
    setLoading(false);
    return count;
  };

  const switchTab = (mode: OrderTab) => {
    setTab(mode);
    if (user) loadOrders(user, mode);
  };

  const updateStatus = async (orderId: string, status: string) => {
    try {
      await entities.Order.update(orderId, { status });
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status } : o));
    } catch (err: any) {
      toast.error(err?.error ?? t('orders.updateFailed'));
    }
  };

  // Direct payment actions (/api/direct-orders).
  const directAction = async (orderId: string, action: "confirm-payment" | "reject-payment" | "report-payment") => {
    try {
      const { data } = await client.post(`/api/direct-orders/${orderId}/${action}`, {});
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, ...data.order } : o));
      toast.success(action === "confirm-payment" ? t('orders.paymentConfirmed') : action === "reject-payment" ? t('orders.paymentRejected') : t('orders.paymentReported'));
    } catch (err: any) {
      toast.error(err?.error ?? t('orders.paymentUpdateFailed'));
    }
  };

  // Booking actions (Health & Medical audit F-003).
  const bookingAction = async (orderId: string, action: "attended" | "no-show" | "cancel-booking", ask?: { title: string; description?: string }) => {
    // The customer's cancel asks once more, as on the private order page (300-type run).
    if (ask && !(await confirmAction({ ...ask, confirmLabel: t('confirmDialog.cancelBooking.action'), cancelLabel: t('confirmDialog.keep'), destructive: true }))) return;
    try {
      const { data } = await client.post(`/api/direct-orders/${orderId}/${action}`, {});
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, ...data.order } : o));
      toast.success(action === "attended" ? "Marked as attended" : action === "no-show" ? "Marked as a no-show" : "Booking cancelled");
    } catch (err: any) {
      toast.error(err?.error ?? "Could not update the booking");
    }
  };

  const viewReceipt = async (orderId: string) => {
    try {
      const { data } = await client.get(`/api/direct-orders/${orderId}/receipt`);
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (err: any) {
      toast.error(err?.error ?? t('orders.receiptFailed'));
    }
  };

  const toggleExpand = (id: string) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  const toggleReturn = (id: string) => setShowReturn(prev => ({ ...prev, [id]: !prev[id] }));

  const isSelling = tab === "selling";

  return (
    <div className="max-w-2xl mx-auto">
      <div data-page-guide="orders-header" className="flex items-center gap-3 mb-6">
        <ShoppingBag className="w-6 h-6 text-primary" />
        <h1 className="font-display text-2xl font-bold">{t('orders.title')}</h1>
      </div>

      {/* A two-way switch for the list below: aria-pressed says which side is on,
          and the chosen side is bold with a shadow, not only coloured (audit NB-325). */}
      <div data-page-guide="orders-tabs" role="group" aria-label={t('orders.title')} className="flex gap-1 bg-card rounded-xl border border-border/50 p-1 mb-5">
        {/* Loop var is `mode` — `t` would shadow the translation function */}
        {(["selling", "buying"] as const).map(mode => (
          <button key={mode} type="button" onClick={() => switchTab(mode)} aria-pressed={tab === mode}
            className={`flex-1 py-2 rounded-lg text-sm capitalize transition-all ${tab === mode ? "bg-primary text-white font-semibold shadow-sm" : "font-medium text-muted-foreground hover:bg-secondary"}`}>
            {mode === "selling" ? t('orders.mySales') : t('orders.myPurchases')}
          </button>
        ))}
      </div>

      {isSelling && filtered && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary-subtle px-4 py-2 text-sm text-primary-subtle-foreground">
          <span className="font-medium">{todo ? t(`orders.showingTodo.${todo}`) : t('orders.oneBusiness')}</span>
          <button type="button" onClick={() => router.replace('/orders?tab=selling')} className="min-h-8 font-semibold underline underline-offset-2">{t('orders.showAll')}</button>
        </div>
      )}

      {loading ? (
        <PageSkeleton kind="list" bare />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={() => { if (user) void loadOrders(user, tab); }} retryLabel={t('common.retry')} />
      ) : orders.length === 0 ? (
        <EmptyState icon={ShoppingBag} title={isSelling ? (filtered ? t('orders.noneMatching') : t('orders.noSales')) : t('orders.noPurchases')} />
      ) : (
        <div data-page-guide="orders-list" className="space-y-3">
          {orders.map(order => {
            const cfg  = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
            const Icon = cfg.icon;
            // A guest buyer has no account to confirm delivery, so the seller completes it.
            // Bookings (Health & Medical audit F-003) use Attended / No-show instead of shipping steps.
            const isBooking = order.product_type === "appointment";
            // A paid gift card is finished: the code is sent, nothing is shipped.
            const next = isBooking || ["enrolment", "admission", "gift"].includes(String(order.product_type)) ? undefined
              : SERVICE_ORDER_KINDS.has(String(order.product_type)) && ["paid", "confirmed"].includes(order.status) ? "completed"
              : NEXT_STATUS[order.status] ?? (order.status === "delivered" && !order.buyer_id ? "completed" : undefined);
            const started = isBooking && order.starts_at ? new Date(String(order.starts_at)).getTime() <= Date.now() + 3600_000 : false;
            const isExpanded = !!expanded[order.id];
            const canReturn  = !isSelling && ["completed", "paid"].includes(order.status);

            return (
              <div key={order.id} id={`order-${order.id}`} className={`bg-card rounded-2xl border overflow-hidden ${focusOrder === order.id ? "border-primary ring-2 ring-primary/30" : "border-border/50"}`}>
                {/* Order header — always visible */}
                <div className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      {/* Product thumbnail */}
                      {order.product_id && (
                        <Link href={`/products/${order.product_id}`} className="shrink-0" aria-label={order.product_title ? t('orders.viewProduct', { title: order.product_title }) : t('orders.viewProductGeneric')}>
                          <div className="w-14 h-14 rounded-xl bg-secondary/30 overflow-hidden relative">
                            {order.product_images ? (
                              <SafeImage
                                src={(() => { try { const imgs = JSON.parse(order.product_images); return Array.isArray(imgs) ? imgs[0] : imgs; } catch { return order.product_images; } })()}
                                alt={order.product_title}
                                sizes="56px"
                                className="object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <ShoppingBag className="w-5 h-5 text-muted-foreground/30" />
                              </div>
                            )}
                          </div>
                        </Link>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm truncate">{order.product_title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {isSelling
                            ? t('orders.buyer', { name: order.buyer_name || (order.buyer_id && nameMap[order.buyer_id]) || t('orders.unknown') })
                            : t('orders.seller', { name: order.business_name || nameMap[order.seller_id] || order.seller_id.slice(0, 8) + '…' })}
                        </p>
                        <p className="text-xs text-muted-foreground">{fromNow(order.created_at)}</p>
                      </div>
                    </div>
                    {/* Capped so long details wrap instead of squeezing the title column on a phone. */}
                    <div className="text-right ml-2 shrink-0 max-w-[50%] break-words">
                      {order.product_type === "application" || order.product_type === "admission" || order.product_type === "enquiry"
                        ? <p className="text-sm font-semibold text-primary">No price</p>
                        : order.waitlisted && order.status === "requested"
                        ? <p className="text-sm font-semibold text-primary">Waiting list</p>
                        : order.status === "requested"
                        ? <p className="text-sm font-semibold text-primary">{order.listed_price_text ? t('checkout.listed', { price: order.listed_price_text }) : t('orders.priceToConfirm')}</p>
                        : <p className="font-bold text-primary">{order.total_price == null ? "" : Number(order.total_price).toLocaleString("en-US")} {order.currency}</p>}
                      {isBooking && order.starts_at ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-appointment">
                          {new Date(String(order.starts_at)).toLocaleString("en-GB", { timeZone: "Africa/Addis_Ababa", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                          {Number(order.party_size ?? 1) > 1 ? ` · ${String(order.party_size)} people` : ""}{order.no_show ? " · no-show" : ""}
                          {order.staff_name ? ` · with ${String(order.staff_name)}` : ""}
                          {order.learner_name ? ` · for ${String(order.learner_name)}${order.learner_age ? ` (${String(order.learner_age)})` : ""}` : ""}
                          {order.series_id && / \(week \d+ of \d+\)$/.test(String(order.product_title ?? "")) ? " · weekly" : ""}
                          {order.meeting_mode ? ` · ${MEETING_MODE_LABEL[order.meeting_mode as MeetingMode]?.toLowerCase() ?? String(order.meeting_mode)}` : ""}
                          {order.deposit_amount ? ` · deposit ${Number(order.deposit_amount).toLocaleString()} ${String(order.currency ?? "ETB")}` : isBooking && order.status === "confirmed" ? " · paid at the visit" : ""}
                        </p>
                      ) : order.product_type === "menu" ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-ready">
                          {order.delivery_method === "delivery" ? `Delivery${order.delivery_zone_name ? ` to ${String(order.delivery_zone_name)}` : ""}` : "Pickup"}
                          {order.ready_at ? ` · ready ${new Date(String(order.ready_at)).toLocaleString("en-GB", { timeZone: "Africa/Addis_Ababa", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : " · as soon as possible"}
                        </p>
                      ) : order.product_type === "tour" && order.event_date ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-tour">
                          Leaves {new Date(`${String(order.event_date).slice(0, 10)}T12:00:00+03:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {String(order.guest_count ?? 1)} {Number(order.guest_count) === 1 ? "person" : "people"}
                        </p>
                      ) : (order.product_type === "catering" || order.product_type === "event") && order.event_date ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-catering">
                          Event {new Date(`${String(order.event_date).slice(0, 10)}T12:00:00+03:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}{order.guest_count ? ` · ${String(order.guest_count)} ${Number(order.guest_count) === 1 ? "guest" : "guests"}` : ""}
                        </p>
                      ) : order.product_type === "quote" ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-quote">
                          {order.budget_text ? `Budget ${String(order.budget_text)}` : "No budget given"}{order.needed_by ? ` · needed by ${new Date(`${String(order.needed_by).slice(0, 10)}T12:00:00+03:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}
                        </p>
                      ) : order.product_type === "enrolment" ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-enrolment">
                          {order.event_date ? `Starts ${new Date(`${String(order.event_date).slice(0, 10)}T12:00:00+03:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : "Enrolment"}
                          {order.learner_name ? ` · for ${String(order.learner_name)}${order.learner_age ? ` (${String(order.learner_age)})` : ""}` : ""}
                          {order.waitlisted ? " · waiting list" : ""}
                        </p>
                      ) : order.product_type === "admission" ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-admission">
                          Application for {String(order.learner_name ?? "a child")}{order.learner_birth_date ? `, born ${new Date(`${String(order.learner_birth_date).slice(0, 10)}T12:00:00+03:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}{order.start_term ? ` · starts ${String(order.start_term)}` : ""}
                        </p>
                      ) : order.product_type === "application" ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-application">Job application</p>
                      ) : order.product_type === "enquiry" ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-enquiry">
                          {order.event_date ? `Viewing wanted ${new Date(`${String(order.event_date).slice(0, 10)}T12:00:00+03:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}` : "A question (no price)"}
                        </p>
                      ) : order.product_type === "gift" ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-gift">
                          {order.gift_kind === "package" ? "Package of visits" : "Gift card"}{order.gift_recipient_name ? ` for ${String(order.gift_recipient_name)}` : ""}
                          {["paid", "completed"].includes(order.status) ? " · code emailed" : " · the code is emailed when the payment is confirmed"}
                        </p>
                      ) : order.check_in && order.check_out ? (
                        <p className="text-xs text-muted-foreground" data-testid="order-stay">
                          {order.product_type === "rental"
                            ? <>{formatDay(order.check_in)} → {formatDay(order.check_out)} · {order.nights} day{order.nights === 1 ? '' : 's'} · {order.rooms} {order.job_details ? 'machine' : 'vehicle'}{order.rooms === 1 ? '' : 's'}</>
                            : <>{formatDay(order.check_in)} → {formatDay(order.check_out)} · {order.nights} night{order.nights === 1 ? '' : 's'} · {order.rooms} room{order.rooms === 1 ? '' : 's'} · {order.guests} guest{order.guests === 1 ? '' : 's'}</>}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">{Number(order.item_count ?? 1) > 1 ? `${String(order.item_count)} items · ${order.quantity} units` : (orderAmount(order) ?? t('orders.qty', { qty: order.quantity }))}</p>
                      )}
                    </div>
                  </div>
                  <TransportLines details={order.transport_details} />
                  <JobLines details={order.job_details} />
                  <FarmLines details={order.job_details} />
                  <OrderBreakdown order={order} loadItems />

                  {/* Status row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge data-page-guide="orders-status-badge" variant="outline" className={`text-xs ${cfg.color}`}>
                      <Icon className="w-3 h-3 mr-1" />{order.status === "requested" && NO_PRICE_KINDS.has(String(order.product_type)) ? "Request: awaiting reply" : isBooking && order.deposit_amount && order.status === "paid" ? "Deposit paid" : t(cfg.label)}
                    </Badge>

                    <ReturnBadge orderId={order.id} isSeller={isSelling} />

                    <div className="ml-auto flex items-center gap-2 flex-wrap">
                      {(isSelling ? order.buyer_id : order.seller_id) && (
                        <button type="button" onClick={() => messageAbout(order)} disabled={chat.busy}
                          className="flex items-center gap-1 text-xs text-primary hover:text-primary font-medium px-2 py-1 rounded-full hover:bg-primary-subtle transition-colors">
                          <MessageCircle className="w-3 h-3" aria-hidden="true" /> {isSelling ? t('orders.messageBuyer') : t('orders.messageSeller')}
                        </button>
                      )}
                      {/* Invoice */}
                      {order.status === "completed" && (
                        <button
                          onClick={() => { void generateInvoice(order); }}
                          className="flex items-center gap-1 text-xs text-primary hover:text-primary font-medium px-2 py-1 rounded-full hover:bg-primary-subtle transition-colors"
                          data-page-guide="orders-invoice-btn"                        >
                          <FileDown className="w-3 h-3" /> {t('orders.invoice')}
                        </button>
                      )}

                      {/* Seller: advance status */}
                      {isSelling && next && (
                        <Button data-page-guide="orders-seller-actions" size="sm" variant="outline" className="h-7 text-xs rounded-full"
                          onClick={() => updateStatus(order.id, next)}>
                          {NEXT_LABEL.has(next) ? t(`orders.next.${next}`) : next}
                        </Button>
                      )}

                      {/* Request to order: the seller sets the price or declines; the buyer waits */}
                      {isSelling && order.status === "requested" && (
                        <RequestPricing order={order} onUpdated={(updated) => setOrders(prev => prev.map(o => o.id === order.id ? { ...o, ...updated } : o))} />
                      )}
                      {!isSelling && order.status === "requested" && (
                        <span className="text-xs text-muted-foreground">{order.waitlisted ? "On the waiting list" : order.product_type === "admission" ? "Waiting for the school's reply" : order.product_type === "enquiry" ? "The business will call you" : t('orders.waitingPrice')}</span>
                      )}

                      {/* Direct payment: seller confirms; buyer reports */}
                      {isSelling && ["awaiting_payment", "payment_reported"].includes(order.status) && (
                        <Button size="sm" className="h-7 text-xs rounded-full" onClick={() => directAction(order.id, "confirm-payment")}>
                          {isBooking && order.deposit_amount ? "Confirm deposit received" : t('orders.confirmPayment')}
                        </Button>
                      )}
                      {isSelling && order.status === "payment_reported" && (
                        <Button size="sm" variant="outline" className="h-7 text-xs rounded-full" onClick={() => directAction(order.id, "reject-payment")}>
                          {t('orders.notReceived')}
                        </Button>
                      )}
                      {order.has_receipt && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs rounded-full" onClick={() => viewReceipt(order.id)}>
                          {t('orders.viewReceipt')}
                        </Button>
                      )}
                      {!isSelling && order.status === "awaiting_payment" && (
                        <Button size="sm" className="h-7 text-xs rounded-full" onClick={() => directAction(order.id, "report-payment")}>
                          {isBooking && order.deposit_amount ? <>I&apos;ve paid the deposit</> : t('orderStatus.paid')}
                        </Button>
                      )}

                      {/* Bookings: the business marks attended or no-show; the customer can cancel before the time */}
                      {isBooking && isSelling && started && ["awaiting_payment", "payment_reported", "paid", "confirmed"].includes(order.status) && (
                        <Button size="sm" className="h-7 text-xs rounded-full" onClick={() => bookingAction(order.id, "attended")}>Attended</Button>
                      )}
                      {isBooking && isSelling && started && ["requested", "awaiting_payment", "payment_reported", "paid", "confirmed"].includes(order.status) && (
                        <Button size="sm" variant="outline" className="h-7 text-xs rounded-full" onClick={() => bookingAction(order.id, "no-show")}>No-show</Button>
                      )}
                      {order.product_type === "gift" && isSelling && ["paid", "completed"].includes(order.status) && (
                        <Button size="sm" variant="outline" className="h-7 text-xs rounded-full"
                          onClick={() => { void resendGiftCode(order.id).then((r) => toast.success(`A new code ending ${r.code_last4} was emailed`)).catch(() => toast.error("Could not re-send the code")); }}>
                          Re-send code
                        </Button>
                      )}
                      {isBooking && !isSelling && !started && ["requested", "awaiting_payment", "payment_reported", "confirmed"].includes(order.status) && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs rounded-full text-destructive" onClick={() => bookingAction(order.id, "cancel-booking", { title: t('confirmDialog.cancelBooking.title'), description: t('confirmDialog.cannotUndo') })}>Cancel booking</Button>
                      )}

                      {order.product_type === "enrolment" && !isSelling && ["requested", "awaiting_payment", "confirmed"].includes(order.status)
                        && (!order.event_date || String(order.event_date).slice(0, 10) >= new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" })) && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs rounded-full text-destructive" data-testid="cancel-enrolment" onClick={() => bookingAction(order.id, "cancel-booking", order.waitlisted ? { title: t('confirmDialog.leaveWaitlist.title') } : { title: t('confirmDialog.cancelEnrolment.title'), description: t('confirmDialog.cannotUndo') })}>
                          {order.waitlisted ? "Leave the waiting list" : "Cancel enrolment"}
                        </Button>
                      )}

                      {/* Cancel */}
                      {!isBooking && (["pending", "awaiting_payment"].includes(order.status) || (isSelling && order.status === "payment_reported")) && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs rounded-full text-destructive"
                          onClick={() => updateStatus(order.id, "cancelled")}>
                          {t('orders.cancel')}
                        </Button>
                      )}

                      {/* Buyer: return */}
                      {canReturn && (
                        <button
                          onClick={() => toggleReturn(order.id)}
                          data-page-guide="orders-return-btn"
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded-full hover:bg-secondary transition-colors"
                        >
                          <RotateCcw className="w-3 h-3" /> {t('orders.return')}
                        </button>
                      )}

                      {/* Expand tracking / details */}
                      <button
                        type="button"
                        onClick={() => toggleExpand(order.id)}
                        data-page-guide="orders-detail-expand"
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? t('orders.hideDetails') : t('orders.showDetails')}
                        className="p-1 rounded-full hover:bg-secondary transition-colors text-muted-foreground"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" aria-hidden="true" /> : <ChevronDown className="w-4 h-4" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  {/* Delivery address */}
                  {order.delivery_address && (
                    <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                      <Truck className="w-3 h-3" />{order.delivery_address}
                    </p>
                  )}
                  {/* Direct payment: what the buyer reported, and how to reach a guest buyer */}
                  {order.payment_reference && (
                    <p className="text-xs text-muted-foreground mt-1">{t('orders.paymentReference')} <span className="font-mono">{order.payment_reference}</span></p>
                  )}
                  {isSelling && (order.buyer_phone || order.buyer_email) && (
                    <p className="text-xs text-muted-foreground mt-1">{t('orders.contact', { contact: [order.buyer_phone, order.buyer_email].filter(Boolean).join(" · ") })}</p>
                  )}
                  {/* What a request says (quotes, applications, catering: Professional Services audit F-002, F-005). */}
                  {isSelling && order.notes && <OrderNotes notes={String(order.notes)} />}
                </div>

                {/* Expanded section: Delivery Timeline + Return actions */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden px-4 pb-4"
                    >
                      {/* Delivery tracking: only for something that is delivered */}
                      {!NOT_DELIVERED_KINDS.has(String(order.product_type)) && (
                        <div data-page-guide="orders-delivery-timeline">
                          <DeliveryTimeline orderId={order.id} isSeller={isSelling} />
                        </div>
                      )}

                      {/* Seller: return action panel */}
                      {isSelling && (
                        <SellerReturnActions orderId={order.id} onActioned={() => loadOrders(user, tab)} />
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Buyer: rate the business once the order is completed */}
                {!isSelling && order.status === "completed" && order.business_id && (
                  <div className="px-4 pb-4">
                    <RateBusinessPrompt businessId={String(order.business_id)} businessName={order.business_name ? String(order.business_name) : order.seller_id ? nameMap[order.seller_id] : null} />
                  </div>
                )}

                {/* Inline return form for buyer */}
                <AnimatePresence>
                  {showReturn[order.id] && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden px-4 pb-4"
                    >
                      <ReturnRequestForm
                        order={order}
                        onSubmitted={() => {
                          toggleReturn(order.id);
                          loadOrders(user, tab);
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { DeliveryTimeline };

type OrderTab = 'selling' | 'buying';

export default function OrdersPage() {
  return <ErrorBoundary><Orders /></ErrorBoundary>;
}
