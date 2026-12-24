# backend/routes/reviews.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Product reviews and star ratings: create/update with purchase-bias checks, per-product rating aggregates consumed by marketplace cards.

Audit batch 12 (2026-12-20):
- NB-477: the purchase check accepts any line of a paid cart order (`order_items`), not only the order's first product.
- NB-478: `GET /product/:productId` returns 20 reviews at a time with a keyset cursor (`created_at DESC, id DESC`, base64url `iso|uuid`); `?paged=1` gives `{ reviews, next_cursor }`; without it the first page is a plain array. `GET /product/:productId/mine` returns the caller's own review.

## 3. What does it do?


### Endpoints (4)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/reviews/` | optional | 17 |
| `GET` | `/api/reviews/product/:productId` | optional | 43 |
| `POST` | `/api/reviews/` | auth | 60 |
| `DELETE` | `/api/reviews/:id` | auth | 104 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
