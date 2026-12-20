# backend/routes/profiles.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

User profile system: fetch/upsert profile rows, follow/unfollow toggle inside a transaction keeping follower counters consistent, followers/following lists, social link fields, ticker text/status.

## 3. What does it do?


### Endpoints (11)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/profiles/me` | auth | 157 |
| `GET` | `/api/profiles/by-user/:userId` | optional | 165 |
| `GET` | `/api/profiles/me/follows` | auth | 179 |
| `GET` | `/api/profiles/follows` | auth | 186 |
| `GET` | `/api/profiles/:id` | optional | 193 |
| `GET` | `/api/profiles/` | optional | 212 |
| `POST` | `/api/profiles/` | auth | 264 |
| `PUT` | `/api/profiles/me/upsert` | auth | 281 |
| `PUT` | `/api/profiles/:id` | auth | 301 |
| `PATCH` | `/api/profiles/me/ticker` | auth | 319 |
| `POST` | `/api/profiles/follow/:targetUserId` | auth | 345 |

### Follow limit (audit NB-092, 2026-12-20)

`POST /follow/:targetUserId` (a toggle) has `perUserLimit('follows')`: 60 follows or unfollows an hour per account.

## 4. What does it touch?

**Notes:**
- Browsing (no `user_id` / `user_ids`) leaves out `searchable = false` and people blocked either way, after the cache too, and caps `limit` at 60 (audit NB-508).
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
