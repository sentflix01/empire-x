# Do not use the public OpenStreetMap tile servers in production

| Field | Value |
|---|---|
| ID | REC-10-FORBIDDEN-1 |
| Type | forbidden |
| Priority | P0 — before launch |
| Relates to | [10 Storage, media and CDN](../../../real/10-storage-media-cdn/README.md) |
| Evidence | [frontend-next/components/map/HomeMapTab.tsx](../../../../frontend-next/components/map/HomeMapTab.tsx); [frontend-next/views/NearbyMap.tsx](../../../../frontend-next/views/NearbyMap.tsx); [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/); [Research note 00 Other picks](../../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md) |
| Status | Proposed |

## Summary

Maps load `{s}.tile.openstreetmap.org` tiles directly. The canonical decisions forbid these servers for production load under their usage policy.

## Why it matters

A million-user launch would be blocked or rate-limited by the volunteer-run servers, breaking maps, and violates their policy.

## Recommended action

1. Switch to MapTiler or self-hosted OSM vector tiles (e.g. Protomaps on R2) with correct attribution.
2. Use Google only for geocoding/Places where coverage matters, given per-SKU costs.
3. Support pin-drop plus a landmark field, since Ethiopian addresses are landmark-based.
