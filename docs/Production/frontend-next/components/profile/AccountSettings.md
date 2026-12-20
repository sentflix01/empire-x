# frontend-next/components/profile/AccountSettings

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 272 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~272
- API references:
  - `/api/client`
  - `/api/auth/change-password`
  - `/api/profiles/me/upsert`
  - `/api/auth/update-name`

## 4. What does it touch?

**Integrations:** AuthContext

**Source:** `frontend-next/components/profile/AccountSettings.tsx`

**Accessibility (audit NB-072, 2026-12-20):** the password and display-name fields have visible labels and `autocomplete` purposes (`current-password`, `new-password`, `name`); the show-password buttons are named ("Show password"/"Hide password"), report `aria-pressed` and do not submit. Tests: `frontend-next/test/a11y/formLabels.test.tsx`.
