'use client';
/**
 * BusinessRooms — the owner's Rooms page (/business/rooms).
 *
 * Decision "Room bookings: availability calendar and 48-hour hold": room
 * types with a price per night, guests per room and how many identical rooms
 * there are; a month calendar per room type showing free, booked and closed
 * nights (tap a night to close or reopen it); and the upcoming bookings.
 * Booking requests are answered on the Orders page (confirm price / decline).
 *
 * The "Vehicles" tab (?kind=vehicle) lists cars rented by the day on the same
 * calendar (Hospitality & Tourism audit F-005; flag rentals_by_day).
 *
 * The "Equipment" tab (?kind=equipment) lists machines hired by the day, with
 * an operator price, hire without an operator, a deposit, the shortest hire
 * and delivery to the site (Construction & Trade audit F-008; flag equipment_hire).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import LoadingState from '@/components/ui/LoadingState';
import { useSearchParams } from 'next/navigation';
import { BedDouble, Car, Construction as Machine, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PhotoField from '@/components/showroom/PhotoField';
import { entities, type Business } from '@/lib/api/entities';
import { useAuth } from '@/lib/AuthContext';
import {
  createRoom, fetchAvailability, fetchRoomBookings, listRooms, removeRoom, setBlockedRooms, updateRoom,
  type NightAvailability, type RoomBooking, type RoomInput, type RoomType,
} from '@/lib/api/rooms';
import { addDays, formatDay, todayDay } from '@/lib/roomDates';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import ErrorState from '@/components/ui/ErrorState';
import { confirmAction } from '@/lib/confirmAction';
import { tx } from '@/lib/tx';
import '@/lib/english/billing';
import PlanNote from '@/components/subscription/PlanNote';
import { usePlanFeatures } from '@/lib/usePlanFeatures';
import { useTranslation } from 'react-i18next';

type Kind = 'room' | 'vehicle' | 'equipment';
/** Words for rooms and for vehicles rented by the day. */
const WORDS: Record<Kind, { one: string; many: string; name: string; namePh: string; per: string; people: string; count: string; descPh: string; photo: string; night: string; nights: string }> = {
  room: { one: 'room', many: 'rooms', name: 'Room name', namePh: 'Deluxe double', per: 'night', people: 'Guests per room', count: 'How many rooms', descPh: 'Lake view, breakfast included', photo: 'Room photo (optional)', night: 'night', nights: 'nights' },
  equipment: { one: 'machine', many: 'machines', name: 'Machine', namePh: 'Excavator 20 t', per: 'day', people: 'People per machine', count: 'Number of machines', descPh: 'Fuel extra. Operator available.', photo: 'Machine photo (optional)', night: 'day', nights: 'days' },
  vehicle: { one: 'vehicle', many: 'vehicles', name: 'Vehicle', namePh: 'Land Cruiser with driver', per: 'day', people: 'Seats', count: 'How many of these', descPh: 'With driver, fuel extra', photo: 'Vehicle photo (optional)', night: 'day', nights: 'days' },
};

const EMPTY_FORM = { name: '', description: '', photo_url: '', price_per_night: '', max_guests: '2', units: '1',
  // Vehicle rental options (Transport audit, decision "Cars: rental options").
  // A licence check starts on for self-drive cars only; most hired machines (cameras, tools, chairs) need none,
  // and the owner of an excavator can tick it (300-type build run, 12 Dec 2026).
  self_drive: true, driver_price_per_day: '', deposit_amount: '', licence_required: true,
  // Equipment hire (Construction audit F-008).
  min_days: '', delivery_offered: false };
type RoomForm = typeof EMPTY_FORM;

function toInput(f: RoomForm, kind: Kind, rental: boolean): RoomInput {
  const base: RoomInput = {
    name: f.name.trim(), description: f.description.trim() || null, photo_url: f.photo_url || null,
    price_per_night: Number(f.price_per_night), max_guests: Number(f.max_guests), units: Number(f.units),
  };
  const machine = kind === 'equipment' ? { min_days: f.min_days.trim() ? Number(f.min_days) : null, delivery_offered: f.delivery_offered } : {};
  if (kind === 'room' || !rental) return { ...base, ...machine };
  return {
    ...base, ...machine,
    self_drive: f.self_drive,
    driver_price_per_day: f.driver_price_per_day.trim() ? Number(f.driver_price_per_day) : null,
    deposit_amount: f.deposit_amount.trim() ? Number(f.deposit_amount) : null,
    licence_required: f.licence_required,
  };
}

