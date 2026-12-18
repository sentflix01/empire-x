# backend/routes/feed

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 174 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Nearest first (`sort=nearest`) chooses its candidate sites and business profiles in SQL with
`listNearestRecords` (utils/crud.ts), ordered by the same privacy distance the route sorts by
(`privacyDistanceSql`, lib/locationPrivacy.ts) and limited by `radius_km`, so a near business is
never missed because 300 newer ones exist (audit NB-014). Newest first takes the newest 300 of each kind.

Extracted facts (auto):
- Lines: ~174
- API references:
  - `/api/feed/businesses`
  - `/api/showrooms`
  - `/api/businesses`

## 4. What does it touch?

**Source:** `backend/routes/feed.ts`
