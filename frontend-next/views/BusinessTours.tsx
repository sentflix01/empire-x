'use client';
/**
 * BusinessTours — the owner's Tours page (/business/tours). Hospitality &
 * Tourism audit F-002 (owner decision 4 Dec 2026; flag tour_departures).
 * Builder A.
 *
 * Tours with days, a price per person, included / not included and a
 * day-by-day plan; under each tour its departure dates with seats, seats
 * booked and seats left. Travellers book seats on the site's "Tours &
 * departures" section; requests hold the seats for 48 hours and are answered
 * on the Orders page.
 */
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CalendarPlus, Loader2, Map as MapIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PhotoField from '@/components/showroom/PhotoField';
import { entities, type Business } from '@/lib/api/entities';
import { useAuth } from '@/lib/AuthContext';
import { addDeparture, createTour, listTours, removeDeparture, removeTour, updateDeparture, updateTour, type Tour, type TourInput } from '@/lib/api/tours';
import { addDays, formatDay, todayDay } from '@/lib/roomDates';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import ErrorState from '@/components/ui/ErrorState';
import { confirmAction } from '@/lib/confirmAction';
import { tx } from '@/lib/tx';

const EMPTY = { name: '', days: '1', price_per_person: '', description: '', included: '', not_included: '', itinerary: '', photo_url: '' };
type TourForm = typeof EMPTY;

const toInput = (f: TourForm): TourInput => ({
  name: f.name.trim(), days: Number(f.days), price_per_person: Number(f.price_per_person),
  description: f.description.trim() || null, included: f.included.trim() || null, not_included: f.not_included.trim() || null,
  itinerary: f.itinerary.trim() || null, photo_url: f.photo_url || null,
});

const area = 'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm';

