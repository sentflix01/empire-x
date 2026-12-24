# frontend-next/components/product/ReviewsSection

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 264 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~264
- API references:
  - `/api/client`
  - `/api/reviews/product/${productId}`
  - `/api/reviews`
  - `/api/reviews/${myReview.id}`

### Paging (audit NB-478, 2026-12-20)

Reviews load 20 at a time (`?paged=1`, then `cursor`), with a "Show more reviews" button while `next_cursor` is set. The signed-in person's own review is read from `/api/reviews/product/:id/mine`, so it is found even when it is not on the first page. The older plain-array answer still works. Test: `frontend-next/test/batch12/reviewsPaging.test.tsx`.

## 4. What does it touch?

**Source:** `frontend-next/components/product/ReviewsSection.tsx`
