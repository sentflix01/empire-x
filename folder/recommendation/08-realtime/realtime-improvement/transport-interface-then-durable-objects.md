# Hide realtime behind an interface and plan the Durable Objects move

| Field | Value |
|---|---|
| ID | REC-08-IMPROVEMENT-2 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [08 Realtime](../../../real/08-realtime/README.md) |
| Evidence | [Research note 03 §4](../../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [Cloudflare Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing) |
| Status | Proposed |

## Summary

Phase 2 moves rooms and DMs to Cloudflare Durable Objects with WebSocket Hibernation before ~100k concurrent connections. Outgoing messages are free and hibernated sockets bill no duration.

## Why it matters

Without an abstraction, Socket.IO semantics leak into every component and the migration becomes a rewrite.

## Recommended action

1. Define a small transport interface (join, leave, publish, presence) used by all UI code.
2. Prototype one DO per conversation for DMs in staging.
3. Alternative option: Ably (managed), at a higher cost at volume.
