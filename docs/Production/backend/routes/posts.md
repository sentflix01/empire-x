# backend/routes/posts.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

The social feed engine: smart ranked feed (recency + engagement + social boost) and chronological lists with keyset cursor pagination, post create (text/image/poll) with hashtag sync, like/comment/save counters, poll voting, delete.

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

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

## Rules added by QA pass 2 (24 Dec 2026)

A post, or a comment, that is under an active evidence hold or contains a held comment cannot be deleted: 423 `EVIDENCE_HOLD`. Foreign keys cascade, so a delete would destroy the evidence. See
`note/2026-12-24-qa-pass/README.md`, pass 2.

**Moderated comments (27 Dec 2026, QA pass 3, T-6):** editing a comment and reacting to one look it up with `removed_at IS NULL`, so a comment removed or hidden by moderators answers 404 and keeps its text.

## Comments come in pages (28 Dec 2026, QA pass 3, T-20)

- `GET /:id/comments` is still one flat list: up to `limit` top-level comments (100 by default and at most), oldest first, each followed by its first 50 replies.
- Next page: `after` and `after_id`, the `created_at` and `id` of the last top-level comment you have. It keeps working after that comment is deleted.
- More replies of one thread: `parent_id`, with the same cursor taken from the last reply (100 at most).
- `reply_count` counts only the replies this viewer may see. A malformed cursor or `parent_id` answers 400.
