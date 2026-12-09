# backend/routes/businessReviews

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 175 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?


### Endpoints (5)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/reviews/` | optional | 63 |
| `GET` | `/api/businesses/:businessId/reviews/mine` | auth | 88 |
| `POST` | `/api/businesses/:businessId/reviews/` | auth | 104 |
| `DELETE` | `/api/businesses/:businessId/reviews/:reviewId` | auth | 147 |
| `PUT` | `/api/businesses/:businessId/reviews/:reviewId/status` | admin | 161 |

## 4. What does it touch?

**Source:** `backend/routes/businessReviews.ts`
