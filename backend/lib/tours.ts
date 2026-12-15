/**
 * lib/tours.ts — tours with fixed departure dates and seats (Hospitality &
 * Tourism audit F-002, owner decision 4 Dec 2026). Builder A.
 *
 * A tour lasts 1 to 60 days and has a price per person. The owner adds
 * departure dates, each with a number of seats. A booking is an order with
 * tour_departure_id, event_date = departure date and guest_count = seats
 * taken; while it is open it holds the seats (the same rule as rooms:
 * HOLDS_ROOMS_SQL), so a 48-hour request that is not confirmed lets them go.
 */
import { HOLDS_ROOMS_SQL, MAX_DAYS_AHEAD, daysBetween, parseDay, today } from './roomAvailability';

type Queryable = { query: (text: string, params?: unknown[]) => Promise<{ rows: any[] }> };

export const TOUR_COLUMNS = 'id, business_id, name, description, itinerary, included, not_included, photo_url, days, price_per_person, currency, active, sort_order, created_at, updated_at';
export const MAX_DEPARTURES_PER_TOUR = 100;
export const MAX_TOURS_PER_BUSINESS = 50;
export const MAX_PEOPLE_PER_BOOKING = 50;

export function publicTour(row: Record<string, unknown>): Record<string, unknown> {
  return { ...row, price_per_person: Number(row.price_per_person) };
}

const optionalText = (body: Record<string, unknown>, key: string, max: number, out: Record<string, unknown>): string | null => {
  if (body[key] === undefined) return null;
  if (body[key] !== null && typeof body[key] !== 'string') return `${key} must be text`;
  const v = typeof body[key] === 'string' ? (body[key] as string).trim() : '';
  if (v.length > max) return `${key.replace('_', ' ')} must be at most ${max} characters`;
  out[key] = v || null;
  return null;
};

/** Validated tour fields from a create (name, days, price required) or update (any) body. */
export function tourFields(body: Record<string, unknown>, partial: boolean): Record<string, unknown> | { error: string } {
  const out: Record<string, unknown> = {};
  const has = (k: string) => body[k] !== undefined;
  if (!partial || has('name')) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 120) return { error: 'Give the tour a name (up to 120 characters)' };
    out.name = name;
  }
  for (const [key, max] of [['description', 1000], ['itinerary', 4000], ['included', 1000], ['not_included', 1000]] as const) {
    const err = optionalText(body, key, max, out);
    if (err) return { error: err };
  }
  if (has('photo_url')) {
    if (body.photo_url === null || body.photo_url === '') out.photo_url = null;
    else {
      let ok = false;
      try { const u = new URL(String(body.photo_url)); ok = ['http:', 'https:'].includes(u.protocol) && String(body.photo_url).length <= 2000; } catch { ok = false; }
      if (!ok) return { error: 'Add the tour photo again' };
      out.photo_url = String(body.photo_url);
    }
  }
  if (!partial || has('days')) {
    const n = Number(body.days);
    if (!Number.isInteger(n) || n < 1 || n > 60) return { error: 'A tour lasts 1 to 60 days' };
    out.days = n;
  }
  if (!partial || has('price_per_person')) {
    const p = Number(body.price_per_person);
    if (!Number.isFinite(p) || p <= 0 || p > 10_000_000) return { error: 'Enter a price per person greater than 0' };
    out.price_per_person = Math.round(p * 100) / 100;
  }
  if (has('active')) {
    if (typeof body.active !== 'boolean') return { error: 'active must be true or false' };
    out.active = body.active;
  }
  return out;
}

/** A departure date from today up to a year ahead. */
export function departureDate(value: unknown, now = new Date()): string | { error: string } {
  const day = parseDay(value);
  if (!day) return { error: 'Choose the departure date (YYYY-MM-DD)' };
  const first = today(now);
  // Travellers book from the day before at the latest (POST /tour-bookings), so today is too late.
  if (day <= first) return { error: 'The departure date must be tomorrow or later' };
  if (daysBetween(first, day) > MAX_DAYS_AHEAD) return { error: `Departures can be added up to ${MAX_DAYS_AHEAD} days ahead` };
  return day;
}

export interface DepartureRow { id: string; tour_id: string; start_date: string; seats: number; active: boolean; booked: number; seats_left: number }

/** Departures of the given tours with seats booked and left; `upcoming` keeps those a traveller can still book (from tomorrow, as POST /tour-bookings). */
export async function departuresFor(db: Queryable, tourIds: string[], upcoming: boolean): Promise<DepartureRow[]> {
  if (!tourIds.length) return [];
  const { rows } = await db.query(
    `SELECT d.id, d.tour_id, to_char(d.start_date, 'YYYY-MM-DD') AS start_date, d.seats, d.active,
            COALESCE((SELECT SUM(o.guest_count) FROM orders o WHERE o.tour_departure_id = d.id AND ${HOLDS_ROOMS_SQL}), 0)::int AS booked
       FROM tour_departures d
      WHERE d.tour_id = ANY($1::uuid[]) ${upcoming ? 'AND d.start_date > $2::date' : ''}
      ORDER BY d.start_date`,
    upcoming ? [tourIds, today()] : [tourIds],
  );
  return rows.map((r) => ({ ...r, seats_left: Math.max(0, r.seats - r.booked) }));
}
