# backend/routes/search.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Global search: keyword queries across products/posts/users/businesses using FTS vectors where available plus ILIKE fallback; geo distance search variant using Haversine SQL.

## 3. What does it do?


### Endpoints (1)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/search/` | optional | 51 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

**Posts (27 Dec 2026, QA pass 3, T-3):** found posts follow the feed's rules (`feedFilterSql` with the viewer bound after the date values) and show announcements only of live sites (`announcementLiveSql`).

**Businesses in Amharic (31 Dec 2026):** `lib/amharicBusinessSearch.ts` turns an Amharic search into the English type and category names it means; they are bound as arrays (`$3`, `$4`). Other searches run the same query as before.
