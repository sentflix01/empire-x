# Install @sentry/nextjs so frontend errors are actually captured (TD-011)

| Field | Value |
|---|---|
| ID | REC-15-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [15 Observability and SRE](../../../real/15-observability-sre/README.md) |
| Evidence | [frontend-next/lib/sentry.ts](../../../../frontend-next/lib/sentry.ts); [frontend-next/package.json](../../../../frontend-next/package.json); [TECHNICAL_DEBT.md (TD-011)](../../../../docs/operations/TECHNICAL_DEBT.md) |
| Status | Proposed |

## Summary

`lib/sentry.ts` dynamically imports `@sentry/nextjs` only when a DSN is set, but the package is not a dependency, so it silently does nothing.

## Why it matters

The team would be blind to client-side crashes during the launch spike.

## Recommended action

1. Add the package, wire client, server and edge configs, and upload source maps in CI.
2. Add a test that fails if the import cannot resolve.
3. Sample replays (about 1%) to control cost.
