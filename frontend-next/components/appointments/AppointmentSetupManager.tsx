'use client';
/**
 * AppointmentSetupManager — on Edit Business, the owner lists bookable
 * services (duration, price or price on request, places per time), the
 * weekly hours they take bookings, and how many bookings can run at once
 * (Health & Medical audit F-003). Visitors then book free times from the
 * site's "Book or request" section. Bookings arrive in Orders. Hidden when
 * appointment_booking is off.
 *
 * Beauty & Personal Care audit (builder A): an optional deposit per service
 * (appointment_deposits, F-004) and the team who do each service with their
 * own days (appointment_staff, F-003, StaffManager).
 */
import { bookingMode } from '@/lib/transport';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import HoursField from '@/components/showroom/HoursField';
import StaffManager from '@/components/appointments/StaffManager';
import PlanNote from '@/components/subscription/PlanNote';
import { usePlanFeatures } from '@/lib/usePlanFeatures';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { MEETING_MODES, MEETING_MODE_LABEL, type MeetingMode } from '@/lib/professional';
import { DEFAULT_WEEK, WEEK, type DayHours } from '@/lib/openingHours';
import { createService, deleteService, getAvailability, listServices, saveAvailability, updateService, type AppointmentService, type AvailabilityRule } from '@/lib/api/appointments';

