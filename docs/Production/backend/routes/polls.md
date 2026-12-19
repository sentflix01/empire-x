# backend/routes/polls.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Poll interactions on posts: vote once-per-user enforcement, live vote_count tallies returned to feed.

## 3. What does it do?


### Endpoints (2)

| Method | Path | Auth | Line |
|---|---|---|---|
| `POST` | `/api/polls/:postId/vote` | auth | 9 |
| `GET` | `/api/polls/:postId/results` | optional | 44 |

## 4. What does it touch?

**Notes:**
- Voting runs in one transaction with the poll row locked (`FOR UPDATE`); counts come from `poll_votes` and are written back to `poll_options`; a repeat vote is 409 (audit NB-509).
- Vote and results check that the caller may see the post: `authorVisibleSql` and `notBlockedSql`; otherwise `404` (audit NB-504).
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
