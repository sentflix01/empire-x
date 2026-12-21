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

Each record carries only what a feed card draws (audit NB-511, 21 Dec 2026): the column lists
`FEED_BUSINESS_COLUMNS` and `FEED_SHOWROOM_COLUMNS` (lib/feedSections.ts, passed to `listRecords` /
`listNearestRecords` as `columns`), and sections trimmed by `feedCardSections` to the hero, contact,
social, map and feed_ticker sections plus the Spotlight candidates. A site with 200,000 characters of
sections used to send all of it for every card; view counts and removal details are no longer sent.
The site page still loads the full site from `/api/showrooms/:id`.

Extracted facts (auto):
- Lines: ~174
- API references:
  - `/api/feed/businesses`
  - `/api/showrooms`
  - `/api/businesses`

## 4. What does it touch?

**Source:** `backend/routes/feed.ts`
