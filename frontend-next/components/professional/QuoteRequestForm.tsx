'use client';
/**
 * QuoteRequestForm — a guest asks for a quote (Professional Services audit
 * F-002; flag quote_requests). Builder A. What is needed, a budget range and
 * a deadline, plus contact details; no account. It lands in the owner's
 * Orders as a request they price, like catering. Legal and financial types
 * show the "don't send confidential details yet" note (F-003).
 *
 * Used inline by the "Request a quote" section and inside QuoteRequestSheet
 * (a service card's "Get Quote"). The Studio preview never sends.
 *
 * Transport & Logistics audit F-003 (flag transport_details): couriers and
 * cargo types ask where from, where to, weight and size; movers ask from, to,
 * what is moved, floors and lifts.
 *
 * Construction & Trade audit (flag job_details): building types ask the site,
 * size, floors, drawings and an optional site visit, with budget bands up to
 * and over 10,000,000 ETB (F-002); solar asks what to power, with an estimate
 * only (F-007); security asks the site, guards and shifts (F-009).
 *
 * Agriculture & Farming audit: exporters ask the quantity and unit, the
 * country and port and the terms (F-006, flag export_lots); machinery and
 * irrigation ask the hectares, crop and area (F-010, flag farm_details).
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import client from '@/lib/api/client';
import { BUDGET_RANGES, CONFIDENTIAL_NOTE, isConfidentialType } from '@/lib/professional';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { ShipmentFields } from '@/components/transport/TripFields';
import { JobFields } from '@/components/construction/JobFields';
import { NO_JOB, PROJECT_BUDGETS, jobBody, jobQuoteMode, jobReady, type Job } from '@/lib/construction';
import { NO_SHIPMENT, quoteMode, shipmentBody, shipmentReady, type Shipment } from '@/lib/transport';
import { ExportFields, FieldFields } from '@/components/agriculture/FarmFields';
import MissingHint from '@/components/ui/MissingHint';
import { NO_EXPORT, NO_FIELD, exportBody, exportReady, farmQuoteMode, fieldBody, fieldReady, type ExportQuote, type FieldFacts } from '@/lib/agriculture';
import { useSignedInContact, usePrefillSignedIn } from '@/lib/useSignedInContact';
import { useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';

export interface QuoteRequestFormProps {
  showroomId: string | null;
  businessType?: string | null;
  /** Services the visitor can pick from; free text when empty. */
  services?: string[];
  initialService?: string;
  /** The site's export lots, offered in the exporters' quote form. */
  lots?: string[];
  themeColor?: string;
  preview?: boolean;
  idPrefix: string;
}

