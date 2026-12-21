'use client'
/**
 * BookingSheet — a visitor books a room for dates (decision "Room bookings:
 * availability calendar and 48-hour hold"). Dates are checked against the
 * availability API as they change; the server checks again when sending, so
 * two guests never get the same last room. Nothing is paid here: the hotel
 * confirms, then the guest pays the hotel directly from the order link.
 *
 * Car rental options (Transport audit, decision "Cars: rental options"): when
 * the owner offers a driver, the renter picks self-drive or with a driver; the
 * deposit is shown; a self-drive renter only ticks "I have a valid driving
 * licence" when the owner asks for it — no licence number is collected.
 *
 * Equipment hire (Construction & Trade audit F-008; flag equipment_hire): a
 * machine uses Start/End, "with or without an operator", the shortest hire
 * the owner set, and "deliver to my site" with the site location when offered.
 */
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { useAccountPrefill } from '@/lib/useAccountPrefill';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { BedDouble, Car, Check, Construction as Machine, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/rooms';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import MissingHint, { missing } from '@/components/ui/MissingHint';
import { fetchAvailability, requestBooking, type RoomType } from '@/lib/api/rooms';
import { addDays, formatDay, nightsBetween, todayDay } from '@/lib/roomDates';
import { useFeatureFlag } from '@/lib/useFeatureFlag';

const PHONE_RE = /^\+?[0-9\s-]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_NIGHTS = 30;

/** What the guest should know before sending (Hospitality audit F-006); set on the section by the owner. */
export interface StayPolicy { checkIn?: string | null; checkOut?: string | null; text?: string | null }

interface Props {
  room: RoomType;
  policy?: StayPolicy;
  businessName?: string | null;
  buyer?: { full_name?: string | null; email?: string | null } | null;
  onClose: () => void;
}

export default function BookingSheet({ room, businessName, buyer, onClose, policy }: Props) {
  const { t } = useTranslation();
  // A vehicle rented by the day uses the same calendar with its own words (Hospitality audit F-005).
  const machine = room.kind === 'equipment';
  const car = room.kind === 'vehicle' || machine;
  const L = machine
    ? { title: 'Hire this machine', in: 'Start', out: 'End', guests: 'People', units: 'Machines', unit: 'machine', unitPl: 'machines', per: '/ day', night: 'day', nights: 'days', who: 'business',
        past: 'The start cannot be in the past', after: 'The end must be after the start', tooLong: 'A hire can be at most 30 days', sent: 'Hire request sent',
        held: 'The machine is held for 48 hours while the business confirms. Nothing is paid yet: once confirmed, your booking page shows how to pay the business directly.',
        notes: 'What the job is, site access or anything else (optional)', tooMany: 'Up to {{n}} people for this many machines' }
    : car
    ? { title: 'Rent this vehicle', in: 'Pick-up', out: 'Return', guests: 'People', units: 'Vehicles', unit: 'vehicle', unitPl: 'vehicles', per: '/ day', night: 'day', nights: 'days', who: 'business',
        past: 'Pick-up cannot be in the past', after: 'Return must be after pick-up', tooLong: 'A rental can be at most 30 days', sent: 'Rental request sent',
        held: 'The vehicle is held for 48 hours while the business confirms. Nothing is paid yet: once confirmed, your booking page shows how to pay the business directly.',
        notes: 'Pick-up place, flight or anything else (optional)', tooMany: 'Up to {{n}} people for this many vehicles' }
    : { title: t('rooms.bookTitle', 'Book a room'), in: t('rooms.checkIn', 'Check-in'), out: t('rooms.checkOut', 'Check-out'), guests: t('rooms.guests', 'Guests'), units: t('rooms.rooms', 'Rooms'),
        unit: t('rooms.room', 'room'), unitPl: t('rooms.roomsLower', 'rooms'), per: t('rooms.perNight', '/ night'), night: t('rooms.night', 'night'), nights: t('rooms.nights', 'nights'), who: 'hotel',
        past: t('rooms.pastDate', 'Check-in cannot be in the past'), after: t('rooms.checkoutAfter', 'Check-out must be after check-in'), tooLong: t('rooms.tooLong', 'A booking can be at most 30 nights'),
        sent: t('rooms.requestSent', 'Booking request sent'),
        held: t('rooms.heldNote', 'Your rooms are held for 48 hours while the hotel confirms. Nothing is paid yet: once confirmed, your booking page shows how to pay the hotel directly.'),
        notes: t('rooms.notes', 'Anything the hotel should know (optional)'), tooMany: t('rooms.tooManyGuests', 'Up to {{n}} guests for this many rooms') };
  const hasPolicy = !!(policy?.checkIn?.trim() || policy?.checkOut?.trim() || policy?.text?.trim());
  const first = todayDay();
  const [checkIn, setCheckIn] = useState(addDays(first, 1));
  const [checkOut, setCheckOut] = useState(addDays(first, 2));
  // A machine carries no passengers: the "People" box is hidden and one is sent (the server accepts 1 to max_guests).
  const [guests, setGuests] = useState(machine ? 1 : Math.min(2, room.max_guests));
  const [rooms, setRooms] = useState(1);
  const [contact, setContact] = useState({ name: buyer?.full_name ?? '', phone: '', email: buyer?.email ?? '', notes: '' });
  useAccountPrefill(buyer, setContact);
  const [shortNights, setShortNights] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ token: string } | null>(null);
  const [mounted, setMounted] = useState(false);
  const rentalOn = useFeatureFlag('rental-options', true) && car;
  const driverPrice = rentalOn && typeof room.driver_price_per_day === 'number' ? room.driver_price_per_day : null;
  const selfDrive = !rentalOn || room.self_drive !== false;
  const [withDriver, setWithDriver] = useState(!selfDrive);
  const [licence, setLicence] = useState(false);
  const needsLicence = rentalOn && !withDriver && room.licence_required !== false;
  const minDays = machine && typeof room.min_days === 'number' && room.min_days > 1 ? room.min_days : 1;
  const deliveryOffered = machine && !!room.delivery_offered;
  const [deliver, setDeliver] = useState(false);
  const [siteLocation, setSiteLocation] = useState('');
  const deposit = rentalOn && typeof room.deposit_amount === 'number' && room.deposit_amount > 0 ? room.deposit_amount : null;
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);

  const nights = nightsBetween(checkIn, checkOut);
  const datesError = !checkIn || !checkOut ? t('rooms.chooseDates', 'Choose your dates')
    : checkIn < first ? L.past
    : nights < 1 ? L.after
    : nights > MAX_NIGHTS ? L.tooLong
    : nights < minDays ? `This machine is hired for at least ${minDays} days` : '';
  const maxGuests = room.max_guests * rooms;
  const dayPrice = room.price_per_night + (withDriver && driverPrice !== null ? driverPrice : 0);
  const total = useMemo(() => Math.round(dayPrice * Math.max(nights, 0) * rooms * 100) / 100, [dayPrice, nights, rooms]);

  // Free rooms for the chosen nights, as the dates change.
  useEffect(() => {
    if (datesError) { setShortNights([]); return; }
    let live = true;
    setChecking(true);
    fetchAvailability(room.id, checkIn, checkOut)
      .then((list) => { if (live) setShortNights(list.filter((n) => n.free < rooms).map((n) => n.night)); })
      .catch(() => { if (live) setShortNights([]); })
      .finally(() => { if (live) setChecking(false); });
    return () => { live = false; };
  }, [room.id, checkIn, checkOut, rooms, datesError]);

  const contactValid = !!contact.name.trim() && PHONE_RE.test(contact.phone.trim()) && EMAIL_RE.test(contact.email.trim());
  const canSend = !datesError && !shortNights.length && !checking && guests >= 1 && guests <= maxGuests && contactValid && (!needsLicence || licence) && (!deliver || !!siteLocation.trim()) && !sending;
  const gaps = missing([[guests < 1 || guests > maxGuests, 'a number of guests that fits'], [!contact.name.trim(), 'your name'], [!PHONE_RE.test(contact.phone.trim()), 'a phone number'], [!EMAIL_RE.test(contact.email.trim()), 'an email address'], [needsLicence && !licence, 'the licence confirmation'], [deliver && !siteLocation.trim(), 'the site location']]);

  const send = async () => {
    setSending(true);
    setError('');
    try {
      const res = await requestBooking({
        room_type_id: room.id, check_in: checkIn, check_out: checkOut, guests, rooms,
        buyer_name: contact.name.trim(), buyer_phone: contact.phone.trim(), buyer_email: contact.email.trim(),
        ...(contact.notes.trim() ? { notes: contact.notes.trim() } : {}),
        ...(rentalOn ? { [machine ? 'with_operator' : 'with_driver']: withDriver, ...(needsLicence ? { licence_confirmed: true } : {}) } : {}),
        ...(deliveryOffered && deliver ? { deliver_to_site: true, site_location: siteLocation.trim() } : {}),
      });
      setDone({ token: res.access_token });
    } catch (err) {
      const e = err as { code?: string; nights?: string[]; error?: string };
      if (e?.code === 'ROOMS_UNAVAILABLE' && Array.isArray(e.nights)) setShortNights(e.nights);
      else setError(e?.error || t('rooms.sendFailed', 'Could not send the booking request. Please try again.'));
    } finally { setSending(false); }
  };

  const money = (n: number) => `${n.toLocaleString()} ${room.currency}`;
  useDialogFocus(dialogRef, mounted);
  if (!mounted) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="booking-title" className="outline-none w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-card text-card-foreground p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="booking-title" className="font-semibold flex items-center gap-2">
            {done ? <Check className="w-5 h-5 text-success" aria-hidden="true" /> : machine ? <Machine className="w-5 h-5 text-primary" aria-hidden="true" /> : car ? <Car className="w-5 h-5 text-primary" aria-hidden="true" /> : <BedDouble className="w-5 h-5 text-primary" aria-hidden="true" />}
            {done ? L.sent : L.title}
          </h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-secondary" aria-label={t('common.close', 'Close')}><X className="w-5 h-5" /></button>
        </div>

        <div className="rounded-xl bg-secondary/40 p-3">
          <p className="font-medium">{room.name}</p>
          <p className="text-sm text-muted-foreground">{money(room.price_per_night)} {L.per}{driverPrice !== null ? ` · with ${machine ? 'an operator' : 'a driver'} +${money(driverPrice)} ${L.per}` : ''}{minDays > 1 ? ` · at least ${minDays} days` : ''}{businessName ? ` · ${businessName}` : ''}</p>
          {deposit !== null && <p data-testid="rental-deposit" className="text-sm text-muted-foreground">Deposit {money(deposit)}, paid to the business {machine ? 'before the hire and returned with the machine' : 'at pick-up and returned with the vehicle'}.</p>}
        </div>

        {done ? (
          <div className="space-y-3 text-sm" role="status">
            <p>{L.held}</p>
            <p className="font-medium">{formatDay(checkIn)} → {formatDay(checkOut)} · {nights} {nights === 1 ? L.night : L.nights} · {money(total)}</p>
            <Link href={`/order/${done.token}`} className="inline-flex w-full items-center justify-center rounded-full bg-primary px-4 py-2 font-medium text-primary-foreground">
              {t('rooms.viewBooking', 'View my booking')}
            </Link>
            <p className="text-xs text-muted-foreground">{t('rooms.keepPrivate', 'We emailed you this link. Keep it private: anyone with it can see your booking.')}</p>
          </div>
        ) : (
          <>
            <fieldset className="grid grid-cols-2 gap-3">
              <legend className="sr-only">{t('rooms.dates', 'Dates')}</legend>
              <div className="space-y-1">
                <Label htmlFor="booking-in">{L.in}</Label>
                <Input id="booking-in" type="date" min={first} max={addDays(first, 365)} value={checkIn}
                  onChange={(e) => { const v = e.target.value; setCheckIn(v); if (v && (!checkOut || checkOut <= v)) setCheckOut(addDays(v, 1)); }} className="h-11" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="booking-out">{L.out}</Label>
                <Input id="booking-out" type="date" min={checkIn ? addDays(checkIn, 1) : first} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="h-11" />
              </div>
            </fieldset>
            <div className={machine ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-2 gap-3'}>
              {!machine && (
                <div className="space-y-1">
                  <Label htmlFor="booking-guests">{L.guests}</Label>
                  <Input id="booking-guests" type="number" inputMode="numeric" min={1} max={maxGuests} value={guests} onChange={(e) => setGuests(Math.max(1, Math.floor(Number(e.target.value) || 1)))} className="h-11" />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="booking-rooms">{L.units}</Label>
                <Input id="booking-rooms" type="number" inputMode="numeric" min={1} max={room.units} value={rooms} onChange={(e) => setRooms(Math.min(room.units, Math.max(1, Math.floor(Number(e.target.value) || 1))))} className="h-11" />
              </div>
            </div>

            {rentalOn && driverPrice !== null && selfDrive && (
              <fieldset data-testid="rental-driver" className="space-y-1">
                <legend className="text-sm font-medium">{machine ? 'Who operates it?' : 'Who drives?'}</legend>
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" name="rental-driver" checked={!withDriver} onChange={() => setWithDriver(false)} /> {machine ? 'Our own operator' : 'I drive myself'}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" name="rental-driver" checked={withDriver} onChange={() => setWithDriver(true)} /> With {machine ? 'your operator' : 'a driver'} (+{money(driverPrice)} {L.per})
                </label>
              </fieldset>
            )}
            {rentalOn && !selfDrive && <p data-testid="rental-driver-only" className="text-sm text-muted-foreground">{machine ? 'This machine comes with an operator.' : 'This vehicle comes with a driver.'}</p>}
            {deliveryOffered && (
              <div data-testid="equipment-delivery" className="space-y-2">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={deliver} onChange={(e) => setDeliver(e.target.checked)} /> Deliver it to my site (the business tells you the delivery price)
                </label>
                {deliver && (
                  <div className="space-y-1">
                    <Label htmlFor="booking-site">Where is the site?</Label>
                    <Input id="booking-site" value={siteLocation} maxLength={200} placeholder="For example: Ayat, behind the condominium site" onChange={(e) => setSiteLocation(e.target.value)} className="h-11" />
                  </div>
                )}
              </div>
            )}
            {needsLicence && (
              <label data-testid="rental-licence" className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={licence} onChange={(e) => setLicence(e.target.checked)} />
                <span>{machine ? 'Our operator holds a valid licence for this machine and will show it on site.' : 'I have a valid driving licence. I will show it at pick-up.'} (We do not ask for the licence number.)</span>
              </label>
            )}

            <div aria-live="polite" className="text-sm">
              {datesError ? <p className="text-destructive">{datesError}</p>
                : guests > maxGuests ? <p className="text-destructive">{L.tooMany.replace('{{n}}', String(maxGuests))}</p>
                : shortNights.length ? (
                  <p data-testid="booking-unavailable" className="text-destructive">
                    {t('rooms.notAvailable', 'Not available on')}: {shortNights.map((n) => formatDay(n)).join(', ')}. {machine ? 'Try other dates or fewer machines.' : car ? 'Try other dates or fewer vehicles.' : t('rooms.tryOther', 'Try other dates or fewer rooms.')}
                  </p>
                ) : checking ? <p className="text-muted-foreground flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" /> {t('rooms.checking', 'Checking availability…')}</p>
                : <p data-testid="booking-summary" className="font-medium">{nights} {nights === 1 ? L.night : L.nights} · {rooms} {rooms === 1 ? L.unit : L.unitPl} · {money(total)}</p>}
            </div>

            {hasPolicy && (
              <div data-testid="stay-policy" className="rounded-xl border border-border/60 p-3 text-sm space-y-1">
                <p className="font-medium">{machine ? 'Hire rules' : car ? 'Rental rules' : 'Before you book'}</p>
                {(policy?.checkIn?.trim() || policy?.checkOut?.trim()) && (
                  <p className="text-muted-foreground">
                    {policy?.checkIn?.trim() ? `Check-in from ${policy.checkIn.trim()}` : ''}{policy?.checkIn?.trim() && policy?.checkOut?.trim() ? ' · ' : ''}{policy?.checkOut?.trim() ? `Check-out by ${policy.checkOut.trim()}` : ''}
                  </p>
                )}
                {policy?.text?.trim() && <p className="text-muted-foreground whitespace-pre-line">{policy.text.trim()}</p>}
              </div>
            )}

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{t('rooms.yourDetails', 'Your details')}</legend>
              <Label htmlFor="booking-name" className="sr-only">{t('rooms.name', 'Full name')}</Label>
              <Input id="booking-name" autoComplete="name" placeholder={t('rooms.name', 'Full name')} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} className="h-11" />
              <Label htmlFor="booking-phone" className="sr-only">{t('rooms.phone', 'Phone')}</Label>
              <Input id="booking-phone" type="tel" autoComplete="tel" placeholder={t('rooms.phone', 'Phone')} value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} className="h-11" />
              <Label htmlFor="booking-email" className="sr-only">{t('rooms.email', 'Email')}</Label>
              <Input id="booking-email" type="email" autoComplete="email" placeholder={t('rooms.email', 'Email')} value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className="h-11" />
              <Label htmlFor="booking-notes" className="sr-only">{L.notes}</Label>
              <textarea id="booking-notes" rows={2} maxLength={2000} placeholder={L.notes} value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
            </fieldset>

            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <MissingHint items={(canSend || sending) ? [] : gaps} />
            <Button className="w-full rounded-full h-11" onClick={send} disabled={!canSend}>
              {sending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : t('rooms.sendRequest', 'Send booking request')}
            </Button>
            <p className="text-xs text-muted-foreground">{car ? 'Nothing is charged now. The business confirms first; Nodbusiness never receives your money.' : t('rooms.noPayment', 'Nothing is charged now. The hotel confirms first; Nodbusiness never receives your money.')}</p>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
