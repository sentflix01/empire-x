'use client';
/**
 * AppointmentSheet — book a free time for a service, as a guest (Health &
 * Medical audit F-003). Service → day → free time → name, phone, email and an
 * optional practical note. No health details are asked (owner decision
 * 2026-11-28); the note says so. The server re-checks the time when booking:
 * a time taken meanwhile is refreshed with a clear message.
 *
 * Beauty & Personal Care audit (builder A): when the service has staff, the
 * visitor picks a person or "anyone available" (F-003); a deposit, when the
 * business asks for one, is shown before booking (F-004); a service card can
 * open the sheet with its service chosen (F-007).
 *
 * Education audit (builder A, owner decision 9 Dec 2026): a teaching
 * business asks who the lesson is for, me or my child with a first name, an
 * optional age and the parent's consent (F-005; flag learner_details), and a
 * service the owner opened for it can be booked at the same time every week
 * for a few weeks (flag weekly_lessons).
 *
 * Transport & Logistics audit (builder A, owner decision 10 Dec 2026): a ride
 * business asks pick-up, drop-off, passengers, bags and an optional flight
 * (F-002) and says "You pay the driver"; a car wash or repair asks the vehicle
 * type and plate, both optional (F-006). Flag transport_details.
 *
 * Construction & Trade audit F-006 / F-009 (builder A, owner decision 10 Dec 2026):
 * a trade that comes to the customer asks the area, a landmark, what needs
 * doing and "urgent"; cleaning also asks the place and rooms. Flag job_details.
 *
 * Agriculture & Farming audit F-007 / F-011 (builder A, owner decision 10 Dec 2026):
 * a vet asks which animals, how many, what is wrong, the area and "urgent";
 * a soil test or adviser asks the crop, hectares and area. Flag farm_details.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { CalendarCheck, Check, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/appointments';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { CONFIDENTIAL_NOTE, isConfidentialType, MEETING_MODE_LABEL, type MeetingMode } from '@/lib/professional';
import LearnerFields, { NO_LEARNER, type Learner } from '@/components/education/LearnerFields';
import { isTeachingType, learnerBody, learnerReady } from '@/lib/education';
import { TripFields, VehicleFields } from '@/components/transport/TripFields';
import { NO_TRIP, NO_VEHICLE, bookingMode, tripBody, tripReady, vehicleBody, type Trip, type Vehicle } from '@/lib/transport';
import { VisitFields } from '@/components/construction/JobFields';
import { NO_VISIT, visitBody, visitMode, visitReady, type Visit } from '@/lib/construction';
import { VetVisitFields, FieldFields } from '@/components/agriculture/FarmFields';
import { NO_FIELD, NO_VET_VISIT, fieldBody, fieldReady, vetVisitBody, vetVisitReady, visitKind, type FieldFacts, type VetVisit } from '@/lib/agriculture';
import { bookAppointment, dayLabel, fetchSlots, nextDates, timeLabel, type AppointmentService, type Slot } from '@/lib/api/appointments';
import { useSignedInContact, usePrefillSignedIn } from '@/lib/useSignedInContact';

interface Props {
  businessId: string;
  businessName?: string;
  services: AppointmentService[];
  onClose: () => void;
  /** Opens with this service chosen (a service card's Book button). */
  initialServiceId?: string;
  /** The business type: legal and financial types get the confidentiality note (Professional Services audit F-003). */
  businessType?: string | null;
}

const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

