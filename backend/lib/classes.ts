/**
 * lib/classes.ts — course intakes and classes with a class size (Education
 * audit F-002, F-003; owner decisions 9 Dec 2026). Builder A.
 *
 * A class has a start date, typed days and times, a size and a price (or is
 * free). An enrolment is an order with product_type 'enrolment' and class_id.
 * While open it holds a seat (the same rule as rooms: HOLDS_ROOMS_SQL), unless
 * it is on the waiting list (waitlisted). Seats left = size - seats held.
 */
import { HOLDS_ROOMS_SQL, MAX_DAYS_AHEAD, daysBetween, parseDay, today } from './roomAvailability';

type Queryable = { query: (text: string, params?: unknown[]) => Promise<{ rows: any[] }> };

export const CLASS_COLUMNS = `id, business_id, name, description, to_char(starts_on, 'YYYY-MM-DD') AS starts_on, schedule_text, weeks, price, is_free,
  currency, capacity, for_children, active, sort_order, created_at, updated_at`;
export const MAX_CLASSES_PER_BUSINESS = 100;
/** An unanswered enrolment holds its seat this many days (never past the start date). */
export const ENROLMENT_HOLD_DAYS = 7;

/** Order title of an enrolment: "<class> · starts Mon 12 Jan 2027" (Addis Ababa date). */
export function classOrderTitle(name: string, startsOn: string): string {
  const day = new Date(`${startsOn}T12:00:00+03:00`).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return `${name} · starts ${day}`;
}
/** The last minute of a class's start day in Addis Ababa: waiting lists and holds end then. */
export const classEndOfDay = (startsOn: string) => new Date(`${startsOn}T23:59:00+03:00`);

/** Seats held in a class (open enrolments, not the waiting list). */
export const SEATS_HELD_SQL = `(SELECT COUNT(*) FROM orders o WHERE o.class_id = c.id AND NOT o.waitlisted AND ${HOLDS_ROOMS_SQL})::int`;
/** Learners on a class's waiting list. */
export const WAITING_SQL = `(SELECT COUNT(*) FROM orders o WHERE o.class_id = c.id AND o.waitlisted AND ${HOLDS_ROOMS_SQL})::int`;

export function publicClass(row: Record<string, unknown>, owner: boolean): Record<string, unknown> {
  const capacity = Number(row.capacity);
  const held = Number(row.seats_held ?? 0);
  const out: Record<string, unknown> = { ...row, price: row.price === null || row.price === undefined ? null : Number(row.price), seats_left: Math.max(0, capacity - held) };
  // Visitors learn how many seats are left, not how many people enrolled or wait.
  if (!owner) { for (const k of ['seats_held', 'waiting', 'capacity', 'business_id', 'active', 'sort_order', 'created_at', 'updated_at']) delete out[k]; }
  return out;
}

const optionalText = (body: Record<string, unknown>, key: string, max: number, label: string, out: Record<string, unknown>): string | null => {
  if (body[key] === undefined) return null;
  if (body[key] !== null && typeof body[key] !== 'string') return `${label} must be text`;
  const v = typeof body[key] === 'string' ? (body[key] as string).trim() : '';
  if (v.length > max) return `${label} must be at most ${max} characters`;
  out[key] = v || null;
  return null;
};

/** A class start date from today up to a year ahead. */
export function classStartDate(value: unknown, now = new Date()): string | { error: string } {
  const day = parseDay(value);
  if (!day) return { error: 'Choose the start date' };
  const first = today(now);
  if (day < first) return { error: 'The start date cannot be in the past' };
  if (daysBetween(first, day) > MAX_DAYS_AHEAD) return { error: `Classes can be added up to ${MAX_DAYS_AHEAD} days ahead` };
  return day;
}

/** Validated class fields from a create (name, start, size, price or free required) or update (any) body. */
export function classFields(body: Record<string, unknown>, partial: boolean, now = new Date()): Record<string, unknown> | { error: string } {
  const out: Record<string, unknown> = {};
  const has = (k: string) => body[k] !== undefined;
  if (!partial || has('name')) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 120) return { error: 'Give the class a name (up to 120 characters)' };
    out.name = name;
  }
  for (const [key, max, label] of [['description', 1000, 'Description'], ['schedule_text', 200, 'Days and times']] as const) {
    const err = optionalText(body, key, max, label, out);
    if (err) return { error: err };
  }
  if (!partial || has('starts_on')) {
    const day = classStartDate(body.starts_on, now);
    if (typeof day !== 'string') return day;
    out.starts_on = day;
  }
  if (has('weeks')) {
    if (body.weeks === null || body.weeks === '') out.weeks = null;
    else {
      const n = Number(body.weeks);
      if (!Number.isInteger(n) || n < 1 || n > 104) return { error: 'A class lasts 1 to 104 weeks' };
      out.weeks = n;
    }
  }
  if (!partial || has('capacity')) {
    const n = Number(body.capacity);
    if (!Number.isInteger(n) || n < 1 || n > 500) return { error: 'Class size must be 1 to 500' };
    out.capacity = n;
  }
  if (has('is_free')) {
    if (typeof body.is_free !== 'boolean') return { error: 'is_free must be true or false' };
    out.is_free = body.is_free;
  }
  if (has('price')) {
    if (body.price === null || body.price === '') out.price = null;
    else {
      const p = Number(body.price);
      if (!Number.isFinite(p) || p <= 0 || p > 10_000_000) return { error: 'Enter a price greater than 0, or make the class free' };
      out.price = Math.round(p * 100) / 100;
    }
  }
  if (out.is_free === true) out.price = null;
  if (!partial && !out.is_free && (out.price === undefined || out.price === null)) return { error: 'Enter the price, or make the class free' };
  for (const key of ['for_children', 'active'] as const) {
    if (has(key)) {
      if (typeof body[key] !== 'boolean') return { error: `${key} must be true or false` };
      out[key] = body[key];
    }
  }
  return out;
}

/** Classes of a business with seats held and waiting; `upcoming` keeps active ones that have not started. */
export async function classesFor(db: Queryable, businessId: string, upcoming: boolean): Promise<Array<Record<string, any>>> {
  const { rows } = await db.query(
    `SELECT c.id, c.business_id, c.name, c.description, to_char(c.starts_on, 'YYYY-MM-DD') AS starts_on, c.schedule_text, c.weeks, c.price, c.is_free,
            c.currency, c.capacity, c.for_children, c.active, c.sort_order, c.created_at, c.updated_at,
            ${SEATS_HELD_SQL} AS seats_held, ${WAITING_SQL} AS waiting
       FROM classes c
      WHERE c.business_id = $1 ${upcoming ? 'AND c.active AND c.starts_on >= $2::date' : ''}
      ORDER BY c.starts_on, c.sort_order, c.created_at`,
    upcoming ? [businessId, today()] : [businessId],
  );
  return rows;
}
