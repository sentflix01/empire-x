/**
 * lib/slotAvailability.ts — free appointment times for a service on a day.
 *
 * Health & Medical audit F-003 (migrate105). A slot is free when:
 * - it lies inside the business's weekly hours for that weekday,
 * - it starts at least MIN_LEAD_MINUTES from now,
 * - no closed time (availability_blocks) overlaps it,
 * - the service still has room (party sizes of overlapping bookings of the
 *   same service + the new party ≤ capacity), and
 * - the business has a free "chair": overlapping bookings ≤ appointment_parallel,
 *   where bookings of one group service at the same start share one chair.
 * At a ride business (Transport audit F-002, decision 10 Dec 2026) the chairs
 * are vehicles: a one-person service (capacity 1) can be booked again at the
 * same time while a vehicle is free.
 *
 * With staff (Beauty & Personal Care audit F-003, migrate106; flag
 * appointment_staff), when the service has active staff who do it, the
 * "chairs" are people instead: a time is free when a chosen person (or, for
 * "anyone", at least one eligible person) works then (their own weekly hours,
 * or the business's when they have none) and has no overlapping booking.
 * Older bookings without a person each take one eligible person away.
 *
 * Holding bookings follow HOLDS_ROOMS_SQL (lib/roomAvailability), the same
 * rule room stays use. Times are Addis Ababa local time: Ethiopia has no
 * daylight saving, so local time is always UTC+3.
 */
import pool from '../db/pool';
import { HOLDS_ROOMS_SQL } from './roomAvailability';
import { TRIP_TYPES } from './transport';
import { isEnabled } from './featureFlags';

type Queryable = { query: typeof pool.query };

export const UTC_OFFSET = '+03:00';
export const MIN_LEAD_MINUTES = 30;
export const MAX_DAYS_AHEAD = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface ServiceRow {
  id: string; business_id: string; name: string; duration_minutes: number; buffer_minutes: number;
  price: string | number | null; currency: string; capacity: number; active: boolean;
  /** Fixed start times ('09:00') of a day tour or activity (Hospitality audit F-003); empty = every step. */
  start_times?: string[] | null;
  /** In person, phone or video (Professional Services audit F-003); empty = not asked. */
  meeting_modes?: string[] | null;
}

/**
 * Start times inside one opening range: the service's fixed times when it has
 * them, otherwise every `step` from the start of the range.
 */
