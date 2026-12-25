# frontend-next/components/feed/PostCard

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 773 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~773
- API references:
  - `/api/entities`
  - `/api/client`
  - `/api/auth`
  - `/api/polls/${post.id}/vote`
  - `/api/posts/${post.id}/like`
  - `/api/posts/${post.id}/comments/${commentId}`

**Story ring (25 Dec 2026, DECISIONS 2026-12-25, "Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar"):** the author's picture is wrapped in `StoryRing`. In the personal view it
shows the person's live stories; in the business view the business's (`forBusiness(authorCard.id)`, else the
owner's first business with stories). With a story the picture opens it; otherwise it stays the profile link.

## 4. What does it touch?

**Source:** `frontend-next/components/feed/PostCard.tsx`
