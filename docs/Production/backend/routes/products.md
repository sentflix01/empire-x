# backend/routes/products.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Marketplace catalog: product listing/detail/create/edit/archive by sellers, image sets, category filtering and safe sorting, view counting, stock handling, variant-aware payloads.

## 3. What does it do?

**Admin audit (NB-056, 2026-12-21).** Attaching a product to a business or website the caller does not own (admins only) writes an `admin.override` entry.


### Endpoints (10)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/products/` | optional | 78 |
| `GET` | `/api/products/mine` | auth | 185 |
| `GET` | `/api/products/lookup/:code` | auth | 205 |
| `POST` | `/api/products/import-image` | auth | 219 |
| `POST` | `/api/products/scan-batch` | auth | 257 |
| `GET` | `/api/products/:id` | optional | 325 |
| `POST` | `/api/products/` | auth | 353 |
| `PUT` | `/api/products/:id` | auth | 408 |
| `DELETE` | `/api/products/:id` | auth | 491 |
| `POST` | `/api/products/bulk-import` | auth | 503 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
