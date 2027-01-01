# frontend-next/components/messaging/Inbox

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 330 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~330
- API references:
  - `/api/client`
  - `/api/entities`
  - `/api/messages/conversations`
  - `/api/messages/presence/${uid}`
  - `/api/messages/conversations/${row.id}/mute`
  - `/api/messages/conversations/${row.id}/archive`
  - `/api/messages/conversations/${row.id}/for-me`
  - `/api/messages/conversations/${row.id}/accept`

## 4. What does it touch?

**Integrations:** AuthContext, Socket.IO

**Source:** `frontend-next/components/messaging/Inbox.tsx`

**Language:** the last line goes through `inboxPreview` (`lib/chatDisplay.ts`), so the API's own words follow the app's language.
