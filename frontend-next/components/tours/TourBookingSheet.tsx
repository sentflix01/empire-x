'use client'
/**
 * TourBookingSheet — a traveller books seats on a tour departure (Hospitality
 * & Tourism audit F-002). The seats are held for 48 hours while the operator
 * confirms; nothing is paid here. The server checks the seats again, so two
 * travellers never get the same last seat.
 */
import React, { useEffect, useState, useRef } from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Check, Loader2, Map as MapIcon, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import MissingHint, { missing } from '@/components/ui/MissingHint';
import { requestTourBooking, type Tour } from '@/lib/api/tours';
import { formatDay } from '@/lib/roomDates';
import { useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';

const PHONE_RE = /^\+?[0-9\s-]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_PEOPLE = 50;

interface Props {
  tour: Tour;
  policy?: string | null;
  businessName?: string | null;
  buyer?: { full_name?: string | null; email?: string | null } | null;
  onClose: () => void;
}

export default function TourBookingSheet({ tour, policy, businessName, buyer, onClose }: Props) {
  const { t } = useTranslation();
  const open = tour.departures.filter((d) => d.seats_left > 0);
  const [departureId, setDepartureId] = useState(open[0]?.id ?? '');
  const [people, setPeople] = useState(2);
  const [contact, setContact] = useState({ name: buyer?.full_name ?? '', phone: '', email: buyer?.email ?? '', notes: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ token: string } | null>(null);
  const [mounted, setMounted] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);

  const departure = open.find((d) => d.id === departureId);
  const left = departure?.seats_left ?? 0;
  const max = Math.min(MAX_PEOPLE, left);
  const total = Math.round(tour.price_per_person * people * 100) / 100;
  const money = (n: number) => `${n.toLocaleString()} ${tour.currency}`;
  const contactValid = !!contact.name.trim() && PHONE_RE.test(contact.phone.trim()) && EMAIL_RE.test(contact.email.trim());
  const canSend = !!departure && people >= 1 && people <= max && contactValid && !sending;
  const gaps = missing([[!departure, t('site.tours.needDate')], [!!departure && (people < 1 || people > max), t('site.tours.needPeople')], [!contact.name.trim(), t('site.booking.needName')], [!PHONE_RE.test(contact.phone.trim()), t('site.booking.needPhone')], [!EMAIL_RE.test(contact.email.trim()), t('site.booking.needEmail')]]);

  const send = async () => {
    setSending(true); setError('');
    try {
      const res = await requestTourBooking({
        departure_id: departureId, people, buyer_name: contact.name.trim(), buyer_phone: contact.phone.trim(), buyer_email: contact.email.trim(),
        ...(contact.notes.trim() ? { notes: contact.notes.trim() } : {}),
      });
      setDone({ token: res.access_token });
    } catch (err) {
      setError((err as { error?: string })?.error || tx('rooms.sendFailed', 'Could not send the booking request. Please try again.'));
    } finally { setSending(false); }
  };

  useDialogFocus(dialogRef, mounted);
  if (!mounted) return null;
  return createPortal(
    <div className="outline-none fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="tour-booking-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-card text-card-foreground p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="tour-booking-title" className="font-semibold flex items-center gap-2">
            {done ? <Check className="w-5 h-5 text-success" aria-hidden="true" /> : <MapIcon className="w-5 h-5 text-primary" aria-hidden="true" />}
            {done ? t('rooms.requestSent') : t('site.tours.bookSeats')}
          </h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-secondary" aria-label={t('site.close')}><X className="w-5 h-5" /></button>
        </div>
        <div className="rounded-xl bg-secondary/40 p-3">
          <p className="font-medium">{tour.name}</p>
          <p className="text-sm text-muted-foreground">{t('site.tours.days', { count: tour.days })} · {money(tour.price_per_person)} {t('site.tours.perPerson')}{businessName ? ` · ${businessName}` : ''}</p>
        </div>

        {done ? (
          <div className="space-y-3 text-sm" role="status">
            <p>{t('site.tours.held')}</p>
            <p className="font-medium">{departure ? formatDay(departure.start_date) : ''} · {t('site.tours.people', { count: people })} · {money(total)}</p>
            <Link href={`/order/${done.token}`} className="inline-flex w-full items-center justify-center rounded-full bg-primary px-4 py-2 font-medium text-primary-foreground">{t('rooms.viewBooking')}</Link>
            <p className="text-xs text-muted-foreground">{t('rooms.keepPrivate')}</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="tour-departure">{t('site.tours.departure')}</Label>
                <select id="tour-departure" value={departureId} onChange={(e) => setDepartureId(e.target.value)} className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm">
                  {open.map((d) => <option key={d.id} value={d.id}>{t('site.tours.dateLeft', { date: formatDay(d.start_date), count: d.seats_left })}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="tour-people">{t('site.tours.peopleLabel')}</Label>
                <Input id="tour-people" type="number" inputMode="numeric" min={1} max={max} value={people}
                  onChange={(e) => setPeople(Math.max(1, Math.floor(Number(e.target.value) || 1)))} className="h-11" />
              </div>
            </div>
            <div aria-live="polite" className="text-sm">
              {people > max
                ? <p className="text-destructive" data-testid="tour-seats-short">{t('site.tours.onlyLeft', { count: left })}</p>
                : <p className="font-medium" data-testid="tour-summary">{t('site.tours.people', { count: people })} × {money(tour.price_per_person)} = {money(total)}</p>}
            </div>
            {policy?.trim() && (
              <div data-testid="tour-policy" className="rounded-xl border border-border/60 p-3 text-sm">
                <p className="font-medium">{t('site.booking.beforeYouBook')}</p>
                <p className="text-muted-foreground whitespace-pre-line">{policy.trim()}</p>
              </div>
            )}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{t('rooms.yourDetails')}</legend>
              <Label htmlFor="tour-name" className="sr-only">{t('rooms.name')}</Label>
              <Input id="tour-name" autoComplete="name" placeholder={t('rooms.name')} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} className="h-11" />
              <Label htmlFor="tour-phone" className="sr-only">{t('rooms.phone')}</Label>
              <Input id="tour-phone" type="tel" autoComplete="tel" placeholder={t('rooms.phone')} value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} className="h-11" />
              <Label htmlFor="tour-email" className="sr-only">{t('rooms.email')}</Label>
              <Input id="tour-email" type="email" autoComplete="email" placeholder={t('rooms.email')} value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className="h-11" />
              <Label htmlFor="tour-notes" className="sr-only">{t('site.tours.notes')}</Label>
              <textarea id="tour-notes" rows={2} maxLength={2000} placeholder={t('site.tours.notes')} value={contact.notes}
                onChange={(e) => setContact({ ...contact, notes: e.target.value })} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
            </fieldset>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <MissingHint items={(canSend || sending) ? [] : gaps} />
            <Button className="w-full rounded-full h-11" onClick={send} disabled={!canSend}>
              {sending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : t('rooms.sendRequest')}
            </Button>
            <p className="text-xs text-muted-foreground">{t('site.tours.noCharge')}</p>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
