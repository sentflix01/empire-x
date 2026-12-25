# frontend-next/components/stories/StoryRing

## 1. What is this?

**React component.** A profile picture with stories (DECISIONS 2026-12-25, "Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar").

## 2. Why does it exist?

Stories show on pictures, as in Telegram and Snapchat, instead of a row in the feed.

## 3. What does it do?

- With a story group: a button with a blue ring (`square` for business logos) named "View <name>'s story" that
  opens the viewer. Without one: renders `fallback` (usually the picture as a profile link).
- `addable` adds a "+" button on your own picture: "Add a story", or "Add a story for your business" in the
  Business feed. Hidden for guests and when the `stories` flag is off.

## 4. What does it touch?

**Source:** `frontend-next/components/stories/StoryRing.tsx`. **Used by:** `PostCard`, `BusinessShowroomFeed`,
`CreatePostForm`. **Tests:** `frontend-next/test/stories/storyRings.test.tsx`.