function TourEditor({ initial, saving, onSave, onCancel }: { initial: TourForm; saving: boolean; onSave: (f: TourForm) => void; onCancel: () => void }) {
  const [f, setF] = useState(initial);
  const valid = f.name.trim() && Number(f.price_per_person) > 0 && Number(f.days) >= 1 && Number(f.days) <= 60;
  const set = (k: keyof TourForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="space-y-3 rounded-2xl border border-border/50 bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (valid) onSave(f); }}>
      <div className="space-y-1">
        <Label htmlFor="tour-name">Tour name</Label>
        <Input id="tour-name" value={f.name} maxLength={120} placeholder="4-day Simien trek" onChange={set('name')} className="h-11" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="tour-days">Days</Label>
          <Input id="tour-days" type="number" inputMode="numeric" min={1} max={60} value={f.days} onChange={set('days')} className="h-11" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tour-price">Price per person (ETB)</Label>
          <Input id="tour-price" type="number" inputMode="decimal" min={1} value={f.price_per_person} onChange={set('price_per_person')} className="h-11" />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="tour-desc">A few words (optional)</Label>
        <textarea id="tour-desc" rows={2} maxLength={1000} value={f.description} placeholder="Camps, scout, cook and mules" onChange={set('description')} className={area} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="tour-included">Included (optional)</Label>
          <textarea id="tour-included" rows={3} maxLength={1000} value={f.included} placeholder="Guide, park fees, meals" onChange={set('included')} className={area} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tour-excluded">Not included (optional)</Label>
          <textarea id="tour-excluded" rows={3} maxLength={1000} value={f.not_included} placeholder="Flights, tips" onChange={set('not_included')} className={area} />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="tour-itinerary">Day by day (optional)</Label>
        <textarea id="tour-itinerary" rows={4} maxLength={4000} value={f.itinerary} placeholder={'Day 1: Debark to Sankaber\nDay 2: Sankaber to Geech'} onChange={set('itinerary')} className={area} />
      </div>
      <PhotoField id="tour-photo" label="Tour photo (optional)" value={f.photo_url} onChange={(url) => setF({ ...f, photo_url: url })} />
      <div className="flex gap-2">
        <Button type="submit" disabled={!valid || saving} className="rounded-full">{saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : 'Save tour'}</Button>
        <Button type="button" variant="outline" className="rounded-full" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

function Departures({ businessId, tour, onChange }: { businessId: string; tour: Tour; onChange: () => Promise<void> }) {
  const first = addDays(todayDay(), 1);
  const [date, setDate] = useState(first);
  const [seats, setSeats] = useState('12');
  const [busy, setBusy] = useState(false);
  const upcoming = tour.departures.filter((d) => d.start_date >= todayDay());

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await addDeparture(businessId, tour.id, date, Number(seats)); toast.success('Departure added'); await onChange(); }
    catch (err) { toast.error((err as { error?: string })?.error || 'Could not add the departure'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-2" data-testid="owner-departures">
      {upcoming.length === 0 ? <p className="text-sm text-muted-foreground">No departure dates yet. Visitors can book once you add one.</p> : (
        <ul className="divide-y divide-border/50 rounded-xl border border-border/50">
          {upcoming.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2 p-2 text-sm">
              <span>{formatDay(d.start_date)} · {d.booked ?? 0} of {d.seats} booked · <strong>{d.seats_left} left</strong>{d.active === false ? ' · closed' : ''}</span>
              <span className="flex shrink-0 gap-1">
                <Button size="sm" variant="outline" className="rounded-full h-8" onClick={async () => {
                  try { await updateDeparture(businessId, tour.id, d.id, { active: d.active === false }); await onChange(); } catch { toast.error('Could not update the date'); }
                }}>{d.active === false ? 'Open' : 'Close'}</Button>
                <button type="button" className="rounded-full p-2 hover:bg-secondary" aria-label={`Remove ${formatDay(d.start_date)}`} onClick={async () => {
                  if (!(await confirmAction({ title: tx('confirmDialog.removeDeparture.title', 'Remove this departure?'), description: tx('confirmDialog.removeDeparture.body', 'Dates with bookings are closed instead.'), confirmLabel: tx('confirmDialog.remove', 'Remove'), destructive: true }))) return;
                  try { const r = await removeDeparture(businessId, tour.id, d.id); toast.success(r.hidden ? 'Closed (it has bookings)' : 'Departure removed'); await onChange(); } catch { toast.error('Could not remove the date'); }
                }}><Trash2 className="w-4 h-4" /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor={`dep-date-${tour.id}`}>Departure date</Label>
          <Input id={`dep-date-${tour.id}`} type="date" min={first} max={addDays(todayDay(), 365)} value={date} onChange={(e) => setDate(e.target.value)} className="h-10" />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`dep-seats-${tour.id}`}>Seats</Label>
          <Input id={`dep-seats-${tour.id}`} type="number" inputMode="numeric" min={1} max={500} value={seats} onChange={(e) => setSeats(e.target.value)} className="h-10 w-24" />
        </div>
        <Button type="submit" size="sm" className="rounded-full h-10" disabled={busy || !date || Number(seats) < 1}>
          <CalendarPlus className="w-4 h-4 mr-1" aria-hidden="true" /> Add date
        </Button>
      </form>
    </div>
  );
}

export default function BusinessTours() {
  const { user } = useAuth();
  const params = useSearchParams();
  const on = useFeatureFlag('tour-departures', true);
  const [businesses, setBusinesses] = useState<Business[] | null>(null);
  // A failed load shows an error with Retry, not "add a business first" (audit NB-324).
  const [bizLoadFailed, setBizLoadFailed] = useState(false);
  const [bizAttempt, setBizAttempt] = useState(0);
  const [businessId, setBusinessId] = useState('');
  const [tours, setTours] = useState<Tour[]>([]);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    entities.Business.filter({ owner_id: user.id }).then((list) => {
      setBusinesses(list);
      const wanted = params?.get('business');
      setBusinessId(String((list.find((b) => String(b.id) === wanted) ?? list[0])?.id ?? ''));
    }).catch(() => setBizLoadFailed(true));
  }, [user?.id, params, bizAttempt]);

  const load = useCallback(async () => {
    if (!businessId || !on) return;
    try { setTours(await listTours(businessId)); } catch { toast.error('Could not load your tours'); }
  }, [businessId, on]);
  useEffect(() => { void load(); }, [load]);

  const save = async (f: TourForm) => {
    setSaving(true);
    try {
      if (editing === 'new') await createTour(businessId, toInput(f));
      else if (editing) await updateTour(businessId, editing, toInput(f));
      setEditing(null); toast.success('Tour saved'); await load();
    } catch (err) { toast.error((err as { error?: string })?.error || 'Could not save the tour'); } finally { setSaving(false); }
  };

  if (!on) return <p className="max-w-xl mx-auto py-12 text-center text-sm text-muted-foreground">Tours are not available right now.</p>;
  if (bizLoadFailed) return <ErrorState message="Your businesses could not be loaded. Check your connection and try again." onRetry={() => { setBizLoadFailed(false); setBusinesses(null); setBizAttempt((n) => n + 1); }} retryLabel="Retry" />;
  if (businesses === null) return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" aria-label="Loading" /></div>;
  if (!businesses.length) {
    return (
      <div className="max-w-xl mx-auto text-center space-y-3 py-12">
        <h1 className="font-display text-2xl font-bold">Tours</h1>
        <p className="text-sm text-muted-foreground">Create your Business profile first, then add your tours.</p>
        <Link href="/business/create" className="text-primary font-medium">Create a business</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-bold">Tours</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Travellers book seats on your site&apos;s &quot;Tours &amp; departures&quot; section. Requests hold the seats for 48 hours; confirm them on <Link href="/orders" className="text-primary underline-offset-4 hover:underline">Orders</Link>.</p>
        </div>
        {businesses.length > 1 && (
          <div className="space-y-1">
            <Label htmlFor="tours-business">Business</Label>
            <select id="tours-business" value={businessId} onChange={(e) => setBusinessId(e.target.value)} className="h-10 rounded-lg border border-input bg-background px-2 text-sm">
              {businesses.map((b) => <option key={String(b.id)} value={String(b.id)}>{b.business_name}</option>)}
            </select>
          </div>
        )}
      </div>

      {editing === 'new'
        ? <TourEditor initial={EMPTY} saving={saving} onSave={save} onCancel={() => setEditing(null)} />
        : <Button onClick={() => setEditing('new')} className="rounded-full"><Plus className="w-4 h-4 mr-1" aria-hidden="true" /> Add a tour</Button>}

      {tours.length === 0 && editing !== 'new' && (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No tours yet. Add a tour, then its departure dates with seats.</p>
      )}

      <ul className="space-y-3">
        {tours.map((tour) => (
          <li key={tour.id} data-testid="owner-tour" className="rounded-2xl border border-border/50 bg-card p-4 space-y-3">
            {editing === tour.id ? (
              <TourEditor saving={saving} onSave={save} onCancel={() => setEditing(null)} initial={{
                name: tour.name, days: String(tour.days), price_per_person: String(tour.price_per_person), description: tour.description ?? '',
                included: tour.included ?? '', not_included: tour.not_included ?? '', itinerary: tour.itinerary ?? '', photo_url: tour.photo_url ?? '',
              }} />
            ) : (
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <MapIcon className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <h2 className="font-semibold truncate">{tour.name}{!tour.active && <span className="ml-2 text-xs font-normal text-muted-foreground">(hidden)</span>}</h2>
                    <p className="text-sm text-muted-foreground">{tour.days} day{tour.days === 1 ? '' : 's'} · {tour.price_per_person.toLocaleString()} {tour.currency} per person</p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  {!tour.active && <Button size="sm" variant="outline" className="rounded-full h-8" onClick={async () => { await updateTour(businessId, tour.id, { active: true }); await load(); }}>Show again</Button>}
                  <button type="button" onClick={() => setEditing(tour.id)} className="rounded-full p-2 hover:bg-secondary" aria-label={`Edit ${tour.name}`}><Pencil className="w-4 h-4" /></button>
                  {tour.active && <button type="button" className="rounded-full p-2 hover:bg-secondary" aria-label={`Remove ${tour.name}`} onClick={async () => {
                    if (!(await confirmAction({ title: tx('confirmDialog.removeTour.title', 'Remove “{{name}}”?', { name: tour.name }), description: tx('confirmDialog.removeTour.body', 'Tours with bookings are hidden from your site instead.'), confirmLabel: tx('confirmDialog.remove', 'Remove'), destructive: true }))) return;
                    try { const r = await removeTour(businessId, tour.id); toast.success(r.hidden ? 'Hidden from your site (it has bookings)' : 'Tour removed'); await load(); } catch { toast.error('Could not remove the tour'); }
                  }}><Trash2 className="w-4 h-4" /></button>}
                </div>
              </div>
            )}
            <Departures businessId={businessId} tour={tour} onChange={load} />
          </li>
        ))}
      </ul>
    </div>
  );
}
