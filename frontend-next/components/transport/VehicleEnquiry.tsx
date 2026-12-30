'use client';
/**
 * VehicleEnquiry — "Ask about this car" and "Book a viewing" on a car in the
 * "Vehicles for sale" section (Transport & Logistics audit F-005; owner
 * decision 10 Dec 2026; flag vehicle_enquiries). Builder A. It is stored as an
 * enquiry with no price, not a shop order: nothing is paid or reserved. The
 * owner calls back or declines in Orders; it closes after 14 days.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import client from '@/lib/api/client';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { fillForWhiteText } from '@/lib/contrast';
import ProSheet from '@/components/professional/ProSheet';
import MissingHint, { missing } from '@/components/ui/MissingHint';
import { useSignedInContact, usePrefillSignedIn } from '@/lib/useSignedInContact';
import { useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';

export type EnquiryKind = 'question' | 'viewing';

const day = (offset: number) => new Date(Date.now() + 3 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);

export function VehicleEnquiryForm({ showroomId, vehicle, kind, preview = false }: { showroomId: string | null; vehicle: string; kind: EnquiryKind; preview?: boolean }) {
  const { t } = useTranslation();
  const me = useSignedInContact();
  const [form, setForm] = useState({ name: me.name, phone: '', email: me.email, message: '', date: day(1) });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const contactOk = !!form.name.trim() && /^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());
  const dateOk = kind !== 'viewing' || (form.date >= day(0) && form.date <= day(60));
  const ok = contactOk && dateOk && (kind === 'viewing' || !!form.message.trim());
  const gaps = missing([[!form.name.trim(), t('site.missing.name')], [!/^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()), t('site.missing.phone')], [!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()), t('site.missing.email')], [!dateOk, t('site.missing.date60')], [kind !== 'viewing' && !form.message.trim(), t('site.missing.message')]]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || !showroomId || !ok) return;
    setBusy(true); setError('');
    try {
      const { data } = await client.post('/api/direct-orders/vehicle-enquiry', {
        showroom_id: showroomId, vehicle, kind,
        ...(form.message.trim() ? { message: form.message.trim() } : {}),
        ...(kind === 'viewing' ? { preferred_date: form.date } : {}),
        buyer_name: form.name.trim(), buyer_phone: form.phone.trim(), buyer_email: form.email.trim(),
      });
      setToken(data.access_token);
    } catch (err) { setError((err as { error?: string })?.error ?? tx('site.enquiry.sendFailed', 'Could not send. Please try again.')); }
    finally { setBusy(false); }
  };

  if (token) {
    return (
      <div className="rounded-xl border border-border/50 p-4 text-sm space-y-2" role="status" data-testid="vehicle-enquiry-sent">
        <p className="font-semibold">{t('site.enquiry.sent')}</p>
        <p>{kind === 'viewing' ? t('site.enquiry.willCallTime') : t('site.enquiry.willCall')}</p>
        <Link href={`/order/${token}`} className="text-primary underline">{t('site.enquiry.seeEnquiry')}</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="vehicle-enquiry-form">
      <div><Label htmlFor="veh-name">{t('site.enquiry.name')}</Label><Input id="veh-name" autoComplete="name" value={form.name} onChange={set('name')} maxLength={200} className="mt-1 h-11" /></div>
      <div><Label htmlFor="veh-phone">{t('site.enquiry.phone')}</Label><Input id="veh-phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
      <div><Label htmlFor="veh-email">{t('site.enquiry.email')}</Label><Input id="veh-email" type="email" autoComplete="email" value={form.email} onChange={set('email')} maxLength={320} className="mt-1 h-11" /></div>
      {kind === 'viewing' && (
        <div>
          <Label htmlFor="veh-date">{t('site.enquiry.preferredDay')}</Label>
          <Input id="veh-date" type="date" min={day(0)} max={day(60)} value={form.date} onChange={set('date')} className="mt-1 h-11" aria-invalid={!dateOk} />
        </div>
      )}
      <div>
        <Label htmlFor="veh-message">{kind === 'viewing' ? t('site.enquiry.addOptional') : t('site.enquiry.yourQuestion')}</Label>
        <textarea id="veh-message" value={form.message} onChange={set('message')} maxLength={1000} rows={3}
          placeholder={kind === 'viewing' ? t('site.vehicles.viewingPlaceholder') : t('site.vehicles.questionPlaceholder')}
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

export default function VehicleEnquiryButtons({ showroomId, vehicle, businessName, themeColor, preview = false }: { showroomId: string | null; vehicle: string; businessName?: string; themeColor: string; preview?: boolean }) {
  const { t } = useTranslation();
  const on = useFeatureFlag('vehicle-enquiries', true);
  const [open, setOpen] = useState<EnquiryKind | null>(null);
  if (!on || !vehicle.trim() || (!showroomId && !preview)) return <span className="text-xs text-muted-foreground">{t('site.vehicles.contact')}</span>;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen('question')} data-testid="vehicle-ask" aria-label={t('site.enquiry.askAbout', { name: vehicle })}
          className="min-h-9 rounded-full border border-border px-4 text-xs font-semibold hover:bg-secondary">
          {t('site.vehicles.ask')}
        </button>
        <button type="button" onClick={() => setOpen('viewing')} data-testid="vehicle-viewing" aria-label={t('site.enquiry.bookViewingOf', { name: vehicle })}
          className="min-h-9 rounded-full px-4 text-xs font-semibold text-white hover:opacity-90" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
          {t('site.enquiry.bookViewing')}
        </button>
      </div>
      {open && (
        <ProSheet title={open === 'viewing' ? t('site.vehicles.viewTitle', { name: vehicle }) : t('site.enquiry.askAbout', { name: vehicle })} subtitle={businessName} onClose={() => setOpen(null)}>
          <VehicleEnquiryForm showroomId={showroomId} vehicle={vehicle} kind={open} preview={preview} />
        </ProSheet>
      )}
    </>
  );
}
