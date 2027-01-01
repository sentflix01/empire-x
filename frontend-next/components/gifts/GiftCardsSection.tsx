'use client';
/**
 * GiftCardsSection — a site's gift cards and packages (Beauty & Personal Care
 * audit F-005; flag gift_cards). Builder A. A visitor picks one, gives a name,
 * phone and email (and who it is for) and gets a private order link; they pay
 * the business directly and the code is emailed when the business confirms
 * the payment. The Studio preview shows the offers but never buys.
 */
import React, { useEffect, useState, useRef } from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Check, Gift, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import MissingHint, { missing } from '@/components/ui/MissingHint';
import { buyGift, listGiftOffers, type GiftOffer } from '@/lib/api/gifts';
import { giftErrorText } from '@/lib/giftText';
import { useSignedInContact, usePrefillSignedIn } from '@/lib/useSignedInContact';

const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

interface Props {
  businessId: string | null;
  title?: string;
  description?: string;
  themeColor: string;
  preview?: boolean;
  isOwner?: boolean;
}

export default function GiftCardsSection({ businessId, title, description, themeColor, preview = false, isOwner = false }: Props) {
  const { t } = useTranslation();
  const [offers, setOffers] = useState<GiftOffer[] | null>(null);
  const [chosen, setChosen] = useState<GiftOffer | null>(null);

  useEffect(() => {
    if (!businessId) { setOffers([]); return; }
    let live = true;
    listGiftOffers(businessId)
      .then(({ enabled, offers: list }) => { if (live) setOffers(enabled ? list.filter((o) => o.active) : []); })
      .catch(() => { if (live) setOffers([]); });
    return () => { live = false; };
  }, [businessId]);

  if (offers === null) return null;
  if (!offers.length) {
    // Visitors see nothing; the owner sees how to fill the section.
    return preview || isOwner ? (
      <div className="px-5 py-8 text-center text-sm text-muted-foreground" data-testid="gift-cards-empty">
        {t('gifts.ownerEmpty', 'Add gift cards and packages on Edit Business to show them here.')}
      </div>
    ) : null;
  }

  return (
    <div className="px-5 py-10" data-testid="gift-cards-section">
      <h2 className="font-display text-lg font-bold mb-2 flex items-center gap-2"><Gift className="w-5 h-5" aria-hidden="true" style={{ color: themeColor }} />{title || t('gifts.title', 'Gift cards')}</h2>
      {description && <p className="text-sm text-muted-foreground mb-4">{description}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {offers.map((o) => (
          <div key={o.id} className="rounded-xl border border-border/40 p-4">
            <h3 className="text-sm font-semibold">{o.name}</h3>
            <p className="text-xs text-muted-foreground mt-1">
              {o.kind === 'gift_card'
                ? t('gifts.valueLine', '{{value}} {{currency}} to spend', { value: fmt(o.value ?? o.price), currency: o.currency })
                : t('gifts.visitsLine', '{{count}} visits', { count: o.visits ?? 1 }) + (o.service_name ? ` · ${o.service_name}` : '')}
              {' · '}{t('gifts.validFor', 'valid {{days}} days', { days: o.valid_days })}
            </p>
            {o.description && <p className="text-xs text-muted-foreground mt-1">{o.description}</p>}
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-sm font-bold" style={{ color: themeColor }}>{fmt(o.price)} {o.currency}</span>
              <Button type="button" size="sm" data-testid="buy-gift" disabled={preview || isOwner} onClick={() => setChosen(o)} className="rounded-full text-white" style={{ backgroundColor: themeColor }}>
                {t('gifts.buy', 'Buy')}
              </Button>
            </div>
          </div>
        ))}
      </div>
      {chosen && <GiftSheet offer={chosen} onClose={() => setChosen(null)} />}
    </div>
  );
}

function GiftSheet({ offer, onClose }: { offer: GiftOffer; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const me = useSignedInContact();
  const [form, setForm] = useState({ name: me.name, phone: '', email: me.email, recipient: '' });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [mounted, setMounted] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const ok = !!form.name.trim() && /^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());
  const gaps = missing([[!form.name.trim(), t('site.missing.name')], [!/^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()), t('site.missing.phone')], [!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()), t('site.missing.email')]]);
  const submit = async () => {
    setBusy(true); setError('');
    try {
      const data = await buyGift({ offer_id: offer.id, buyer_name: form.name.trim(), buyer_phone: form.phone.trim(), buyer_email: form.email.trim(), recipient_name: form.recipient.trim() || undefined,
        // The emails about this order come in the language used here.
        language: i18n.language.startsWith('am') ? 'am' : 'en' });
      setToken(data.access_token);
    } catch (err) {
      setError(giftErrorText(t, err, 'gifts.error'));
    } finally { setBusy(false); }
  };

  useDialogFocus(dialogRef, mounted);
  if (!mounted) return null;
  return createPortal(
    <div className="outline-none fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="gift-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-card text-card-foreground p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="gift-title" className="font-semibold flex items-center gap-2">
            {token ? <Check className="w-5 h-5 text-success" /> : <Gift className="w-5 h-5 text-primary" />}
            {token ? t('gifts.ordered', 'Ordered') : offer.name}
          </h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-secondary" aria-label={t('appointments.close', 'Close')}><X className="w-5 h-5" /></button>
        </div>
        {token ? (
          <>
            <p className="text-sm">{t('gifts.next', 'Pay the business with the details on your order page. When they confirm your payment, we email you the code.')}</p>
            <Link href={`/order/${token}`} className="flex w-full items-center justify-center rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{t('gifts.openOrder', 'Open my order')}</Link>
          </>
        ) : (
          <>
            <p className="rounded-xl bg-secondary/40 p-3 text-sm"><strong>{offer.name}</strong> · {fmt(offer.price)} {offer.currency}</p>
            <p className="text-sm text-muted-foreground">{me.email ? t('gifts.howSignedIn', 'You pay the business directly; the code is emailed to you once they confirm. The order also shows in your Orders.') : t('gifts.how', 'No account needed. You pay the business directly; the code is emailed to you once they confirm.')}</p>
            <div className="space-y-3">
              <div><Label htmlFor="gift-name">{t('appointments.name', 'Name')}</Label><Input id="gift-name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={200} className="mt-1 h-11" /></div>
              <div><Label htmlFor="gift-phone">{t('appointments.phone', 'Phone')}</Label><Input id="gift-phone" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={20} className="mt-1 h-11" /></div>
              <div><Label htmlFor="gift-email">{t('appointments.email', 'Email')}</Label><Input id="gift-email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={320} className="mt-1 h-11" /></div>
              <div><Label htmlFor="gift-for">{t('gifts.for', 'For (optional)')}</Label><Input id="gift-for" value={form.recipient} onChange={(e) => setForm({ ...form, recipient: e.target.value })} maxLength={80} className="mt-1 h-11" /></div>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <MissingHint items={ok ? [] : gaps} />
            <Button className="w-full rounded-full" onClick={submit} disabled={!ok || busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : t('gifts.order', 'Order and pay the business')}</Button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
