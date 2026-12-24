# frontend-next/lib/webVitals

> Last reviewed: 2026-12-21

## 1. What is this?

**Frontend library.** Samples and sends Core Web Vitals to the backend (audit NB-334).

## 2. Why does it exist?

So real visitors' LCP, INP and CLS can be read without a paid analytics service.

## 3. What does it do?

`createVitalsReporter({ sampleRate })` decides once per page load whether to report
(`NEXT_PUBLIC_WEB_VITALS_SAMPLE_RATE`, default 0.1 in production, 0 elsewhere), queues metrics with the path (no query
string) and sends them together with `navigator.sendBeacon` (falling back to a keepalive `fetch`) to `/api/vitals`.
Errors are swallowed: measuring never affects the page.

## 4. What does it touch?

The network only. Used by `components/WebVitals.tsx`. Tests: `frontend-next/test/perf/webVitals.test.ts`.
