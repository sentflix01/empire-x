# frontend-next/hooks/useDialogFocus

## 1. What is this?

**React hook** for keyboard focus in hand-built modal dialogs (WAI-ARIA APG
Dialog (Modal); WCAG 2.4.3, 2.4.11; audit NB-300).

## 2. Why does it exist?

Several dialogs (checkout, the booking sheets, messaging dialogs, the photo and
story viewers, the public site's quote form) are not built on the Radix
`Dialog`. Before 2026-12-18 the hook only moved focus in and back, so Tab could
reach links hidden behind the backdrop.

## 3. What does it do?

`useDialogFocus(ref, ready = true, { autoFocus = true })`:
- focuses the panel when it opens (`autoFocus: false` leaves the first focus to
  the dialog, for example its search field);
- wraps Tab and Shift+Tab at the ends of the dialog and brings back focus that
  lands outside it; focus in another dialog, menu, listbox or Radix popover is
  left alone; only the innermost open dialog traps;
- returns focus to the control that opened it on close.

`focusableIn(container)` lists the focusable, rendered elements of a container.

## 4. What does it touch?

DOM only (`keydown` and `focusin` listeners on `document`). Test:
`frontend-next/test/a11y/useDialogFocus.test.tsx`.

**Source file:** `frontend-next/hooks/useDialogFocus.ts`
