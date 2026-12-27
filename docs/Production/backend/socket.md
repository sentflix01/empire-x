# backend/socket

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**Source module.** Newly added module — narrative pending curation.

Size: roughly 380 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~380

## 4. What does it touch?

**Integrations:** Socket.IO

**Source:** `backend/socket.ts`

**Saved sessions (27 Dec 2026, QA pass 3, T-5):** each connection stores `socket.data.userId`. When someone is removed from a chat, `removeUserFromConversationRoom` also takes `conv:<id>` out of that user's sessions saved for connection state recovery (`dropRoomFromSavedSessions`), so a reconnect within 2 minutes neither rejoins the chat nor replays its messages. The app rejoins its open chats after every reconnect through `join_conversation`, which checks membership.
