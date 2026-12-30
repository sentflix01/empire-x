'use client';
/**
 * Forms for farm websites (Agriculture & Farming audit F-006, F-008, F-009;
 * owner decisions 10 Dec 2026). Builder A. Each sends an enquiry or a quote
 * with no price: nothing is paid or reserved through the website, and the
 * server checks the item, animal or lot against the published site.
 *   - FarmEnquiryForm: "Ask about this animal", "Book a viewing" (/animal-enquiry)
 *     and "Ask before buying" (/item-enquiry).
 *   - LotRequestForm: "Request a sample" or "Ask for an offer" on an export lot (/lot-request).
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import client from '@/lib/api/client';
import MissingHint, { missing } from '@/components/ui/MissingHint';
import { EXPORT_UNITS, INCOTERMS, addisDay, exportAmountOk } from '@/lib/agriculture';
import { useSignedInContact, usePrefillSignedIn } from '@/lib/useSignedInContact';
import { useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';

const phoneOk = (v: string) => /^\+?[0-9\s-]{7,20}$/.test(v.trim());
const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const selectClass = 'mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm';

function Contact({ prefix, form, set }: { prefix: string; form: { name: string; phone: string; email: string }; set: (k: 'name' | 'phone' | 'email') => (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  const { t } = useTranslation();
  return (
    <>
      <div><Label htmlFor={`${prefix}-name`}>{t('site.enquiry.name')}</Label><Input id={`${prefix}-name`} autoComplete="name" value={form.name} onChange={set('name')} maxLength={200} className="mt-1 h-11" /></div>
      <div><Label htmlFor={`${prefix}-phone`}>{t('site.enquiry.phone')}</Label><Input id={`${prefix}-phone`} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
      <div><Label htmlFor={`${prefix}-email`}>{t('site.enquiry.email')}</Label><Input id={`${prefix}-email`} type="email" autoComplete="email" value={form.email} onChange={set('email')} maxLength={320} className="mt-1 h-11" /></div>
    </>
  );
}

function Sent({ token, text, testId }: { token: string; text: string; testId: string }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-xl border border-border/50 p-4 text-sm space-y-2" role="status" data-testid={testId}>
      <p className="font-semibold">{t('site.enquiry.sent')}</p>
      <p>{text}</p>
      <Link href={`/order/${token}`} className="text-primary underline">{t('site.enquiry.seeSent')}</Link>
    </div>
  );
}

export type FarmEnquiryKind = 'question' | 'viewing';

export function FarmEnquiryForm({ endpoint, field, name, kind, showroomId, preview = false, placeholder }: {
  endpoint: '/api/direct-orders/animal-enquiry' | '/api/direct-orders/item-enquiry';
  /** The body key that names the animal or product ("animal" or "item"). */
  field: 'animal' | 'item';
  name: string; kind: FarmEnquiryKind; showroomId: string | null; preview?: boolean; placeholder?: string;
}) {
  const { t } = useTranslation();
  const me = useSignedInContact();
  const [form, setForm] = useState({ name: me.name, phone: '', email: me.email, message: '', date: addisDay(1) });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const dateOk = kind !== 'viewing' || (form.date >= addisDay(0) && form.date <= addisDay(60));
  const ok = !!form.name.trim() && phoneOk(form.phone) && emailOk(form.email) && dateOk && (kind === 'viewing' || !!form.message.trim());
  const gaps = missing([[!form.name.trim(), t('site.missing.name')], [!phoneOk(form.phone), t('site.missing.phone')], [!emailOk(form.email), t('site.missing.email')], [!dateOk, t('site.missing.date60')], [kind !== 'viewing' && !form.message.trim(), t('site.missing.question')]]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || !showroomId || !ok) return;
    setBusy(true); setError('');
    try {
      const { data } = await client.post(endpoint, {
        showroom_id: showroomId, [field]: name, kind,
        ...(form.message.trim() ? { message: form.message.trim() } : {}),
        ...(kind === 'viewing' ? { preferred_date: form.date } : {}),
        buyer_name: form.name.trim(), buyer_phone: form.phone.trim(), buyer_email: form.email.trim(),
      });
      setToken(data.access_token);
    } catch (err) { setError((err as { error?: string })?.error ?? tx('site.enquiry.sendFailed', 'Could not send. Please try again.')); }
    finally { setBusy(false); }
  };

  if (token) return <Sent token={token} testId="farm-enquiry-sent" text={kind === 'viewing' ? t('site.enquiry.willCallTime') : t('site.enquiry.willCall')} />;

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="farm-enquiry-form">
      <Contact prefix="farm-enq" form={form} set={set} />
      {kind === 'viewing' && (
        <div>
          <Label htmlFor="farm-enq-date">{t('site.enquiry.preferredDay')}</Label>
          <Input id="farm-enq-date" type="date" min={addisDay(0)} max={addisDay(60)} value={form.date} onChange={set('date')} className="mt-1 h-11" aria-invalid={!dateOk} />
        </div>
      )}
      <div>
        <Label htmlFor="farm-enq-message">{kind === 'viewing' ? t('site.enquiry.addOptional') : t('site.enquiry.yourQuestion')}</Label>
        <textarea id="farm-enq-message" value={form.message} onChange={set('message')} maxLength={1000} rows={3}
          placeholder={kind === 'viewing' ? t('site.enquiry.exampleMorning') : placeholder}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <MissingHint items={(ok || preview) ? [] : gaps} />
      <Button type="submit" className="w-full rounded-full" disabled={!ok || busy || preview}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : preview ? t('site.enquiry.sendPreview') : kind === 'viewing' ? t('site.enquiry.askViewing') : t('site.enquiry.sendQuestion')}
      </Button>
      <p className="text-xs text-muted-foreground">{t('site.enquiry.nothingPaid')}</p>
    </form>
  );
}

