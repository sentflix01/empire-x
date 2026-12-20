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

## 4. What does it touch?

**API endpoints:**
- `/api/entities`
- `/api/client`
- `/api/stories/${prev.userStories`
- `/api/stories/${group.stories`
- `/api/stories/${viewing.userStories`
- `/api/stories/${active.id}/reactions`
- `/api/stories/${active.id}/comments`

**Integrations:** zustand stores

**Source file:** `frontend-next/views/Stories`

## Accessibility (2026-12-18, audit NB-299)

The viewer is a labelled modal dialog (`useDialogFocus`). Stories advance every
5 seconds only while playing: the Pause/Play button, pressing and holding the
story, and the open replies panel all pause it, and resuming keeps the time
already watched. Escape closes and returns focus to the story thumbnail; ← and
→ move between stories (not while typing a reply). A live region announces
"Story N of M". Strings come from `stories.*` in `locales/en.json`. Test:
`frontend-next/test/stories/storiesViewer.a11y.test.tsx`.

**Accessibility (audit NB-070, 2026-12-20):** the story itself is the dialog (`role="dialog"`, focus moves into it); the full-screen backdrop around it is `role="presentation"` and closes the viewer on a click outside the story. Escape and the close button are the keyboard ways. Story videos have no captions yet (TD-014).
