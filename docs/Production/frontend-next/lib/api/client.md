# frontend-next/lib/api/client

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**API client module.** Newly added module — narrative pending curation.

Size: roughly 263 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~263
- API references:
  - `/api/auth/refresh`
  - `/api/auth/`
  - `/api/auth/me`
  - `/api/auth/login`
  - `/api/auth/logout`

## 4. What does it touch?

**Source:** `frontend-next/lib/api/client.ts`

## Since 2026-12-21 (audit NB-352)

`isProxyFailure(status, data)`: a `500` with an empty or non-JSON body is the Vercel proxy failing to reach a sleeping
backend (`fetch failed`, socket closed), not an API error. It counts as "service busy", so a GET is retried once after
1.5–3 s. `app/sitemap.ts` gives up on the backend after 5 s (`AbortSignal.timeout`).
