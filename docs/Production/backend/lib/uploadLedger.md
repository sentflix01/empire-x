# backend/lib/uploadLedger

## 1. What is this?

**Shared backend library.** Records who uploaded each public file, in the `uploaded_files` table (`migrate120.js`,
audit NB-576 and NB-532, 2026-12-19).

## 2. Why does it exist?

Public uploads had random names and no owner. Account deletion could not tell a person's own photo from one they
only linked to, and stories accepted any URL.

## 3. What does it do?

- `uploadKey(url)`: the URL without query string or fragment (local demo uploads carry a changing signed token).
- `recordUpload(ownerId, url, mime, size)`: called by `routes/upload.ts` for each stored file. The first owner is
  kept.
- `uploadRecords(urls)`, `ownUpload(ownerId, url)`: look-ups for `lib/storedFiles.ts` and `routes/stories.ts`.
- `forgetUploads(urls)`: removes the rows of deleted files.

`migrate120` also attributes files uploaded before it existed. A URL that exactly one account uses in its profile
photos, posts, stories, chat files or verification documents becomes that account's. A URL used by two or more
accounts is left out and kept at deletion (DECISIONS 2026-12-19, Accepted).

## 4. What does it touch?

**Source:** `backend/lib/uploadLedger.ts`. **Table:** `uploaded_files` (`url` primary key, `owner_id`,
`mime_type`, `size_bytes`, `source` upload|backfill, `created_at`). **Tests:**
`backend/test/db/auditMediumBatch3.db.test.js`.
