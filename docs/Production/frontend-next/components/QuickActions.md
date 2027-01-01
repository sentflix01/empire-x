# frontend-next/components/QuickActions

## 1. What is this?

**React component.** The round + button above the AI Assistant for signed-in people, and its menu.

## 2. Why does it exist?

The owner asked for the most used actions in one place (DECISIONS 2026-12-30, "Quick actions button"; the owner's list: 2026-12-31).

## 3. What does it do?

- **Owners:** Add a product; Messages (with the unread chats); Add business story (while `stories` is on; the plan page
  for a business that is not live); Products, Services or both; View site (as visitors see it; "Make a website" without
  one, Studio for a draft, the notice page when taken down). Several businesses: it asks which one. While the businesses
  load, or when that fails, those entries say so and offer Retry.
- **Order:** shortest words at the top, measured when the menu opens and kept while it is open. The businesses are asked
  for once ahead of time, so the first opening has the right words.
- **People without a business:** Create a post, Add a story (while `stories` is on), New message, Start a business.
- **Page guide** is beside ✕ and starts after the menu has closed.
- The number on Messages is the one the layout shows. `useKnownUnreadChats` reads it without a second request. Orders and
  its number are in the top bar (`AppLayout`).
- The menu is a Radix dialog with `aria-modal`, which hides the floating buttons (`app/globals.css`). Escape, ✕ and a tap
  beside it close it, and focus goes back to the button. On a low screen the list scrolls and ✕ stays in view.
- A dragged button opens its menu towards the wider side of the screen.

## 4. What does it touch?

**Source:** `frontend-next/components/QuickActions.tsx`, `lib/quickActions.ts`, `lib/usePageAction.ts`, `lib/postStory.ts`.
**API:** `GET /api/businesses/mine/overview` (owners, when the menu opens), `POST /api/stories`.
**Tests:** `test/quickActions.test.tsx`.

**Languages (31 Dec 2026):** the text comes from `quickActions` in
`locales/en.json` and is in Amharic. Test: `test/layout/menuLanguage.test.tsx`.
