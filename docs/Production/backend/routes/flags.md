# backend/routes/flags.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Public feature-flag exposure: returns effective flags for the calling user so the frontend can gate UI without secrets.

## 3. What does it do?


### Endpoints (4)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/flags/page-guided-tours` | optional | 10 |
| `GET` | `/api/flags/` | auth | 16 |
| `GET` | `/api/flags/:name` | auth | 30 |
| `PUT` | `/api/flags/:name` | admin | 37 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

**Since 2026-12-20 (audit NB-310):** `PUT /api/flags/:name` stores a lasting override (404 for an unknown flag, 400 for a rollout outside 0–100) and `DELETE /api/flags/:name` clears it; both are audit-logged (`feature_flag.set`, `feature_flag.cleared`).
