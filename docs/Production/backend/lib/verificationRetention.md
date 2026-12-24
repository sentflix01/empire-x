# backend/lib/verificationRetention

## 1. What is this?

**Shared backend library.** Deletes identity-verification images (selfie and ID document) when their retention
ends. Added for audit NB-472 (DECISIONS 2026-12-18, "Identity documents are deleted 30 days after the review
decision", Accepted by the owner: "Fix and use 30 days").

## 2. Why does it exist?

Facial images are sensitive (biometric) data under Ethiopia's Proclamation 1321/2024, which requires storage
limitation. Before this module, images were kept until the account was deleted, uploads that were never submitted
were never deleted, and account deletion removed only the two files the request row pointed at.

## 3. What does it do?

- `runVerificationCleanup(db = pool)`: the daily `verification-cleanup` job (`routes/internalJobs.ts`).
  1. Reviewed requests (`approved` or `rejected`) older than `VERIFICATION_DOC_RETENTION_DAYS` (default 30) after
     `resolved_at`, with no active evidence hold on the user: one statement clears `selfie_url` and
     `id_document_url` and sets `documents_deleted_at` (re-checking the status), then the files are deleted. Up to
     500 requests per run.
  2. Unsubmitted uploads: lists `verification/<user>/` folders in private storage (`listPrivateFiles`) and deletes
     files older than 24 hours that no request points at, skipping users under an evidence hold. Up to 2,000 files
     per run. A file whose earlier deletion failed is unreferenced, so it is retried here.
  3. Writes one `verification.documents_purge` audit row with counts (never file references) when it did anything.
  Without private storage configured it does step 1 only and logs a warning.
- `deleteVerificationFolder(userId)`: called by account deletion (`routes/auth.ts`, `routes/admin.ts`) after the
  commit; deletes every file in the person's verification folder. Never throws.
- `withdrawVerification(userId)`: `POST /api/verification/withdraw`. Closes a pending request as `withdrawn`, or
  keeps a reviewed request's result; deletes the images and the whole folder at once unless an evidence hold covers
  the user (then `consent_withdrawn_at` makes the daily job delete them as soon as the hold is released). Writes a
  `verification.withdraw` audit row.
- `verificationRetentionDays()`: reads `VERIFICATION_DOC_RETENTION_DAYS` (whole days, at least 1; else 30).

## 4. What does it touch?

**Source:** `backend/lib/verificationRetention.ts`
**Tables:** `verification_requests` (columns from `db/migrate13.js`, `migrate35.js`, `migrate117.js`),
`evidence_holds`, `audit_logs`.
**Storage:** private bucket (`lib/privateFiles.ts`), folder `verification/`.
**Tests:** `backend/test/db/verificationRetention.db.test.js`, `backend/test/privateFilesList.test.js`.
