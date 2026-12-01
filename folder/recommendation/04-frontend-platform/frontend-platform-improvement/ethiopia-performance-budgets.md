# Set performance budgets for Ethiopian mobile networks

| Field | Value |
|---|---|
| ID | REC-04-IMPROVEMENT-3 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [04 Frontend platform](../../../real/04-frontend-platform/README.md) |
| Evidence | [International audit (LCP 3.2–4.0 s)](../../../../note/2026-11-05-international-audit/REPORT.md); [Research note 05 low-bandwidth](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md) |
| Status | Proposed |

## Summary

The audit measured mobile LCP of 3.2–4.0 s against a 2.5 s target, with a ~1 MB intro video on every page. Ethiopian fixed broadband is about 9 Mbps and Safaricom 4G covers 59% of the population.

## Why it matters

Slow first loads cost sign-ups during the launch spike, when acquisition spend is highest.

## Recommended action

1. Proposed budgets: ≤170 KB compressed critical JS, ≤1 MB first-load weight, LCP image ≤100 KB AVIF.
2. Subset and self-host Latin + Ethiopic fonts.
3. Enforce the budgets in CI (Lighthouse CI or bundle-size checks) and on throttled low-end Android devices.
