'use client';
/**
 * PropertiesSection — flats, houses and plots a developer or agent lists
 * (Construction & Trade audit F-005; owner decision 10 Dec 2026). Builder A.
 * Each unit shows the type, size, bedrooms, floor, ready date, payment plan and
 * title status the owner typed. "Ask about this unit" and "Book a site visit"
 * send an enquiry with no price (flag unit_enquiries), never a shop order:
 * nothing is paid or reserved through the website.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { Building2, Loader2 } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import client from '@/lib/api/client';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { fillForWhiteText, themeTextStyle } from '@/lib/contrast';
import ProSheet from '@/components/professional/ProSheet';
import MissingHint, { missing } from '@/components/ui/MissingHint';
import { useSignedInContact, usePrefillSignedIn } from '@/lib/useSignedInContact';
import { FactsLine } from '@/components/showroom/ValueText';

export interface PropertyUnit {
  name?: string; photo?: string; unit_type?: string; size?: string; bedrooms?: string; floor?: string;
  price?: string; ready?: string; payment_plan?: string; title_status?: string; desc?: string;
}
type Kind = 'question' | 'visit';

/** The short facts line under a unit, in the order buyers compare them. */
export function unitFacts(u: PropertyUnit): string[] {
  const beds = String(u.bedrooms ?? '').trim();
  return [u.unit_type, u.size, beds ? (/^\d+$/.test(beds) ? `${beds} bedroom${beds === '1' ? '' : 's'}` : beds) : '', u.floor]
    .map((x) => String(x ?? '').trim()).filter(Boolean);
}

const day = (offset: number) => new Date(Date.now() + 3 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);

export function UnitEnquiryForm({ showroomId, unit, kind, preview = false }: { showroomId: string | null; unit: string; kind: Kind; preview?: boolean }) {
  const me = useSignedInContact();
  const [form, setForm] = useState({ name: me.name, phone: '', email: me.email, message: '', date: day(1) });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const contactOk = !!form.name.trim() && /^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());
  const dateOk = kind !== 'visit' || (form.date >= day(0) && form.date <= day(60));
  const ok = contactOk && dateOk && (kind === 'visit' || !!form.message.trim());
  const gaps = missing([[!form.name.trim(), 'your name'], [!/^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()), 'a phone number'], [!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()), 'an email address'], [!dateOk, 'a date in the next 60 days'], [kind !== 'visit' && !form.message.trim(), 'your message']]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || !showroomId || !ok) return;
    setBusy(true); setError('');
    try {
      const { data } = await client.post('/api/direct-orders/unit-enquiry', {
        showroom_id: showroomId, unit, kind,
        ...(form.message.trim() ? { message: form.message.trim() } : {}),
        ...(kind === 'visit' ? { preferred_date: form.date } : {}),
        buyer_name: form.name.trim(), buyer_phone: form.phone.trim(), buyer_email: form.email.trim(),
      });
      setToken(data.access_token);
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not send. Please try again.'); }
    finally { setBusy(false); }
  };

  if (token) {
    return (
      <div className="rounded-xl border border-border/50 p-4 text-sm space-y-2" role="status" data-testid="unit-enquiry-sent">
        <p className="font-semibold">Sent</p>
        <p>The seller will call you{kind === 'visit' ? ' to agree a time' : ''}. Nothing is paid or reserved now. Never pay a deposit before you have read the contract.</p>
        <Link href={`/order/${token}`} className="text-primary underline">See your enquiry</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="unit-enquiry-form">
      <div><Label htmlFor="unit-name">Name</Label><Input id="unit-name" autoComplete="name" value={form.name} onChange={set('name')} maxLength={200} className="mt-1 h-11" /></div>
      <div><Label htmlFor="unit-phone">Phone</Label><Input id="unit-phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
      <div><Label htmlFor="unit-email">Email</Label><Input id="unit-email" type="email" autoComplete="email" value={form.email} onChange={set('email')} maxLength={320} className="mt-1 h-11" /></div>
      {kind === 'visit' && (
        <div>
          <Label htmlFor="unit-date">Preferred day</Label>
          <Input id="unit-date" type="date" min={day(0)} max={day(60)} value={form.date} onChange={set('date')} className="mt-1 h-11" aria-invalid={!dateOk} />
        </div>
      )}
      <div>
        <Label htmlFor="unit-message">{kind === 'visit' ? 'Anything to add (optional)' : 'Your question'}</Label>
        <textarea id="unit-message" value={form.message} onChange={set('message')} maxLength={1000} rows={3}
          placeholder={kind === 'visit' ? 'For example: a morning suits me best' : 'For example: what is the payment plan? Is the title deed ready?'}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <MissingHint items={(ok || preview) ? [] : gaps} />
      <Button type="submit" className="w-full rounded-full" disabled={!ok || busy || preview}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : preview ? 'Send (works once published)' : kind === 'visit' ? 'Ask for a site visit' : 'Send question'}
      </Button>
      <p className="text-xs text-muted-foreground">Nothing is paid or reserved. The seller contacts you directly.</p>
    </form>
  );
}

