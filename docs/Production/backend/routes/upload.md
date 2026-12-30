# backend/routes/upload.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

File intake: authenticated multipart upload through middleware/upload. Real uploads return public provider URLs; Demo uploads use the verified private Supabase bucket and return temporary signed URLs. Demo R2 uploads fail closed. Size, MIME, and image/PDF magic bytes are enforced.

## 3. What does it do?


### Endpoints (2)

| Method | Path | Auth | Line |
|---|---|---|---|
| `POST` | `/api/upload/` | auth | 74 |
| `POST` | `/api/upload/multiple` | auth | 121 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

## Rules added by QA pass 3 (28 Dec 2026)

- A request may carry 10 files, 4 text fields and 1 KB per field; more answers 400 with multer's code (T-18). The verification and chat photo forms use the same field limits.
