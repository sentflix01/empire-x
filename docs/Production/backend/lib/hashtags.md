# backend/lib/hashtags

> Last reviewed: 2026-12-21

## 1. What is this?

**Shared backend library.** Extracts hashtags from post text and links them to posts.

## 2. Why does it exist?

Moved out of a route file in batch 18 (audit NB-052), so routes and lib modules no longer import a route file. The old route file re-exports the functions for older imports; `backend/__tests__/moduleLayers.test.ts` fails when a lib module imports a route or one route imports another.

## 3. What does it do?

`extractHashtags` (at most `MAX_HASHTAGS_PER_POST` = 10, each up to 64 characters), `syncHashtags`, `resyncHashtags` (after an edit) and `unlinkHashtags`, keeping post counts right. DECISIONS 2026-12-20 (hashtags).

## 4. What does it touch?

`hashtags`, `post_hashtags`.
