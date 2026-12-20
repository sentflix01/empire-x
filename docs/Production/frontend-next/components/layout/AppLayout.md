# frontend-next/components/layout/AppLayout

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 976 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~976
- API references:
  - `/api/entities`
  - `/api/client`
  - `/api/trending/warm`
  - `/api/trending`
  - `/api/posts`
  - `/api/profiles`
  - `/api/notifications`
  - `/api/notifications/mark-read`

## 4. What does it touch?

**Integrations:** AuthContext, Socket.IO

**Source:** `frontend-next/components/layout/AppLayout.tsx`

**Accessibility (audit NB-070/NB-072, 2026-12-20):** Escape closes the open settings menu first, then the mobile drawer; the click-outside overlays are `aria-hidden`. The desktop and mobile header search inputs are named (`common.search`).
