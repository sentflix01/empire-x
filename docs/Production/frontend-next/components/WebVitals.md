# frontend-next/components/WebVitals

> Last reviewed: 2026-12-21

## 1. What is this?

**Client component** in the root layout. Renders nothing; reports Core Web Vitals (audit NB-334).

## 2. Why does it exist?

`useReportWebVitals` (from `next/web-vitals`) must run in a client component; keeping it in its own file keeps the
client boundary small, as the Next.js docs advise.

## 3. What does it do?

Passes each metric to `lib/webVitals.ts` with a stable callback (so none is reported twice) and sends the queue when
the page is hidden or unloaded.

## 4. What does it touch?

Nothing but the reporter. Tests: `frontend-next/test/perf/webVitals.test.ts`.
