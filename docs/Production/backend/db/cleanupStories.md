# backend/db/cleanupStories

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**Database layer module.** Newly added module — narrative pending curation.

Size: roughly 40 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

The hourly timer runs the cleanup through `runExclusive('stories-cleanup', …)` (lib/jobLease.ts), so only one instance runs it at a time (audit NB-081).

Every hour it deletes stories whose `expires_at` has passed (about 24 hours after posting) and, since audit NB-305 (Dec 2026), their photo or video too, through `deleteStoredFiles` with the story's author as owner (the upload ledger must say the author uploaded it). Before, only the row was deleted and the file stayed in public storage. Stories cannot be reported or held yet; the evidence-hold check keeps a story once they can be.

Extracted facts (auto):
- Lines: ~40

## 4. What does it touch?

**Source:** `backend/db/cleanupStories.ts` (the stale `cleanupStories.js` twin was deleted, audit NB-053)