function startsIn(date: string, from: string, to: string, duration: number, step: number, fixed: string[] | null | undefined): number[] {
  const begin = at(date, from).getTime();
  const end = at(date, to).getTime();
  if (fixed && fixed.length) {
    return [...new Set(fixed.map((t) => at(date, t).getTime()))].filter((t) => t >= begin && t + duration <= end).sort((a, b) => a - b);
  }
  const out: number[] = [];
  for (let t = begin; t + duration <= end; t += step) out.push(t);
  return out;
}
export interface Slot { starts_at: string; ends_at: string }
/** A free slot with the people free at that time (staff mode); never sent to visitors. */
export interface StaffSlot extends Slot { staff_ids: string[] }
export interface StaffMember { id: string; display_name: string; sort_order: number }

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date in Addis Ababa (YYYY-MM-DD). */
export function todayLocal(now = new Date()): string {
  return new Date(now.getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Valid YYYY-MM-DD from today up to MAX_DAYS_AHEAD; otherwise an error message. */
export function checkDate(date: unknown, now = new Date()): string | null {
  if (typeof date !== 'string' || !DATE_RE.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return 'Choose a valid date';
  const today = todayLocal(now);
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);
  if (days < 0) return 'That date has passed';
  if (days > MAX_DAYS_AHEAD) return `Bookings open up to ${MAX_DAYS_AHEAD} days ahead`;
  return null;
}

const at = (date: string, time: string) => new Date(`${date}T${time.slice(0, 5)}:00${UTC_OFFSET}`);
const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
const overlaps = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1;

/**
 * Free slots for `service` on `date` (Addis Ababa local date) for a party.
 * Visitors only ever see the free slots, never how full the business is.
 */
export async function freeSlots(db: Queryable, service: ServiceRow, date: string, partySize = 1, now = new Date()): Promise<Slot[]> {
  if (!service.active || checkDate(date, now) || partySize < 1 || partySize > service.capacity) return [];
  const dayStart = at(date, '00:00');
  const dayEnd = new Date(dayStart.getTime() + DAY_MS);
  // One after another: inside the booking transaction these share one client,
  // which must not run queries at the same time.
  const { rows: rules } = await db.query<{ start_time: string; end_time: string }>(
    'SELECT start_time::text, end_time::text FROM availability_rules WHERE business_id=$1 AND weekday=$2 ORDER BY start_time',
    [service.business_id, weekdayOf(date)],
  );
  const { rows: blocks } = await db.query<{ starts_at: Date; ends_at: Date }>(
    'SELECT starts_at, ends_at FROM availability_blocks WHERE business_id=$1 AND starts_at < $3 AND ends_at > $2',
    [service.business_id, dayStart, dayEnd],
  );
  const { rows: booked } = await db.query<{ appointment_service_id: string | null; starts_at: Date; ends_at: Date; party_size: number }>(
    `SELECT o.appointment_service_id, o.starts_at, o.ends_at, o.party_size FROM orders o
      WHERE o.business_id=$1 AND o.starts_at IS NOT NULL AND o.starts_at < $3 AND o.ends_at > $2 AND ${HOLDS_ROOMS_SQL}`,
    [service.business_id, dayStart, dayEnd],
  );
  const { rows: biz } = await db.query<{ appointment_parallel: number; business_type: string | null }>('SELECT appointment_parallel, business_type FROM businesses WHERE id=$1', [service.business_id]);
  const parallel = Math.max(1, Number(biz[0]?.appointment_parallel ?? 1));
  // Rides: several cars at once, only while the Transport details are on (seventh review); off, one booking per time as before.
  const vehicles = service.capacity === 1 && TRIP_TYPES.has(biz[0]?.business_type ?? '') && await isEnabled('transport_details', null);
  const duration = service.duration_minutes * 60_000;
  const occupied = (service.duration_minutes + service.buffer_minutes) * 60_000;
  // Places shared by many (tables, classes) start every 30 minutes at most, like restaurant bookings (Food audit F-005);
  // places counted across overlapping bookings keep the total under capacity.
  const step = Math.max(5 * 60_000, service.capacity > 1 ? Math.min(occupied, 30 * 60_000) : occupied);
  const earliest = now.getTime() + MIN_LEAD_MINUTES * 60_000;
  const slots: Slot[] = [];
  for (const rule of rules) {
    for (const t of startsIn(date, rule.start_time, rule.end_time, duration, step, service.start_times)) {
      const t1 = t + occupied;
      if (t < earliest) continue;
      if (blocks.some((b) => overlaps(t, t1, new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()))) continue;
      const near = booked.filter((o) => overlaps(t, t1, new Date(o.starts_at).getTime(), new Date(o.ends_at).getTime()));
      const sameService = near.filter((o) => o.appointment_service_id === service.id);
      if (!vehicles && sameService.reduce((n, o) => n + Number(o.party_size || 1), 0) + partySize > service.capacity) continue;
      // Chairs in use: one per booking, except a group service's bookings at one start share one.
      const chairs = new Set(near.map((o, i) => (o.appointment_service_id === service.id && service.capacity > 1
        ? `group:${new Date(o.starts_at).getTime()}` : `one:${i}`)));
      const joinsGroup = service.capacity > 1 && chairs.has(`group:${t}`);
      if (chairs.size + (joinsGroup ? 0 : 1) > parallel) continue;
      slots.push({ starts_at: new Date(t).toISOString(), ends_at: new Date(t + duration).toISOString() });
    }
  }
  return slots;
}

/** Active people who do `serviceId`, in the owner's order. */
export async function staffForService(db: Queryable, serviceId: string): Promise<StaffMember[]> {
  const { rows } = await db.query<StaffMember>(
    `SELECT st.id, st.display_name, st.sort_order FROM appointment_staff st
       JOIN appointment_staff_services ss ON ss.staff_id = st.id
      WHERE ss.service_id = $1 AND st.active ORDER BY st.sort_order, st.created_at`,
    [serviceId],
  );
  return rows;
}

/**
 * Free slots when the service is done by named people. `staffId` limits it to
 * one person; otherwise any eligible person. Each slot lists who is free.
 */
export async function freeStaffSlots(db: Queryable, service: ServiceRow, staff: StaffMember[], date: string, partySize = 1, staffId: string | null = null, now = new Date()): Promise<StaffSlot[]> {
  if (!service.active || checkDate(date, now) || partySize < 1 || partySize > service.capacity) return [];
  const people = staffId ? staff.filter((p) => p.id === staffId) : staff;
  if (!people.length) return [];
  const dayStart = at(date, '00:00');
  const dayEnd = new Date(dayStart.getTime() + DAY_MS);
  const weekday = weekdayOf(date);
  const { rows: businessRules } = await db.query<{ start_time: string; end_time: string }>(
    'SELECT start_time::text, end_time::text FROM availability_rules WHERE business_id=$1 AND weekday=$2 ORDER BY start_time',
    [service.business_id, weekday],
  );
  const { rows: hasOwn } = await db.query<{ staff_id: string }>(
    'SELECT DISTINCT staff_id FROM staff_availability_rules WHERE staff_id = ANY($1)', [staff.map((p) => p.id)],
  );
  const withOwnHours = new Set(hasOwn.map((r) => r.staff_id));
  const { rows: blocks } = await db.query<{ starts_at: Date; ends_at: Date }>(
    'SELECT starts_at, ends_at FROM availability_blocks WHERE business_id=$1 AND starts_at < $3 AND ends_at > $2',
    [service.business_id, dayStart, dayEnd],
  );
  const { rows: booked } = await db.query<{ appointment_service_id: string | null; staff_id: string | null; starts_at: Date; ends_at: Date; party_size: number }>(
    `SELECT o.appointment_service_id, o.staff_id, o.starts_at, o.ends_at, o.party_size FROM orders o
      WHERE o.business_id=$1 AND o.starts_at IS NOT NULL AND o.starts_at < $3 AND o.ends_at > $2 AND ${HOLDS_ROOMS_SQL}`,
    [service.business_id, dayStart, dayEnd],
  );
  const duration = service.duration_minutes * 60_000;
  const occupied = (service.duration_minutes + service.buffer_minutes) * 60_000;
  // Places shared by many (tables, classes) start every 30 minutes at most, like restaurant bookings (Food audit F-005);
  // places counted across overlapping bookings keep the total under capacity.
  const step = Math.max(5 * 60_000, service.capacity > 1 ? Math.min(occupied, 30 * 60_000) : occupied);
  const earliest = now.getTime() + MIN_LEAD_MINUTES * 60_000;
  // A person with their own hours works only those; otherwise the business's booking hours.
  const { rows: ownToday } = await db.query<{ staff_id: string; start_time: string; end_time: string }>(
    'SELECT staff_id, start_time::text, end_time::text FROM staff_availability_rules WHERE staff_id = ANY($1) AND weekday=$2 ORDER BY start_time',
    [staff.map((p) => p.id), weekday],
  );
  const rangesOf = (id: string) => (withOwnHours.has(id) ? ownToday.filter((r) => r.staff_id === id) : businessRules);
  const works = (id: string, t: number) => rangesOf(id).some((r) => t >= at(date, r.start_time).getTime() && t + duration <= at(date, r.end_time).getTime());
  const starts = new Set<number>();
  for (const p of people) for (const r of rangesOf(p.id)) {
    for (const t of startsIn(date, r.start_time, r.end_time, duration, step, service.start_times)) starts.add(t);
  }
  const slots: StaffSlot[] = [];
  for (const t of [...starts].sort((a, b) => a - b)) {
    const t1 = t + occupied;
    if (t < earliest) continue;
    if (blocks.some((b) => overlaps(t, t1, new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()))) continue;
    const near = booked.filter((o) => overlaps(t, t1, new Date(o.starts_at).getTime(), new Date(o.ends_at).getTime()));
    const isFree = (id: string) => {
      if (!works(id, t)) return false;
      const mine = near.filter((o) => o.staff_id === id);
      if (!mine.length) return true;
      // A group service may add people to the same person's booking at the same start.
      return service.capacity > 1 && mine.every((o) => o.appointment_service_id === service.id && new Date(o.starts_at).getTime() === t)
        && mine.reduce((n, o) => n + Number(o.party_size || 1), 0) + partySize <= service.capacity;
    };
    let free = people.filter((p) => isFree(p.id)).map((p) => p.id);
    // Bookings with nobody named still need someone: each takes one eligible free person.
    const unnamed = near.filter((o) => !o.staff_id).length;
    if (unnamed) {
      const eligibleFree = staff.filter((p) => isFree(p.id)).length;
      if (eligibleFree - unnamed < 1) free = [];
    }
    if (free.length) slots.push({ starts_at: new Date(t).toISOString(), ends_at: new Date(t + duration).toISOString(), staff_ids: free });
  }
  return slots;
}
