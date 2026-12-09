'use client'
/**
 * PurchaseModal — the Buy view. NodBusiness never holds funds
 * (docs/decisions/platform-model-decisions.md §2): the buyer sees the seller's
 * business details and payment accounts, places an order (no account needed),
 * pays the seller directly, then reports the payment from their private order
 * page (/order/<token>). Only the seller confirms the payment.
 *
 * Items typed into a website section (a service, a package…) are not catalogue
 * products, so they are requested instead: the seller sets the price, then the
 * buyer pays the same way (POST /api/direct-orders/requests).
 *
 * Rendered into <body> through a portal: business pages animate their
 * content with transforms, which would otherwise trap this fixed overlay
 * inside the page column instead of covering the screen.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAccountPrefill } from "@/lib/useAccountPrefill";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { X, ShoppingBag, Check, Loader2, Copy, Phone, Mail, MapPin, CreditCard, MessageCircle } from "lucide-react";
import { findOrCreateConversation } from "@/lib/messaging";
import client from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Trans, useTranslation } from "react-i18next";
import { tx } from "@/lib/tx";

interface PurchaseModalProps {
  item: {
    id?: string;
    title: string;
    description?: string;
    /** Number or decimal string ("100.00") as the API sends it. */
    price?: number | string | null;
    currency?: string;
    images?: string | null;
    product_type?: string;
    /** The price as written on the website, e.g. "From 2,100 ETB" (website items only). */
    listed_price?: string | null;
  };
  seller: {
    user_id: string;
    business_name?: string;
    display_name?: string;
  };
  buyer?: {
    id?: string;
    full_name?: string;
    email?: string;
  };
  /** Lets items typed into a showroom section (not catalogue products) show the seller's details. */
  showroomId?: string;
  /** Same, for a business profile page (no showroom). */
  businessId?: string | null;
  /** Starting quantity, e.g. from the cart. */
  initialQuantity?: number;
  onClose: () => void;
  onPurchased?: () => void;
  partnershipCode?: string;
}

export interface PaymentAccount { id: string; method: string; provider_name: string; account_name: string; account_number: string; instructions: string | null }
interface SellerDetails {
  business: { id?: string; business_name?: string; business_logo_url?: string | null; business_contact_phone?: string | null; business_contact_email?: string | null; business_address?: string | null; pickup_address?: string | null } | null;
  payment_accounts: PaymentAccount[];
  payment_window_days?: number;
}

const METHOD_LABEL: Record<string, string> = { bank: 'checkout.method.bank', mobile_money: 'checkout.method.mobileMoney', other: 'checkout.method.other' };

function copy(text: string) {
  navigator.clipboard?.writeText(text)
    .then(() => toast.success(tx('checkout.accountCopied', 'Account number copied')))
    .catch(() => toast.error(tx('checkout.copyFailed', 'Could not copy')));
}

export function PaymentAccountList({ accounts }: { accounts: PaymentAccount[] }) {
  const { t } = useTranslation();
  return (
    <ul className="space-y-2">
      {accounts.map((a) => (
        <li key={a.id} className="rounded-xl border border-border/50 bg-background p-3">
          <p className="text-xs text-muted-foreground">{METHOD_LABEL[a.method] ? t(METHOD_LABEL[a.method]) : a.method} · {a.provider_name}</p>
          <p className="text-sm font-medium">{a.account_name}</p>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm break-all">{a.account_number}</span>
            <button type="button" onClick={() => copy(a.account_number)} className="shrink-0 rounded-full p-1.5 hover:bg-secondary" aria-label={t('checkout.copyAccount', { provider: a.provider_name })}>
              <Copy className="w-4 h-4" />
            </button>
          </div>
          {a.instructions && <p className="text-xs text-muted-foreground mt-1">{a.instructions}</p>}
        </li>
      ))}
    </ul>
  );
}

/**
 * A random key for the Idempotency-Key header (A-Z a-z 0-9 . _ : -). Guests send
 * it too, and the API needs at least 32 characters from a guest because the key
 * is their only scope (DECISIONS 2026-12-09 App batch, decision 9): a UUID is 36,
 * the fallback 64 hex characters.
 */
