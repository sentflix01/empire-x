# frontend-next/components/stories/StoriesProvider

## 1. What is this?

**React context provider** for the feed's stories (DECISIONS 2026-12-25, "Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar").

## 2. Why does it exist?

One place loads the live stories once and opens the viewer, so every picture in the feed can show a ring.

## 3. What does it do?

- `mode` is the feed (`personal` | `business`). Loads `GET /api/stories?kind=business` for everyone and
  `?kind=personal` when signed in; groups them by person (`forUser`) and by business (`forBusiness`,
  `forOwnerBusiness`).
- `add()` opens a file picker, uploads the file and posts the story. In the Business feed (`addKind: 'business'`)
  it is for the user's business: with two or more live businesses `BusinessStoryPicker` asks which one first
  (26 Dec 2026), with one it goes straight to the file picker. Otherwise personal. Reloads afterwards.
- A refused post (for example 403 `BUSINESS_NOT_LIVE`) shows the server's message as a toast.
- The user's businesses come from `loadOwnerBusinesses`, which lists only live businesses.
- With the `stories` flag off it loads nothing and shows no rings or "+".
- `useStories()` returns the value, or `null` outside a provider (other pages show plain pictures).

## 4. What does it touch?

**Source:** `frontend-next/components/stories/StoriesProvider.tsx`. **Used by:** `views/Home.tsx`; read by
`StoryRing`, `PostCard`, `BusinessShowroomFeed`, `CreatePostForm`.
**API:** `GET /api/stories?kind=…`, `POST /api/stories`; `loadOwnerBusinesses`; `uploadFile`.
**Tests:** `frontend-next/test/stories/storyRings.test.tsx`, `test/stories/businessStoryPicker.test.tsx`.
