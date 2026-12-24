# backend/routes/businesses.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Business entity pages: create/manage business profiles linked to owners, business detail with product/showroom aggregation, employee/role basics.

## 3. What does it do?

**Admin audit (NB-056, 2026-12-21).** `loadOwnedBusiness` and `loadManagedBusiness` write an `admin.override` entry when an admin acts on someone else's business, alongside the change's own entry.

**Payment accounts (audit NB-575, 2026-12-20).** `POST`, `PUT` and `DELETE /api/businesses/:id/payment-accounts…` need a live step-up token (`X-Step-Up-Token`, `lib/stepUp.ts`), else `403 STEP_UP_REQUIRED`. At most 20 changes an hour per person. Each change writes an audit entry with the number masked and emails the business owner the change with only the last four digits.


### Endpoints (10)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/businesses/` | optional | 38 |
| `GET` | `/api/businesses/:id` | optional | 61 |
| `POST` | `/api/businesses/` | auth | 73 |
| `PUT` | `/api/businesses/:id` | auth | 94 |
| `DELETE` | `/api/businesses/:id` | auth | 107 |
| `GET` | `/api/businesses/:id/payment-accounts` | auth | 164 |
| `POST` | `/api/businesses/:id/payment-accounts` | auth | 172 |
| `PUT` | `/api/businesses/:id/payment-accounts/:accountId` | auth | 189 |
| `DELETE` | `/api/businesses/:id/payment-accounts/:accountId` | auth | 207 |
| `GET` | `/api/businesses/:id/checkout-info` | optional | 220 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
