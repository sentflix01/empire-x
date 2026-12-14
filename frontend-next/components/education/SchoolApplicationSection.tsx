'use client';
/**
 * SchoolApplicationSection — "Apply for a place" (Education audit F-004;
 * owner decision 9 Dec 2026; flag school_applications). Builder A.
 *
 * A parent applies for a child: the program, the start term, the child's
 * first name and date of birth, the parent's contact details and their
 * consent. No medical, allergy or document uploads. It lands in the school's
 * Orders as an application, with no price; the school offers a place or says
 * no place is available. The Studio preview never sends.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { ClipboardList, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { applyForPlace } from '@/lib/api/classes';
import { GUARDIAN_CONSENT } from '@/lib/education';
import { fillForWhiteText } from '@/lib/contrast';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import MissingHint, { missing } from '@/components/ui/MissingHint';
import { useSignedInContact, usePrefillSignedIn } from '@/lib/useSignedInContact';

interface Props { showroomId: string | null; title?: string; description?: string; programs: string[]; terms: string[]; themeColor: string; preview?: boolean; sectionIndex: number }

const addis = (days: number) => new Date(Date.now() + 3 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);
const PHONE_RE = /^\+?[0-9\s-]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SchoolApplicationSection({ showroomId, title, description, programs, terms, themeColor, preview = false, sectionIndex }: Props) {
  const on = useFeatureFlag('school-applications', true);
  const me = useSignedInContact();
  const [form, setForm] = useState({ program: programs.length === 1 ? programs[0] : '', term: terms.length === 1 ? terms[0] : '', child: '', birth: '', name: me.name, phone: '', email: me.email, note: '', consent: false });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  if (!on) return null;

  const id = (k: string) => `apply-${sectionIndex}-${k}`;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const oldest = addis(-19 * 365);
  const ok = !!form.program.trim() && !!form.term.trim() && !!form.child.trim() && !!form.birth && form.birth < addis(0) && form.birth > oldest
    && !!form.name.trim() && PHONE_RE.test(form.phone.trim()) && EMAIL_RE.test(form.email.trim()) && form.consent;
  const gaps = missing([
    [!form.program.trim(), 'the program'], [!form.term.trim(), 'when the child starts'], [!form.child.trim(), "the child's first name"],
    [!(form.birth && form.birth < addis(0) && form.birth > oldest), form.birth ? "a date of birth before today, for a child under 19" : "the child's date of birth"],
    [!form.name.trim(), 'your name'], [!PHONE_RE.test(form.phone.trim()), 'a phone number'], [!EMAIL_RE.test(form.email.trim()), 'an email address'],
    [!form.consent, 'a tick in the consent box'],
  ]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || !showroomId || !ok) return;
    setBusy(true); setError('');
    try {
      const res = await applyForPlace({
        showroom_id: showroomId, program: form.program.trim(), start_term: form.term.trim(), child_first_name: form.child.trim(), child_birth_date: form.birth,
        guardian_consent: true, buyer_name: form.name.trim(), buyer_phone: form.phone.trim(), buyer_email: form.email.trim(),
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      });
      setToken(res.access_token);
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not send the application. Please try again.'); }
    finally { setBusy(false); }
  };

  const choice = (key: 'program' | 'term', label: string, list: string[], placeholder: string) => (
    <div>
      <Label htmlFor={id(key)}>{label}</Label>
      {list.length ? (
        <select id={id(key)} value={form[key]} onChange={set(key)} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Choose…</option>
          {list.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      ) : <Input id={id(key)} value={form[key]} onChange={set(key)} maxLength={key === 'program' ? 120 : 60} placeholder={placeholder} className="mt-1 h-11" />}
    </div>
  );

  return (
    <section id={`section-${sectionIndex}`} aria-labelledby={id('title')} className="px-5 py-10">
      <h2 id={id('title')} className="font-display text-lg font-bold mb-2 flex items-center gap-2"><ClipboardList className="w-5 h-5" aria-hidden="true" style={{ color: themeColor }} />{title || 'Apply for a place'}</h2>
      {description && <p className="text-sm text-muted-foreground mb-4">{description}</p>}
      {token ? (
        <div className="rounded-xl border border-border/50 p-4 text-sm space-y-2" role="status">
          <p className="font-semibold">Application sent</p>
          <p>The school will reply to offer a place or let you know if none is available. Nothing is charged now.</p>
          <Link href={`/order/${token}`} className="text-primary underline">See your application</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="school-application-form">
          {choice('program', 'Program', programs, 'For example: KG 1')}
          {choice('term', 'Start', terms, 'For example: September 2027')}
          <div><Label htmlFor={id('child')}>Child&apos;s first name</Label><Input id={id('child')} value={form.child} onChange={set('child')} maxLength={60} autoComplete="off" className="mt-1 h-11" /></div>
          <div><Label htmlFor={id('birth')}>Child&apos;s date of birth</Label><Input id={id('birth')} type="date" min={oldest} max={addis(-1)} value={form.birth} onChange={set('birth')} className="mt-1 h-11" /></div>
          <div><Label htmlFor={id('name')}>Your name (parent or guardian)</Label><Input id={id('name')} autoComplete="name" value={form.name} onChange={set('name')} maxLength={200} className="mt-1 h-11" /></div>
          <div><Label htmlFor={id('phone')}>Phone</Label><Input id={id('phone')} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
          <div className="sm:col-span-2"><Label htmlFor={id('email')}>Email</Label><Input id={id('email')} type="email" autoComplete="email" value={form.email} onChange={set('email')} maxLength={320} className="mt-1 h-11" /></div>
          <div className="sm:col-span-2">
            <Label htmlFor={id('note')}>Anything the school should know (optional)</Label>
            <textarea id={id('note')} rows={2} maxLength={500} value={form.note} onChange={set('note')} aria-describedby={id('note-hint')} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <p id={id('note-hint')} className="text-xs text-muted-foreground">Please do not add medical or allergy details here; the school will ask if it needs them.</p>
          </div>
          <label className="flex items-start gap-2 text-sm sm:col-span-2">
            <input type="checkbox" className="mt-1" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
            <span>{GUARDIAN_CONSENT}</span>
          </label>
          <p className="text-xs text-muted-foreground sm:col-span-2">{me.email ? 'We email you a private link to your application. It also shows in your Orders.' : 'No account needed. We email you a private link to your application.'}</p>
          {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
          <MissingHint items={(ok || preview) ? [] : gaps} className="sm:col-span-2" />
          <Button type="submit" disabled={!ok || busy || preview} className="rounded-full text-white sm:col-span-2" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
            {busy ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /><span className="sr-only">Sending</span></> : preview ? 'Send application (works once published)' : 'Send application'}
          </Button>
        </form>
      )}
    </section>
  );
}