function UnitButtons({ showroomId, unit, businessName, themeColor, preview }: { showroomId: string | null; unit: string; businessName?: string; themeColor: string; preview: boolean }) {
  const on = useFeatureFlag('unit-enquiries', true);
  const [open, setOpen] = useState<Kind | null>(null);
  if (!on || (!showroomId && !preview)) return <span className="text-xs text-muted-foreground">Contact us about this property</span>;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen('question')} data-testid="unit-ask" aria-label={`Ask about ${unit}`}
          className="min-h-9 rounded-full border border-border px-4 text-xs font-semibold hover:bg-secondary">Ask about this unit</button>
        <button type="button" onClick={() => setOpen('visit')} data-testid="unit-visit" aria-label={`Book a site visit to ${unit}`}
          className="min-h-9 rounded-full px-4 text-xs font-semibold text-white hover:opacity-90" style={{ backgroundColor: fillForWhiteText(themeColor) }}>Book a site visit</button>
      </div>
      {open && (
        <ProSheet title={open === 'visit' ? `Visit ${unit}` : `Ask about ${unit}`} subtitle={businessName} onClose={() => setOpen(null)}>
          <UnitEnquiryForm showroomId={showroomId} unit={unit} kind={open} preview={preview} />
        </ProSheet>
      )}
    </>
  );
}

export default function PropertiesSection({ sectionIndex, title, description, units, showroomId, businessName, themeColor, preview = false }: {
  sectionIndex: number; title: string; description?: string; units: PropertyUnit[]; showroomId: string | null;
  businessName?: string; themeColor: string; preview?: boolean;
}) {
  const list = units.filter((u) => String(u.name ?? '').trim());
  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10" data-testid="properties">
      <div className="flex items-center gap-2 mb-2">
        <Building2 className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} aria-hidden="true" />
        <h2 className="font-display text-lg font-bold">{title}</h2>
      </div>
      {description && <p className="text-sm text-muted-foreground mb-4">{description}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((u, i) => {
          const facts = unitFacts(u);
          const name = String(u.name).trim();
          const more = [
            u.ready?.trim() ? ['Ready', u.ready.trim()] : null,
            u.payment_plan?.trim() ? ['Payment plan', u.payment_plan.trim()] : null,
            u.title_status?.trim() ? ['Title', u.title_status.trim()] : null,
          ].filter(Boolean) as string[][];
          return (
            <article key={i} className="overflow-hidden rounded-xl border border-border/40 bg-card">
              {u.photo && <SafeImage fill={false} width={800} height={600} loading="lazy" src={u.photo} alt={name} className="aspect-[4/3] w-full object-cover" />}
              <div className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold">{name}</h3>
                  {u.price?.trim() && <p className="biz-text shrink-0 text-sm font-semibold" style={{ ...themeTextStyle(themeColor) }}>{u.price.trim()}</p>}
                </div>
                {facts.length > 0 && <p data-testid="unit-facts" className="text-xs text-muted-foreground"><FactsLine facts={facts} /></p>}
                {more.length > 0 && (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-2 text-xs">
                    {more.map(([k, v]) => <React.Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></React.Fragment>)}
                  </dl>
                )}
                {u.desc?.trim() && <p className="text-xs text-muted-foreground line-clamp-3">{u.desc.trim()}</p>}
                <UnitButtons showroomId={showroomId} unit={name} businessName={businessName} themeColor={themeColor} preview={preview} />
              </div>
            </article>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Plans, sizes and dates are as described by the seller. Check the contract and the title before you pay anything.</p>
    </div>
  );
}
