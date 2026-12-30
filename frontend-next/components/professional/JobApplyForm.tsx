'use client';
/**
 * JobApplyForm — "Apply" for a job on a website (Professional Services audit
 * F-005; flag job_applications). Builder A. Name, phone, email, a short note
 * and an optional https link (a portfolio or profile). No CV upload (owner
 * decision 5 Dec 2026), so no CVs are stored on the platform. It lands in the
 * owner's Orders as an application; unanswered ones close after 30 days.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import client from '@/lib/api/client';
import MissingHint, { missing } from '@/components/ui/MissingHint';
import { useSignedInContact, usePrefillSignedIn } from '@/lib/useSignedInContact';
import { useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';

export default function JobApplyForm({ showroomId, jobTitle, preview = false }: { showroomId: string | null; jobTitle: string; preview?: boolean }) {
  const { t } = useTranslation();
  const me = useSignedInContact();
  const [form, setForm] = useState({ name: me.name, phone: '', email: me.email, note: '', link: '' });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const linkOk = !form.link.trim() || /^https:\/\/[^\s]+\.[^\s]{2,}/i.test(form.link.trim());
  const ok = !!form.name.trim() && /^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()) && linkOk;
  const gaps = missing([[!form.name.trim(), t('site.missing.name')], [!/^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()), t('site.missing.phone')], [!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()), t('site.missing.email')], [!linkOk, t('site.job.missingLink')]]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || !showroomId || !ok) return;
    setBusy(true); setError('');
    try {
      const { data } = await client.post('/api/direct-orders/job-application', {
        showroom_id: showroomId, job_title: jobTitle,
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
        ...(form.link.trim() ? { link: form.link.trim() } : {}),
        buyer_name: form.name.trim(), buyer_phone: form.phone.trim(), buyer_email: form.email.trim(),
      });
      setToken(data.access_token);
    } catch (err) { setError((err as { error?: string })?.error ?? tx('site.job.failed', 'Could not send your application. Please try again.')); }
    finally { setBusy(false); }
  };

  if (token) {
    return (
      <div className="rounded-xl border border-border/50 p-4 text-sm space-y-2" role="status">
        <p className="font-semibold">{t('site.school.sent')}</p>
        <p>{t('site.job.sentBody')}</p>
        <Link href={`/order/${token}`} className="text-primary underline">{t('site.school.see')}</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="job-apply-form">
      <div><Label htmlFor="apply-name">{t('site.form.name')}</Label><Input id="apply-name" autoComplete="name" value={form.name} onChange={set('name')} maxLength={200} className="mt-1 h-11" /></div>
      <div><Label htmlFor="apply-phone">{t('site.form.phone')}</Label><Input id="apply-phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
      <div><Label htmlFor="apply-email">{t('site.form.email')}</Label><Input id="apply-email" type="email" autoComplete="email" value={form.email} onChange={set('email')} maxLength={320} className="mt-1 h-11" /></div>
      <div>
        <Label htmlFor="apply-note">{t('site.job.note')}</Label>
        <textarea id="apply-note" value={form.note} onChange={set('note')} maxLength={1000} rows={3} placeholder={t('site.job.notePlaceholder')}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      <div>
        <Label htmlFor="apply-link">{t('site.job.link')}</Label>
        <Input id="apply-link" type="url" inputMode="url" value={form.link} onChange={set('link')} maxLength={300} placeholder="https://" aria-invalid={!linkOk} aria-describedby="apply-link-hint" className="mt-1 h-11" />
        <p id="apply-link-hint" className={`mt-1 text-xs ${linkOk ? 'text-muted-foreground' : 'text-destructive'}`}>{linkOk ? t('site.job.linkHint') : t('site.job.linkBad')}</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <MissingHint items={(ok || preview) ? [] : gaps} />
      <Button type="submit" className="w-full rounded-full" disabled={!ok || busy || preview}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : preview ? t('site.job.applyPreview') : t('site.school.send')}
      </Button>
    </form>
  );
}
