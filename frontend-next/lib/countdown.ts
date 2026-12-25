import { BUSINESS_TIME_ZONE } from '@/lib/openingHours';

/** Whole days from today to a day ("2027-01-07"), both in the business's time zone; null when it is not a date. */
export function daysUntil(day: unknown, now = new Date(), timeZone = BUSINESS_TIME_ZONE): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day ?? '').trim());
  if (!m) return null;
  const target = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if (new Date(target).getUTCDate() !== +m[3]) return null; // 31 February
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now).map((p) => [p.type, p.value]));
  return Math.round((target - Date.UTC(+parts.year, +parts.month - 1, +parts.day)) / 86_400_000);
}
