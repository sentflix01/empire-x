# backend/routes/posts.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

The social feed engine: smart ranked feed (recency + engagement + social boost, scored over a bounded window: the newest 500 visible posts of the last 7 days, then older posts by keyset, audit NB-013) and chronological lists with keyset cursor pagination, post create (text/image/poll) with hashtag sync, like/comment/save counters, poll voting, delete.

## 3. What does it do?


### Endpoints (19)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/posts/` | optional | 63 |
| `GET` | `/api/posts/:id` | optional | 148 |
| `POST` | `/api/posts/` | auth | 159 |
| `PUT` | `/api/posts/:id` | auth | 226 |
| `DELETE` | `/api/posts/:id` | auth | 260 |
| `GET` | `/api/posts/:id/like` | optional | 281 |
| `POST` | `/api/posts/:id/like` | auth | 289 |
| `PUT` | `/api/posts/:id/reaction` | auth | 336 |
| `DELETE` | `/api/posts/:id/reaction` | auth | 366 |
| `GET` | `/api/posts/:id/reactions` | auth | 376 |
| `POST` | `/api/posts/:id/hide` | auth | 396 |
| `DELETE` | `/api/posts/:id/hide` | auth | 403 |
| `PUT` | `/api/posts/:id/settings` | auth | 412 |
| `GET` | `/api/posts/:id/comments` | optional | 451 |
| `POST` | `/api/posts/:id/comments` | auth | 476 |
| `DELETE` | `/api/posts/:postId/comments/:commentId` | auth | 531 |
| `PUT` | `/api/posts/:postId/comments/:commentId` | auth | 546 |
| `PUT` | `/api/posts/:postId/comments/:commentId/reaction` | auth | 559 |
| `DELETE` | `/api/posts/:postId/comments/:commentId/reaction` | auth | 577 |

### Abuse limits (audit batch 13, 2026-12-20)

- NB-092: `perUserLimit('posts')` on create (30 an hour), `'comments'` on new comments (60 an hour) and `'reactions'` on like, post reaction and comment reaction (300 an hour together). See `../lib/perUserLimit.md`.
- NB-514: `notifyLikeOnce` inserts a like notification only when the author has not already been told about this person liking this post (`notifications.actor_id`, migrate124), and push and the live event follow only a new notification.

## 4. What does it touch?

**Notes:**
- Edits and deletes of content under review answer 409 (`isRetained`); a post or comment with a kept comment under it is hidden and emptied (`author_deleted`) instead of deleted; edits and comments go through `screenText` (audit NB-505, NB-506, NB-507).
- `GET /:id/comments` is paged (NB-510): `limit` 1–50 root comments (default 20), `cursor` = previous `next_cursor`, `format=page` for `{ comments, next_cursor }`; up to 50 replies per root; counts and reactions come from grouped CTEs over the page.
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
