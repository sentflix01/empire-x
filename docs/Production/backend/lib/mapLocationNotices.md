# backend/lib/mapLocationNotices

Last reviewed: 2027-01-01

**What:** `sendMapLocationNotices` sends one message in the app to the owner of each business customers can see that has no
place on the map. The link opens the map in that business's details. Job `map-location-notices`, with the 15-minute jobs.

**Who gets it:** a live business (`lib/liveBusinessSql.ts`) made at least 24 hours ago. Left out: seed and demo accounts,
deleted owners, and businesses with an open deletion request.

**Rules:** once per business, recorded in `business_notices` in the same statement as the message, so both are saved or
neither and overlapping runs cannot send two. In the app only: it does not use `queueNotification`, which also sends phone
push. Flag `map_location_notices`.

**Table:** `backend/db/migrate149.js`. **Test:** `backend/test/db/mapLocationNotices.db.test.js`.
**Decision:** DECISIONS 2027-01-01, "One message to owners who are not on the map".
