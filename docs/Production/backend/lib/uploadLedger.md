# backend/lib/uploadLedger

## 1. What is this?

**Shared backend library.** Records who uploaded each public file, in the `uploaded_files` table (`migrate120.js`,
audit NB-576 and NB-532; on `main` since the 2026-12-23 plan).

## 2. Why does it exist?

Public uploads had random names and no owner. Account deletion could not tell a person's own photo from one they
only linked to, and stories accepted any URL.

## 3. What does it do?

- `uploadKey(url)`: the URL without query string or fragment (local demo uploads carry a changing signed token).
- `recordUpload(ownerId, url, mime, size)`: writes one row; the first owner is kept.
- `recordUploadOrDiscard(…)`: the same for a file just stored. If the record fails, it removes the file and the upload
  fails. Used by `routes/upload.ts` and `lib/productLookup.ts` (imported product photos).
- `handOverUpload(url, newOwnerId)`: the uploader's account is deleted but someone else still uses the file.
- `uploadRecords(urls)`, `ownUpload(ownerId, url)`: look-ups for `lib/storedFiles.ts` and `routes/stories.ts`.
- `forgetUploads(urls)`: removes the rows of deleted files.

`migrate120` also attributes files uploaded before it existed. A URL that exactly one account uses in its profile
photos, posts, stories, chat files or verification documents becomes that account's. A URL used by two or more
accounts is left out and kept at deletion (accepted 19 Dec 2026).
`migrate131` does the same for websites, businesses, products, rooms, tours, events and courses, and withdraws an
attribution when another account uses the file.

## 4. What does it touch?

**Source:** `backend/lib/uploadLedger.ts`. **Table:** `uploaded_files` (`url` primary key, `owner_id`,
`mime_type`, `size_bytes`, `source` upload|backfill, `created_at`). **Tests:**
`backend/test/db/uploadOwnership.db.test.js`, `backend/test/db/auditMediumBatch3.db.test.js`.
