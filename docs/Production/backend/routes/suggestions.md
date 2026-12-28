# backend/routes/suggestions.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

People-you-may-know: suggestionScore-ranked candidate list excluding existing follows/blocked.

## 3. What does it do?


### Endpoints (2)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/suggestions/people` | auth | 10 |
| `POST` | `/api/suggestions/dismiss/:targetUserId` | auth | 75 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

**Who is suggested (27 Dec 2026, QA pass 3, T-7):** `SUGGESTABLE_SQL`: verified, active accounts with a name, no block either way, and "appear in search" on. The email is never used as a name.