function toForm(room: RoomType): RoomForm {
  return {
    name: room.name, description: room.description ?? '', photo_url: room.photo_url ?? '', price_per_night: String(room.price_per_night),
    max_guests: String(room.max_guests), units: String(room.units),
    self_drive: room.self_drive !== false,
    driver_price_per_day: typeof room.driver_price_per_day === 'number' ? String(room.driver_price_per_day) : '',
    deposit_amount: typeof room.deposit_amount === 'number' ? String(room.deposit_amount) : '',
    licence_required: room.licence_required !== false,
    min_days: typeof room.min_days === 'number' ? String(room.min_days) : '',
    delivery_offered: !!room.delivery_offered,
  };
}

function RoomEditor({ initial, saving, onSave, onCancel, kind = 'room', rental = false }: { initial: RoomForm; saving: boolean; onSave: (f: RoomForm) => void; onCancel: () => void; kind?: Kind; rental?: boolean }) {
  const [f, setF] = useState(initial);
  const w = WORDS[kind];
  const showRental = rental && kind !== 'room';
  const machine = kind === 'equipment';
  const minOk = !machine || !f.min_days.trim() || (Number.isInteger(Number(f.min_days)) && Number(f.min_days) >= 1 && Number(f.min_days) <= 90);
  const money = (v: string) => !v.trim() || (Number(v) >= 0 && Number.isFinite(Number(v)));
  const rentalOk = !showRental || (money(f.driver_price_per_day) && money(f.deposit_amount) && (f.self_drive || Number(f.driver_price_per_day) > 0));
  const valid = f.name.trim() && Number(f.price_per_night) > 0 && Number(f.units) >= 1 && Number(f.max_guests) >= 1 && rentalOk && minOk;
  return (
    <form className="space-y-3 rounded-2xl border border-border/50 bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (valid) onSave(f); }}>
      <div className="space-y-1">
        <Label htmlFor="room-name">{w.name}</Label>
        <Input id="room-name" value={f.name} maxLength={120} placeholder={w.namePh} onChange={(e) => setF({ ...f, name: e.target.value })} className="h-11" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1">
          <Label htmlFor="room-price">Price per {w.per} (ETB)</Label>
          <Input id="room-price" type="number" inputMode="decimal" min={1} value={f.price_per_night} onChange={(e) => setF({ ...f, price_per_night: e.target.value })} className="h-11" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="room-guests">{w.people}</Label>
          <Input id="room-guests" type="number" inputMode="numeric" min={1} max={20} value={f.max_guests} onChange={(e) => setF({ ...f, max_guests: e.target.value })} className="h-11" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="room-units">{w.count}</Label>
          <Input id="room-units" type="number" inputMode="numeric" min={1} max={500} value={f.units} onChange={(e) => setF({ ...f, units: e.target.value })} className="h-11" />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="room-desc">A few words (optional)</Label>
        <textarea id="room-desc" rows={2} maxLength={1000} value={f.description} placeholder={w.descPh}
          onChange={(e) => setF({ ...f, description: e.target.value })} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
      </div>
      <PhotoField id="room-photo" label={w.photo} value={f.photo_url} onChange={(url) => setF({ ...f, photo_url: url })} />
      {showRental && (
        <fieldset data-testid="rental-options" className="space-y-2 rounded-xl border border-border/60 p-3">
          <legend className="px-1 text-sm font-medium">{machine ? 'Operator and deposit' : 'Driver, deposit and licence'}</legend>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="room-driver">{machine ? 'Operator price per day (ETB, optional)' : 'Driver price per day (ETB, optional)'}</Label>
              <Input id="room-driver" type="number" inputMode="decimal" min={0} value={f.driver_price_per_day} placeholder={machine ? 'No operator' : 'No driver'} onChange={(e) => setF({ ...f, driver_price_per_day: e.target.value })} className="h-11" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="room-deposit">Deposit (ETB, optional)</Label>
              <Input id="room-deposit" type="number" inputMode="decimal" min={0} value={f.deposit_amount} onChange={(e) => setF({ ...f, deposit_amount: e.target.value })} className="h-11" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.self_drive} onChange={(e) => setF({ ...f, self_drive: e.target.checked })} /> {machine ? 'Customers can hire it without an operator' : 'Renters can drive it themselves'}
          </label>
          {!f.self_drive && !(Number(f.driver_price_per_day) > 0) && <p className="text-xs text-destructive">{machine ? 'Add an operator price, or allow hire without an operator.' : 'Add a driver price, or let renters drive themselves.'}</p>}
          {f.self_drive && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={f.licence_required} onChange={(e) => setF({ ...f, licence_required: e.target.checked })} /> {machine ? 'Ask customers to confirm their operator holds a valid licence' : 'Ask renters to confirm they have a valid driving licence'}
            </label>
          )}
          <p className="text-xs text-muted-foreground">You check the licence {machine ? 'on site' : 'at pick-up'}. Nodbusiness never asks for the licence number.</p>
        </fieldset>
      )}
      {machine && (
        <fieldset data-testid="equipment-options" className="space-y-2 rounded-xl border border-border/60 p-3">
          <legend className="px-1 text-sm font-medium">Hire rules</legend>
          <div className="space-y-1">
            <Label htmlFor="room-min-days">Shortest hire in days (optional)</Label>
            <Input id="room-min-days" type="number" inputMode="numeric" min={1} max={90} value={f.min_days} placeholder="1" aria-invalid={!minOk || undefined} onChange={(e) => setF({ ...f, min_days: e.target.value })} className="h-11" />
            {!minOk && <p className="text-xs text-destructive">Enter 1 to 90 days.</p>}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.delivery_offered} onChange={(e) => setF({ ...f, delivery_offered: e.target.checked })} /> We deliver it to the site (price agreed when you confirm)
          </label>
        </fieldset>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={!valid || saving} className="rounded-full">{saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : `Save ${w.one}`}</Button>
        <Button type="button" variant="outline" className="rounded-full" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

/** Monday-first month grid; each night shows free rooms and can be closed or reopened. */
export function RoomCalendar({ room }: { room: RoomType }) {
  const first = todayDay();
  const [month, setMonth] = useState(first.slice(0, 7));
  const [nights, setNights] = useState<Record<string, NightAvailability>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const start = `${month}-01`;
  const next = useMemo(() => { const d = new Date(`${start}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); }, [start]);
  const days = useMemo(() => { const out: string[] = []; for (let d = start; d < next; d = addDays(d, 1)) out.push(d); return out; }, [start, next]);
  const lead = (new Date(`${start}T00:00:00Z`).getUTCDay() + 6) % 7;

  useEffect(() => {
    let live = true;
    fetchAvailability(room.id, start, next)
      .then((list) => { if (live) setNights(Object.fromEntries(list.map((n) => [n.night, n]))); })
      .catch(() => { if (live) toast.error('Could not load the calendar'); });
    return () => { live = false; };
  }, [room.id, start, next]);

  const toggle = async (day: string) => {
    const n = nights[day];
    if (!n || day < first) return;
    const blocked = n.blocked ?? 0;
    const booked = n.booked ?? 0;
    // Closed → open again; otherwise close every room that is not booked.
    const units = blocked > 0 ? 0 : room.units - booked;
    if (units < 0 || (blocked === 0 && units === 0)) return;
    setBusy(day);
    try {
      const updated = await setBlockedRooms(room.id, day, units);
      setNights((all) => ({ ...all, [day]: updated }));
    } catch { toast.error('Could not update that night'); } finally { setBusy(null); }
  };

  const shift = (by: number) => { const d = new Date(`${start}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + by); setMonth(d.toISOString().slice(0, 7)); };
  const monthLabel = formatDay(start, { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-2" data-testid="room-calendar">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} disabled={month <= first.slice(0, 7)} className="rounded-full p-2 hover:bg-secondary disabled:opacity-40" aria-label="Previous month"><ChevronLeft className="w-4 h-4" /></button>
        <p className="text-sm font-semibold" aria-live="polite">{monthLabel}</p>
        <button type="button" onClick={() => shift(1)} className="rounded-full p-2 hover:bg-secondary" aria-label="Next month"><ChevronRight className="w-4 h-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground" aria-hidden="true">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, i) => <span key={`lead-${i}`} />)}
        {days.map((day) => {
          const n = nights[day];
          const past = day < first;
          const blocked = n?.blocked ?? 0;
          const booked = n?.booked ?? 0;
          const tone = !n || past ? 'bg-muted/40 text-muted-foreground'
            : blocked > 0 ? 'bg-destructive/15 text-destructive'
            : n.free === 0 ? 'bg-primary/20 text-foreground'
            : booked > 0 ? 'bg-primary-subtle text-primary-subtle-foreground' : 'bg-secondary/60 text-foreground';
          const label = `${formatDay(day)}: ${n ? `${n.free} of ${room.units} free${booked ? `, ${booked} booked` : ''}${blocked ? `, ${blocked} closed` : ''}` : 'loading'}`;
          return (
            <button key={day} type="button" onClick={() => toggle(day)} disabled={past || !n || busy === day}
              aria-label={label} aria-pressed={blocked > 0} title={label}
              className={`h-12 rounded-lg text-xs leading-tight flex flex-col items-center justify-center ${tone} disabled:cursor-default`}>
              <span className="font-semibold">{Number(day.slice(8))}</span>
              {n && !past && <span className="text-xs">{blocked > 0 ? 'closed' : `${n.free} free`}</span>}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">Tap a night to close it (for repairs or private use) or open it again. Booked nights close by themselves.</p>
    </div>
  );
}

export default function BusinessRooms() {
  const { user } = useAuth();
  const params = useSearchParams();
  const [businesses, setBusinesses] = useState<Business[] | null>(null);
  // A failed load shows an error with Retry, not "add a business first" (audit NB-324).
  const [bizLoadFailed, setBizLoadFailed] = useState(false);
  const [bizAttempt, setBizAttempt] = useState(0);
  const [businessId, setBusinessId] = useState<string>('');
  const { t } = useTranslation();
  const plan = usePlanFeatures(businessId || null);
  const [rooms, setRooms] = useState<RoomType[]>([]);
  const [bookings, setBookings] = useState<RoomBooking[]>([]);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [openCalendar, setOpenCalendar] = useState<string | null>(null);
  const rentalsOn = useFeatureFlag('rentals-by-day', true);
  const rental = useFeatureFlag('rental-options', true);
  const equipmentOn = useFeatureFlag('equipment-hire', true);
  const asked = params?.get('kind');
  const [kind, setKind] = useState<Kind>(asked === 'vehicle' ? 'vehicle' : asked === 'equipment' ? 'equipment' : 'room');
  const LABEL: Record<Kind, string> = { room: 'Rooms', vehicle: 'Vehicles', equipment: 'Equipment' };
  const w = WORDS[kind];

  useEffect(() => {
    if (!user?.id) return;
    entities.Business.filter({ owner_id: user.id }).then((list) => {
      setBusinesses(list);
      const wanted = params?.get('business');
      setBusinessId(String((list.find((b) => String(b.id) === wanted) ?? list[0])?.id ?? ''));
    }).catch(() => setBizLoadFailed(true));
  }, [user?.id, params, bizAttempt]);

  const load = useCallback(async () => {
    if (!businessId) return;
    try {
      const today = todayDay();
      const [r, b] = await Promise.all([listRooms(businessId), fetchRoomBookings(businessId, today, addDays(today, 60))]);
      setRooms(r);
      setBookings(b);
      setOpenCalendar((c) => c ?? r.find((x) => (x.kind ?? 'room') === kind)?.id ?? null);
    } catch { toast.error('Could not load your rooms'); }
  }, [businessId, kind]);
  useEffect(() => { void load(); }, [load]);
  const shown = rooms.filter((r) => (r.kind ?? 'room') === kind);
  const shownBookings = bookings.filter((b) => shown.some((r) => r.id === b.room_type_id));

  const save = async (f: RoomForm) => {
    setSaving(true);
    try {
      if (editing === 'new') await createRoom(businessId, { ...toInput(f, kind, rental), kind });
      else if (editing) await updateRoom(businessId, editing, toInput(f, kind, rental));
      setEditing(null);
      toast.success(kind === 'vehicle' ? 'Vehicle saved' : kind === 'equipment' ? 'Machine saved' : 'Room saved');
      await load();
    } catch (err) { toast.error((err as { error?: string })?.error || 'Could not save the room'); } finally { setSaving(false); }
  };

  const remove = async (room: RoomType) => {
    if (!(await confirmAction({ title: tx('confirmDialog.removeRoom.title', 'Remove “{{name}}”?', { name: room.name }), description: tx('confirmDialog.removeRoom.body', 'Rooms with bookings are hidden from your site instead.'), confirmLabel: tx('confirmDialog.remove', 'Remove'), destructive: true }))) return;
    try {
      const res = await removeRoom(businessId, room.id);
      toast.success(res.hidden ? 'Hidden from your site (it has bookings)' : 'Room removed');
      await load();
    } catch { toast.error('Could not remove the room'); }
  };

  const roomName = (id: string) => rooms.find((r) => r.id === id)?.name ?? 'Room';

  if (bizLoadFailed) return <ErrorState message="Your businesses could not be loaded. Check your connection and try again." onRetry={() => { setBizLoadFailed(false); setBusinesses(null); setBizAttempt((n) => n + 1); }} retryLabel="Retry" />;
  if (businesses === null) return <LoadingState />;
  if (!businesses.length) {
    return (
      <div className="max-w-xl mx-auto text-center space-y-3 py-12">
        <h1 className="font-display text-2xl font-bold">Rooms</h1>
        <p className="text-sm text-muted-foreground">Create your Business profile first, then add your rooms.</p>
        <Link href="/business/create" className="text-primary font-medium">Create a business</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-bold">{LABEL[kind]}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {kind === 'equipment'
              ? <>Customers hire by the day on your site&apos;s &quot;Rentals by day&quot; section. Requests hold the machine for 48 hours; confirm them on <Link href="/orders" className="text-primary underline-offset-4 hover:underline">Orders</Link>.</>
              : kind === 'vehicle'
              ? <>Visitors rent by the day on your site&apos;s &quot;Rentals by day&quot; section. Requests hold the vehicle for 48 hours; confirm them on <Link href="/orders" className="text-primary underline-offset-4 hover:underline">Orders</Link>.</>
              : <>Guests book on your site&apos;s &quot;Rooms &amp; booking&quot; section. Requests hold the rooms for 48 hours; confirm them on <Link href="/orders" className="text-primary underline-offset-4 hover:underline">Orders</Link>.</>}
          </p>
        </div>
        {businesses.length > 1 && (
          <div className="space-y-1">
            <Label htmlFor="rooms-business">Business</Label>
            <select id="rooms-business" value={businessId} onChange={(e) => { setBusinessId(e.target.value); setOpenCalendar(null); }} className="h-10 rounded-lg border border-input bg-background px-2 text-sm">
              {businesses.map((b) => <option key={String(b.id)} value={String(b.id)}>{b.business_name}</option>)}
            </select>
          </div>
        )}
      </div>
      {plan.bookingClosed(kind === 'room' ? 'rooms' : 'rentals') && <PlanNote text={t('billing.toolNeeds.bookings')} tier="pro" businessId={businessId} testId="bookings-plan-note" />}

      {rentalsOn && (
        <div role="tablist" aria-label="What you rent out" className="inline-flex rounded-full border border-border p-1">
          {(equipmentOn ? ['room', 'vehicle', 'equipment'] as const : ['room', 'vehicle'] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => { setKind(k); setEditing(null); setOpenCalendar(null); }}
              className={`rounded-full px-4 py-1.5 text-sm ${kind === k ? 'bg-primary text-primary-foreground' : ''}`}>
              {LABEL[k]}
            </button>
          ))}
        </div>
      )}

      {editing === 'new' ? (
        <RoomEditor kind={kind} rental={rental} initial={{ ...EMPTY_FORM, licence_required: kind === 'vehicle' }} saving={saving} onSave={save} onCancel={() => setEditing(null)} />
      ) : (
        <Button onClick={() => setEditing('new')} className="rounded-full"><Plus className="w-4 h-4 mr-1" aria-hidden="true" /> {kind === 'vehicle' ? 'Add a vehicle' : kind === 'equipment' ? 'Add a machine' : 'Add a room type'}</Button>
      )}

      {shown.length === 0 && editing !== 'new' && (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {kind === 'equipment' ? <>No machines yet. Add each kind of machine once (for example &quot;Excavator 20 t&quot;, 2 machines).</> : kind === 'vehicle' ? <>No vehicles yet. Add each kind of vehicle once (for example &quot;Land Cruiser with driver&quot;, 3 cars).</> : <>No rooms yet. Add each kind of room once (for example &quot;Double room&quot;, 8 rooms).</>}
        </p>
      )}

      <ul className="space-y-3">
        {shown.map((room) => (
          <li key={room.id} data-testid="owner-room" className="rounded-2xl border border-border/50 bg-card p-4 space-y-3">
            {editing === room.id ? (
              <RoomEditor kind={kind} rental={rental}
                initial={toForm(room)}
                saving={saving} onSave={save} onCancel={() => setEditing(null)} />
            ) : (
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  {kind === 'equipment' ? <Machine className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" /> : kind === 'vehicle' ? <Car className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" /> : <BedDouble className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />}
                  <div className="min-w-0">
                    <h2 className="font-semibold truncate">{room.name}{!room.active && <span className="ml-2 text-xs font-normal text-muted-foreground">(hidden)</span>}</h2>
                    <p className="text-sm text-muted-foreground">{room.price_per_night.toLocaleString()} {room.currency} / {w.per} · {room.units} {room.units === 1 ? w.one : w.many} · {kind === 'equipment' ? `from ${room.min_days ?? 1} day${(room.min_days ?? 1) === 1 ? '' : 's'}${room.delivery_offered ? ', delivered' : ''}` : kind === 'vehicle' ? `${room.max_guests} seats` : `up to ${room.max_guests} guest${room.max_guests === 1 ? '' : 's'} each`}</p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  {!room.active && <Button size="sm" variant="outline" className="rounded-full h-8" onClick={async () => { await updateRoom(businessId, room.id, { active: true }); await load(); }}>Show again</Button>}
                  <button type="button" onClick={() => setEditing(room.id)} className="rounded-full p-2 hover:bg-secondary" aria-label={`Edit ${room.name}`}><Pencil className="w-4 h-4" /></button>
                  {room.active && <button type="button" onClick={() => remove(room)} className="rounded-full p-2 hover:bg-secondary" aria-label={`Remove ${room.name}`}><Trash2 className="w-4 h-4" /></button>}
                </div>
              </div>
            )}
            <button type="button" className="text-sm font-medium text-primary" aria-expanded={openCalendar === room.id} onClick={() => setOpenCalendar(openCalendar === room.id ? null : room.id)}>
              {openCalendar === room.id ? 'Hide calendar' : 'Show calendar'}
            </button>
            {openCalendar === room.id && <RoomCalendar room={room} />}
          </li>
        ))}
      </ul>

      <section aria-labelledby="upcoming-title" className="space-y-2">
        <h2 id="upcoming-title" className="font-semibold">Upcoming bookings (next 60 days)</h2>
        {shownBookings.length === 0 ? <p className="text-sm text-muted-foreground">No bookings yet.</p> : (
          <ul className="divide-y divide-border/50 rounded-2xl border border-border/50 bg-card">
            {shownBookings.map((b) => (
              <li key={b.id} data-testid="owner-booking" className="flex items-center justify-between gap-2 p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium truncate">{b.buyer_name || 'Guest'} · {roomName(b.room_type_id)}{b.rooms > 1 ? ` ×${b.rooms}` : ''}</p>
                  <p className="text-muted-foreground">{formatDay(b.check_in)} → {formatDay(b.check_out)} · {b.nights} {b.nights === 1 ? w.night : w.nights} · {b.total_price.toLocaleString()} {b.currency}</p>
                </div>
                <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs">{b.status === 'requested' ? 'Needs your answer' : b.status.replace('_', ' ')}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
