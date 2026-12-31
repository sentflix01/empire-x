# frontend-next/components/map/FullScreenMap.tsx

Last reviewed: 2026-12-31

The map over the whole screen, opened with `FullScreenButton` on Nearby (`views/NearbyMap.tsx`) and the Home map
(`HomeMapTab.tsx`). The page hands over the Leaflet parts and pin icon it has already loaded.

- **All**, **Businesses** (with products) and **Friends**. Friends come from `/api/location-sharing/friends` at any distance.
  Guests see businesses only.
- A friend's pin has a circle of about 1 km, because the place is an area. Pins on one spot spread apart when tapped.
- The bar at the bottom says who can see you now and links to `/privacy#location`.
- Focus stays inside and returns to the icon. Esc closes an open profile first, then the map.
- A CSS layer, not the browser's full-screen mode, which Safari on iPhone does not have.

**Tests:** `test/map/fullScreenMap.test.tsx`.
