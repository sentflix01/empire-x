# backend/routes/businessReviews

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 175 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~175
- API references:
  - `/api/businesses/:businessId/reviews.`

## 4. What does it touch?

**Source:** `backend/routes/businessReviews.ts`

## Rules added by QA pass 2 (24 Dec 2026)

A review a moderator hid cannot be deleted, edited or replaced by its writer (409 `REVIEW_HIDDEN`); a review under an
active evidence hold cannot be deleted by anyone (423 `EVIDENCE_HOLD`). See `note/2026-12-24-qa-pass/README.md`, pass 2.
