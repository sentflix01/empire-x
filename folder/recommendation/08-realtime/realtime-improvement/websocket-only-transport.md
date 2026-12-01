# Use WebSocket-only Socket.IO with the Valkey Streams adapter

| Field | Value |
|---|---|
| ID | REC-08-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [08 Realtime](../../../real/08-realtime/README.md) |
| Evidence | [frontend-next/lib/socket.ts](../../../../frontend-next/lib/socket.ts); [backend/socket.ts](../../../../backend/socket.ts); [Socket.IO: using multiple nodes](https://socket.io/docs/using-multiple-nodes) |
| Status | Proposed |

## Summary

The client uses `transports: ["websocket", "polling"]`, and the Redis adapter is optional (`ENABLE_SOCKET_REDIS_ADAPTER`).

## Why it matters

Long-polling needs sticky sessions across replicas, and without the adapter rooms are per-process, so messages reach only users on the same task.

## Recommended action

1. Switch to `['websocket']` on modern clients; keep ALB cookie stickiness as a fallback.
2. Turn on the adapter (Streams for at-least-once) in every multi-task environment.
3. Use connection draining and jittered client reconnects; replay missed messages from Postgres.
