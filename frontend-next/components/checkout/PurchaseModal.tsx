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
 * Business & Commerce audit 2026-11-27: the buyer picks an option (size,
 * colour…) with buttons, chooses pickup or a delivery area, can enter the
 * seller's coupon code, and sees the full price (items, discount, delivery,
 * total) from POST /api/direct-orders/quote before ordering. With `cartItems`
 * it checks out several products from one shop as one order (POST /cart).
 * Every price comes from the server; the browser only shows it.
 *
 * Rendered into <body> through a portal: business pages animate their
 * content with transforms, which would otherwise trap this fixed overlay
 * inside the page column instead of covering the screen.
 */
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { priceForPicks, type ChoiceList } from '@/lib/itemChoices';
import React, { useEffect, useMemo, useState, useRef } from "react";
import { useDialogFocus } from "@/hooks/useDialogFocus";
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
import { DECIMAL_UNITS, MAX_AMOUNT, MAX_REPEAT_WEEKS, maxDecimals, ORDER_DAY_AHEAD, PREORDER_DAYS_AHEAD, addisDay, amountText, availabilityText, itemRules, unitName, type FarmItem } from "@/lib/agriculture";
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
    /** Website items sold by a unit (Agriculture & Farming audit F-002 to F-005). */
    farm?: FarmItem;
    /** Sizes, colours or other choices on a website item (reference-sites review, Dec 2026). */
    choices?: ChoiceList[];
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
  /** Several products from one shop, checked out as one order (cart, audit F-003). */
  cartItems?: CartLine[];
  onClose: () => void;
  onPurchased?: () => void;
  partnershipCode?: string;
}

export interface CartLine { product_id: string; title: string; quantity: number; price?: number | string | null; variant_id?: string | null }
interface ProductOption { id: string; name: string; value: string; price: number | null; in_stock: boolean }
interface DeliveryZone { id: string; name: string; fee: number; free_over: number | null; eta_text: string | null }
interface Quote {
  currency: string; subtotal: number; discount: number; coupon_code: string | null;
  delivery_method: 'pickup' | 'delivery' | null; delivery_zone: string | null; delivery_fee: number; total: number;
  items: Array<{ title: string; variant_label: string | null; quantity: number; line_total: number }>;
}
type Features = { coupons?: boolean; variants?: boolean; delivery?: boolean; multi_item?: boolean };

export interface PaymentAccount { id: string; method: string; provider_name: string; account_name: string; account_number: string; instructions: string | null }
interface SellerDetails {
  business: { id?: string; business_name?: string; business_logo_url?: string | null; business_contact_phone?: string | null; business_contact_email?: string | null; business_address?: string | null; pickup_address?: string | null; legal_name?: string | null; return_policy?: string | null } | null;
  payment_accounts: PaymentAccount[];
  payment_window_days?: number;
  features?: Features;
  delivery?: { pickup: boolean; zones: DeliveryZone[] } | null;
  options?: ProductOption[];
}

const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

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

// Moved to lib/idempotencyKey.ts so other screens can use it without this dialog; re-exported for existing imports.
import { newIdempotencyKey } from '@/lib/idempotencyKey';
export { newIdempotencyKey };

