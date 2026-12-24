# v1.6 — Messaging

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../product/ROADMAP.md) and [decisions](../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)


> **Theme:** Real-time Communication
> **Goal:** Messaging on Nodbusiness feels as fast and reliable as WhatsApp. Every message delivers instantly, presence is accurate, and the UI handles all message states cleanly.

---

## Scope

| Section | File |
|---------|------|
| Conversation list | audit.md (not written) · tasks.md (not written) |
| Chat room UX | [audit.md](./chat-room/audit.md) · [tasks.md](./chat-room/tasks.md) |
| Message states | audit.md (not written) · tasks.md (not written) |
| Group chats & channels | audit.md (not written) · tasks.md (not written) |
| Media & file sharing | audit.md (not written) · tasks.md (not written) |
| Presence & typing | audit.md (not written) · tasks.md (not written) |
| Message actions | audit.md (not written) · tasks.md (not written) |

---

## Success Criteria

- [ ] Conversation list sorted by `last_message_at` DESC, updates in real-time
- [ ] Unread badge count shows on conversation list item and nav icon
- [ ] Messages deliver in < 500ms on good connection (Socket.IO)
- [ ] Sent → Delivered → Read receipt states shown per message (✓ → ✓✓ → blue ✓✓)
- [ ] Typing indicator appears within 300ms of other user typing
- [ ] Online/offline presence shown on conversation header
- [ ] Last seen shown when user is offline ("Last seen 2 hours ago")
- [ ] Message edit shows "(edited)" label
- [ ] Message delete removes content but keeps bubble with "Message deleted"
- [ ] Reply-quote shows original message above reply
- [ ] Image messages render inline with tap-to-expand
- [ ] Group chats show participant names, admin badge
- [ ] Channels are read-only for non-admins
- [ ] Block system prevents messaging blocked users
- [ ] New message from unknown user shows accept/decline option

---

## Dependencies

- Backend: messages, conversations routes (exist), Socket.IO events (exist)
- Frontend: socket.io-client connected in ChatRoom component
- Backend: read receipts (may need schema addition)
