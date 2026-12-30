# backend/routes/showrooms.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Showroom CRUD: draft/publish lifecycle, layout template selection, section content persistence, cover/branding assets, slug-based public access.

## 3. What does it do?


### Endpoints (12)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/showrooms/` | optional | 22 |
| `GET` | `/api/showrooms/slug/:slug` | optional | 50 |
| `POST` | `/api/showrooms/:id/recheck/:sectionKey` | auth | 72 |
| `GET` | `/api/showrooms/:id/doctor` | auth | 97 |
| `GET` | `/api/showrooms/sitemap-data` | public | 154 |
| `POST` | `/api/showrooms/:id/newsletter` | optional | 183 |
| `GET` | `/api/showrooms/:id/newsletter` | auth | 201 |
| `PATCH` | `/api/showrooms/:id/spotlight` | auth | 214 |
| `GET` | `/api/showrooms/:id` | optional | 247 |
| `POST` | `/api/showrooms/` | auth | 260 |
| `PUT` | `/api/showrooms/:id` | auth | 331 |
| `DELETE` | `/api/showrooms/:id` | auth | 402 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

## Rules added by QA pass 3 (28 Dec 2026)

- `POST /` answers 400 for a `business_id` that is not an id, 409 `slug_taken` when the address is taken at the same moment, and a plain "Failed to create website" for anything else. Database text is only logged (T-19).
