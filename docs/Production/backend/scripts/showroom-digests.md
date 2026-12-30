# backend/scripts/showroom-digests

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**Operational script.** Newly added module — narrative pending curation.

Size: roughly 113 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Emails each owner of a published website a health report, at most once a week per website. It stops after 3 emails in a
row fail and returns `{ sent, skipped, failed }`. The scheduled job fails with `digests_not_sent` when digests were due
and none could be sent.

**Test:** `backend/test/db/showroomDigests.db.test.js`.

## 4. What does it touch?

**Source:** `backend/scripts/showroom-digests.js`
