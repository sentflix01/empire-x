# frontend-next/views/Stories.tsx

## 1. What is this?

**Screen component (view layer).** Story viewer overlay: timed progress bars, tap navigation, view receipts.

Size: roughly 422 lines of source.

## 2. Why does it exist?

Story viewer overlay: timed progress bars, tap navigation, view receipts.

## 3. What does it do?

Implements the behavior described above as an interactive client-side module:
data flows through `api/client.ts` (silent token refresh), errors surface via
sonner toasts, and auth failures are handled globally by interceptors.

**25 Dec 2026 (DECISIONS 2026-12-25, "Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar"):** the feed no longer shows this row; stories live on profile pictures
(`components/stories/`). This view keeps the hexagon row for `/stories`, and its viewer is now the shared
`components/stories/StoryViewer.tsx`. `useStoriesEnabled()` and the default export are unchanged.

## 4. What does it touch?

**API endpoints:**
- `/api/entities`
- `/api/client`
- Story views, reactions and replies: since 25 Dec 2026 in `components/stories/StoryViewer.tsx`.

**Integrations:** zustand stores

**Source file:** `frontend-next/views/Stories`