export default function AppointmentSheet({ businessId, businessName, services, onClose, initialServiceId, businessType }: Props) {
  const { t } = useTranslation();
  const [serviceId, setServiceId] = useState(initialServiceId && services.some((s) => s.id === initialServiceId) ? initialServiceId : services.length === 1 ? services[0].id : '');
  const [staffId, setStaffId] = useState<string>('any');
  // How many people (tables, classes: Food audit F-005); 1 for one-person services.
  const [party, setParty] = useState(1);
  const [bookedWith, setBookedWith] = useState<string | null>(null);
  const [mode, setMode] = useState<MeetingMode | ''>('');
  const [learner, setLearner] = useState<Learner>(NO_LEARNER);
  const [trip, setTrip] = useState<Trip>(NO_TRIP);
  const [vehicle, setVehicle] = useState<Vehicle>(NO_VEHICLE);
  const [visit, setVisit] = useState<Visit>(NO_VISIT);
  const [vet, setVet] = useState<VetVisit>(NO_VET_VISIT);
  const [field, setField] = useState<FieldFacts>(NO_FIELD);
  const [weeks, setWeeks] = useState(1);
  const [seriesCount, setSeriesCount] = useState(0);
  const dates = nextDates(14);
  const [date, setDate] = useState(dates[0]);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotError, setSlotError] = useState('');
  const [chosen, setChosen] = useState<Slot | null>(null);
  const [step, setStep] = useState<'time' | 'contact' | 'done'>('time');
  const me = useSignedInContact();
  const [contact, setContact] = useState({ name: me.name, phone: '', email: me.email, notes: '' });
  usePrefillSignedIn(setContact);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [reload, setReload] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogFocus(panelRef, mounted);
  // With the meeting_modes flag off the server ignores modes, so the sheet does too.
  const modesOn = useFeatureFlag('meeting-modes', true);
  const learnerOn = useFeatureFlag('learner-details', true);
  const weeklyOn = useFeatureFlag('weekly-lessons', true);
  const askLearner = learnerOn && isTeachingType(businessType);
  const transportOn = useFeatureFlag('transport-details', true);
  const transport = transportOn ? bookingMode(businessType) : null;
  const jobOn = useFeatureFlag('job-details', true);
  const homeVisit = jobOn && !transport && visitMode(businessType) === 'visit';
  const farmOn = useFeatureFlag('farm-details', true);
  const farmVisit = farmOn ? visitKind(businessType) : null;
  const service = services.find((s) => s.id === serviceId) ?? null;
  const staff = service?.staff ?? [];
  const deposit = service?.deposit_amount ?? null;
  // A person chosen for one service may not do the next one.
  // How the meeting takes place (Professional Services audit F-003); one way = chosen for the visitor.
  const modes = (modesOn ? service?.meeting_modes ?? [] : []) as MeetingMode[];
  // Weekly lessons: offered when the owner allows it, the price is known and no deposit is asked.
  const maxWeeks = weeklyOn && service?.weekly_max_weeks && service.price && !deposit ? service.weekly_max_weeks : 0;
  useEffect(() => { setStaffId('any'); setParty(1); setWeeks(1); setMode(modes.length === 1 ? modes[0] : ''); }, [serviceId]); // eslint-disable-line react-hooks/exhaustive-deps
  const confidential = isConfidentialType(businessType);
  const maxParty = Math.min(service?.capacity ?? 1, 20);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!serviceId) return;
    let live = true;
    setSlots(null); setChosen(null); setSlotError('');
    fetchSlots(businessId, serviceId, date, party, staffId === 'any' ? null : staffId)
      .then((s) => { if (live) setSlots(s); })
      .catch(() => { if (live) { setSlots([]); setSlotError(t('appointments.loadError', 'Could not load free times. Please try again.')); } });
    return () => { live = false; };
  }, [businessId, serviceId, date, staffId, party, reload, t]);

  const contactOk = (!askLearner || learnerReady(learner)) && (transport !== 'trip' || tripReady(trip)) && (!homeVisit || visitReady(visit)) && (farmVisit !== 'vet' || vetVisitReady(vet)) && (farmVisit !== 'field' || fieldReady(field, 'visit')) && !!contact.name.trim() && /^\+?[0-9\s-]{7,20}$/.test(contact.phone.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email.trim());

  const book = async () => {
    if (!service || !chosen) return;
    setBusy(true); setError('');
    try {
      const data = await bookAppointment({
        service_id: service.id, starts_at: chosen.starts_at,
        ...(party > 1 ? { party_size: party } : {}),
        ...(staff.length ? { staff_id: staffId } : {}),
        ...(modes.length && mode ? { meeting_mode: mode } : {}),
        ...(weeks > 1 ? { weeks } : {}),
        ...(askLearner ? learnerBody(learner) : {}),
        ...(transport === 'trip' ? tripBody(trip) : transport === 'vehicle' ? vehicleBody(vehicle) : {}),
        ...(homeVisit ? visitBody(visit, businessType) : {}),
        ...(farmVisit === 'vet' ? vetVisitBody(vet) : farmVisit === 'field' ? fieldBody(field) : {}),
        buyer_name: contact.name.trim(), buyer_phone: contact.phone.trim(), buyer_email: contact.email.trim(),
        notes: contact.notes.trim() || undefined,
      });
      setToken(data.access_token);
      setSeriesCount(data.series?.length ?? 0);
      setBookedWith(typeof data.order?.staff_name === 'string' ? data.order.staff_name : null);
      setStep('done');
    } catch (err) {
      const body = err as { error?: string; code?: string } | null;
      if (body?.code === 'SLOT_TAKEN') { setStep('time'); setChosen(null); setReload((n) => n + 1); }
      setError(body?.error ?? t('appointments.bookError', 'Could not book that time. Please try again.'));
    } finally { setBusy(false); }
  };

  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="appointment-title" ref={panelRef} tabIndex={-1} className="outline-none w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-card text-card-foreground p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="appointment-title" className="font-semibold flex items-center gap-2">
            {step === 'done' ? <Check className="w-5 h-5 text-success" /> : <CalendarCheck className="w-5 h-5 text-primary" />}
            {step === 'done' ? t('appointments.booked', 'Booked') : businessName ? t('appointments.bookAt', 'Book at {{name}}', { name: businessName }) : t('appointments.book', 'Book')}
          </h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-secondary" aria-label={t('appointments.close', 'Close')}><X className="w-5 h-5" /></button>
        </div>

        {step === 'time' && (
          <>
            {services.length > 1 && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">{t('appointments.service', 'Service')}</legend>
                {services.map((s) => (
                  <label key={s.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border/60 px-3 py-2 text-sm has-[:checked]:border-primary">
                    <input type="radio" name="service" checked={serviceId === s.id} onChange={() => setServiceId(s.id)} />
                    <span className="flex-1">{s.name}<span className="block text-xs text-muted-foreground">{t('appointments.minutes', '{{count}} minutes', { count: s.duration_minutes })}</span></span>
                    <span className="text-muted-foreground">{s.price ? `${fmt(s.price)} ${s.currency}` : t('appointments.priceOnRequest', 'Price on request')}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {service && staff.length > 0 && (
              <div>
                <p className="text-sm font-medium mb-2">{t('appointments.with', 'With')}</p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('appointments.with', 'With')}>
                  {[{ id: 'any', display_name: t('appointments.anyone', 'Anyone available') }, ...staff].map((p) => (
                    <button key={p.id} type="button" role="radio" aria-checked={staffId === p.id} data-testid="staff-choice" onClick={() => setStaffId(p.id)}
                      className={`min-h-11 rounded-xl border px-3 text-sm ${staffId === p.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary'}`}>
                      {p.display_name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {service && modes.length > 1 && (
              <fieldset>
                <legend className="text-sm font-medium mb-2">{t('appointments.meetHow', 'How would you like to meet?')}</legend>
                <div className="flex flex-wrap gap-2" data-testid="meeting-modes">
                  {modes.map((m) => (
                    <label key={m} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border/60 px-3 text-sm has-[:checked]:border-primary">
                      <input type="radio" name="meeting-mode" value={m} checked={mode === m} onChange={() => setMode(m)} />
                      {MEETING_MODE_LABEL[m]}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {service && maxParty > 1 && (
              <div>
                <Label htmlFor="appt-party">{t('appointments.people', 'Number of people')}</Label>
                <select id="appt-party" data-testid="party-size" value={party} onChange={(e) => setParty(Number(e.target.value))} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-2 text-sm">
                  {Array.from({ length: maxParty }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
            )}
            {service && maxWeeks > 1 && (
              <div>
                <Label htmlFor="appt-weeks">{t('appointments.weeks', 'How often')}</Label>
                <select id="appt-weeks" data-testid="weekly-choice" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-2 text-sm">
                  <option value={1}>{t('appointments.once', 'One time')}</option>
                  {Array.from({ length: maxWeeks - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{t('appointments.everyWeek', 'Same time every week for {{count}} weeks', { count: n })}</option>)}
                </select>
                {weeks > 1 && <p className="mt-1 text-xs text-muted-foreground">{t('appointments.weeksHint', 'Every week must be free at this time. Each week gets its own booking link, so you can cancel one without the others.')}</p>}
              </div>
            )}
            {service && (
              <>
                <div>
                  <p className="text-sm font-medium mb-2">{t('appointments.day', 'Day')}</p>
                  <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label={t('appointments.day', 'Day')}>
                    {dates.map((d) => (
                      <button key={d} type="button" role="radio" aria-checked={date === d} data-testid="slot-day" onClick={() => setDate(d)}
                        className={`min-h-11 shrink-0 rounded-xl border px-3 text-sm ${date === d ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary'}`}>
                        {dayLabel(d)}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium mb-2">{t('appointments.freeTimes', 'Free times')}</p>
                  {slots === null ? (
                    <p className="text-sm text-muted-foreground"><Loader2 className="inline w-4 h-4 animate-spin mr-1" />{t('appointments.loadingTimes', 'Loading free times…')}</p>
                  ) : slots.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{slotError || t('appointments.noTimes', 'No free times on this day. Try another day.')}</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" data-testid="slot-list" role="radiogroup" aria-label={t('appointments.freeTimes', 'Free times')}>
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
            <Button className="w-full rounded-full" disabled={!service || !chosen || (modes.length > 0 && !mode)} onClick={() => { setError(''); setStep('contact'); }}>{t('appointments.continue', 'Continue')}</Button>
          </>
        )}

        {step === 'contact' && service && chosen && (
          <>
            <p className="rounded-xl bg-secondary/40 p-3 text-sm">
              <strong>{service.name}</strong> · {t('appointments.when', '{{day}} at {{time}}', { day: dayLabel(date), time: timeLabel(chosen.starts_at) })}
              {staffId !== 'any' && staff.length > 0 ? ` · ${t('appointments.withName', 'with {{name}}', { name: staff.find((p) => p.id === staffId)?.display_name ?? '' })}` : ''}
              {party > 1 ? ` · ${t('appointments.peopleCount', '{{count}} people', { count: party })}` : ''}
              {weeks > 1 ? ` · ${t('appointments.weeklyFor', 'every week for {{count}} weeks', { count: weeks })}` : ''}
              {modes.length && mode ? ` · ${MEETING_MODE_LABEL[mode]}` : ''}
              {' · '}{service.is_free ? t('appointments.free', 'free') : service.price ? `${fmt(service.price * party)} ${service.currency}${weeks > 1 ? t('appointments.perWeek', ' each week') : ''}` : t('appointments.priceByBusiness', 'price confirmed by the business')}
            </p>
            {service.price ? (
              <p className="text-sm" data-testid="appointment-payment">
                {deposit
                  ? t('appointments.depositNote', 'Deposit {{amount}} {{currency}}, paid to the business; the rest at the visit. Pay it within {{hours}} hours or the time is released.', { amount: fmt(deposit), currency: service.currency, hours: service.deposit_hold_hours ?? 3 })
                  : transport === 'trip' ? t('appointments.payDriver', 'You pay the driver.') : t('appointments.payAtVisit', 'You pay at the visit.')}
              </p>
            ) : null}
            <p className="text-sm text-muted-foreground">{me.email ? t('appointments.signedIn', 'We email you a private link to your booking. It also shows in your Orders.') : t('appointments.noAccount', 'No account needed. We email you a private link to your booking.')}</p>
            {askLearner && <LearnerFields value={learner} onChange={setLearner} idPrefix="appt-learner" />}
            {transport === 'trip' && <TripFields value={trip} onChange={setTrip} idPrefix="appt-trip" />}
            {transport === 'vehicle' && <VehicleFields value={vehicle} onChange={setVehicle} idPrefix="appt-vehicle" />}
            {homeVisit && <VisitFields value={visit} onChange={setVisit} businessType={businessType} idPrefix="appt-visit" />}
            {farmVisit === 'vet' && <VetVisitFields value={vet} onChange={setVet} idPrefix="appt-vet" />}
            {farmVisit === 'field' && <FieldFields value={field} onChange={setField} need="visit" idPrefix="appt-field" />}
            <div className="space-y-3">
              <div><Label htmlFor="appt-name">{t('appointments.name', 'Name')}</Label><Input id="appt-name" autoComplete="name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} maxLength={200} className="mt-1 h-11" /></div>
              <div><Label htmlFor="appt-phone">{t('appointments.phone', 'Phone')}</Label><Input id="appt-phone" type="tel" autoComplete="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="+251 9 12 34 56 78" maxLength={20} className="mt-1 h-11" /></div>
              <div><Label htmlFor="appt-email">{t('appointments.email', 'Email')}</Label><Input id="appt-email" type="email" autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} maxLength={320} className="mt-1 h-11" /></div>
              <div>
                <Label htmlFor="appt-notes">{t('appointments.note', 'Note (optional)')}</Label>
                <Input id="appt-notes" aria-describedby="appt-notes-hint" value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} maxLength={500} className="mt-1 h-11" />
                <p id="appt-notes-hint" data-testid={confidential ? 'confidential-note' : undefined} className="mt-1 text-xs text-muted-foreground">{confidential ? CONFIDENTIAL_NOTE : transport ? t('appointments.noteHintTransport', 'For practical things, like a landmark near you or a child seat.') : t('appointments.noteHint', "For practical things, like a language you prefer. Please don't include medical details.")}</p>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 rounded-full" onClick={() => setStep('time')} disabled={busy}>{t('appointments.back', 'Back')}</Button>
              <Button className="flex-1 rounded-full" onClick={book} disabled={!contactOk || busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : t('appointments.bookThis', 'Book this time')}</Button>
            </div>
          </>
        )}

        {step === 'done' && service && chosen && (
          <>
            <p className="text-sm">{t('appointments.done', 'You booked {{service}} on {{day}} at {{time}}. We emailed you a private link to see or cancel it; you get a reminder a day before.', { service: service.name, day: dayLabel(date), time: timeLabel(chosen.starts_at) })}</p>
            {seriesCount > 1 && <p className="text-sm" data-testid="weekly-booked">{t('appointments.seriesBooked', 'Booked for {{count}} weeks at the same time. We emailed you a link for each week.', { count: seriesCount })}</p>}
            {bookedWith && <p className="text-sm">{t('appointments.bookedWith', 'You are booked with {{name}}.', { name: bookedWith })}</p>}
            {deposit && service.price ? <p className="text-sm font-medium">{t('appointments.depositDue', 'Open your booking to see how to pay the deposit of {{amount}} {{currency}}.', { amount: fmt(deposit), currency: service.currency })}</p> : null}
            <Link href={`/order/${token}`} className="flex w-full items-center justify-center rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{t('appointments.openBooking', 'Open my booking')}</Link>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