export default function PurchaseModal({ item, seller, buyer, showroomId, businessId, initialQuantity, cartItems, onClose, onPurchased, partnershipCode }: PurchaseModalProps) {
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
  const [placed, setPlaced] = useState<{ access_token: string | null; details: SellerDetails; total?: number } | null>(null);
  const isCart = !!cartItems && cartItems.length > 0;
  // Choices priced by the server (audit F-004 to F-006).
  const [variantId, setVariantId] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<{ method: 'pickup' | 'delivery'; zoneId: string | null } | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [quoting, setQuoting] = useState(false);

  // Farm selling options on a website item: unit, minimum, season, day, repeat (Agriculture F-002 to F-005).
  const farm = !item.id && !isCart && item.farm ? itemRules(item.farm) : null;
  const unit = farm?.unit ?? null;
  const decimals = !!unit && DECIMAL_UNITS.has(unit);
  const [amountInput, setAmountInput] = useState(String(farm?.minOrder ?? Math.max(1, Math.floor(initialQuantity ?? 1))));
  const amountValue = Number(amountInput);
  const amountError = !unit ? ''
    : !(amountValue > 0) || (!decimals && !Number.isInteger(amountValue)) || !maxDecimals(amountValue, 2)
      ? (decimals ? `Enter how many ${unitName(unit, 2)} (up to 2 decimals)` : `Enter a whole number of ${unitName(unit, 2)}`)
      : amountValue > MAX_AMOUNT ? `Up to ${amountText(MAX_AMOUNT, unit)} in one order`
      : farm?.minOrder && amountValue < farm.minOrder ? `The minimum order is ${amountText(farm.minOrder, unit)}` : '';
  const preorderFrom = farm?.availability === 'preorder' && farm.availableFrom && farm.availableFrom > addisDay(0) ? farm.availableFrom : null;
  const [orderDay, setOrderDay] = useState('');
  const [orderMethod, setOrderMethod] = useState<'' | 'pickup' | 'delivery'>('');
  const [repeatOn, setRepeatOn] = useState(false);
  const [repeatEvery, setRepeatEvery] = useState<'day' | 'week'>('week');
  const [repeatWeeks, setRepeatWeeks] = useState(4);
  const deliveries = repeatOn ? (repeatEvery === 'day' ? repeatWeeks * 7 : repeatWeeks) : 1;
  // The day must be in the range the date picker offers; a typed date outside it is refused by the server.
  const dayMin = preorderFrom ?? addisDay(0);
  const dayMax = addisDay(preorderFrom ? PREORDER_DAYS_AHEAD : ORDER_DAY_AHEAD);
  const dayError = orderDay && (orderDay < dayMin || orderDay > dayMax) ? `Choose a day from ${dayMin} to ${dayMax}` : '';
  const farmReady = !farm || (!amountError && !dayError && (!repeatOn || !!orderDay));
  // Sizes, colours or other choices: one of each before Continue (reference-sites review, Dec 2026).
  const choicesOn = useFeatureFlag('item-choices', true);
  const choiceLists = choicesOn && !item.id && !isCart ? item.choices ?? [] : [];
  const [picks, setPicks] = useState<Record<string, string>>({});
  const picksReady = choiceLists.every((l) => !!picks[l.label]);
  // Price per size (owner decision 11 Dec 2026): the price of the picked size, else the item's price.
  const listedPrice = priceForPicks(choiceLists, picks) ?? item.listed_price;
  // One Idempotency-Key per checkout attempt: a resend of the same order (double tap,
  // retry after a token refresh or a dropped connection) reuses it, so the API returns
  // the first order instead of creating another. A changed order gets a new key.
  const orderAttempt = useRef<{ signature: string; key: string } | null>(null);

  const router = useRouter();
  const pathname = usePathname();
  const [messaging, setMessaging] = useState(false);
  const isProduct = !!item.id || isCart;
  // Website items have no product: the buyer requests them and the seller sets the price.
  const isRequest = !isProduct;
  const [mounted, setMounted] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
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
    if (!item.id || isCart) return;
    let cancelled = false;
    client.get(`/api/products/${encodeURIComponent(item.id)}`)
      .then(({ data }) => { if (!cancelled) setLive(data as typeof live); })
      .catch(() => { if (!cancelled) setLive({ status: 'unavailable' }); });
    return () => { cancelled = true; };
  }, [item.id, isCart]);
  const unavailable = !isCart && isProduct && live !== null && live.status !== 'active';
  const title = live?.title ?? item.title;
  const unitPrice = Number(live?.price ?? item.price ?? 0);
  const total = useMemo(() => Math.round(unitPrice * quantity * 100) / 100, [unitPrice, quantity]);
  const currency = live?.currency ?? item.currency ?? 'ETB';
  const sellerName = details?.business?.business_name ?? seller.business_name ?? seller.display_name ?? t('checkout.theSeller');

  useEffect(() => {
    const firstProduct = isCart ? cartItems![0].product_id : item.id;
    const query = firstProduct ? `product_id=${encodeURIComponent(firstProduct)}`
      : showroomId ? `showroom_id=${encodeURIComponent(showroomId)}`
      : businessId ? `business_id=${encodeURIComponent(businessId)}`
      : seller.user_id ? `seller_id=${encodeURIComponent(seller.user_id)}` : null;
    if (!query) { setLoadingDetails(false); return; }
    client.get<SellerDetails>(`/api/direct-orders/checkout-info?${query}`)
      .then(({ data }) => setDetails(data))
      .catch(() => setDetails(null))
      .finally(() => setLoadingDetails(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the first cart line names the shop; it does not change while open
  }, [item.id, showroomId, businessId, seller.user_id, isCart]);

  const accounts = details?.payment_accounts ?? [];
  const features: Features = details?.features ?? {};
  const options = useMemo(() => (!isCart && features.variants ? details?.options : undefined) ?? [], [isCart, features.variants, details?.options]);
  const zones = features.delivery ? details?.delivery?.zones ?? [] : [];
  const pickupOffered = features.delivery && !!details?.delivery?.pickup;
  const deliveryChoiceNeeded = zones.length > 0;
  const optionGroups = useMemo(() => {
    const groups = new Map<string, ProductOption[]>();
    for (const o of options) groups.set(o.name, [...(groups.get(o.name) ?? []), o]);
    return [...groups.entries()];
  }, [options]);
  const lines = useMemo(() => (isCart
    ? cartItems!.map((l) => ({ product_id: l.product_id, variant_id: l.variant_id ?? undefined, quantity: l.quantity }))
    : [{ product_id: item.id!, variant_id: variantId ?? undefined, quantity }]), [isCart, cartItems, item.id, variantId, quantity]);
  const choicesReady = (!options.length || !!variantId) && (!deliveryChoiceNeeded || (!!delivery && (delivery.method === 'pickup' || !!delivery.zoneId)));

  // The full price from the server whenever a choice changes (Baymard: show every cost before ordering).
  useEffect(() => {
    if (!isProduct || isRequest || loadingDetails || !accounts.length || !choicesReady) { setQuote(null); return; }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setQuoting(true);
      client.post<Quote>('/api/direct-orders/quote', {
        ...(isCart ? { items: lines } : lines[0]),
        coupon_code: couponCode || undefined,
        delivery_method: delivery?.method,
        delivery_zone_id: delivery?.method === 'delivery' ? delivery.zoneId ?? undefined : undefined,
      })
        .then(({ data }) => { if (!cancelled) { setQuote(data); setQuoteError(''); setCouponError(''); } })
        .catch((err: { error?: string; code?: string }) => {
          if (cancelled) return;
          setQuote(null);
          if (err?.code === 'COUPON_INVALID' || err?.code === 'COUPON_MINIMUM' || err?.code === 'COUPON_USED_UP') { setCouponError(err.error ?? 'That code does not work here'); setCouponCode(''); }
          // Only what the buyer must change blocks ordering; a lost connection keeps the
          // simple total and the server prices the order anyway.
          else if (err?.code) setQuoteError(err.error ?? 'Could not work out the price');
        })
        .finally(() => { if (!cancelled) setQuoting(false); });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- lines/delivery are derived from the listed values
  }, [JSON.stringify(lines), couponCode, delivery?.method, delivery?.zoneId, loadingDetails, accounts.length, choicesReady, isProduct, isRequest, isCart]);
  const shownTotal = quote?.total ?? total;
  const addressNeeded = delivery?.method === 'delivery' || (!!farm && orderMethod === 'delivery');
  const contactValid = !!contact.name.trim()
    && /^\+?[0-9\s-]{7,20}$/.test(contact.phone.trim())
    && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email.trim())
    && (!addressNeeded || !!contact.address.trim());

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
        const farmFields = farm ? {
          ...(unit ? { amount: amountValue, quantity: undefined } : {}),
          order_day: orderDay || undefined,
          order_method: orderMethod || undefined,
          repeat: repeatOn ? { every: repeatEvery, weeks: repeatWeeks } : undefined,
        } : {};
        const { data } = await client.post('/api/direct-orders/requests', { ...scope, item_title: item.title, ...(item.listed_price ? { listed_price: item.listed_price } : {}), ...contactFields, ...farmFields, ...(choiceLists.length ? { choices: picks } : {}) });
        setPlaced({ access_token: data.access_token, details: { business: data.business, payment_accounts: data.payment_accounts } });
        setStep('done');
        onPurchased?.();
        return;
      }
      const choices = {
        coupon_code: couponCode || undefined,
        delivery_method: delivery?.method,
        delivery_zone_id: delivery?.method === 'delivery' ? delivery.zoneId ?? undefined : undefined,
        buyer_name: contact.name.trim(),
        buyer_phone: contact.phone.trim(),
        buyer_email: contact.email.trim(),
        delivery_address: contact.address.trim() || undefined,
        notes: contact.notes.trim() || undefined,
      };
      const body = isCart ? { items: lines, ...choices } : { ...lines[0], ...choices, partnership_code: partnershipCode };
      const signature = JSON.stringify(body);
      if (orderAttempt.current?.signature !== signature) orderAttempt.current = { signature, key: newIdempotencyKey() };
      const headers = { headers: { 'Idempotency-Key': orderAttempt.current.key } };
      const { data } = isCart
        ? await client.post('/api/direct-orders/cart', body, headers)
        : await client.post('/api/direct-orders', body, headers);
      setPlaced({ access_token: data.access_token, details: { business: data.business, payment_accounts: data.payment_accounts }, total: data.pricing?.total });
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

  useDialogFocus(dialogRef, mounted);
  if (!mounted) return null;
  return createPortal(
    <div
      className="outline-none fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="purchase-title"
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
          {isCart ? (
            <>
              <p className="font-medium">{cartItems!.length} items from {sellerName}</p>
              <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground" data-testid="checkout-cart-lines">
                {cartItems!.map((l) => <li key={`${l.product_id}:${l.variant_id ?? ''}`}>{l.quantity}× {l.title}</li>)}
              </ul>
            </>
          ) : (
            <>
              <p className="font-medium">{title}</p>
              {isRequest
                ? <p className="text-sm text-muted-foreground" data-testid="request-listed">{listedPrice ? `Listed: ${listedPrice}${unit ? ` per ${unit}` : ''} · ` : ''}The seller confirms the price{unit ? ` per ${unit}` : ''} before you pay.</p>
                : unitPrice > 0 && <p className="text-sm text-muted-foreground">{t('checkout.each', { price: `${unitPrice.toLocaleString()} ${currency}` })}</p>}
            </>
          )}
        </div>

        {step === 'details' && (
          <>
            <section aria-label={t('checkout.seller')} className="space-y-1 text-sm">
              <p className="font-medium">{t('checkout.soldBy', { seller: sellerName })}</p>
              {business?.legal_name && business.legal_name !== sellerName && <p className="text-muted-foreground">{t('checkout.legalName', { name: business.legal_name })}</p>}
              {business?.business_contact_phone && <p className="flex items-center gap-2 text-muted-foreground"><Phone className="w-4 h-4" /> {business.business_contact_phone}</p>}
              {business?.business_contact_email && <p className="flex items-center gap-2 text-muted-foreground"><Mail className="w-4 h-4" /> {business.business_contact_email}</p>}
              {business?.business_address && <p className="flex items-center gap-2 text-muted-foreground"><MapPin className="w-4 h-4" /> {business.business_address}</p>}
              {business?.return_policy && (
                <details>
                  <summary className="min-h-10 cursor-pointer py-2 font-medium">{t('businessForm.details.returnPolicy')}</summary>
                  <p className="whitespace-pre-line break-words text-muted-foreground">{business.return_policy}</p>
                </details>
              )}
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
                        <Link href={business?.id ? `/business/edit?id=${encodeURIComponent(business.id)}#payment-accounts` : '/business/create'} onClick={onClose}>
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
                <p className="text-xs text-muted-foreground">Nothing is charged now. You get a private link; once {sellerName} confirms the price, it shows how to pay them.</p>
                {choiceLists.map((list, li) => (
                  <fieldset key={list.label} className="space-y-1.5" data-testid="item-choice">
                    <legend className="text-sm font-medium">{list.label}</legend>
                    <div className="flex flex-wrap gap-2">
                      {list.values.map((v) => {
                        const on = picks[list.label] === v;
                        return (
                          <label key={v} className={`inline-flex min-h-10 cursor-pointer items-center rounded-full border px-4 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-secondary'}`}>
                            <input type="radio" className="sr-only" name={`item-choice-${li}`} value={v} checked={on} onChange={() => setPicks((p) => ({ ...p, [list.label]: v }))} />
                            {v}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
                {unit ? (
                  <div className="space-y-1" data-testid="farm-amount">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="purchase-qty">How many {unitName(unit, 2)}</Label>
                      <div className="flex items-center gap-2">
                        <Input id="purchase-qty" type="number" inputMode={decimals ? 'decimal' : 'numeric'} min={farm?.minOrder ?? (decimals ? 0.01 : 1)} step={decimals ? 0.01 : 1}
                          value={amountInput} onChange={(e) => setAmountInput(e.target.value)} aria-invalid={!!amountError} aria-describedby="purchase-qty-help" className="w-28 h-10" />
                        <span className="text-sm text-muted-foreground">{unit}</span>
                      </div>
                    </div>
                    <p id="purchase-qty-help" className={`text-xs ${amountError ? 'text-destructive' : 'text-muted-foreground'}`} role={amountError ? 'alert' : undefined}>
                      {amountError || (farm?.minOrder ? `Minimum order: ${amountText(farm.minOrder, unit)}` : decimals ? 'You can order part amounts, e.g. 2.5' : '')}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <Label htmlFor="purchase-qty">{t('checkout.quantity')}</Label>
                    <Input id="purchase-qty" type="number" min={1} max={10000} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(10000, Number(e.target.value) || 1)))} className="w-24 h-10" />
                  </div>
                )}
                {farm && (
                  <>
                    {preorderFrom && <p role="status" className="rounded-lg bg-secondary/50 p-2 text-xs" data-testid="farm-preorder">{availabilityText(farm)}. Choose a day from then.</p>}
                    <fieldset className="space-y-2">
                      <legend className="text-sm font-medium">Pick-up or delivery (optional)</legend>
                      <div className="flex gap-2">
                        {(['pickup', 'delivery'] as const).map((m) => (
                          <label key={m} className="flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-xl border border-border/60 px-3 text-sm has-[:checked]:border-primary">
                            <input type="radio" name="farm-method" checked={orderMethod === m} onChange={() => setOrderMethod(m)} />
                            {m === 'pickup' ? 'Pick up' : 'Delivery'}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="farm-day">{repeatOn ? 'First day' : preorderFrom ? 'Day (from the pre-order date)' : 'Day (optional)'}</Label>
                      <Input id="farm-day" type="date" value={orderDay} min={dayMin} max={dayMax}
                        onChange={(e) => setOrderDay(e.target.value)} required={repeatOn} aria-invalid={!!dayError} aria-describedby={dayError ? 'farm-day-error' : undefined} className="w-44 h-10" />
                    </div>
                    {dayError && <p id="farm-day-error" role="alert" className="text-xs text-destructive">{dayError}</p>}
                    {farm.repeatable && (
                      <fieldset className="space-y-2 rounded-xl border border-border/50 p-3" data-testid="farm-repeat">
                        <legend className="sr-only">Repeat</legend>
                        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium">
                          <input type="checkbox" checked={repeatOn} onChange={(e) => setRepeatOn(e.target.checked)} />
                          Repeat this order
                        </label>
                        {repeatOn && (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <Label htmlFor="farm-every" className="text-xs">Every</Label>
                              <select id="farm-every" value={repeatEvery} onChange={(e) => setRepeatEvery(e.target.value as 'day' | 'week')} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm">
                                <option value="day">Day</option>
                                <option value="week">Week</option>
                              </select>
                            </div>
                            <div>
                              <Label htmlFor="farm-weeks" className="text-xs">For how many weeks</Label>
                              <select id="farm-weeks" value={repeatWeeks} onChange={(e) => setRepeatWeeks(Number(e.target.value))} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm">
                                {Array.from({ length: MAX_REPEAT_WEEKS }, (_, i) => i + 1).map((w) => <option key={w} value={w}>{w} week{w === 1 ? '' : 's'}</option>)}
                              </select>
                            </div>
                            <p className="col-span-2 text-xs text-muted-foreground">{deliveries} deliveries. The seller prices one, and the total covers them all.{!orderDay ? ' Choose the first day above.' : ''}</p>
                          </div>
                        )}
                      </fieldset>
                    )}
                  </>
                )}
                <Button onClick={() => setStep('contact')} disabled={!farmReady || !picksReady} className="w-full rounded-full">{t('checkout.continue')}</Button>
              </>
            )}

            {unavailable && (
              <p role="status" className="text-sm text-destructive">{t('checkout.unavailable', { seller: sellerName })}</p>
            )}

            {isProduct && !unavailable && accounts.length > 0 && (
              <>
                {optionGroups.map(([name, group]) => (
                  <fieldset key={name} className="space-y-2">
                    <legend className="text-sm font-medium">{name}</legend>
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={name}>
                      {group.map((o) => (
                        <button
                          key={o.id} type="button" role="radio" aria-checked={variantId === o.id} disabled={!o.in_stock}
                          onClick={() => setVariantId(o.id)}
                          className={`min-h-11 min-w-11 rounded-full border px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through ${variantId === o.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary'}`}
                        >
                          {o.value}{o.price !== null && o.price !== unitPrice ? ` · ${fmt(o.price)}` : ''}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                ))}
                {options.length > 0 && !variantId && <p className="text-xs text-muted-foreground">Choose {optionGroups.map(([n]) => n.toLowerCase()).join(' or ')} to see the price.</p>}

                {!isCart && (
                  <div className="flex items-center justify-between">
                    <Label htmlFor="purchase-qty">{t('checkout.quantity')}</Label>
                    <Input id="purchase-qty" type="number" min={1} max={10000} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(10000, Number(e.target.value) || 1)))} className="w-24 h-10" />
                  </div>
                )}

                {deliveryChoiceNeeded && (
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium">How do you want to get it?</legend>
                    {pickupOffered && (
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border/60 px-3 py-2 text-sm has-[:checked]:border-primary">
                        <input type="radio" name="delivery" checked={delivery?.method === 'pickup'} onChange={() => setDelivery({ method: 'pickup', zoneId: null })} />
                        <span className="flex-1">Pick up from {sellerName}</span><span className="text-muted-foreground">Free</span>
                      </label>
                    )}
                    {zones.map((z) => (
                      <label key={z.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border/60 px-3 py-2 text-sm has-[:checked]:border-primary">
                        <input type="radio" name="delivery" checked={delivery?.method === 'delivery' && delivery.zoneId === z.id} onChange={() => setDelivery({ method: 'delivery', zoneId: z.id })} />
                        <span className="flex-1">
                          Delivery: {z.name}
                          {(z.eta_text || z.free_over) && <span className="block text-xs text-muted-foreground">{[z.eta_text, z.free_over ? `Free over ${fmt(z.free_over)} ${currency}` : ''].filter(Boolean).join(' · ')}</span>}
                        </span>
                        <span className="text-muted-foreground">{z.fee > 0 ? `${fmt(z.fee)} ${currency}` : 'Free'}</span>
                      </label>
                    ))}
                  </fieldset>
                )}

                {features.coupons && (
                  <div className="space-y-1">
                    {couponCode ? (
                      <p className="flex items-center justify-between text-sm" data-testid="coupon-applied">
                        <span>Code <strong>{couponCode}</strong> applied</span>
                        <button type="button" className="text-xs underline" onClick={() => { setCouponCode(''); setCouponInput(''); }}>Remove</button>
                      </p>
                    ) : (
                      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const c = couponInput.trim().toUpperCase(); if (c) { setCouponError(''); setCouponCode(c); } }}>
                        <Label htmlFor="coupon" className="sr-only">Discount code</Label>
                        <Input id="coupon" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Discount code" maxLength={40} autoComplete="off" className="h-10" />
                        <Button type="submit" variant="outline" className="h-10 rounded-full" disabled={!couponInput.trim()}>Apply</Button>
                      </form>
                    )}
                    {couponError && <p role="alert" className="text-xs text-destructive">{couponError}</p>}
                  </div>
                )}

                {quote ? (
                  <dl className="space-y-1 rounded-xl border border-border/50 p-3 text-sm" aria-live="polite" data-testid="checkout-price">
                    <div className="flex justify-between"><dt className="text-muted-foreground">Items</dt><dd>{fmt(quote.subtotal)} {quote.currency}</dd></div>
                    {quote.discount > 0 && <div className="flex justify-between text-success"><dt>Discount ({quote.coupon_code})</dt><dd>−{fmt(quote.discount)} {quote.currency}</dd></div>}
                    {quote.delivery_method && <div className="flex justify-between"><dt className="text-muted-foreground">{quote.delivery_method === 'pickup' ? 'Pickup' : `Delivery (${quote.delivery_zone})`}</dt><dd>{quote.delivery_fee > 0 ? `${fmt(quote.delivery_fee)} ${quote.currency}` : 'Free'}</dd></div>}
                    <div className="flex justify-between border-t border-border/50 pt-1 font-semibold"><dt>Total</dt><dd>{fmt(quote.total)} {quote.currency}</dd></div>
                  </dl>
                ) : quoteError ? (
                  <p role="alert" className="text-sm text-destructive">{quoteError}</p>
                ) : quoting ? (
                  <p className="text-sm text-muted-foreground"><Loader2 className="inline w-4 h-4 animate-spin mr-1" />Working out the price…</p>
                ) : !isCart && unitPrice > 0 && choicesReady && <p className="text-right font-semibold">Total: {total.toLocaleString()} {currency}</p>}

                <Button onClick={() => setStep('contact')} disabled={!choicesReady || !!quoteError || quoting} className="w-full rounded-full">{t('checkout.continue')}</Button>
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
              <div><Label htmlFor="buyer-address">{addressNeeded ? 'Delivery address' : 'Delivery address (optional)'}</Label><Input id="buyer-address" autoComplete="street-address" required={addressNeeded} value={contact.address} onChange={(e) => setContact({ ...contact, address: e.target.value })} maxLength={2000} className="mt-1 h-11" /></div>
              <div><Label htmlFor="buyer-notes">{t('checkout.note')}</Label><Input id="buyer-notes" value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} maxLength={2000} className="mt-1 h-11" /></div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('details')} className="flex-1 rounded-full" disabled={processing}>{t('common.back')}</Button>
              <Button onClick={placeOrder} disabled={!contactValid || processing} className="flex-1 rounded-full">
                {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : isRequest ? t('checkout.sendRequest') : `Place order${shownTotal > 0 ? ` · ${fmt(shownTotal)} ${quote?.currency ?? currency}` : ''}`}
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
              <li>Pay {sellerName}{(placed.total ?? shownTotal) > 0 ? ` ${fmt(placed.total ?? shownTotal)} ${quote?.currency ?? currency}` : ''} using one of the accounts below.</li>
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
