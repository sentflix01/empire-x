# backend/lib/nearbyOffers.ts

Last reviewed: 2026-12-31

Who near the viewer has what they searched for, for the full-screen map (DECISIONS 2026-12-31, "Search the map").

- **`findNearbyOffers`** returns one row per business, nearest first, with its matching offers and lowest price.
- **`OFFERS_OF_B`** is the one list of what a business offers now: active products, services, rooms, vehicles and tours,
  and classes that have not started. A new kind of offer is added there. Each adds the word people use for it, so
  "hotel room" finds a room named "Deluxe double".
- **`searchPatterns`** turns the words into escaped Postgres patterns. They reach the database only as parameters.
- An offer matches when it holds one of the words itself, and every word is in it or in its business's name or type.
- Places and distances follow `lib/locationPrivacy.ts`; who is listed follows `lib/siteVisibility.ts` and
  `lib/liveBusinessSql.ts`.
- **Speed:** about 0.15 s with 3,000 businesses and 60,000 products nearby (local database, 31 Dec 2026).

**Tests:** `backend/test/db/nearbyOffers.db.test.js`.
