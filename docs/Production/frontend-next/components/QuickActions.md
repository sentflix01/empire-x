# frontend-next/components/QuickActions

## 1. What is this?

**React component.** The round + button above the AI Assistant for signed-in people, and its menu.

## 2. Why does it exist?

The owner asked for the most used actions in one place (DECISIONS 2026-12-30, "Quick actions button").

## 3. What does it do?

- **Owners:** Orders (opens `/orders?tab=selling&todo=waiting` while something waits), Add a product, Create a post, Edit
  website (Studio; "Make a website" without one; asks which business when there are several; My business if the
  businesses cannot be loaded) and Analytics.
- **People without a business:** Create a post, Add a story (while `stories` is on), New message, Start a business.
- **Page guide** is beside ✕ and starts after the menu has closed.
- The number on the button is the one My business shows. `useKnownBusinessWaiting` reads it without a second request.
- The menu is a Radix dialog with `aria-modal`, which hides the floating buttons (`app/globals.css`). Escape, ✕ and a tap
  beside it close it, and focus goes back to the button. On a low screen the list scrolls and ✕ stays in view.
- A dragged button opens its menu towards the wider side of the screen.

## 4. What does it touch?

**Source:** `frontend-next/components/QuickActions.tsx`, `lib/quickActions.ts`, `lib/usePageAction.ts`, `lib/postStory.ts`.
**API:** `GET /api/businesses/mine/overview` (owners, when the menu opens), `POST /api/stories`.
**Tests:** `test/quickActions.test.tsx`.
