# backend/routes/hashtags.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Hashtag engine: extracts/syncs post hashtags into hashtags/post_hashtags, hashtag page feeds, trending tag computation.

Audit batch 12 (NB-512, 2026-12-20):
- `extractHashtags` keeps at most `MAX_HASHTAGS_PER_POST` (10) different tags of up to `HASHTAG_MAX_LENGTH` (64) characters.
- `linkHashtags` writes all tags of a post in one statement (upsert into `hashtags`, then `post_hashtags`), instead of two queries per tag.
- `/trending` counts posts of the last `TRENDING_DAYS` (7) days that are not removed (seed/demo authors excluded when real-only), and ranks by distinct authors, then posts. Proposed rule: `project-brain/DECISIONS.md`, 2026-12-20.

## 3. What does it do?


### Endpoints (3)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/hashtags/trending` | public | 48 |
| `GET` | `/api/hashtags/:name` | optional | 68 |
| `GET` | `/api/hashtags/:name/posts` | optional | 92 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
