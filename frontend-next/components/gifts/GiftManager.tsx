'use client';
/**
 * GiftManager — on Edit Business, the gift cards and packages the business
 * sells, and redeeming a code at the counter (Beauty & Personal Care audit
 * F-005; flag gift_cards). Builder A. Show them on the website with the
 * "Gift cards & packages" section. Orders arrive in Orders; confirming the
 * payment emails the code to the buyer.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Gift, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { listServices, type AppointmentService } from '@/lib/api/appointments';
import { newIdempotencyKey } from '@/lib/idempotencyKey';
import { giftDay, giftErrorText, giftLeft } from '@/lib/giftText';
import { createGiftOffer, deleteGiftOffer, updateGiftOffer, listGiftCodes, listGiftOffers, lookupGiftCode, redeemGiftCode, type GiftCode, type GiftOffer } from '@/lib/api/gifts';

const EMPTY = { kind: 'gift_card' as 'gift_card' | 'package', name: '', price: '', visits: '5', serviceId: '' };

export default function GiftManager({ businessId }: { businessId: string }) {
  const { t, i18n } = useTranslation();
  const left = (c: GiftCode) => giftLeft(t, c);
  const day = (iso: string) => giftDay(iso, i18n.language);
  const on = useFeatureFlag('gift-cards', true);
  const [offers, setOffers] = useState<GiftOffer[]>([]);
  const [services, setServices] = useState<AppointmentService[]>([]);
  const [draft, setDraft] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [found, setFound] = useState<GiftCode | null>(null);
  const [use, setUse] = useState('');
  const [error, setError] = useState('');
  // Shown next to the Use button, not at the bottom of the section (300-type run, 12 Dec).
  const [counterError, setCounterError] = useState('');
  const [sold, setSold] = useState<GiftCode[]>([]);
  const useAttempt = useRef<{ signature: string; key: string } | null>(null);

  useEffect(() => {
    if (!on) return;
    let live = true;
    Promise.all([listGiftOffers(businessId), listServices(businessId), listGiftCodes(businessId)])
      .then(([g, s, c]) => { if (live) { setOffers(g.offers); setServices(s.services.filter((x) => x.active)); setSold(c); } })
      .catch(() => undefined);
    return () => { live = false; };
  }, [businessId, on]);

  if (!on) return null;

  const add = async () => {
    setBusy(true); setError('');
    try {
      const o = await createGiftOffer(businessId, draft.kind === 'gift_card'
        ? { kind: 'gift_card', name: draft.name.trim(), price: Number(draft.price) }
        : { kind: 'package', name: draft.name.trim(), price: Number(draft.price), visits: Number(draft.visits), service_id: draft.serviceId || null });
      setOffers((list) => [...list, o]);
      setDraft(EMPTY);
      toast.success(t('gifts.manage.ready', { name: o.name }));
    } catch (err) { setError(giftErrorText(t, err, 'gifts.manage.saveFailed')); }
    finally { setBusy(false); }
  };

  const remove = async (o: GiftOffer) => {
    try {
      const { hidden } = await deleteGiftOffer(businessId, o.id);
      // A sold offer is hidden, not deleted (its codes keep working), so it can be offered again.
      setOffers((list) => (hidden ? list.map((x) => (x.id === o.id ? { ...x, active: false } : x)) : list.filter((x) => x.id !== o.id)));
    } catch { setError(t('gifts.manage.removeFailed')); }
  };

  const offerAgain = async (o: GiftOffer) => {
    try { const u = await updateGiftOffer(businessId, o.id, { active: true }); setOffers((list) => list.map((x) => (x.id === o.id ? u : x))); }
    catch { setError(t('gifts.manage.offerAgainFailed')); }
  };

  const check = async () => {
    setCounterError(''); setFound(null);
    try { setFound((await lookupGiftCode(businessId, code)).code); }
    catch (err) { setCounterError(giftErrorText(t, err, 'gifts.manage.checkFailed')); }
  };

  const redeem = async () => {
    if (!found) return;
    setCounterError('');
    const body = found.kind === 'gift_card' ? { code, amount: Number(use) } : { code, visits: Number(use || 1) };
    // One key per use: a second tap or a retry after a dropped connection sends the same key, so the
    // amount is taken once (QA pass 2 D-6). A changed code or amount is a new use.
    const signature = JSON.stringify(body);
    if (useAttempt.current?.signature !== signature) useAttempt.current = { signature, key: newIdempotencyKey() };
    try {
      const c = await redeemGiftCode(businessId, body, useAttempt.current.key);
      useAttempt.current = null;
      setFound(c);
      setSold((list) => list.map((x) => (x.id === c.id ? { ...x, ...c } : x)));
      setUse('');
      toast.success(t('gifts.manage.used', { left: left(c) }));
    } catch (err) { setCounterError(giftErrorText(t, err, 'gifts.manage.useFailed')); }
  };

  return (
    <section id="gift-cards" className="scroll-mt-20 rounded-2xl border border-border/50 bg-card p-4 space-y-4" aria-labelledby="gift-cards-heading" data-testid="gift-manager">
      <div data-page-guide="biz-edit-gifts" className="flex items-center gap-2">
        <Gift className="w-5 h-5 text-primary" aria-hidden="true" />
        <h2 id="gift-cards-heading" className="font-semibold">{t('gifts.manage.title')}</h2>
      </div>
      <p className="text-sm text-muted-foreground">{t('gifts.manage.intro')}</p>

      <ul className="space-y-2">
        {offers.filter((o) => o.active).map((o) => (
          <li key={o.id} className="flex items-center gap-2 rounded-xl border border-border/50 p-2 text-sm">
            <span className="flex-1"><strong>{o.name}</strong> · {o.price.toLocaleString()} {o.currency} · {o.kind === 'gift_card' ? t('gifts.manage.toSpend', { value: (o.value ?? 0).toLocaleString() }) : o.service_name ? t('gifts.manage.visitsOf', { count: o.visits ?? 0, service: o.service_name }) : t('gifts.manage.visits', { count: o.visits ?? 0 })}</span>
            <button type="button" onClick={() => void remove(o)} className="text-muted-foreground hover:text-destructive" aria-label={t('gifts.manage.remove', { name: o.name })}><Trash2 className="w-4 h-4" /></button>
          </li>
        ))}
      </ul>

      {offers.some((o) => !o.active) && (
        <p className="text-xs text-muted-foreground" data-testid="gift-offers-hidden">
          {t('gifts.manage.notOnSale')} {offers.filter((o) => !o.active).map((o, i) => (
            <React.Fragment key={o.id}>{i > 0 && ', '}{o.name} <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => void offerAgain(o)}>{t('gifts.manage.offerAgain')}</button></React.Fragment>
          ))}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <Label htmlFor="gift-kind">{t('gifts.manage.kind')}</Label>
          <select id="gift-kind" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as 'gift_card' | 'package' })} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm">
            <option value="gift_card">{t('gifts.manage.kindCard')}</option>
            <option value="package">{t('gifts.manage.kindPackage')}</option>
          </select>
        </div>
        <div className="col-span-2 sm:col-span-1"><Label htmlFor="gift-offer-name">{t('gifts.manage.name')}</Label><Input id="gift-offer-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder={draft.kind === 'gift_card' ? t('gifts.manage.namePlaceholderCard') : t('gifts.manage.namePlaceholderPackage')} maxLength={120} className="mt-1 h-10" /></div>
        <div><Label htmlFor="gift-offer-price">{t('gifts.manage.price')}</Label><Input id="gift-offer-price" type="number" min={1} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} className="mt-1 h-10" /></div>
        {draft.kind === 'package' && (
          <>
            <div><Label htmlFor="gift-offer-visits">{t('gifts.manage.visitCount')}</Label><Input id="gift-offer-visits" type="number" min={1} max={100} value={draft.visits} onChange={(e) => setDraft({ ...draft, visits: e.target.value })} className="mt-1 h-10" /></div>
            {services.length > 0 && (
              <div className="col-span-2">
                <Label htmlFor="gift-offer-service">{t('gifts.manage.service')}</Label>
                <select id="gift-offer-service" value={draft.serviceId} onChange={(e) => setDraft({ ...draft, serviceId: e.target.value })} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm">
                  <option value="">{t('gifts.manage.anyService')}</option>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}
          </>
        )}
      </div>
      <Button type="button" variant="outline" className="rounded-full" onClick={add} disabled={busy || !draft.name.trim() || !(Number(draft.price) > 0)}>
        <Plus className="w-4 h-4 mr-1" aria-hidden="true" /> {t('gifts.manage.add')}
      </Button>

      <div className="space-y-2 border-t border-border/40 pt-4">
        <h3 data-page-guide="biz-edit-use-code" className="text-sm font-semibold">{t('gifts.manage.useTitle')}</h3>
        <div className="flex items-end gap-2">
          <div className="flex-1"><Label htmlFor="gift-code">{t('gifts.manage.code')}</Label><Input id="gift-code" value={code} onChange={(e) => { setCode(e.target.value); setFound(null); setCounterError(''); }} placeholder="ABCD-EFGH-JKMN" autoComplete="off" className="mt-1 h-10 font-mono uppercase" /></div>
          <Button type="button" variant="outline" className="rounded-full" onClick={check} disabled={code.replace(/[^a-z0-9]/gi, '').length !== 12}>{t('gifts.manage.check')}</Button>
        </div>
        {found && (
          <div className="rounded-xl bg-secondary/40 p-3 text-sm space-y-2" data-testid="gift-code-found">
            <p><strong>{found.name}</strong> · {left(found)} · {found.expired ? t('gifts.expired') : t('gifts.validUntil', { date: day(found.expires_at) })}</p>
            {!found.expired && (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Label htmlFor="gift-use">{found.kind === 'gift_card' ? t('gifts.manage.amountToUse') : t('gifts.manage.visitsToUse')}</Label>
                  <Input id="gift-use" type="number" min={1} value={use} onChange={(e) => { setUse(e.target.value); setCounterError(''); }} placeholder={found.kind === 'gift_card' ? '' : '1'} className="mt-1 h-10" />
                </div>
                <Button type="button" className="rounded-full" onClick={redeem} disabled={found.kind === 'gift_card' && !(Number(use) > 0)}>{t('gifts.manage.use')}</Button>
              </div>
            )}
          </div>
        )}
        {counterError && <p role="alert" className="text-sm text-destructive" data-testid="gift-counter-error">{counterError}</p>}
      </div>
      {sold.length > 0 && (
        <div className="space-y-2 border-t border-border/40 pt-4">
          <h3 className="text-sm font-semibold">{t('gifts.manage.sold')}</h3>
          <ul className="space-y-1 text-sm" data-testid="gift-codes-sold">
            {sold.map((c) => (
              <li key={c.id} className="flex flex-wrap gap-x-2 text-muted-foreground">
                <span className="font-mono text-foreground">…{c.code_last4}</span>
                <span>{c.name}</span>
                <span>· {left(c)}</span>
                {c.gift_recipient_name ? <span>· {t('gifts.manage.forName', { name: c.gift_recipient_name })}</span> : c.buyer_name ? <span>· {c.buyer_name}</span> : null}
                <span>· {c.expired ? t('gifts.expired') : t('gifts.manage.until', { date: day(c.expires_at) })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}
