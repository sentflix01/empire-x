/**
 * lib/slotAvailability.ts — free appointment times for a service on a day.
 *
 * Health & Medical audit F-003 (migrate94). A slot is free when:
 * - it lies inside the business's weekly hours for that weekday,
 * - it starts at least MIN_LEAD_MINUTES from now,
 * - no closed time (availability_blocks) overlaps it,
 * - the service still has room (party sizes of overlapping bookings of the
 *   same service + the new party ≤ capacity), and
 * - the business has a free "chair": overlapping bookings ≤ appointment_parallel,
 *   where bookings of one group service at the same start share one chair.
 *
 * Holding bookings follow HOLDS_ROOMS_SQL (lib/roomAvailability), the same
 * rule room stays use. Times are Addis Ababa local time: Ethiopia has no
 * daylight saving, so local time is always UTC+3.
 */
import pool from '../db/pool';
import { HOLDS_ROOMS_SQL } from './roomAvailability';

type Queryable = { query: typeof pool.query };

export const UTC_OFFSET = '+03:00';
export const MIN_LEAD_MINUTES = 30;
export const MAX_DAYS_AHEAD = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface ServiceRow {
  id: string; business_id: string; name: string; duration_minutes: number; buffer_minutes: number;
  price: string | number | null; currency: string; capacity: number; active: boolean;
}
export interface Slot { starts_at: string; ends_at: string }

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
  const { rows: biz } = await db.query<{ appointment_parallel: number }>('SELECT appointment_parallel FROM businesses WHERE id=$1', [service.business_id]);
  const parallel = Math.max(1, Number(biz[0]?.appointment_parallel ?? 1));
  const duration = service.duration_minutes * 60_000;
  const occupied = (service.duration_minutes + service.buffer_minutes) * 60_000;
  const step = Math.max(5 * 60_000, occupied);
  const earliest = now.getTime() + MIN_LEAD_MINUTES * 60_000;
  const slots: Slot[] = [];
  for (const rule of rules) {
    const end = at(date, rule.end_time).getTime();
    for (let t = at(date, rule.start_time).getTime(); t + duration <= end; t += step) {
      const t1 = t + occupied;
      if (t < earliest) continue;
      if (blocks.some((b) => overlaps(t, t1, new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()))) continue;
      const near = booked.filter((o) => overlaps(t, t1, new Date(o.starts_at).getTime(), new Date(o.ends_at).getTime()));
      const sameService = near.filter((o) => o.appointment_service_id === service.id);
      if (sameService.reduce((n, o) => n + Number(o.party_size || 1), 0) + partySize > service.capacity) continue;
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
