# backend/routes/businessReviews

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 175 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

**Moderation audit (NB-056, 2026-12-21).** `PUT /:reviewId/status` writes `business_review.hide` or `business_review.show` to `audit_logs` with the business, the reviewer and the old and new status.

Extracted facts (auto):
- Lines: ~175
- API references:
  - `/api/businesses/:businessId/reviews.`

## 4. What does it touch?

**Source:** `backend/routes/businessReviews.ts`
