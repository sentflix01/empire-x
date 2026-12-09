# backend/routes/flags.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Public feature-flag exposure: returns effective flags for the calling user so the frontend can gate UI without secrets.

## 3. What does it do?


### Endpoints (8)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/flags/page-guided-tours` | optional | 10 |
| `GET` | `/api/flags/stories` | optional | 17 |
| `GET` | `/api/flags/business-type-picker` | optional | 24 |
| `GET` | `/api/flags/navigation-v2` | optional | 31 |
| `GET` | `/api/flags/language-picker` | optional | 38 |
| `GET` | `/api/flags/` | auth | 44 |
| `GET` | `/api/flags/:name` | auth | 58 |
| `PUT` | `/api/flags/:name` | admin | 65 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
