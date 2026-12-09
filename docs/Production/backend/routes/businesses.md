# backend/routes/businesses.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Business entity pages: create/manage business profiles linked to owners, business detail with product/showroom aggregation, employee/role basics.

## 3. What does it do?


### Endpoints (14)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/businesses/` | optional | 60 |
| `GET` | `/api/businesses/:id` | optional | 83 |
| `POST` | `/api/businesses/` | auth | 95 |
| `PUT` | `/api/businesses/:id` | auth | 131 |
| `DELETE` | `/api/businesses/:id` | auth | 155 |
| `GET` | `/api/businesses/:id/deletion` | auth | 207 |
| `POST` | `/api/businesses/:id/deletion-requests` | auth | 229 |
| `POST` | `/api/businesses/:id/deletion-requests/cancel` | auth | 269 |
| `GET` | `/api/businesses/:id/closing-notice` | public | 284 |
| `GET` | `/api/businesses/:id/payment-accounts` | auth | 340 |
| `POST` | `/api/businesses/:id/payment-accounts` | auth | 348 |
| `PUT` | `/api/businesses/:id/payment-accounts/:accountId` | auth | 365 |
| `DELETE` | `/api/businesses/:id/payment-accounts/:accountId` | auth | 383 |
| `GET` | `/api/businesses/:id/checkout-info` | optional | 396 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
