# backend/lib/webVitals

> Last reviewed: 2026-12-21

## 1. What is this?

**Backend library.** Checks, logs and summarises Core Web Vitals sent by visitors' browsers (audit NB-334).

## 2. Why does it exist?

The app had no measurement of real page speed (no `useReportWebVitals`, no Speed Insights). Paid analytics are not
used (free first), so the backend keeps what it receives.

## 3. What does it do?

- `parseVitals(body)` keeps up to 10 valid metrics: name LCP, INP, CLS, FCP or TTFB; a finite value within limits;
  rating good, needs-improvement or poor; a path route. Everything else is dropped.
- `routePattern(path)` drops the query and turns ids into `:id`, so no personal data is kept.
- `recordVitals()` logs one line per metric (`event: "web_vital"`) and keeps the last 200 values per metric and route
  (at most 100 routes per metric) in memory.
- `vitalsSummary()` gives p75 and sample count per metric and route, shown in `GET /api/metrics` (admin).

## 4. What does it touch?

Logs and process memory only; no database. Used by `routes/vitals.ts` and `index.ts`. Tests:
`backend/__tests__/webVitals.test.ts`.
