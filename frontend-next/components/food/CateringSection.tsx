'use client';
/**
 * CateringSection — a catering request form on a website (Food & Beverage
 * audit F-006; flag catering_requests). Builder A. The visitor gives the event
 * date, number of guests and what they want; the business replies with a
 * price (a request, like any other). The Studio preview never sends.
 *
 * kind="event" is the venue "Check a date" section (Hospitality & Tourism
 * audit F-004; flag date_requests): the kind of event instead of a menu
 * wish, sent to POST /api/direct-orders/event-request.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { CalendarHeart, ChefHat, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import client from '@/lib/api/client';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import MissingHint, { missing } from '@/components/ui/MissingHint';
import { useSignedInContact, usePrefillSignedIn } from '@/lib/useSignedInContact';

/** Kinds of event a venue request names; the server accepts the same list. */
export const EVENT_TYPES = ['Wedding', 'Engagement', 'Birthday', 'Meeting or conference', 'Holiday party', 'Other'] as const;

interface Props { kind?: 'catering' | 'event'; showroomId: string | null; title?: string; description?: string; themeColor: string; preview?: boolean; sectionIndex: number }

const addis = (days: number) => new Date(Date.now() + 3 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

export default function CateringSection({ kind = 'catering', showroomId, title, description, themeColor, preview = false, sectionIndex }: Props) {
  const event = kind === 'event';
  const cateringOn = useFeatureFlag('catering-requests', true);
  const eventOn = useFeatureFlag('date-requests', true);
  const on = event ? eventOn : cateringOn;
  const me = useSignedInContact();
  const [form, setForm] = useState({ date: '', guests: '', details: '', name: me.name, phone: '', email: me.email, eventType: '' });
  usePrefillSignedIn(setForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  if (!on) return null;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const ok = !!form.date && Number(form.guests) >= 1 && (event ? !!form.eventType : !!form.details.trim()) && !!form.name.trim()
    && /^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());
  const gaps = missing([
    [!form.date, 'the date'], [!(Number(form.guests) >= 1), 'the number of guests'],
    [event ? !form.eventType : !form.details.trim(), event ? 'the kind of event' : 'what you would like'],
    [!form.name.trim(), 'your name'], [!/^\+?[0-9\s-]{7,20}$/.test(form.phone.trim()), 'a phone number'], [!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()), 'an email address'],
  ]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || !showroomId) return;
    setBusy(true); setError('');
    try {
      const { data } = await client.post(event ? '/api/direct-orders/event-request' : '/api/direct-orders/catering', {
        showroom_id: showroomId, event_date: form.date, guest_count: Number(form.guests), details: form.details.trim(),
        ...(event ? { event_type: form.eventType } : {}),
        buyer_name: form.name.trim(), buyer_phone: form.phone.trim(), buyer_email: form.email.trim(),
      });
      setToken(data.access_token);
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not send the request. Please try again.'); }
    finally { setBusy(false); }
  };

  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10">
      <h2 className="font-display text-lg font-bold mb-2 flex items-center gap-2">{event ? <CalendarHeart className="w-5 h-5" aria-hidden="true" style={{ color: themeColor }} /> : <ChefHat className="w-5 h-5" aria-hidden="true" style={{ color: themeColor }} />}{title || (event ? 'Check a date' : 'Ask for a quote')}</h2>
      {description && <p className="text-sm text-muted-foreground mb-4">{description}</p>}
      {token ? (
        <div className="rounded-xl border border-border/50 p-4 text-sm space-y-2" role="status">
          <p className="font-semibold">Request sent</p>
          <p>The business will reply with a price. Nothing is charged now.</p>
          <Link href={`/order/${token}`} className="text-primary underline">See your request</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid={event ? 'event-request-form' : 'catering-form'}>
          {event && (
            <div className="sm:col-span-2">
              <Label htmlFor={`event-type-${sectionIndex}`}>Kind of event</Label>
              <select id={`event-type-${sectionIndex}`} value={form.eventType} onChange={set('eventType')} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Choose…</option>
                {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          )}
          <div><Label htmlFor={`cater-date-${sectionIndex}`}>Event date</Label><Input id={`cater-date-${sectionIndex}`} type="date" min={addis(0)} max={addis(730)} value={form.date} onChange={set('date')} className="mt-1 h-11" /></div>
          <div><Label htmlFor={`cater-guests-${sectionIndex}`}>Number of guests</Label><Input id={`cater-guests-${sectionIndex}`} type="number" min={1} value={form.guests} onChange={set('guests')} className="mt-1 h-11" /></div>
          <div className="sm:col-span-2">
            <Label htmlFor={`cater-details-${sectionIndex}`}>{event ? 'Anything else (optional)' : 'What would you like?'}</Label>
            <textarea id={`cater-details-${sectionIndex}`} value={form.details} onChange={set('details')} maxLength={2000} rows={3}
              placeholder={event ? 'For example: the hall and garden, catering, music' : 'For example: a buffet, fasting dishes, coffee ceremony'} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </div>
          <div><Label htmlFor={`cater-name-${sectionIndex}`}>Name</Label><Input id={`cater-name-${sectionIndex}`} autoComplete="name" value={form.name} onChange={set('name')} maxLength={200} className="mt-1 h-11" /></div>
          <div><Label htmlFor={`cater-phone-${sectionIndex}`}>Phone</Label><Input id={`cater-phone-${sectionIndex}`} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} maxLength={20} className="mt-1 h-11" /></div>
          <div className="sm:col-span-2"><Label htmlFor={`cater-email-${sectionIndex}`}>Email</Label><Input id={`cater-email-${sectionIndex}`} type="email" autoComplete="email" value={form.email} onChange={set('email')} maxLength={320} className="mt-1 h-11" /></div>
          {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
          <MissingHint items={(ok || preview) ? [] : gaps} className="sm:col-span-2" />
          <Button type="submit" disabled={!ok || busy || preview} className="rounded-full text-white sm:col-span-2" style={{ backgroundColor: themeColor }}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : preview ? 'Send request (works once published)' : 'Send request'}
          </Button>
        </form>
      )}
    </div>
  );
}
