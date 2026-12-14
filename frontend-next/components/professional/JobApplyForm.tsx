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

export default function JobApplyForm({ showroomId, jobTitle, preview = false }: { showroomId: string | null; jobTitle: string; preview?: boolean }) {
  const me = useSignedInContact();
  const [form, setForm] = useState({ name: me.name, phone: '', email: me.email, note: '', link: '' });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const linkOk = !form.link.trim() || /^https:\/\/[^\s]+\.[^\s]{2,}/i.test(form.link.trim());
  const ok = !!form.name.trim() && /^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()) && linkOk;
  const gaps = missing([[!form.name.trim(), 'your name'], [!/^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()), 'a phone number'], [!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()), 'an email address'], [!linkOk, 'a link that starts with https://']]);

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
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not send your application. Please try again.'); }
    finally { setBusy(false); }
  };

  if (token) {
    return (
      <div className="rounded-xl border border-border/50 p-4 text-sm space-y-2" role="status">
        <p className="font-semibold">Application sent</p>
        <p>The business will contact you if they would like to talk. If you hear nothing in 30 days, the application closes.</p>
        <Link href={`/order/${token}`} className="text-primary underline">See your application</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="job-apply-form">
      <div><Label htmlFor="apply-name">Name</Label><Input id="apply-name" autoComplete="name" value={form.name} onChange={set('name')} maxLength={200} className="mt-1 h-11" /></div>
      <div><Label htmlFor="apply-phone">Phone</Label><Input id="apply-phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
      <div><Label htmlFor="apply-email">Email</Label><Input id="apply-email" type="email" autoComplete="email" value={form.email} onChange={set('email')} maxLength={320} className="mt-1 h-11" /></div>
      <div>
        <Label htmlFor="apply-note">A few words about you (optional)</Label>
        <textarea id="apply-note" value={form.note} onChange={set('note')} maxLength={1000} rows={3} placeholder="Your experience and when you could start"
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      <div>
        <Label htmlFor="apply-link">Link to your work or profile (optional)</Label>
        <Input id="apply-link" type="url" inputMode="url" value={form.link} onChange={set('link')} maxLength={300} placeholder="https://" aria-invalid={!linkOk} aria-describedby="apply-link-hint" className="mt-1 h-11" />
        <p id="apply-link-hint" className={`mt-1 text-xs ${linkOk ? 'text-muted-foreground' : 'text-destructive'}`}>{linkOk ? 'No CV upload: share a link if you have one.' : 'Use a link that starts with https://'}</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <MissingHint items={(ok || preview) ? [] : gaps} />
      <Button type="submit" className="w-full rounded-full" disabled={!ok || busy || preview}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : preview ? 'Apply (works once published)' : 'Send application'}
      </Button>
    </form>
  );
}
