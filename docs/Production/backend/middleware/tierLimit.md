# backend/middleware/tierLimit

<!-- AUTO-STUB  2026-08-29 — curate narrative below -->

## 1. What is this?

**HTTP middleware.** Newly added module — narrative pending curation.

Size: roughly 163 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

`checkTierLimit(feature, { requireChoiceWhenSeveral })` gates a route behind a minimum subscription tier and sets `req.businessId`.

- The caller may name one of their businesses with `business_id` in the body or query (audit NB-531). It must be a UUID (`400 VALIDATION_ERROR`) of a business they own (`404 BUSINESS_NOT_FOUND`); that business's tier is checked.
- Otherwise the oldest of their businesses is used (`ORDER BY created_at, id`; the lookup had no order before). With `requireChoiceWhenSeveral: true` (live location), an owner of several businesses must name one: `400 BUSINESS_ID_REQUIRED`.
- Tier results are cached in process (2 min) and in Redis; the owner-to-business lookup for 5 min. `invalidateSubCache(businessId)` clears the tier cache after a subscription change.

Extracted facts (auto):
- Lines: ~220

## 4. What does it touch?

**Source:** `backend/middleware/tierLimit.ts`
