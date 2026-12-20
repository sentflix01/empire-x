'use client';
/**
 * MenuOrderSheet — check out a basket of dishes from a website menu (Food &
 * Beverage audit F-002, F-004; flags menu_ordering, order_times). Builder A.
 * The visitor reviews the dishes, chooses pickup or a delivery area and when
 * it should be ready (inside the opening hours), and gives a name, phone and
 * email. The server prices everything again from the published menu and the
 * business is paid directly (by transfer, on collection or on delivery).
 */
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Check, Loader2, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import client from '@/lib/api/client';
import { addToBasket, type BasketLine } from '@/lib/menuBasket';
import { useSignedInContact, usePrefillSignedIn } from '@/lib/useSignedInContact';

interface Zone { id: string; name: string; fee: number; free_over: number | null; eta_text: string | null }
interface Quote { subtotal: number; delivery_fee: number; discount: number; total: number; currency: string }

interface Props {
  showroomId: string;
  businessName?: string;
  lines: BasketLine[];
  onChange: (lines: BasketLine[]) => void;
  onClose: () => void;
  onPlaced: () => void;
}

const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
const timeLabel = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa', weekday: 'short', hour: '2-digit', minute: '2-digit' });

export default function MenuOrderSheet({ showroomId, businessName, lines, onChange, onClose, onPlaced }: Props) {
  const [mounted, setMounted] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [pickupOffered, setPickupOffered] = useState(true);
  const [method, setMethod] = useState<'pickup' | 'delivery' | null>(null);
  const [zoneId, setZoneId] = useState('');
  const [times, setTimes] = useState<string[] | null | undefined>(undefined);
  const [readyAt, setReadyAt] = useState('');
  const me = useSignedInContact();
  const [contact, setContact] = useState({ name: me.name, phone: '', email: me.email, address: '', notes: '' });
  usePrefillSignedIn(setContact);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [code, setCode] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [timesReload, setTimesReload] = useState(0);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let live = true;
    client.get(`/api/direct-orders/checkout-info?showroom_id=${encodeURIComponent(showroomId)}`).then(({ data }) => {
      if (!live) return;
      const d = data?.features?.delivery ? data?.delivery : null;
      setZones(d?.zones ?? []);
      setPickupOffered(d ? d.pickup !== false : true);
      if (!d?.zones?.length) setMethod('pickup');
    }).catch(() => { if (live) setMethod('pickup'); });
    return () => { live = false; };
  }, [showroomId]);

  // Ready times; fetched again when a chosen time has passed meanwhile (review 2026-11-29).
  useEffect(() => {
    let live = true;
    client.get('/api/direct-orders/menu/times', { params: { showroom_id: showroomId } })
      .then(({ data }) => {
        if (!live) return;
        const list: string[] | null = data?.times ?? null;
        setTimes(list);
        setReadyAt((cur) => (list?.length ? (list.includes(cur) ? cur : list[0]) : ''));
      })
      .catch(() => { if (live) setTimes(null); });
    return () => { live = false; };
  }, [showroomId, timesReload]);

  const items = useMemo(() => lines.map((l) => ({ dish: l.dish, group: l.group, quantity: l.quantity })), [lines]);
  const deliveryReady = method === 'pickup' || (method === 'delivery' && !!zoneId);

  useEffect(() => {
    if (!items.length) { setQuote(null); return; }
    let live = true;
    client.post('/api/direct-orders/menu/quote', {
      showroom_id: showroomId, items,
      ...(deliveryReady ? { delivery_method: method, delivery_zone_id: method === 'delivery' ? zoneId : undefined } : {}),
      ...(appliedCode ? { coupon_code: appliedCode } : {}),
    }).then(({ data }) => { if (live) { setQuote(data); setError(''); } })
      .catch((err) => {
        if (!live) return;
        const body = err as { error?: string; code?: string };
        // A wrong code should not block the order: drop it and say why.
        if (appliedCode && /^COUPON/.test(body?.code ?? '')) { setAppliedCode(''); setError(body.error ?? 'That code is not valid.'); return; }
        setQuote(null); setError(body?.error ?? 'Could not price the order.');
      });
    return () => { live = false; };
  }, [showroomId, items, method, zoneId, deliveryReady, appliedCode]);

  const contactOk = !!contact.name.trim() && /^\+?[0-9\s-]{7,20}$/.test(contact.phone.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email.trim())
    && (method !== 'delivery' || !!contact.address.trim());
  const closed = Array.isArray(times) && times.length === 0;
  const canOrder = !!items.length && deliveryReady && contactOk && !closed && (times === null || !!readyAt) && !!quote;

  const place = async () => {
    setBusy(true); setError('');
    try {
      const { data } = await client.post('/api/direct-orders/menu', {
        showroom_id: showroomId, items,
        delivery_method: method, ...(method === 'delivery' ? { delivery_zone_id: zoneId, delivery_address: contact.address.trim() } : {}),
        ...(readyAt ? { ready_at: readyAt } : {}),
        ...(appliedCode ? { coupon_code: appliedCode } : {}),
        buyer_name: contact.name.trim(), buyer_phone: contact.phone.trim(), buyer_email: contact.email.trim(), notes: contact.notes.trim() || undefined,
      });
      setToken(data.access_token);
      onPlaced();
    } catch (err) {
      const body = err as { error?: string; code?: string };
      if (body?.code === 'READY_TIME_INVALID' || body?.code === 'READY_TIME_REQUIRED') setTimesReload((n) => n + 1);
      setError(body?.error ?? 'Could not place the order. Please try again.');
    } finally { setBusy(false); }
  };

  useDialogFocus(dialogRef, mounted);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} data-testid="menu-order-sheet">
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="menu-order-title" className="outline-none w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-card text-card-foreground p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="menu-order-title" className="font-semibold flex items-center gap-2">
            {token ? <Check className="w-5 h-5 text-success" /> : <ShoppingBag className="w-5 h-5 text-primary" />}
            {token ? 'Order placed' : `Your order${businessName ? ` from ${businessName}` : ''}`}
          </h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-secondary" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>

        {token ? (
          <>
            <p className="text-sm">{method === 'delivery' ? 'Your order is on its way to the kitchen.' : 'The kitchen has your order.'} {readyAt ? `It will be ready ${timeLabel(readyAt)}.` : ''} We emailed you a private link to your order; pay the business with the details there, or when you collect it.</p>
            <Link href={`/order/${token}`} className="flex w-full items-center justify-center rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">Open my order</Link>
          </>
        ) : (
          <>
            <ul className="divide-y divide-border/40 text-sm">
              {lines.map((l) => (
                <li key={`${l.group}:${l.dish}`} className="flex items-center gap-2 py-2">
                  <span className="flex-1">{l.dish}</span>
                  <button type="button" className="rounded-full border border-border p-1" aria-label={`One less ${l.dish}`} onClick={() => onChange(addToBasket(lines, l, -1))}><Minus className="w-3 h-3" /></button>
                  <span className="w-6 text-center" aria-label={`${l.quantity} ${l.dish}`}>{l.quantity}</span>
                  <button type="button" className="rounded-full border border-border p-1" aria-label={`One more ${l.dish}`} onClick={() => onChange(addToBasket(lines, l, 1))}><Plus className="w-3 h-3" /></button>
                  <span className="w-20 text-right">{fmt(l.price * l.quantity)} ETB</span>
                </li>
              ))}
            </ul>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">How do you want it?</legend>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="How do you want it?">
                {pickupOffered && (
                  <button type="button" role="radio" aria-checked={method === 'pickup'} onClick={() => setMethod('pickup')}
                    className={`min-h-11 rounded-xl border px-3 text-sm ${method === 'pickup' ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>Pickup</button>
                )}
                {zones.map((z) => (
                  <button key={z.id} type="button" role="radio" aria-checked={method === 'delivery' && zoneId === z.id} onClick={() => { setMethod('delivery'); setZoneId(z.id); }}
                    className={`min-h-11 rounded-xl border px-3 text-sm ${method === 'delivery' && zoneId === z.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>
                    Delivery to {z.name} · {fmt(z.fee)} ETB
                  </button>
                ))}
              </div>
            </fieldset>

            {times === undefined ? <p className="text-sm text-muted-foreground"><Loader2 className="inline w-4 h-4 animate-spin mr-1" />Loading times…</p>
              : closed ? <p role="alert" className="text-sm text-destructive">Ordering is closed for today and tomorrow. See the opening hours.</p>
              : times ? (
                <div>
                  <Label htmlFor="menu-ready-at">{method === 'delivery' ? 'Deliver at' : 'Ready at'}</Label>
                  <select id="menu-ready-at" data-testid="ready-time" value={readyAt} onChange={(e) => setReadyAt(e.target.value)} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-2 text-sm">
                    {times.map((t) => <option key={t} value={t}>{timeLabel(t)}</option>)}
                  </select>
                </div>
              ) : <p className="text-sm text-muted-foreground">Ready as soon as possible.</p>}

            <div className="space-y-3">
              <div><Label htmlFor="menu-name">Name</Label><Input id="menu-name" autoComplete="name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} maxLength={200} className="mt-1 h-11" /></div>
              <div><Label htmlFor="menu-phone">Phone</Label><Input id="menu-phone" type="tel" autoComplete="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} maxLength={20} className="mt-1 h-11" /></div>
              <div><Label htmlFor="menu-email">Email</Label><Input id="menu-email" type="email" autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} maxLength={320} className="mt-1 h-11" /></div>
              {method === 'delivery' && <div><Label htmlFor="menu-address">Delivery address</Label><Input id="menu-address" autoComplete="street-address" value={contact.address} onChange={(e) => setContact({ ...contact, address: e.target.value })} maxLength={2000} className="mt-1 h-11" /></div>}
              <div><Label htmlFor="menu-notes">Note (optional)</Label><Input id="menu-notes" value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} maxLength={500} placeholder="For example: no onions" className="mt-1 h-11" /></div>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1"><Label htmlFor="menu-code">Code (optional)</Label><Input id="menu-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} autoComplete="off" className="mt-1 h-11 uppercase" /></div>
              <Button type="button" variant="outline" className="rounded-full" disabled={!code.trim()} onClick={() => { setError(''); setAppliedCode(code.trim().toUpperCase()); }}>Apply</Button>
            </div>
            {quote && (
              <dl className="rounded-xl bg-secondary/40 p-3 text-sm space-y-1" data-testid="menu-quote">
                <div className="flex justify-between"><dt>Dishes</dt><dd>{fmt(quote.subtotal)} ETB</dd></div>
                {quote.discount > 0 && <div className="flex justify-between"><dt>Discount ({appliedCode})</dt><dd>−{fmt(quote.discount)} ETB</dd></div>}
                {method === 'delivery' && <div className="flex justify-between"><dt>Delivery</dt><dd>{quote.delivery_fee > 0 ? `${fmt(quote.delivery_fee)} ETB` : 'Free'}</dd></div>}
                <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{fmt(quote.total)} ETB</dd></div>
                <p className="text-xs text-muted-foreground">You pay the business directly. NodBusiness never receives your money.</p>
              </dl>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button className="w-full rounded-full" onClick={place} disabled={!canOrder || busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Place order'}</Button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
