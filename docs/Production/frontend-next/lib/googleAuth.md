# frontend-next/lib/googleAuth

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**Shared frontend library.** Newly added module — narrative pending curation.

Size: roughly 136 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Google sign-in through a popup. `openGooglePopup()` opens a blank popup at once (so browsers do not block it), asks `POST /api/auth/google/nonce` for a one-time nonce, then sends the popup to Google with that nonce and a random `state` (audit NB-330). It accepts only the callback message whose `state` matches, and resolves `{ idToken, nonce }`. If the nonce request fails, it closes the popup and shows "Google sign-in could not start". `sendToBackend(idToken, nonce)` posts both to `POST /api/auth/google`.

`renderGoogleSignInButton(element, { label, buttonText, onSuccess, onError })` builds the button with Google's branding
look (white, `#dadce0` border, coloured "G"). Since audit NB-342 (21 Dec 2026) the label comes from the page in the
user's language (`auth.signInWithGoogle` / `auth.signUpWithGoogle`, set as text, never HTML; English when absent) and is
also the button's name; the button is at least 44 px tall; it no longer sets `outline: none` or its own faint focus
shadow, so the app's focus ring (`app/globals.css` `:focus-visible`) shows. Login and Register relabel it when the
language changes. Tests: `test/googleAuth.test.ts`.

Extracted facts (auto):
- Lines: ~136
- API references:
  - `/api/client`
  - `/api/auth/google`
  - `/api/auth/google/nonce`

## 4. What does it touch?

**Source:** `frontend-next/lib/googleAuth.ts`
