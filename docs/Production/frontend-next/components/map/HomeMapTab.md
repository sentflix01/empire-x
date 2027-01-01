# frontend-next/components/map/HomeMapTab.tsx

Last reviewed: 2027-01-01

The map under **Nearby** on Home (`views/Home.tsx`), loaded in the browser only through `components/map/DynamicMap.tsx`.

- **Search:** the same as the full-screen map (`lib/nearbyOffers.ts`, `GET /api/maps/nearby/offers`): products, services,
  rooms, vehicles, classes, tours and business names. One marker per business with its lowest price, and the same
  businesses in a list below, nearest first (`BusinessMarker`, `MapResultCard`). Businesses without a map location are
  listed at the end.
- A search brings the map into view. Typing changes nothing until the next search. A new distance or place searches again.
- **Marker and card are one choice:** choosing either marks both and opens the card with Order or Book, Open business and,
  for a public address, Directions.
- **Kinds of business** (shop, restaurant and so on) are one-tap searches, shown before a search.
- **Nothing found:** a button looks further (25, 50, then 100 km) and moves the distance with it.
- **People:** a search that starts with `@` or a word such as "people" lists people (`GET /api/search`) with a rounded
  distance and no pins.
- Without a location from the browser the search runs from central Addis Ababa.
- The full-screen button opens `FullScreenMap` with the current search and distance.

**Tests:** `test/map/homeMapSearch.test.tsx`.
