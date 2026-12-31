/**
 * Opening hours as owners fill them in Studio: one entry per weekday, open or
 * closed, with a from/to time ("08:00"–"18:00"; "to" earlier than "from"
 * means the business closes after midnight).
 */
export interface DayHours { day: string; open: boolean; from: string; to: string }

export const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const DEFAULT_WEEK: DayHours[] = WEEK.map((day) => ({ day, open: day !== "Sunday", from: "08:00", to: "18:00" }));

/** A saved value, or null when the owner has not set hours. */
export function readOpeningHours(raw: unknown): DayHours[] | null {
  if (!Array.isArray(raw) || raw.length !== 7) return null;
  return WEEK.map((day, i) => {
    const d = (raw[i] ?? {}) as Partial<DayHours>;
    return { day, open: Boolean(d.open), from: String(d.from || "08:00"), to: String(d.to || "18:00") };
  });
}

/**
 * True when a site has an Opening hours section without days and times: the
 * public page hides it, so Studio asks the owner before publishing
 * (300-type build run, 11 Dec 2026: 137 of 600 samples).
 */
export function unsetHoursSection(sections: ReadonlyArray<Record<string, unknown>>): boolean {
  return sections.some((s) => s?.type === 'hours' && !readOpeningHours(s.openingHours));
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** "8:00 AM" style for visitors. */
export function formatTime(hhmm: string): string {
  const total = minutes(hhmm);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * Opening hours are the business's own clock, not the visitor's: a visitor in
 * Washington looking at an Addis Ababa café at 9 PM their time must see what
 * the café is doing now (Google Maps and similar show a place's local time).
 * Every business is in Ethiopia today and sites have no time-zone setting, so
 * one zone is used (DECISIONS 2026-12-21, "Opening hours in the business's
 * time zone", Accepted). Ethiopia has no daylight saving: UTC+3 all year.
 */
export const BUSINESS_TIME_ZONE = 'Africa/Addis_Ababa';

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
let clockFormat: Intl.DateTimeFormat | null = null;

/** Weekday (Monday = 0 … Sunday = 6) and minutes since midnight at `now` in `timeZone`. */
export function businessClock(now = new Date(), timeZone = BUSINESS_TIME_ZONE): { day: number; minutes: number } {
  const fmt = timeZone === BUSINESS_TIME_ZONE && clockFormat
    ? clockFormat
    : new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (timeZone === BUSINESS_TIME_ZONE) clockFormat = fmt;
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  return { day: WEEKDAY_SHORT.indexOf(parts.weekday), minutes: (Number(parts.hour) % 24) * 60 + Number(parts.minute) };
}

/** Whether the business is open at `now` (the business's local time), including hours past midnight. */
export function isOpenNow(week: DayHours[], now = new Date(), timeZone = BUSINESS_TIME_ZONE): boolean {
  const { day: today, minutes: t } = businessClock(now, timeZone);
  const yesterday = (today + 6) % 7;
  const d = week[today];
  if (d.open) {
    const from = minutes(d.from), to = minutes(d.to);
    if (to > from ? t >= from && t < to : t >= from) return true;
  }
  const y = week[yesterday];
  if (y.open) {
    const from = minutes(y.from), to = minutes(y.to);
    if (to <= from && t < to) return true;
  }
  return false;
}

/** Today's weekday (Monday = 0) in the business's time zone. */
export function todayIndex(now = new Date(), timeZone = BUSINESS_TIME_ZONE): number {
  return businessClock(now, timeZone).day;
}

/** `business_hours` of a business record: JSON text with seven days, or null (older free text is not read). */
export function parseBusinessHours(raw: unknown): DayHours[] | null {
  if (typeof raw !== 'string') return null;
  try { return readOpeningHours(JSON.parse(raw)); } catch { return null; }
}
