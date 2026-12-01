# Cut client polling once sockets are reliable

| Field | Value |
|---|---|
| ID | REC-08-IMPROVEMENT-3 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [08 Realtime](../../../real/08-realtime/README.md) |
| Evidence | [frontend-next/components/layout/AppLayout.tsx](../../../../frontend-next/components/layout/AppLayout.tsx); [frontend-next/components/messaging/Inbox.tsx](../../../../frontend-next/components/messaging/Inbox.tsx); [frontend-next/views/ChatRoom.tsx](../../../../frontend-next/views/ChatRoom.tsx) |
| Status | Proposed |

## Summary

Clients poll unread counts every 5 minutes and the inbox and chat presence every 60 seconds, alongside the socket.

## Why it matters

At 1M DAU, a 60-second poll per open tab adds thousands of requests per second of pure overhead.

## Recommended action

1. Poll only when the socket is disconnected, with backoff.
2. Pause polling in hidden tabs (Page Visibility API).
