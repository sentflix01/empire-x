# frontend-next/components/stories/StoryViewer

## 1. What is this?

**React component.** The full-screen story viewer, shared by the profile-picture rings and the `/stories` row
(DECISIONS 2026-12-25, "Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar").

## 2. Why does it exist?

Stories open from any picture in the feed, so the viewer that lived in `views/Stories.tsx` moved here, with the
same behaviour.

## 3. What does it do?

- Opens on the group's first story: progress bars, 5 seconds a story, tap left/right, a heart, replies.
- A modal dialog (`role="dialog"`, `aria-modal`, named "View <name>'s story"): focus moves to Close and back to
  the opener on close; Escape closes; the arrow keys step through stories; the tap areas are labelled
  "Previous story" / "Next story". Every close goes through one path, so `onClose` runs once.
- Signed in: records each view (`POST /api/stories/:id/view`), hearts and replies. Guests (business stories only)
  can watch; no view is recorded and the reply row is replaced by "Sign in to like and reply".
- Exports the `Story` and `StoryGroup` types and `expiryLabel()`.

## 4. What does it touch?

**Source:** `frontend-next/components/stories/StoryViewer.tsx`. **Used by:** `StoriesProvider`, `views/Stories.tsx`.
**API:** `POST /api/stories/:id/view`, `/reactions`, `GET|POST /api/stories/:id/comments`.
**Tests:** `frontend-next/test/stories/storyViewer.test.tsx`.
