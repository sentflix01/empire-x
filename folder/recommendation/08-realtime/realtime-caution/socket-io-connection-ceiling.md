# Load-test the per-task Socket.IO connection ceiling

| Field | Value |
|---|---|
| ID | REC-08-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [08 Realtime](../../../real/08-realtime/README.md) |
| Evidence | [Ably: scaling Socket.IO](https://ably.com/topic/scaling-socketio); [Research note 03 §4](../../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [Research note 06 §4](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md) |
| Status | Proposed |

## Summary

A vendor source puts the practical limit at about 10k–30k connections per Socket.IO process. The model expects ~50k concurrent sockets at 1M DAU (test to 100k); no memory-per-connection measurement exists for this app.

## Why it matters

Scaling on CPU will not catch connection exhaustion. Deploys and scale-in can trigger reconnect storms.

## Recommended action

1. Load-test to 100k sockets with realistic room fan-out.
2. Autoscale `realtime` on connections per task, not CPU.
3. Measure memory per connection and set task size from it.
