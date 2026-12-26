# frontend-next/components/stories/BusinessStoryPicker

## 1. What is this?

**React component.** "Post a story for…": the dialog where an owner of several businesses picks which one a story
is for (DECISIONS 2026-12-25, "Stories on profile pictures…", update 2026-12-26).

## 2. Why does it exist?

"+" in the Business feed used to post for the owner's first business only.

## 3. What does it do?

- A Radix dialog (`components/ui/dialog`): title and description, then one full-width button per business (at
  least 56 px tall) with its logo or initial and its name. Focus starts on the first business; Escape, the
  backdrop and × close it, and focus goes back to the "+" that opened it (`returnFocusTo`).
- `onPick(id)` runs inside the click, so the provider can open the file picker (browsers allow that only during a
  user action).
- Texts: `stories.pickTitle`, `stories.pickDescription` (English and Amharic).

## 4. What does it touch?

**Source:** `frontend-next/components/stories/BusinessStoryPicker.tsx`. **Used by:** `StoriesProvider`.
**Tests:** `frontend-next/test/stories/businessStoryPicker.test.tsx`.
