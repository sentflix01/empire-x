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

### Event budget (audit NB-303, 2026-12-20)

Each connection gets a token bucket from `lib/socketRateLimit.ts` through `socket.use`: 30 events at once, 3 per second sustained. An event over the budget is dropped with a `rate_limited` error on the server socket; after 100 drops the connection is closed and a warning is logged. `join_conversation`, `typing` and `join_business_tracking` ignore ids that are not UUIDs before querying. Membership and blocks are still checked on every event (no cache), so removal from a chat and blocks take effect at once.

## 4. What does it touch?

**Integrations:** Socket.IO

**Source:** `backend/socket.ts`
