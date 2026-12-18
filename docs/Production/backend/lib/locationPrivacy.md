# backend/lib/locationPrivacy

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Shared backend library.** Newly added module — narrative pending curation.

Size: roughly 83 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~83

## 4. What does it touch?

**Source:** `backend/lib/locationPrivacy.ts`

## privacyDistanceSql (2026-12-18)

`privacyDistanceSql(alias, lat, lon, snappedLat, snappedLon)` is the SQL form of `privacyDistanceKm` for a business row: exact for a public street address, otherwise between grid cells, NULL without a pin. `utils/crud.ts` `listNearestRecords` orders and filters the Business feed with it, so the database and the route sort the same way (audit NB-014).
