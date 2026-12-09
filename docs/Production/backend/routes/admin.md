# backend/routes/admin.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Platform administration: dashboard stats aggregation, user ban/unban + role changes (evicts auth cache), verification review approvals, revenue stats, content takedown tools. requireAdmin everywhere.

## 3. What does it do?


### Endpoints (22)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/admin/stats` | admin | 27 |
| `GET` | `/api/admin/users` | admin | 55 |
| `PUT` | `/api/admin/users/:id/role` | admin | 88 |
| `DELETE` | `/api/admin/users/:id` | admin | 109 |
| `POST` | `/api/admin/users/:id/ban` | admin | 137 |
| `POST` | `/api/admin/users/:id/unban` | admin | 163 |
| `GET` | `/api/admin/verifications` | admin | 176 |
| `POST` | `/api/admin/verifications/:userId` | admin | 191 |
| `DELETE` | `/api/admin/verifications/:userId` | admin | 210 |
| `GET` | `/api/admin/business-deletions` | admin | 225 |
| `POST` | `/api/admin/business-deletions/:id/approve` | admin | 257 |
| `POST` | `/api/admin/business-deletions/:id/reject` | admin | 265 |
| `GET` | `/api/admin/posts` | admin | 276 |
| `DELETE` | `/api/admin/posts/:id` | admin | 290 |
| `GET` | `/api/admin/products` | admin | 303 |
| `DELETE` | `/api/admin/products/:id` | admin | 317 |
| `GET` | `/api/admin/orders` | admin | 323 |
| `GET` | `/api/admin/reports` | admin | 338 |
| `PUT` | `/api/admin/reports/:id` | admin | 347 |
| `PUT` | `/api/admin/users/:id/verify` | admin | 355 |
| `GET` | `/api/admin/stats/revenue` | admin | 363 |
| `GET` | `/api/admin/audit-logs` | admin | 383 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
