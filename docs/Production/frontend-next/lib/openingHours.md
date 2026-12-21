# frontend-next/lib/openingHours

<!-- AUTO-STUB  2026-10-17 — curate narrative below -->

## 1. What is this?

**Shared frontend library.** Opening hours as owners set them in Studio: one
entry per weekday (open or closed, from/to time; "to" before "from" means the
business closes after midnight), plus the helpers the public site uses.

## 2. Why does it exist?

The Opening hours section of a business website shows the week, today's row
and an "Open now" / "Closed now" badge. Studio also uses it to stop a publish
while an Opening hours section has no days and times (`unsetHoursSection`).

## 3. What does it do?

- `readOpeningHours(raw)`, `DEFAULT_WEEK`, `formatTime("08:00")` → "8:00 AM".
- `businessClock(now, timeZone)`: weekday (Monday = 0) and minutes since
  midnight in a time zone, via `Intl.DateTimeFormat`.
- `isOpenNow(week, now, timeZone)` and `todayIndex(now, timeZone)` use the
  **business's clock**, `BUSINESS_TIME_ZONE = 'Africa/Addis_Ababa'` (UTC+3, no
  daylight saving), not the visitor's: a visitor abroad sees what the business
  is doing now. Sites have no time-zone setting yet; see
  `project-brain/DECISIONS.md`, 2026-12-21 "Opening hours in the business's
  time zone" (Accepted 21 Dec 2026).
- Tests: `test/showroom/sectionsLive.test.tsx`, `test/showroom/hoursOnPublish.test.tsx`.

## 4. What does it touch?

**Source:** `frontend-next/lib/openingHours.ts`