export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export default function PurchaseModal({ item, seller, buyer, showroomId, businessId, initialQuantity, onClose, onPurchased, partnershipCode }: PurchaseModalProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<'details' | 'contact' | 'done'>('details');
  const [details, setDetails] = useState<SellerDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [quantity, setQuantity] = useState(Math.max(1, Math.floor(initialQuantity ?? 1)));
  const [processing, setProcessing] = useState(false);
  const [contact, setContact] = useState({ name: buyer?.full_name ?? '', phone: '', email: buyer?.email ?? '', address: '', notes: '' });
  useAccountPrefill(buyer, setContact);
  // A retried order (Idempotency-Key replay) gets the same private link back. access_token
  // is null only for a replay of an order placed before links were derived from the key;
  // the buyer then opens it from Orders.
  const [placed, setPlaced] = useState<{ access_token: string | null; details: SellerDetails } | null>(null);
  // One Idempotency-Key per checkout attempt: a resend of the same order (double tap,
  // retry after a token refresh or a dropped connection) reuses it, so the API returns
  // the first order instead of creating another. A changed order gets a new key.
  const orderAttempt = useRef<{ signature: string; key: string } | null>(null);

  const router = useRouter();
  const pathname = usePathname();
  const [messaging, setMessaging] = useState(false);
  const isProduct = !!item.id;
  // Website items have no product: the buyer requests them and the seller sets the price.
  const isRequest = !isProduct;
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  // Escape closes; the page behind does not scroll while the dialog is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);
  // A card linked to a product may show an old price: always show the product as it is now.
  const [live, setLive] = useState<{ title?: string; price?: number | string; currency?: string; status?: string } | null>(null);
  useEffect(() => {
    if (!item.id) return;
    let cancelled = false;
    client.get(`/api/products/${encodeURIComponent(item.id)}`)
      .then(({ data }) => { if (!cancelled) setLive(data as typeof live); })
      .catch(() => { if (!cancelled) setLive({ status: 'unavailable' }); });
    return () => { cancelled = true; };
  }, [item.id]);
  const unavailable = isProduct && live !== null && live.status !== 'active';
  const title = live?.title ?? item.title;
  const unitPrice = Number(live?.price ?? item.price ?? 0);
  const total = useMemo(() => Math.round(unitPrice * quantity * 100) / 100, [unitPrice, quantity]);
  const currency = live?.currency ?? item.currency ?? 'ETB';
  const sellerName = details?.business?.business_name ?? seller.business_name ?? seller.display_name ?? t('checkout.theSeller');

  useEffect(() => {
    const query = item.id ? `product_id=${encodeURIComponent(item.id)}`
      : showroomId ? `showroom_id=${encodeURIComponent(showroomId)}`
      : businessId ? `business_id=${encodeURIComponent(businessId)}`
      : seller.user_id ? `seller_id=${encodeURIComponent(seller.user_id)}` : null;
    if (!query) { setLoadingDetails(false); return; }
    client.get<SellerDetails>(`/api/direct-orders/checkout-info?${query}`)
      .then(({ data }) => setDetails(data))
      .catch(() => setDetails(null))
      .finally(() => setLoadingDetails(false));
  }, [item.id, showroomId, businessId, seller.user_id]);

  const accounts = details?.payment_accounts ?? [];
  const contactValid = !!contact.name.trim()
    && /^\+?[0-9\s-]{7,20}$/.test(contact.phone.trim())
    && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email.trim());

  const placeOrder = async () => {
    setProcessing(true);
    try {
      const contactFields = {
        quantity,
        buyer_name: contact.name.trim(),
        buyer_phone: contact.phone.trim(),
        buyer_email: contact.email.trim(),
        delivery_address: contact.address.trim() || undefined,
        notes: contact.notes.trim() || undefined,
      };
      if (isRequest) {
        const scope = showroomId ? { showroom_id: showroomId } : businessId ? { business_id: businessId } : { seller_id: seller.user_id };
        const { data } = await client.post('/api/direct-orders/requests', { ...scope, item_title: item.title, ...contactFields });
        setPlaced({ access_token: data.access_token, details: { business: data.business, payment_accounts: data.payment_accounts } });
        setStep('done');
        onPurchased?.();
        return;
      }
      const signature = `${item.id}:${quantity}`;
      if (orderAttempt.current?.signature !== signature) orderAttempt.current = { signature, key: newIdempotencyKey() };
      const { data } = await client.post('/api/direct-orders', {
        product_id: item.id,
        quantity,
        buyer_name: contact.name.trim(),
        buyer_phone: contact.phone.trim(),
        buyer_email: contact.email.trim(),
        delivery_address: contact.address.trim() || undefined,
        notes: contact.notes.trim() || undefined,
        partnership_code: partnershipCode,
      }, { headers: { 'Idempotency-Key': orderAttempt.current.key } });
      setPlaced({ access_token: data.access_token, details: { business: data.business, payment_accounts: data.payment_accounts } });
      setStep('done');
      onPurchased?.();
    } catch (err: any) {
      toast.error(err?.error ?? (isRequest ? t('checkout.requestFailed') : t('checkout.orderFailed')));
    } finally {
      setProcessing(false);
    }
  };

  const business = details?.business;
  const isOwnItem = !!buyer?.id && buyer.id === seller.user_id;

  // No payment method yet: the buyer can still reach the seller instead of a dead end (audit UX-08).
  const messageSeller = async () => {
    if (!buyer?.id || messaging) return;
    setMessaging(true);
    try {
      const conv = await findOrCreateConversation({ id: buyer.id }, seller.user_id, sellerName);
      if (conv) { onClose(); router.push(`/messages/${conv.id}`); }
    } catch {
      toast.error(t('checkout.chatFailed', { seller: sellerName }));
    } finally {
      setMessaging(false);
    }
  };

  if (!mounted) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="dialog" aria-modal="true" aria-labelledby="purchase-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-card text-card-foreground p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="purchase-title" className="font-semibold flex items-center gap-2">
            {step === 'done' ? <Check className="w-5 h-5 text-success" /> : <ShoppingBag className="w-5 h-5 text-primary" />}
            {step === 'done' ? (isRequest ? t('checkout.requestSent') : t('checkout.orderPlaced')) : isRequest ? t('checkout.requestTitle') : t('checkout.buy')}
          </h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-secondary" aria-label={t('common.close')}><X className="w-5 h-5" /></button>
        </div>

        <div className="rounded-xl bg-secondary/40 p-3">
          <p className="font-medium">{title}</p>
          {isRequest
            ? <p className="text-sm text-muted-foreground">{item.listed_price ? `${t('checkout.listed', { price: item.listed_price })} · ` : ''}{t('checkout.priceConfirmedFirst')}</p>
            : unitPrice > 0 && <p className="text-sm text-muted-foreground">{t('checkout.each', { price: `${unitPrice.toLocaleString()} ${currency}` })}</p>}
        </div>

        {step === 'details' && (
          <>
            <section aria-label={t('checkout.seller')} className="space-y-1 text-sm">
              <p className="font-medium">{t('checkout.soldBy', { seller: sellerName })}</p>
              {business?.business_contact_phone && <p className="flex items-center gap-2 text-muted-foreground"><Phone className="w-4 h-4" /> {business.business_contact_phone}</p>}
              {business?.business_contact_email && <p className="flex items-center gap-2 text-muted-foreground"><Mail className="w-4 h-4" /> {business.business_contact_email}</p>}
              {business?.business_address && <p className="flex items-center gap-2 text-muted-foreground"><MapPin className="w-4 h-4" /> {business.business_address}</p>}
            </section>

            <section aria-label={t('checkout.howToPay')} className="space-y-2">
              <p className="text-sm font-medium flex items-center gap-2"><CreditCard className="w-4 h-4" /> {t('checkout.payDirectly')}</p>
              {loadingDetails ? (
                <p className="text-sm text-muted-foreground"><Loader2 className="inline w-4 h-4 animate-spin mr-1" />{t('checkout.loadingPayment')}</p>
              ) : accounts.length ? (
                <>
                  <PaymentAccountList accounts={accounts} />
                  <p className="text-xs text-muted-foreground">{t('checkout.neverHolds', { seller: sellerName })}</p>
                </>
              ) : (
                <div role="status" className="space-y-3 rounded-xl border border-border/60 bg-secondary/30 p-3">
                  {isOwnItem ? (
                    <>
                      <p className="text-sm">{t('checkout.ownNoPayment')}</p>
                      <Button asChild className="w-full rounded-full">
                        <Link href={business?.id ? `/business/edit?id=${encodeURIComponent(business.id)}` : '/business/create'} onClick={onClose}>
                          {business?.id ? t('checkout.addPaymentMethod') : t('checkout.createBusiness')}
                        </Link>
                      </Button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm">{t('checkout.sellerNoPayment', { seller: sellerName })}</p>
                      {buyer?.id ? (
                        <Button onClick={messageSeller} disabled={messaging} className="w-full rounded-full">
                          {messaging ? <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" /> : <MessageCircle className="w-4 h-4 mr-2" aria-hidden="true" />}
                          {t('checkout.messageSeller', { seller: sellerName })}
                        </Button>
                      ) : (
                        <Button asChild className="w-full rounded-full">
                          <Link href={`/login?return=${encodeURIComponent(pathname || '/')}`} onClick={onClose}>{t('checkout.signInToMessage', { seller: sellerName })}</Link>
                        </Button>
                      )}
                    </>
                  )}
                </div>
              )}
            </section>

            {isRequest && !loadingDetails && (
              <>
                <p className="text-xs text-muted-foreground">{t('checkout.requestNote', { seller: sellerName })}</p>
                <div className="flex items-center justify-between">
                  <Label htmlFor="purchase-qty">{t('checkout.quantity')}</Label>
                  <Input id="purchase-qty" type="number" min={1} max={10000} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(10000, Number(e.target.value) || 1)))} className="w-24 h-10" />
                </div>
                <Button onClick={() => setStep('contact')} className="w-full rounded-full">{t('checkout.continue')}</Button>
              </>
            )}

            {unavailable && (
              <p role="status" className="text-sm text-destructive">{t('checkout.unavailable', { seller: sellerName })}</p>
            )}

            {isProduct && !unavailable && accounts.length > 0 && (
              <>
                <div className="flex items-center justify-between">
                  <Label htmlFor="purchase-qty">{t('checkout.quantity')}</Label>
                  <Input id="purchase-qty" type="number" min={1} max={10000} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(10000, Number(e.target.value) || 1)))} className="w-24 h-10" />
                </div>
                {unitPrice > 0 && <p className="text-right font-semibold">{t('checkout.total', { amount: `${total.toLocaleString()} ${currency}` })}</p>}
                <Button onClick={() => setStep('contact')} className="w-full rounded-full">{t('checkout.continue')}</Button>
              </>
            )}
          </>
        )}

        {step === 'contact' && (
          <>
            <p className="text-sm text-muted-foreground">{isRequest ? t('checkout.noAccountRequest') : t('checkout.noAccountOrder')}</p>
            <div className="space-y-3">
              <div><Label htmlFor="buyer-name">{t('checkout.name')}</Label><Input id="buyer-name" autoComplete="name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} maxLength={200} className="mt-1 h-11" /></div>
              <div><Label htmlFor="buyer-phone">{t('checkout.phone')}</Label><Input id="buyer-phone" type="tel" autoComplete="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
              <div><Label htmlFor="buyer-email">{t('checkout.email')}</Label><Input id="buyer-email" type="email" autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} maxLength={320} className="mt-1 h-11" /></div>
              <div><Label htmlFor="buyer-address">{t('checkout.address')}</Label><Input id="buyer-address" autoComplete="street-address" value={contact.address} onChange={(e) => setContact({ ...contact, address: e.target.value })} maxLength={2000} className="mt-1 h-11" /></div>
              <div><Label htmlFor="buyer-notes">{t('checkout.note')}</Label><Input id="buyer-notes" value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} maxLength={2000} className="mt-1 h-11" /></div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('details')} className="flex-1 rounded-full" disabled={processing}>{t('common.back')}</Button>
              <Button onClick={placeOrder} disabled={!contactValid || processing} className="flex-1 rounded-full">
                {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : isRequest ? t('checkout.sendRequest') : unitPrice > 0 ? t('checkout.placeOrderTotal', { amount: `${total.toLocaleString()} ${currency}` }) : t('checkout.placeOrder')}
              </Button>
            </div>
          </>
        )}

        {step === 'done' && placed && isRequest && (
          <>
            <ol className="list-decimal list-inside space-y-1 text-sm">
              <li>{t('checkout.req.step1', { seller: sellerName })}</li>
              <li>{t('checkout.req.step2')}</li>
              <li><Trans i18nKey="checkout.req.step3" values={{ seller: sellerName }} components={{ b: <strong /> }} /></li>
            </ol>
            <p className="text-xs text-muted-foreground">{t('checkout.emailedRequest')}</p>
            <Link href={`/order/${placed.access_token}`} className="flex w-full items-center justify-center rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{t('checkout.openRequest')}</Link>
          </>
        )}

        {step === 'done' && placed && !isRequest && (
          <>
            <ol className="list-decimal list-inside space-y-1 text-sm">
              <li>{unitPrice > 0 ? t('checkout.order.step1Amount', { seller: sellerName, amount: `${total.toLocaleString()} ${currency}` }) : t('checkout.order.step1', { seller: sellerName })}</li>
              <li><Trans i18nKey="checkout.order.step2" components={{ b: <strong /> }} /></li>
              <li>{t('checkout.order.step3', { seller: sellerName })}</li>
            </ol>
            <PaymentAccountList accounts={placed.details.payment_accounts} />
            {placed.details.business?.pickup_address && (
              <p className="text-sm"><MapPin className="inline w-4 h-4 mr-1" />{t('checkout.pickup', { address: placed.details.business.pickup_address })}</p>
            )}
            <p className="text-xs text-muted-foreground">{t('checkout.emailedOrder')}</p>
            <Link href={placed.access_token ? `/order/${placed.access_token}` : '/orders'} className="flex w-full items-center justify-center rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{t('checkout.openOrder')}</Link>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
