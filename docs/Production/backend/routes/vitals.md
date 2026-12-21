# backend/routes/vitals

> Last reviewed: 2026-12-21

## 1. What is this?

**Backend route.** `POST /api/vitals` receives Core Web Vitals beacons from the web app (audit NB-334).

## 2. Why does it exist?

To measure real page speed for free; see `lib/webVitals.md` and MONITORING.md.

## 3. What does it do?

Takes `{ metrics: [...] }`, keeps the valid metrics with `lib/webVitals.ts` and always answers `204`, so browsers
never retry. No sign-in (guest pages count). `index.ts` allows only the app's own origins and limits each address to
60 requests per 15 minutes.

## 4. What does it touch?

Logs and memory only. Tests: `backend/__tests__/webVitals.test.ts`.
