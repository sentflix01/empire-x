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

const phoneOk = (v: string) => /^\+?[0-9\s-]{7,20}$/.test(v.trim());
const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const selectClass = 'mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm';

function Contact({ prefix, form, set }: { prefix: string; form: { name: string; phone: string; email: string }; set: (k: 'name' | 'phone' | 'email') => (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <>
      <div><Label htmlFor={`${prefix}-name`}>Name</Label><Input id={`${prefix}-name`} autoComplete="name" value={form.name} onChange={set('name')} maxLength={200} className="mt-1 h-11" /></div>
      <div><Label htmlFor={`${prefix}-phone`}>Phone</Label><Input id={`${prefix}-phone`} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
      <div><Label htmlFor={`${prefix}-email`}>Email</Label><Input id={`${prefix}-email`} type="email" autoComplete="email" value={form.email} onChange={set('email')} maxLength={320} className="mt-1 h-11" /></div>
    </>
  );
}

function Sent({ token, text, testId }: { token: string; text: string; testId: string }) {
  return (
    <div className="rounded-xl border border-border/50 p-4 text-sm space-y-2" role="status" data-testid={testId}>
      <p className="font-semibold">Sent</p>
      <p>{text}</p>
      <Link href={`/order/${token}`} className="text-primary underline">See what you sent</Link>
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
  const me = useSignedInContact();
  const [form, setForm] = useState({ name: me.name, phone: '', email: me.email, message: '', date: addisDay(1) });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const dateOk = kind !== 'viewing' || (form.date >= addisDay(0) && form.date <= addisDay(60));
  const ok = !!form.name.trim() && phoneOk(form.phone) && emailOk(form.email) && dateOk && (kind === 'viewing' || !!form.message.trim());
  const gaps = missing([[!form.name.trim(), 'your name'], [!phoneOk(form.phone), 'a phone number'], [!emailOk(form.email), 'an email address'], [!dateOk, 'a date in the next 60 days'], [kind !== 'viewing' && !form.message.trim(), 'your question']]);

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
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not send. Please try again.'); }
    finally { setBusy(false); }
  };

  if (token) return <Sent token={token} testId="farm-enquiry-sent" text={`The seller will call you${kind === 'viewing' ? ' to agree a time' : ''}. Nothing is paid or reserved now.`} />;

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="farm-enquiry-form">
      <Contact prefix="farm-enq" form={form} set={set} />
      {kind === 'viewing' && (
        <div>
          <Label htmlFor="farm-enq-date">Preferred day</Label>
          <Input id="farm-enq-date" type="date" min={addisDay(0)} max={addisDay(60)} value={form.date} onChange={set('date')} className="mt-1 h-11" aria-invalid={!dateOk} />
        </div>
      )}
      <div>
        <Label htmlFor="farm-enq-message">{kind === 'viewing' ? 'Anything to add (optional)' : 'Your question'}</Label>
        <textarea id="farm-enq-message" value={form.message} onChange={set('message')} maxLength={1000} rows={3}
          placeholder={kind === 'viewing' ? 'For example: a morning suits me best' : placeholder}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <MissingHint items={(ok || preview) ? [] : gaps} />
      <Button type="submit" className="w-full rounded-full" disabled={!ok || busy || preview}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : preview ? 'Send (works once published)' : kind === 'viewing' ? 'Ask for a viewing' : 'Send question'}
      </Button>
      <p className="text-xs text-muted-foreground">Nothing is paid or reserved. The seller contacts you directly.</p>
    </form>
  );
}

export type LotKind = 'sample' | 'offer';

export function LotRequestForm({ lot, kind, showroomId, preview = false }: { lot: string; kind: LotKind; showroomId: string | null; preview?: boolean }) {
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
  const gaps = missing([[!form.name.trim(), 'your name'], [!phoneOk(form.phone), 'a phone number'], [!emailOk(form.email), 'an email address'], [!exportAmountOk(form.amount), 'an amount'], [!form.country.trim(), 'the destination country']]);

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
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not send. Please try again.'); }
    finally { setBusy(false); }
  };

  if (token) return <Sent token={token} testId="lot-request-sent" text="The seller will reply with a price or the next steps. Nothing is charged now." />;

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="lot-request-form">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor="lot-amount">{kind === 'sample' ? 'Sample size' : 'Quantity'}</Label>
          <Input id="lot-amount" type="number" inputMode="decimal" min={0.01} step={0.01} value={form.amount} onChange={set('amount')} className="mt-1 h-11" />
        </div>
        <div>
          <Label htmlFor="lot-unit">Unit</Label>
          <select id="lot-unit" value={form.unit} onChange={set('unit')} className={selectClass}>
            {EXPORT_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor="lot-country">Country it goes to</Label>
          <Input id="lot-country" autoComplete="country-name" value={form.country} onChange={set('country')} maxLength={80} className="mt-1 h-11" />
        </div>
        <div>
          <Label htmlFor="lot-port">Port (optional)</Label>
          <Input id="lot-port" value={form.port} onChange={set('port')} maxLength={80} placeholder="Djibouti, Hamburg…" className="mt-1 h-11" />
        </div>
        <div className="col-span-2">
          <Label htmlFor="lot-incoterm">Terms (optional)</Label>
          <select id="lot-incoterm" value={form.incoterm} onChange={set('incoterm')} className={selectClass}>
            <option value="">Not sure yet</option>
            {INCOTERMS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>
      <Contact prefix="lot" form={form} set={set} />
      <div>
        <Label htmlFor="lot-message">Anything to add (optional)</Label>
        <textarea id="lot-message" value={form.message} onChange={set('message')} maxLength={1000} rows={3}
          placeholder={kind === 'sample' ? 'For example: courier account, roast profile' : 'For example: shipment month, certificates you need'}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <MissingHint items={(ok || preview) ? [] : gaps} />
      <Button type="submit" className="w-full rounded-full" disabled={!ok || busy || preview}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : preview ? 'Send (works once published)' : kind === 'sample' ? 'Request a sample' : 'Ask for an offer'}
      </Button>
      <p className="text-xs text-muted-foreground">Nothing is charged now. The seller replies with a price or declines.</p>
    </form>
  );
}