/** WEEK is Monday-first; the server's weekday is 0 = Sunday. */
const toWeekday = (i: number) => (i + 1) % 7;
function rulesToWeek(rules: AvailabilityRule[]): DayHours[] | null {
  if (!rules.length) return null;
  return WEEK.map((day, i) => {
    const r = rules.find((x) => x.weekday === toWeekday(i));
    return r ? { day, open: true, from: r.from, to: r.to } : { day, open: false, from: '08:00', to: '17:00' };
  });
}
const EMPTY = { name: '', duration: '30', price: '', capacity: '1', deposit: '', hold: '3', free: false, starts: '', modes: [] as MeetingMode[], weekly: '' };
/** "09:00, 14:00" → ['09:00', '14:00']; an empty or unreadable list means "any time" (Hospitality audit F-003). */
/** A saved service as the form's draft, so the owner can change it (start times, meeting choice, weekly lessons included). */
export const draftFrom = (s: AppointmentService) => ({
  name: s.name, duration: String(s.duration_minutes), price: s.price ? String(s.price) : '', capacity: String(s.capacity ?? 1),
  deposit: s.deposit_amount ? String(s.deposit_amount) : '', hold: String(s.deposit_hold_hours ?? 3), free: !!s.is_free,
  starts: (s.start_times ?? []).join(', '), modes: [...(s.meeting_modes ?? [])] as MeetingMode[], weekly: s.weekly_max_weeks ? String(s.weekly_max_weeks) : '',
});
export const parseStartTimes = (text: string): string[] => [...new Set(text.split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean)
  .map((t) => (/^\d:\d\d$/.test(t) ? `0${t}` : t)).filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort();

export default function AppointmentSetupManager({ businessId, businessType }: { businessId: string; businessType?: string | null }) {
  const { t } = useTranslation();
  // Taxis and shuttles: each vehicle takes one ride at a time (Transport & Logistics audit F-002).
  const trips = bookingMode(businessType) === 'trip';
  const on = useFeatureFlag('appointment-booking', true);
  const depositsOn = useFeatureFlag('appointment-deposits', true);
  const staffOn = useFeatureFlag('appointment-staff', true);
  const depositsLocked = usePlanFeatures(businessId).locked('booking_deposits');
  const fixedOn = useFeatureFlag('fixed-start-times', true);
  const modesOn = useFeatureFlag('meeting-modes', true);
  const weeklyOn = useFeatureFlag('weekly-lessons', true);
  const [services, setServices] = useState<AppointmentService[]>([]);
  const [planRequired, setPlanRequired] = useState(false);
  const [week, setWeek] = useState<DayHours[] | null>(null);
  const [parallel, setParallel] = useState('1');
  const [draft, setDraft] = useState(EMPTY);
  /** The service being edited; null while adding a new one. */
  const [editing, setEditing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!on) return;
    let live = true;
    Promise.all([listServices(businessId), getAvailability(businessId)])
      .then(([s, a]) => { if (!live) return; setServices(s.services); setPlanRequired(s.planRequired); setWeek(rulesToWeek(a.rules)); setParallel(String(a.parallel)); })
      .catch(() => { if (live) setError('Could not load your booking settings.'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [businessId, on]);

  if (!on) return null;

  const addService = async () => {
    setBusy(true); setError('');
    try {
      const s = await createService(businessId, {
        name: draft.name.trim(), duration_minutes: Number(draft.duration), price: draft.free ? null : draft.price ? Number(draft.price) : null, capacity: Number(draft.capacity || 1),
        ...(draft.free ? { is_free: true } : {}),
        ...(fixedOn && parseStartTimes(draft.starts).length ? { start_times: parseStartTimes(draft.starts) } : {}),
        ...(modesOn && draft.modes.length ? { meeting_modes: MEETING_MODES.filter((m) => draft.modes.includes(m)) } : {}),
        ...(weeklyOn && draft.weekly && !draft.free ? { weekly_max_weeks: Number(draft.weekly) } : {}),
        ...(depositsOn && draft.deposit && !draft.free ? { deposit_amount: Number(draft.deposit), deposit_hold_hours: Number(draft.hold || 3) } : {}),
      });
      setServices((list) => [...list, s]);
      setDraft(EMPTY);
      toast.success(planRequired ? `${s.name} saved` : `${s.name} can now be booked`);
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not add the service.'); }
    finally { setBusy(false); }
  };

  /**
   * Saves every field of the form. A field the owner emptied is cleared (null), so start times, meeting
   * choice, weekly lessons and a deposit can be removed as well as added. A field whose flag is off is not
   * sent, so its saved value stays.
   */
  const saveService = async () => {
    if (!editing) return;
    setBusy(true); setError('');
    try {
      const starts = parseStartTimes(draft.starts);
      const s = await updateService(businessId, editing, {
        name: draft.name.trim(), duration_minutes: Number(draft.duration), capacity: Number(draft.capacity || 1),
        is_free: draft.free, price: draft.free ? null : draft.price ? Number(draft.price) : null,
        ...(fixedOn ? { start_times: starts.length ? starts : null } : {}),
        ...(modesOn ? { meeting_modes: draft.modes.length ? MEETING_MODES.filter((m) => draft.modes.includes(m)) : null } : {}),
        ...(weeklyOn ? { weekly_max_weeks: draft.weekly && !draft.free ? Number(draft.weekly) : null } : {}),
        ...(depositsOn ? (draft.deposit && !draft.free ? { deposit_amount: Number(draft.deposit), deposit_hold_hours: Number(draft.hold || 3) } : { deposit_amount: null }) : {}),
      });
      setServices((list) => list.map((x) => (x.id === s.id ? s : x)));
      setEditing(null); setDraft(EMPTY);
      toast.success(`${s.name} saved`);
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not save the service.'); }
    finally { setBusy(false); }
  };

  const startEdit = (s: AppointmentService) => {
    setEditing(s.id); setDraft(draftFrom(s)); setError('');
    // Bring the form, now holding this service, into view and put the cursor in its name.
    requestAnimationFrame(() => document.getElementById('svc-name')?.focus());
  };
  const cancelEdit = () => { setEditing(null); setDraft(EMPTY); setError(''); };

  const showAgain = async (s: AppointmentService) => {
    setBusy(true); setError('');
    try { const updated = await updateService(businessId, s.id, { active: true }); setServices((list) => list.map((x) => (x.id === s.id ? updated : x))); }
    catch { setError('Could not show the service again.'); }
    finally { setBusy(false); }
  };

  const removeService = async (s: AppointmentService) => {
    setBusy(true); setError('');
    try {
      const { hidden } = await deleteService(businessId, s.id);
      // A service with bookings is hidden, not deleted, so it can be shown again.
      setServices((list) => (hidden ? list.map((x) => (x.id === s.id ? { ...x, active: false } : x)) : list.filter((x) => x.id !== s.id)));
    }
    catch { setError('Could not remove the service.'); }
    finally { setBusy(false); }
  };

  const saveHours = async () => {
    setBusy(true); setError('');
    try {
      const days = week ?? DEFAULT_WEEK;
      const saved = await saveAvailability(businessId, {
        parallel: Number(parallel || 1),
        rules: days.flatMap((d, i) => (d.open && d.to > d.from ? [{ weekday: toWeekday(i), from: d.from, to: d.to }] : [])),
      });
      setWeek(rulesToWeek(saved.rules));
      setParallel(String(saved.parallel));
      toast.success('Booking hours saved');
    } catch (err) { setError((err as { error?: string })?.error ?? 'Could not save your hours.'); }
    finally { setBusy(false); }
  };

  return (
    <section id="appointments" className="scroll-mt-20 rounded-2xl border border-border/50 bg-card p-4 space-y-4" aria-labelledby="appointments-heading">
      <div data-page-guide="biz-edit-booking" className="flex items-center gap-2">
        <CalendarClock className="w-5 h-5 text-primary" aria-hidden="true" />
        <h2 id="appointments-heading" className="font-semibold">Online booking</h2>
      </div>
      <p className="text-sm text-muted-foreground">List what people can book and when. Visitors pick a free time from your website&apos;s booking section; bookings arrive in your Orders and each person gets a reminder a day before.</p>
      {planRequired && (
        <PlanNote text={t('billing.bookingNeedsPlan')} tier="premium" businessId={businessId} testId="booking-plan-note" />
      )}
      {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : (
        <>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Services people can book</h3>
            {services.length === 0 && <p className="text-sm text-muted-foreground">No bookable services yet.</p>}
            <ul className="space-y-2" data-testid="appointment-services">
              {services.map((s) => (
                <li key={s.id} className="flex items-center gap-2 rounded-xl border border-border/50 p-2 text-sm">
                  <span className="flex-1">
                    <strong>{s.name}</strong> · {s.duration_minutes} min · {s.price ? `${s.price.toLocaleString()} ${s.currency}` : 'price on request'}
                    {s.capacity > 1 ? ` · ${s.capacity} places` : ''}{s.start_times?.length ? ` · starts ${s.start_times.join(', ')}` : ''}{s.meeting_modes?.length ? ` · ${s.meeting_modes.map((m) => MEETING_MODE_LABEL[m].toLowerCase()).join(' or ')}` : ''}{s.weekly_max_weeks ? ` · weekly up to ${s.weekly_max_weeks} weeks` : ''}{s.is_free ? ' · free' : s.deposit_amount ? ` · deposit ${s.deposit_amount.toLocaleString()} ${s.currency}, held ${s.deposit_hold_hours ?? 3} h` : s.price ? ' · paid at the visit' : ''}{!s.active ? ' · hidden' : ''}
                  </span>
                  {s.active && (
                    <button type="button" onClick={() => startEdit(s)} disabled={busy} className="text-muted-foreground hover:text-foreground" aria-label={`Edit ${s.name}`} data-testid="svc-edit">
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  {s.active
                    ? <button type="button" onClick={() => void removeService(s)} disabled={busy} className="text-muted-foreground hover:text-destructive" aria-label={`Remove ${s.name}`}><Trash2 className="w-4 h-4" aria-hidden="true" /></button>
                    : <button type="button" onClick={() => void showAgain(s)} disabled={busy} className="text-xs text-primary underline-offset-2 hover:underline">Show again</button>}
                </li>
              ))}
            </ul>
            {editing && <p className="text-sm font-medium" data-testid="svc-editing">Editing {services.find((x) => x.id === editing)?.name}. Bookings already made keep their time and price.</p>}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="col-span-2 sm:col-span-1"><Label htmlFor="svc-name">Service</Label><Input id="svc-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="General consultation" maxLength={120} className="mt-1 h-10" /></div>
              <div><Label htmlFor="svc-duration">Minutes</Label><Input id="svc-duration" type="number" min={5} max={480} value={draft.duration} onChange={(e) => setDraft({ ...draft, duration: e.target.value })} className="mt-1 h-10" /></div>
              <div><Label htmlFor="svc-price">Price (ETB)</Label><Input id="svc-price" type="number" min={1} value={draft.free ? '' : draft.price} disabled={draft.free} onChange={(e) => setDraft({ ...draft, price: e.target.value })} placeholder={draft.free ? 'Free' : 'On request'} className="mt-1 h-10" /></div>
              <div><Label htmlFor="svc-capacity">Places per time</Label><Input id="svc-capacity" type="number" min={1} max={100} value={draft.capacity} onChange={(e) => setDraft({ ...draft, capacity: e.target.value })} className="mt-1 h-10" /></div>
              {fixedOn && (
                <div className="col-span-2 sm:col-span-4">
                  <Label htmlFor="svc-starts">Fixed start times (optional)</Label>
                  <Input id="svc-starts" value={draft.starts} onChange={(e) => setDraft({ ...draft, starts: e.target.value })} placeholder="09:00, 14:00" className="mt-1 h-10 sm:w-60" aria-describedby="svc-starts-hint" />
                  <p id="svc-starts-hint" className="mt-1 text-xs text-muted-foreground">For tours and activities that leave at set times. Leave empty to offer any time in your hours.</p>
                </div>
              )}
              {modesOn && (
                // Professional Services audit F-003: consultations in person, by phone or by video.
                <fieldset className="col-span-2 sm:col-span-4" aria-describedby="svc-modes-hint">
                  <legend className="text-sm font-medium">How can people meet you? (optional)</legend>
                  <div className="mt-1 flex flex-wrap gap-3" data-testid="svc-modes">
                    {MEETING_MODES.map((m) => (
                      <label key={m} className="flex min-h-10 items-center gap-2 text-sm">
                        <input type="checkbox" checked={draft.modes.includes(m)}
                          onChange={(e) => setDraft({ ...draft, modes: e.target.checked ? [...draft.modes, m] : draft.modes.filter((x) => x !== m) })} />
                        {MEETING_MODE_LABEL[m]}
                      </label>
                    ))}
                  </div>
                  <p id="svc-modes-hint" className="mt-1 text-xs text-muted-foreground">Tick the ways you offer; visitors choose one when they book. Leave all empty to not ask.</p>
                </fieldset>
              )}
              <label className="col-span-2 sm:col-span-4 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={draft.free} onChange={(e) => setDraft({ ...draft, free: e.target.checked })} data-testid="svc-free" />
                Free: nothing to pay, confirmed straight away (for example a table reservation)
              </label>
              {weeklyOn && !draft.free && (
                // Education (owner decision 9 Dec 2026): the same lesson time every week for a few weeks.
                <div className="col-span-2 sm:col-span-4">
                  <Label htmlFor="svc-weekly">Repeat every week (optional)</Label>
                  <select id="svc-weekly" data-testid="svc-weekly" value={draft.weekly} onChange={(e) => setDraft({ ...draft, weekly: e.target.value })} aria-describedby="svc-weekly-hint" className="mt-1 h-10 rounded-md border border-input bg-background px-2 text-sm sm:w-60">
                    <option value="">One time only</option>
                    {Array.from({ length: 11 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>Up to {n} weeks</option>)}
                  </select>
                  <p id="svc-weekly-hint" className="mt-1 text-xs text-muted-foreground">People can book the same time every week, for example 8 driving lessons or weekly therapy sessions. Every week must be free. Needs a price and no deposit.</p>
                </div>
              )}
              {depositsOn && !draft.free && !draft.deposit && depositsLocked && (
                <div className="col-span-2 sm:col-span-4"><PlanNote text={t('billing.toolNeeds.deposits')} tier="pro" businessId={businessId} testId="deposit-plan-note" /></div>
              )}
              {depositsOn && !draft.free && (draft.deposit || !depositsLocked) && (
                <div className="col-span-2 sm:col-span-4">
                  <Label htmlFor="svc-deposit">Deposit (ETB, optional)</Label>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Input id="svc-deposit" type="number" min={1} value={draft.deposit} onChange={(e) => setDraft({ ...draft, deposit: e.target.value })} placeholder="Leave empty: paid at the visit" className="h-10 sm:w-60" aria-describedby="svc-deposit-hint" />
                    {draft.deposit && (
                      <>
                        <Label htmlFor="svc-hold" className="text-sm">Hold the time for</Label>
                        <Input id="svc-hold" type="number" min={1} max={24} value={draft.hold} onChange={(e) => setDraft({ ...draft, hold: e.target.value })} className="h-10 w-20" />
                        <span className="text-sm text-muted-foreground">hours</span>
                      </>
                    )}
                  </div>
                  <p id="svc-deposit-hint" className="mt-1 text-xs text-muted-foreground">For long or costly services. The client pays it to you directly; if you have not confirmed it within the hold time, the time is freed for others.</p>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {editing ? (
                <>
                  <Button type="button" className="rounded-full" onClick={saveService} disabled={busy || !draft.name.trim()} data-testid="svc-save">Save changes</Button>
                  <Button type="button" variant="ghost" className="rounded-full" onClick={cancelEdit} disabled={busy}>Cancel</Button>
                </>
              ) : (
              <>
              <Button type="button" variant="outline" className="rounded-full" onClick={addService} disabled={busy || !draft.name.trim()}>
                <Plus className="w-4 h-4 mr-1" aria-hidden="true" /> Add a bookable service
              </Button>
              {/* Restaurants (Food audit F-005): a free table booking, 90 minutes, seats per time. */}
              <Button type="button" variant="ghost" className="rounded-full" data-testid="preset-table"
                onClick={() => setDraft({ ...EMPTY, name: 'Table reservation', duration: '90', capacity: '20', free: true })}>
                Use table booking
              </Button>
              </>
              )}
            </div>
            {draft.free && Number(draft.capacity) > 1 && <p className="text-xs text-muted-foreground">&quot;Places per time&quot; is the number of seats: a party of 4 takes 4 of them.</p>}
          </div>

          <div className="space-y-2 border-t border-border/40 pt-4">
            <h3 data-page-guide="biz-edit-booking-hours" className="text-sm font-semibold">Booking hours</h3>
            <HoursField id="booking-hours" value={week} onChange={setWeek} />
            <div className="flex items-center gap-2">
              <Label htmlFor="appt-parallel" className="text-sm">{trips ? 'Vehicles at the same time' : 'Bookings at the same time'}</Label>
              <Input id="appt-parallel" type="number" min={1} max={50} value={parallel} onChange={(e) => setParallel(e.target.value)} className="h-10 w-20" />
            </div>
            <p className="text-xs text-muted-foreground">{trips ? 'How many rides you can take at the same time: one per car or driver on duty.' : 'For example 2 if two doctors see people at the same time.'}</p>
            <Button type="button" className="rounded-full" onClick={saveHours} disabled={busy}>Save booking hours</Button>
          </div>
          {staffOn && <StaffManager businessId={businessId} services={services} />}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </>
      )}
    </section>
  );
}
