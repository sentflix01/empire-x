# Realtime: Socket.IO now, Durable Objects before 100k

## Purpose

This section decides how chat, typing indicators, presence, live order and delivery tracking, and in-app notifications reach connected clients, both at launch (about 50k concurrent sockets, tested to 100k) and beyond.

## Decision

Realtime is delivered in **two phases, behind one transport interface.**

- **Phase 1 (launch):** Socket.IO runs as its own `realtime` service on ECS Fargate with a **WebSocket-only transport**, the **Valkey Streams adapter** for cross-node fan-out, and **ALB cookie stickiness as a fallback**. It sits behind a server- and client-side transport interface so the implementation can be swapped.
- **Phase 2 (before about 100k concurrent connections):** conversations and rooms migrate to **Cloudflare Durable Objects with the WebSocket Hibernation API**.

Runner-up: **Ably** (managed pub/sub).

## Why

**Phase 1 ships what already works.** The app's chat, presence and tracking are built on Socket.IO rooms ([backend/socket.ts](../../../backend/socket.ts)), and messaging is one of its largest surfaces, with groups, channels, reactions, pins and a four-device E2E test workflow ([project-brain/DECISIONS.md](../../../project-brain/DECISIONS.md); [.github/workflows/e2e-messaging.yml](../../../.github/workflows/e2e-messaging.yml)). Rewriting it before launch would add risk to a core feature. Moving it into its own service lets it scale on connection count and keeps a socket storm from starving the API. Two settings matter. WebSocket-only transport removes the need for sticky routing during the polling-to-WebSocket upgrade. The Streams adapter gives at-least-once relay between nodes, where pub/sub gives at-most-once. Socket.IO's documentation is clear that the adapter fans out broadcasts but does not replace stickiness when polling is enabled ([Socket.IO, Using multiple nodes](https://socket.io/docs/using-multiple-nodes); [Ably comparison, vendor](https://ably.com/compare/ably-vs-socketio/scaling)).

**Self-hosted Socket.IO gets expensive to operate past about 100k connections.** Ably, a vendor with an interest, puts the practical limit at about **10k–30k connections per Socket.IO process**. It reports that Trello struggled above about 10k per process even with a Redis store ([Ably, Scaling Socket.IO](https://ably.com/topic/scaling-socketio)). At 1M concurrent that means 50+ Node processes, a sharded pub/sub tier and sticky load balancing, and the on-call burden becomes the real cost.

**Durable Objects fit the traffic shape and the geography.** Each conversation becomes one object, which serialises ordering naturally. With the Hibernation API, idle sockets incur **no duration charge**. Incoming WebSocket messages are billed at **20:1** against requests ($0.15 per million after 1M included), and **outgoing messages and pings are free** ([Cloudflare DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing)). For a chat app where most connections are idle and fan-out is outbound, that is the cheapest model found. Sockets also terminate at Cloudflare PoPs near users (Djibouti and Mombasa for East Africa) instead of in the AWS region.

## Alternatives considered and why rejected

**Ably (runner-up):** a fully managed service with SLAs, history and presence, and the lowest-effort path. It costs $2.50 per million messages, falling to $0.50 at volume, plus $1.00 per million connection-minutes, falling to $0.20. Because Ably counts every delivery, fan-out-heavy chat at 1M DAU models at roughly **$8k–40k/month**. A November 2026 capture reports a move to MAU-based pricing (unconfirmed), so a quote is required ([Ably docs on GitHub](https://github.com/ably/docs/blob/main/src/pages/docs/platform/pricing/index.mdx); [Budgetforge](https://www.budgetforge.dev/tools/ably-pricing-2026)). Choose it if the team cannot own phase 2. **API Gateway WebSockets / AppSync Events, Pusher, PubNub:** no pricing gathered; API Gateway would force a rewrite away from Socket.IO semantics without the edge benefit. **Socket.IO forever:** viable technically but operationally the heaviest at scale.

## Configuration baseline

### Phase 1: Socket.IO on ECS

| Area | Baseline |
|---|---|
| Service | `realtime` on ECS Fargate ARM64, 1 vCPU / 2 GB per task, one Node process per task |
| Capacity model | Plan for 5–10k connections per task (to be confirmed by load test). For about 50k sockets that is 10 tasks plus 50% headroom, so a launch floor of about 12–15. Test to 100k |
| Scaling | Target tracking on a custom `ActiveConnections` per task metric (published by the app), plus memory 65%. Scale-in protection while draining |
| Transport | Client `transports: ['websocket']`, reconnect with exponential backoff and jitter (max 30 s), `auth` token on handshake (short-lived access token, verified server-side) |
| Adapter | `@socket.io/redis-streams-adapter` on `valkey-cache`, stream `MAXLEN` capped; `ENABLE_SOCKET_REDIS_ADAPTER` always true in production; connection-state recovery enabled with a 2-minute window |
| Load balancer | ALB target group for `rt.nodbusiness.com`; WebSocket upgrade; **idle timeout 120 s** (Socket.IO default ping 25 s keeps connections warm); **cookie stickiness on (fallback)**; deregistration delay 60 s; on SIGTERM the server emits a reconnect hint and closes gracefully over 30–60 s |
| Edge | Cloudflare proxies WebSockets on `rt.`; WAF rule for handshake rate per IP/token; bot score check on handshake |
| Source of truth | Postgres. Every message is persisted through the API path before or as it is emitted; clients replay missed messages from the API by last-seen id after reconnect. Valkey and sockets are never the record |
| Presence | Valkey only (remove the in-memory `memPresence`); TTL-based heartbeats; fan-out only to followers (existing follower-set design) |
| Fallback | Polling loops (inbox and presence every 60 s, unread every 5 min) remain only as degraded-mode fallbacks when the socket is down, with longer intervals on `Save-Data` |
| Abstraction | Server: a `RealtimeTransport` interface (`publish(room, event)`, `presence(userId)`), used by API and worker code instead of direct `io.to()` calls. Client: one `realtime` module wrapping `socket.io-client` |

### Phase 2: Durable Objects (trigger: sustained concurrency trending toward about 100k, or socket on-call load)

The layout is one DO per conversation, group, channel or business-tracking room, plus a per-user DO for notifications. A Worker authenticates the upgrade by verifying the platform-issued token (JWKS from the identity provider, [11](../11-identity-auth/README.md)) and calling the API for room-membership authorisation. The DO keeps a short in-memory or SQLite ring buffer for replay, while durable message storage stays in Postgres through a signed call to the API or worker. The migration runs room by room behind a feature flag, with Socket.IO kept in parallel until the cut-over.

## What changes from the current empire-x app

Socket.IO currently shares the HTTP server and process with Express ([backend/index.ts](../../../backend/index.ts)). The adapter is optional, so rooms are per-process without it ([backend/socket.ts](../../../backend/socket.ts)). The client connects to `NEXT_PUBLIC_API_BASE_URL` with `["websocket","polling"]` ([frontend-next/lib/socket.ts](../../../frontend-next/lib/socket.ts)), and [backend/routes/messages.ts](../../../backend/routes/messages.ts) keeps an in-memory presence map. The P0 changes:

- Run a separate `realtime` role.
- Make the adapter mandatory and switch it to the Streams variant.
- Use a WebSocket-only client on a dedicated realtime URL (new public variable name; no values in Git).
- Move presence to Valkey only.
- Add replay-by-last-id on reconnect.
- Introduce the transport interface.

## Open decisions and risks

Phase 2 depends on Cloudflare being the edge vendor (OPEN decision 5). If CloudFront wins, Ably becomes the phase-2 target. Risks: there is no credible public benchmark for Socket.IO at 1M connections or for Valkey sharded pub/sub; the 600k-connection Fargate claim found had no methodology ([Medium](https://medium.com/@govardhan.s/building-a-scalable-real-time-application-with-socket-io-and-redis-ccbc64bd672b)). Per-connection memory is unmeasured. Durable Objects storage and Workers upgrade-request costs were not captured. Ethiopian residency (OPEN decision 2) may affect where message content may transit or rest, because DOs run at the edge.

## Cost pointer

Indicative (verify before budget approval):

| Model | Sizing | Monthly cost |
|---|---|---|
| Phase 1, launch | 12–15 tasks | ≈ **$280–360** in vCPU (us-east-1 Graviton, before memory and regional uplift) |
| Phase 1, 1M DAU model | ≈ 30 tasks | ≈ **$709** in vCPU |
| Phase 2 (Durable Objects) | 1M DAU: 1.5B incoming messages/month ÷ 20 ≈ 75M requests ≈ $11, plus upgrades and the Workers plan | Expected **under $500** (storage not captured) |
| Ably (runner-up) | Same 1M DAU model | ≈ **$8k–40k**, quote required |

Full budget: [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[Note 03 §4](../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [note 02 Q4](../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [note 06 §4](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md); [note 01 §4, §7](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md). Cloudflare DO pricing was seen via search (the page could not be fetched); Ably figures come from its docs repository and aggregators; connection-per-process limits come from a vendor. Suggestions: [../../recommendation/README.md](../../recommendation/README.md).
