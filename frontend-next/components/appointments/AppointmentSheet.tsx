'use client';
/**
 * AppointmentSheet — book a free time for a service, as a guest (Health &
 * Medical audit F-003). Service → day → free time → name, phone, email and an
 * optional practical note. No health details are asked (owner decision
 * 2026-11-28); the note says so. The server re-checks the time when booking:
 * a time taken meanwhile is refreshed with a clear message.
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { CalendarCheck, Check, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { bookAppointment, dayLabel, fetchSlots, nextDates, timeLabel, type AppointmentService, type Slot } from '@/lib/api/appointments';

interface Props {
  businessId: string;
  businessName?: string;
  services: AppointmentService[];
  onClose: () => void;
}

const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

export default function AppointmentSheet({ businessId, businessName, services, onClose }: Props) {
  const [serviceId, setServiceId] = useState(services.length === 1 ? services[0].id : '');
  const dates = nextDates(14);
  const [date, setDate] = useState(dates[0]);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotError, setSlotError] = useState('');
  const [chosen, setChosen] = useState<Slot | null>(null);
  const [step, setStep] = useState<'time' | 'contact' | 'done'>('time');
  const [contact, setContact] = useState({ name: '', phone: '', email: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [reload, setReload] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const service = services.find((s) => s.id === serviceId) ?? null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!serviceId) return;
    let live = true;
    setSlots(null); setChosen(null); setSlotError('');
    fetchSlots(businessId, serviceId, date)
      .then((s) => { if (live) setSlots(s); })
      .catch(() => { if (live) { setSlots([]); setSlotError('Could not load free times. Please try again.'); } });
    return () => { live = false; };
  }, [businessId, serviceId, date, reload]);

  const contactOk = !!contact.name.trim() && /^\+?[0-9\s-]{7,20}$/.test(contact.phone.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email.trim());

  const book = async () => {
    if (!service || !chosen) return;
    setBusy(true); setError('');
    try {
      const data = await bookAppointment({
        service_id: service.id, starts_at: chosen.starts_at,
        buyer_name: contact.name.trim(), buyer_phone: contact.phone.trim(), buyer_email: contact.email.trim(),
        notes: contact.notes.trim() || undefined,
      });
      setToken(data.access_token);
      setStep('done');
    } catch (err) {
      const body = err as { error?: string; code?: string } | null;
      if (body?.code === 'SLOT_TAKEN') { setStep('time'); setChosen(null); setReload((n) => n + 1); }
      setError(body?.error ?? 'Could not book that time. Please try again.');
    } finally { setBusy(false); }
  };

  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="appointment-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-card text-card-foreground p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="appointment-title" className="font-semibold flex items-center gap-2">
            {step === 'done' ? <Check className="w-5 h-5 text-success" /> : <CalendarCheck className="w-5 h-5 text-primary" />}
            {step === 'done' ? 'Booked' : `Book${businessName ? ` at ${businessName}` : ''}`}
          </h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-secondary" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>

        {step === 'time' && (
          <>
            {services.length > 1 && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Service</legend>
                {services.map((s) => (
                  <label key={s.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border/60 px-3 py-2 text-sm has-[:checked]:border-primary">
                    <input type="radio" name="service" checked={serviceId === s.id} onChange={() => setServiceId(s.id)} />
                    <span className="flex-1">{s.name}<span className="block text-xs text-muted-foreground">{s.duration_minutes} minutes</span></span>
                    <span className="text-muted-foreground">{s.price ? `${fmt(s.price)} ${s.currency}` : 'Price on request'}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {service && (
              <>
                <div>
                  <p className="text-sm font-medium mb-2">Day</p>
                  <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label="Day">
                    {dates.map((d) => (
                      <button key={d} type="button" role="radio" aria-checked={date === d} data-testid="slot-day" onClick={() => setDate(d)}
                        className={`min-h-11 shrink-0 rounded-xl border px-3 text-sm ${date === d ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary'}`}>
                        {dayLabel(d)}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium mb-2">Free times</p>
                  {slots === null ? (
                    <p className="text-sm text-muted-foreground"><Loader2 className="inline w-4 h-4 animate-spin mr-1" />Loading free times…</p>
                  ) : slots.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{slotError || 'No free times on this day. Try another day.'}</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" data-testid="slot-list" role="radiogroup" aria-label="Free times">
                      {slots.map((s) => (
                        <button key={s.starts_at} type="button" role="radio" aria-checked={chosen?.starts_at === s.starts_at} onClick={() => setChosen(s)}
                          className={`min-h-11 rounded-xl border text-sm font-medium ${chosen?.starts_at === s.starts_at ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary'}`}>
                          {timeLabel(s.starts_at)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button className="w-full rounded-full" disabled={!service || !chosen} onClick={() => { setError(''); setStep('contact'); }}>Continue</Button>
          </>
        )}

        {step === 'contact' && service && chosen && (
          <>
            <p className="rounded-xl bg-secondary/40 p-3 text-sm">
              <strong>{service.name}</strong> · {dayLabel(date)} at {timeLabel(chosen.starts_at)}
              {service.price ? ` · ${fmt(service.price)} ${service.currency}` : ' · price confirmed by the business'}
            </p>
            <p className="text-sm text-muted-foreground">No account needed. We email you a private link to your booking.</p>
            <div className="space-y-3">
              <div><Label htmlFor="appt-name">Name</Label><Input id="appt-name" autoComplete="name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} maxLength={200} className="mt-1 h-11" /></div>
              <div><Label htmlFor="appt-phone">Phone</Label><Input id="appt-phone" type="tel" autoComplete="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
              <div><Label htmlFor="appt-email">Email</Label><Input id="appt-email" type="email" autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} maxLength={320} className="mt-1 h-11" /></div>
              <div>
                <Label htmlFor="appt-notes">Note (optional)</Label>
                <Input id="appt-notes" aria-describedby="appt-notes-hint" value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} maxLength={500} className="mt-1 h-11" />
                <p id="appt-notes-hint" className="mt-1 text-xs text-muted-foreground">For practical things, like a language you prefer. Please don&apos;t include medical details.</p>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 rounded-full" onClick={() => setStep('time')} disabled={busy}>Back</Button>
              <Button className="flex-1 rounded-full" onClick={book} disabled={!contactOk || busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Book this time'}</Button>
            </div>
          </>
        )}

        {step === 'done' && service && chosen && (
          <>
            <p className="text-sm">You booked <strong>{service.name}</strong> on {dayLabel(date)} at {timeLabel(chosen.starts_at)}. We emailed you a private link to see or cancel it; you get a reminder a day before.</p>
            <Link href={`/order/${token}`} className="flex w-full items-center justify-center rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">Open my booking</Link>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