const addis = (days: number) => new Date(Date.now() + 3 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

export default function QuoteRequestForm({ showroomId, businessType, services = [], initialService = '', lots = [], themeColor, preview = false, idPrefix }: QuoteRequestFormProps) {
  const { t } = useTranslation();
  const me = useSignedInContact();
  const [form, setForm] = useState({ service: initialService, details: '', budget: '', neededBy: '', name: me.name, phone: '', email: me.email });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const confidential = isConfidentialType(businessType);
  const transportOn = useFeatureFlag('transport-details', true);
  const shipping = transportOn ? quoteMode(businessType) : null;
  const [shipment, setShipment] = useState<Shipment>(NO_SHIPMENT);
  const jobOn = useFeatureFlag('job-details', true);
  const jobMode = jobOn && !shipping ? jobQuoteMode(businessType) : null;
  const [job, setJob] = useState<Job>(NO_JOB);
  const exportOn = useFeatureFlag('export-lots', true);
  const farmOn = useFeatureFlag('farm-details', true);
  const farmKind = !shipping && !jobMode ? farmQuoteMode(businessType) : null;
  const farmMode = farmKind === 'export' ? (exportOn ? 'export' : null) : farmKind === 'field' ? (farmOn ? 'field' : null) : null;
  const [exp, setExp] = useState<ExportQuote>(NO_EXPORT);
  const [field, setField] = useState<FieldFacts>(NO_FIELD);
  const budgets: readonly string[] = jobMode === 'project' ? PROJECT_BUDGETS : BUDGET_RANGES;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const ok = !!form.service.trim() && !!form.details.trim() && !!form.name.trim() && (!shipping || shipmentReady(shipment, shipping)) && (!jobMode || jobReady(job, jobMode))
    && (farmMode !== 'export' || exportReady(exp)) && (farmMode !== 'field' || fieldReady(field, 'work'))
    && /^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());
  // What still stops "Send request", in plain words (300-type build run: the solar form stayed grey with no reason given).
  const missing = [
    !form.service.trim() && t('site.quoteForm.missingService'),
    jobMode && !jobReady(job, jobMode) && (jobMode === 'solar' && !job.loads.length ? t('site.quoteForm.missingPower') : t('site.quoteForm.missingDetails')),
    shipping && !shipmentReady(shipment, shipping) && t('site.quoteForm.missingDelivery'),
    ((farmMode === 'export' && !exportReady(exp)) || (farmMode === 'field' && !fieldReady(field, 'work'))) && t('site.quoteForm.missingDetails'),
    !form.details.trim() && t('site.quoteForm.missingMore'),
    !form.name.trim() && t('site.missing.name'),
    !/^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()) && t('site.missing.phone'),
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()) && t('site.missing.email'),
  ].filter((x, i, all): x is string => !!x && all.indexOf(x) === i);
  const id = (k: string) => `${idPrefix}-${k}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || !showroomId || !ok) return;
    setBusy(true); setError('');
    try {
      const { data } = await client.post('/api/direct-orders/quote-request', {
        showroom_id: showroomId, service: form.service.trim(), details: form.details.trim(),
        ...(form.budget ? { budget: form.budget } : {}),
        ...(form.neededBy ? { needed_by: form.neededBy } : {}),
        ...(shipping ? shipmentBody(shipment, shipping) : {}),
        ...(jobMode ? jobBody(job, jobMode) : {}),
        ...(farmMode === 'export' ? exportBody(exp) : farmMode === 'field' ? fieldBody(field) : {}),
        buyer_name: form.name.trim(), buyer_phone: form.phone.trim(), buyer_email: form.email.trim(),
      });
      setToken(data.access_token);
    } catch (err) { setError((err as { error?: string })?.error ?? tx('site.quoteForm.failed', 'Could not send the request. Please try again.')); }
    finally { setBusy(false); }
  };

  if (token) {
    return (
      <div className="rounded-xl border border-border/50 p-4 text-sm space-y-2" role="status">
        <p className="font-semibold">{t('site.quoteForm.sent')}</p>
        <p>{t('site.quoteForm.sentBody')}</p>
        <Link href={`/order/${token}`} className="text-primary underline">{t('site.quoteForm.see')}</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="quote-request-form">
      <div className="sm:col-span-2">
        <Label htmlFor={id('service')}>{t('site.quoteForm.service')}</Label>
        {services.length ? (
          <select id={id('service')} value={form.service} onChange={set('service')} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="">{t('site.form.choose')}</option>
            {services.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        ) : (
          <Input id={id('service')} value={form.service} onChange={set('service')} maxLength={120} placeholder={shipping === 'move' ? t('site.quoteForm.servicePhMove') : shipping ? t('site.quoteForm.servicePhShip') : t('site.quoteForm.servicePh')} className="mt-1 h-11" />
        )}
      </div>
      {jobMode && <JobFields value={job} onChange={setJob} mode={jobMode} idPrefix={id('job')} />}
      {farmMode === 'export' && <div className="sm:col-span-2"><ExportFields value={exp} onChange={setExp} lots={lots} idPrefix={id('export')} /></div>}
      {farmMode === 'field' && <div className="sm:col-span-2"><FieldFields value={field} onChange={setField} need="work" idPrefix={id('field')} /></div>}
      {shipping && <ShipmentFields value={shipment} onChange={setShipment} mode={shipping} idPrefix={id('ship')} />}
      <div className="sm:col-span-2">
        <Label htmlFor={id('details')}>{t('site.quoteForm.details')}</Label>
        <textarea id={id('details')} value={form.details} onChange={set('details')} maxLength={2000} rows={3}
          aria-describedby={confidential ? id('confidential') : undefined}
          placeholder={shipping === 'move' ? t('site.quoteForm.detailsPhMove') : shipping ? t('site.quoteForm.detailsPhShip') : t('site.quoteForm.detailsPh')} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
        {confidential && <p id={id('confidential')} data-testid="confidential-note" className="mt-1 text-xs text-muted-foreground">{t('site.quoteForm.confidential', { defaultValue: CONFIDENTIAL_NOTE })}</p>}
      </div>
      <div>
        <Label htmlFor={id('budget')}>{t('site.quoteForm.budget')}</Label>
        <select id={id('budget')} value={form.budget} onChange={set('budget')} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
          <option value="">{t('site.form.choose')}</option>
          {budgets.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </div>
      <div><Label htmlFor={id('needed')}>{shipping === 'move' ? t('site.quoteForm.dateMove') : shipping ? t('site.quoteForm.dateShip') : t('site.quoteForm.date')}</Label><Input id={id('needed')} type="date" min={addis(0)} max={addis(730)} value={form.neededBy} onChange={set('neededBy')} className="mt-1 h-11" /></div>
      <div><Label htmlFor={id('name')}>{t('site.form.name')}</Label><Input id={id('name')} autoComplete="name" value={form.name} onChange={set('name')} maxLength={200} className="mt-1 h-11" /></div>
      <div><Label htmlFor={id('phone')}>{t('site.form.phone')}</Label><Input id={id('phone')} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
      <div className="sm:col-span-2"><Label htmlFor={id('email')}>{t('site.form.email')}</Label><Input id={id('email')} type="email" autoComplete="email" value={form.email} onChange={set('email')} maxLength={320} className="mt-1 h-11" /></div>
      <p className="text-xs text-muted-foreground sm:col-span-2">{me.email ? t('site.quoteForm.linkSignedIn') : t('site.quoteForm.linkGuest')}</p>
      {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
      <MissingHint items={ok || preview ? [] : missing} className="sm:col-span-2" />
      <Button type="submit" disabled={!ok || busy || preview} className="rounded-full text-white sm:col-span-2" style={themeColor ? { backgroundColor: themeColor } : undefined}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : preview ? t('site.quoteForm.sendPreview') : t('site.quoteForm.send')}
      </Button>
    </form>
  );
}
