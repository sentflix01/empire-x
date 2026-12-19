# backend/lib/contentGate

## 1. What is this?

**Shared backend library.** One Clef content check for every piece of text a member writes (audit NB-507,
2026-12-19).

## 2. Why does it exist?

Only new posts and new chat messages were checked. Writing something harmless and then editing it published text
the classifier blocks, and comments were never checked.

## 3. What does it do?

`screenText(text, { userId, kind })` returns `{ blocked: true }` or `{ blocked: false, flag }`:
- The route answers `400` with `BLOCKED_TEXT_MESSAGE` when the text is blocked.
- It calls `flagContent` after saving when `flag` is set.
- When Clef is not configured or fails, the result is "not blocked, no flag" (fail-open).

## 4. What does it touch?

**Source:** `backend/lib/contentGate.ts`. **Used by:** `routes/posts.ts` (post edit, comment create and edit) and
`routes/messages.ts` (message edit). **Tests:** `backend/test/db/auditMediumBatch4.db.test.js`.
