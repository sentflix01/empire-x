# backend/lib/locationSharing.ts

Last reviewed: 2026-12-31

A person's own location, shown only to the friends they choose (DECISIONS 2026-12-31, "Personal location").

- **`sharedWithSql(viewer, alias)`** is the only rule for reading a place: shared with all friends or with this picked
  friend, both follow each other, no block, updated in the last 24 hours. Use it for every new reader.
- **`placesSharedWith`**: friends who share with the viewer. **`getSharing`**, **`setSharing`**: my own setting.
- **`savePosition`** rounds to about 1 km before saving, and does nothing while private.
- **`forgetPicks`** runs inside every unfollow and block (`lib/follows.ts`).
- **`purgeOldPositions`** runs in the daily job `waiting-list-cleanup`.

**Tests:** `backend/test/db/locationSharing.db.test.js`.
