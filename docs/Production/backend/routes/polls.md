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
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

## Rules added by QA pass 3 (28 Dec 2026)

- `poll_votes` holds the truth. A vote locks the post, inserts one row per person (a second vote answers 409) and stores the new counts in `posts.poll_options` for the feed, so votes at the same moment are all counted (T-16).
- Voting and results follow the post: someone who may not see it (visibility, block) gets 404. A malformed id answers 404.
- Both answers carry `poll_options` with `vote_count` per option.
