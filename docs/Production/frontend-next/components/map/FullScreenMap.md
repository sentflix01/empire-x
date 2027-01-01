# frontend-next/components/map/FullScreenMap.tsx

Last reviewed: 2027-01-01

The map over the whole screen, opened with `FullScreenButton` on Nearby (`views/NearbyMap.tsx`) and the Home map
(`HomeMapTab.tsx`). The page hands over the Leaflet parts and pin icon it has already loaded.

- **Before a search:** every business nearby, one marker each, and friends (`/api/location-sharing/friends`, at any
  distance), with the buttons **All**, **Businesses** and **Friends**. Guests see businesses only.
- **A search** (product, service, room, vehicle, class, tour or business name) leaves only the businesses that offer it
  (`GET /api/maps/nearby/offers`), with the price on the marker and the same businesses in a list, nearest first. Friends
  are never in the results. Matching businesses without a map place are listed at the end.
- **Marker and card are one choice:** choosing either marks both and moves the map there. The card then offers Order or
  Book, Open business and, only for a public address, Directions. The chosen marker is drawn outside the group so it is
  never hidden inside a number.
- **Nothing found:** a button looks further (25, 50, then 100 km). The next search starts at the page's distance again.
- A search already made on the Home map, which searches the same way, is kept when the map opens full screen.
- A friend's pin has a circle of about 1 km, because the place is an area. Pins on one spot spread apart when tapped.
- The bar at the bottom says who can see you now and links to `/privacy#location`.
- Focus stays inside and returns to the icon. Esc closes an open profile first, then the search, then the map.
- A CSS layer, not the browser's full-screen mode, which Safari on iPhone does not have.

**Tests:** `test/map/fullScreenMap.test.tsx`.
