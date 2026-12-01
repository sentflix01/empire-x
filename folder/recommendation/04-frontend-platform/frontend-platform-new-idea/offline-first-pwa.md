# New idea: offline-first PWA for shutdowns and weak coverage

| Field | Value |
|---|---|
| ID | REC-04-NEW-IDEA-2 |
| Type | new-idea |
| Priority | P1 — within 90 days of launch |
| Relates to | [04 Frontend platform](../../../real/04-frontend-platform/README.md) |
| Evidence | [frontend-next/public/sw.js](../../../../frontend-next/public/sw.js); [Research note 05 shutdowns](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md); [Access Now: Ethiopia](https://www.accessnow.org/region/ethiopia/) |
| Status | Proposed |

## Summary

Access Now has documented at least 26 shutdowns in Ethiopia since 2016, some regional and long. The existing service worker caches only versioned static files and handles push.

## Why it matters

When a region goes dark, users should still see cached listings and queued drafts, and retries must be safe when connectivity returns.

## Recommended action

1. Cache the app shell and recently viewed listings; queue cart edits and message drafts.
2. Make queued writes idempotent with client-generated keys.
3. Show an honest offline banner instead of errors.
