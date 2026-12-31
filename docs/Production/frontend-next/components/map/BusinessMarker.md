# frontend-next/components/map/BusinessMarker.tsx

Last reviewed: 2026-12-31

One business on the full-screen map: a small picture of its type (`businessPicture` in `lib/nearbyOffers.ts`), its name and,
after a search, its price. The chosen one is blue. Texts come from the database and are escaped. The icon object stays the
same until something changes, for the reason in `ProfilePin.md`.

**Tests:** `test/map/fullScreenMap.test.tsx`.
