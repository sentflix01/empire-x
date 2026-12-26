# frontend-next/views/Home.tsx

## 1. What is this?

**Screen component (view layer).** The main social feed screen: ranked/chronological post lists, story ring, compose entry, like/save/comment interactions feeding posts API.

Size: roughly 417 lines of source.

## 2. Why does it exist?

The main social feed screen: ranked/chronological post lists, story ring, compose entry, like/save/comment interactions feeding posts API.

## 3. What does it do?

Implements the behavior described above as an interactive client-side module:
data flows through `api/client.ts` (silent token refresh), errors surface via
sonner toasts, and auth failures are handled globally by interceptors.

**Stories (25 Dec 2026, DECISIONS 2026-12-25, "Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar"):** the feed no longer renders the stories row. It wraps the page in
`StoriesProvider` (`components/stories/StoriesProvider.tsx`) with the current feed (`personal` or `business`), so
post and business pictures show story rings and the post box picture has "+".

## 4. What does it touch?

**API endpoints:**
- `/api/client`
- `/api/posts/${highlightPostId}`
- `/api/posts`

**Integrations:** AuthContext (useAuth)

**Source file:** `frontend-next/views/Home`

**First page (26 Dec 2026):** the feed loads its first page once when it opens, through `useEffectEvent`
(`loadFirstPage`), so the effect always uses the latest `loadPosts` without running on every render. Refresh and
"Try again" call `loadPosts` directly.
