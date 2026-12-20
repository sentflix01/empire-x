# backend/lib/socketRateLimit.ts

## 1. What is this?

**Library module.** A per-connection budget of Socket.IO events (token bucket).

## 2. Why does it exist?

Audit NB-303: `join_conversation`, `typing` and `join_business_tracking` each query the database, whose pool is small (5 connections by default), and nothing limited how often one connection could send them. A single script could keep the pool busy for everyone.

## 3. What does it do?

- `SOCKET_EVENT_BURST` (30): events a connection may send at once, enough for a page that opens several chats.
- `SOCKET_EVENTS_PER_SECOND` (3): sustained refill rate.
- `SOCKET_DROPS_BEFORE_DISCONNECT` (100): dropped events after which `socket.ts` closes the connection.
- `createSocketBudget(burst, perSecond, start)` returns `{ take(now?), dropped }`.

The budget lives in process memory on purpose: a connection lives on one instance, so it does not need to be shared, and it costs no Redis commands.

## 4. What does it touch?

Used by `backend/socket.ts`. Tests: `backend/__tests__/socketRateLimit.test.ts`; flood test in `backend/test/db/messagingSocket.db.test.js`.

**Source:** `backend/lib/socketRateLimit.ts`
