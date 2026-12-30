# backend/routes/stories.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

24-hour ephemeral stories: create with media, ring list of active viewers, story views recording, expiry handled by cleanupStories scheduler.

**Personal and business stories (25 Dec 2026, DECISIONS 2026-12-25, "Stories on profile pictures; a demo button
for guests; Showrooms in the bottom bar"; `migrate142`):**
- `stories.business_id`: NULL is a personal story; set, the story belongs to that business.
- `GET /` and `GET /user/:userId` take `?kind=personal|business`. `personal`: no business, sign-in required
  (401 for guests). `business`: business stories with `business_name` and `business_logo_url`; guests may read
  them, except stories of private businesses. Without `kind`: both, sign-in required, as before. Stories of
  deleted accounts never show; blocks apply as before.
- `POST /` takes an optional `business_id`; only that business's owner may use it. Anyone else, a business that
  does not exist or an id that is not a UUID gets 404 (so the call does not reveal other businesses) and nothing
  is stored.
- Since 26 Dec 2026: a business without a live plan (`lib/liveBusinessSql.ts`, the rule that lists a business at
  all) is hidden from everyone else, and so are its stories; its owner still sees them. `POST /` for such a
  business answers 403 `BUSINESS_NOT_LIVE` and stores nothing.
- Tests: `backend/test/db/storiesBusiness.db.test.js`.

## 3. What does it do?


### Endpoints (8)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/stories/` | optional | 88 |
| `GET` | `/api/stories/user/:userId` | optional | 105 |
| `POST` | `/api/stories/` | auth | 121 |
| `POST` | `/api/stories/:id/view` | auth | 152 |
| `POST` | `/api/stories/:id/reactions` | auth | 161 |
| `GET` | `/api/stories/:id/comments` | auth | 175 |
| `POST` | `/api/stories/:id/comments` | auth | 183 |
| `DELETE` | `/api/stories/:id` | auth | 200 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

## Rules added by QA pass 3 (28 Dec 2026)

- `POST /:id/view` counts each person once (T-17). Counts from before this change are not corrected.
- `GET /:id/comments` leaves out blocked people and returns the newest 100, oldest first. `before` and `before_id` (the first reply you have) page back; a malformed cursor answers 400.
