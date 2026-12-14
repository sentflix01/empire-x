/**
 * Minimum-age check from a date of birth (decision 2026-12-09 "App batch",
 * part 1; audit NB-011, NB-201).
 *
 * The full date is only used for this check and is never stored or logged:
 * callers keep the birth year (`birthYear`) and the time of the check.
 *
 * Age is counted on today's date in Ethiopia (UTC+3 all year, no daylight
 * saving), so a person whose 18th birthday is today is 18. Someone born on
 * 29 February turns a year older on 1 March in other years.
 */
import { MIN_AGE, TERMS_VERSION } from './legalVersions';

/** Ethiopia does not use daylight saving: East Africa Time is UTC+3 all year. */
const ETHIOPIA_OFFSET_MS = 3 * 60 * 60 * 1000;
/** Oldest age accepted as a real date of birth. */
const MAX_AGE = 120;

export type AgeCheck =
  | { ok: true; birthYear: number }
  | { ok: false; reason: 'missing' | 'invalid' | 'under_age' };

export type TermsCheck = { ok: true } | { ok: false; reason: 'missing' | 'outdated' };

/** The calendar date in Ethiopia at `now`, as [year, month (1-12), day]. */
function ethiopiaToday(now: Date): [number, number, number] {
  const local = new Date(now.getTime() + ETHIOPIA_OFFSET_MS);
  return [local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate()];
}

/** Whole years between a birth date and today (both as [y, m, d]). */
function wholeYears(birth: [number, number, number], today: [number, number, number]): number {
  const [by, bm, bd] = birth;
  const [ty, tm, td] = today;
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

/**
 * Checks a date of birth sent as an ISO date (YYYY-MM-DD). Anything else, an
 * impossible date (31 April), a date in the future or more than 120 years
 * ago is `invalid`.
 */
export function checkDateOfBirth(value: unknown, now: Date = new Date()): AgeCheck {
  if (value === undefined || value === null || value === '') return { ok: false, reason: 'missing' };
  if (typeof value !== 'string') return { ok: false, reason: 'invalid' };
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return { ok: false, reason: 'invalid' };
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    return { ok: false, reason: 'invalid' };
  }
  const today = ethiopiaToday(now);
  const age = wholeYears([year, month, day], today);
  const inFuture = year > today[0]
    || (year === today[0] && (month > today[1] || (month === today[1] && day > today[2])));
  if (inFuture || age > MAX_AGE) return { ok: false, reason: 'invalid' };
  if (age < MIN_AGE) return { ok: false, reason: 'under_age' };
  return { ok: true, birthYear: year };
}

/** The Terms checkbox: the client sends the version it showed, which must be the current one. */
export function checkTermsAcceptance(value: unknown): TermsCheck {
  if (value === undefined || value === null || value === '' || value === false) return { ok: false, reason: 'missing' };
  if (value !== TERMS_VERSION) return { ok: false, reason: 'outdated' };
  return { ok: true };
}

/** Plain, non-judgemental wording shown when the person is under the minimum age. */
export const UNDER_AGE_MESSAGE = `Sorry, you need to be ${MIN_AGE} or older to use Nodbusiness.`;

/** Messages for the other outcomes, in the API's own words. */
export const AGE_MESSAGES = {
  missing: 'Enter your date of birth.',
  invalid: 'Enter a real date of birth.',
  termsMissing: 'Agree to the Terms of Service and Privacy Policy to continue.',
  termsOutdated: 'The Terms of Service have changed. Reload the page, read them and agree again.',
} as const;

/**
 * Optional hold after a refused date of birth: for this many seconds the same
 * email or Google account gets the same answer, so an instant retry with
 * another date does not work. Off by default (owner, 9 Dec 2026: "No 24-hour
 * block": a mistyped year can be corrected at once). Set
 * `AGE_REFUSAL_HOLD_SECONDS` (e.g. 86400) to turn it on. Friction, not proof.
 */
export function ageRefusalHoldSeconds(): number {
  const raw = Number(process.env.AGE_REFUSAL_HOLD_SECONDS ?? 0);
  return Number.isFinite(raw) && raw > 0 ? Math.min(Math.floor(raw), 30 * 24 * 60 * 60) : 0;
}