export type LotKind = 'sample' | 'offer';

export function LotRequestForm({ lot, kind, showroomId, preview = false }: { lot: string; kind: LotKind; showroomId: string | null; preview?: boolean }) {
  const { t } = useTranslation();
  const me = useSignedInContact();
  const [form, setForm] = useState({
    name: me.name, phone: '', email: me.email, message: '',
    amount: kind === 'sample' ? '1' : '', unit: kind === 'sample' ? 'kg' : 'bag (60 kg)', country: '', port: '', incoterm: kind === 'offer' ? 'FOB' : '',
  });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const amount = Number(form.amount);
  const ok = !!form.name.trim() && phoneOk(form.phone) && emailOk(form.email) && exportAmountOk(form.amount) && !!form.country.trim();
  const gaps = missing([[!form.name.trim(), t('site.missing.name')], [!phoneOk(form.phone), t('site.missing.phone')], [!emailOk(form.email), t('site.missing.email')], [!exportAmountOk(form.amount), t('site.missing.amount')], [!form.country.trim(), t('site.missing.country')]]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || !showroomId || !ok) return;
    setBusy(true); setError('');
    try {
      const { data } = await client.post('/api/direct-orders/lot-request', {
        showroom_id: showroomId, lot, kind, amount, unit: form.unit, destination_country: form.country.trim(),
        ...(form.port.trim() ? { port: form.port.trim() } : {}),
        ...(form.incoterm ? { incoterm: form.incoterm } : {}),
        ...(form.message.trim() ? { message: form.message.trim() } : {}),
        buyer_name: form.name.trim(), buyer_phone: form.phone.trim(), buyer_email: form.email.trim(),
      });
      setToken(data.access_token);
    } catch (err) { setError((err as { error?: string })?.error ?? tx('site.enquiry.sendFailed', 'Could not send. Please try again.')); }
    finally { setBusy(false); }
  };

  if (token) return <Sent token={token} testId="lot-request-sent" text={t('site.farm.lotSent')} />;

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="lot-request-form">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor="lot-amount">{kind === 'sample' ? t('site.farm.sampleSize') : t('site.farm.quantity')}</Label>
          <Input id="lot-amount" type="number" inputMode="decimal" min={0.01} step={0.01} value={form.amount} onChange={set('amount')} className="mt-1 h-11" />
        </div>
        <div>
          <Label htmlFor="lot-unit">{t('site.farm.unit')}</Label>
          <select id="lot-unit" value={form.unit} onChange={set('unit')} className={selectClass}>
            {EXPORT_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor="lot-country">{t('site.farm.country')}</Label>
          <Input id="lot-country" autoComplete="country-name" value={form.country} onChange={set('country')} maxLength={80} className="mt-1 h-11" />
        </div>
        <div>
          <Label htmlFor="lot-port">{t('site.farm.port')}</Label>
          <Input id="lot-port" value={form.port} onChange={set('port')} maxLength={80} placeholder="Djibouti, Hamburg…" className="mt-1 h-11" />
        </div>
        <div className="col-span-2">
          <Label htmlFor="lot-incoterm">{t('site.farm.terms')}</Label>
          <select id="lot-incoterm" value={form.incoterm} onChange={set('incoterm')} className={selectClass}>
            <option value="">{t('site.farm.notSure')}</option>
            {INCOTERMS.map((term) => <option key={term} value={term}>{term}</option>)}
          </select>
        </div>
      </div>
      <Contact prefix="lot" form={form} set={set} />
      <div>
        <Label htmlFor="lot-message">{t('site.enquiry.addOptional')}</Label>
        <textarea id="lot-message" value={form.message} onChange={set('message')} maxLength={1000} rows={3}
          placeholder={kind === 'sample' ? t('site.farm.samplePlaceholder') : t('site.farm.offerPlaceholder')}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <MissingHint items={(ok || preview) ? [] : gaps} />
      <Button type="submit" className="w-full rounded-full" disabled={!ok || busy || preview}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : preview ? t('site.enquiry.sendPreview') : kind === 'sample' ? t('site.farm.sample') : t('site.farm.offer')}
      </Button>
      <p className="text-xs text-muted-foreground">{t('site.farm.chargedNote')}</p>
    </form>
  );
}
