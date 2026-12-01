# Admit 250 sign-ups a second, queue the rest

**Decision:** nodbusiness.com is sized for a design point of **250 sign-ups per second sustained and 500 per second in bursts**. Anything above that waits in a **Cloudflare Waiting Room** that admits users at the measured safe rate (Queue-it is the runner-up). The design point implies about **2.5k database writes per second** during the spike. At 1M DAU the platform must serve about **3.5k API requests per second at peak (load-tested to 7k)** and about **50k concurrent WebSocket connections (tested to 100k)**. Rehearsals run on **Grafana Cloud k6**. Launch is supported by **AWS Enterprise Support with an infrastructure event review**, pre-warming, quota increases and a deploy freeze. **These figures are model estimates, not measurements.** They come from Little's Law and explicit peak factors applied to assumed behaviour, and they must be replaced by product analytics and load-test results before launch. They are, however, orders of magnitude above the repo's existing plan, which tops out at about 25 rps for 50k MAU ([CAPACITY_PLANNING.md](../../../docs/infrastructure/CAPACITY_PLANNING.md)), and above the current deployment: a single 0.1-CPU Render instance that sleeps ([render.yaml](../../../render.yaml)).

## Purpose

This section turns the launch ambition into numbers each layer must meet, defines the tests that prove them, and sets the launch-day runbook.

## Decision: the capacity model

| Quantity | Derivation (assumptions) | Design value |
|---|---|---|
| Sign-up arrival | 1M sign-ups over 72 h = 3.9/s average; 10× peak hour ≈ 40/s; stress case 1M in 24 h at 20× ≈ 230/s | **250/s sustained, 500/s burst**; excess queued at edge |
| DB writes in spike | 6–10 writes per sign-up (user, profile, credential link, session, email outbox, audit, referral) | **~2.5k writes/s** |
| OTP/email sends | ~1 verification per sign-up at the design rate | **~250 sends/s** across WhatsApp, SMS and SES; provider quotas raised weeks ahead |
| Steady API load at 1M DAU | 1M DAU × ~100 API calls/day = 100M/day = 1,160 RPS average; 3× peak | **~3.5k RPS peak; load-test to 7k**; read:write ≈ 10:1; CDN-served assets excluded |
| Concurrent users | Little's Law: 1M DAU × 2 sessions × 10 min = 20M session-min/day ≈ 13.9k average; 3× peak | **~42k concurrent users** |
| WebSockets | ~1.2 connections per concurrent user | **~50k sockets; test to 100k**; realtime phase 2 before ~100k ([08-realtime](../08-realtime/README.md)) |
| 100k DAU (stage C) | Same ratios ÷ 10 | ~350 RPS peak; ~5k sockets |

Source of all derivations: [research note 06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md). They feed the [budget](../20-infrastructure-budget/README.md) stages B, C and D.

## Why: a spike is an admission-control problem first

No database or Node fleet should be sized for unbounded demand. A waiting room converts an unpredictable press or TV moment into a steady admission rate that the system has been proven to sustain. Users see a queue position instead of errors, and that serves user satisfaction better than a degraded site. Cloudflare Waiting Room is the natural choice when Cloudflare is already the edge ([13-security](../13-security/README.md)). On Business a single room protects the whole domain, and path-level queueing (for example `/signup` only) reportedly needs Enterprise. That claim comes from a competitor ([CrowdHandler](https://www.crowdhandler.com/blog/crowdhandler-vs-cloudflare-waiting-room-which-virtual-queue-solution-is-right-for-you)), so verify it with Cloudflare. The current code shows why measurement matters. On a 4-vCPU sandbox, the API plateaued at **~850–1,400 rps on list endpoints** as a single CPU-bound Node process, and oversized product rows collapsed throughput to 45–58 rps until they were fixed ([F-050](../../../note/2026-11-05-international-audit/findings/F-050.json)).

## Alternatives considered

**Queue-it** is the runner-up for event-grade control. It is quote-based: Standard includes 15k queued visitors a month, and "Essentials" starts at $1,499 per event ([Queue-it pricing](https://queue-it.com/pricing/)). **Locust and Gatling** are the load-tool runners-up. k6 wins because its scripts are JavaScript/TypeScript like the team's stack, and it costs **$0.15 per virtual-user-hour** ([Grafana k6 VUH docs](https://grafana.com/docs/grafana-cloud/k6/get-started/vu-hours)). A 7k-VU, 60-minute run therefore costs about **$1,050**, and a campaign of 3–5 full runs about $3–5k. **Over-provisioning without a waiting room** was rejected. It costs more and still fails at an unknown multiple of the forecast.

## Configuration baseline: the launch runbook

**T−8 weeks:** freeze architecture. Request AWS quota increases for Fargate vCPU, ALB, Aurora ACU ceiling, ElastiCache and SES sending rate, plus Cognito request quotas and WhatsApp/SMS throughput. Start AWS Enterprise Support and the infrastructure event review (IEM eligibility under the new 2026 support plans is unverified; [AWS Support](https://aws.amazon.com/premiumsupport/pricing)). **T−6 to T−2 weeks:** k6 campaign in a production-shaped environment covering the sign-up spike at 500/s, steady 7k RPS, a 100k socket soak, failover during load and OTP provider throttling. Fix bottlenecks and re-run. Set the waiting-room admission rate to the **measured** safe sign-up rate with 30% headroom. **T−1 week:** deploy freeze. Scheduled scaling raises ECS minimum tasks to launch-day levels across three AZs. Raise the Aurora Serverless v2 minimum ACU so the writer does not scale from cold. Pre-warm the ALB through an AWS support case if still required (verify current guidance). Warm the caches. Brief on-call with doubled cover. **Launch day:** watch the sign-up funnel per second, DB writes/s, replica lag, Valkey memory, socket count and OTP delivery rate. Feature flags are ready to shed non-critical features (AI assistant, recommendations, video autoplay, digests) under load. Status page pre-drafted. **T+7 days:** scale down to observed load, then right-size and plan Savings Plans after 60–90 days of stable data.

## What changes from the current empire-x app

Every scale-out blocker in the code must be cleared before the load tests mean anything. Rate limits move to shared Valkey (TD-026). In-process timers move to `worker`. The Socket.IO Redis adapter is enabled, with WebSocket-only transport so polling no longer needs stickiness ([frontend-next/lib/socket.ts](../../../frontend-next/lib/socket.ts), [backend/socket.ts](../../../backend/socket.ts)). The in-memory `memPresence` and caches are removed or bounded. Uploads stop buffering up to 10 × 10 MB in Node RAM ([backend/middleware/upload.ts](../../../backend/middleware/upload.ts)). BullMQ worker `concurrency: 1` ([backend/lib/queue.ts](../../../backend/lib/queue.ts)) is raised per queue after testing. The DB pool (`DB_POOL_MAX` default 5, [backend/db/pool.ts](../../../backend/db/pool.ts)) is sized against RDS Proxy limits × task count. The `/api` rewrite through the Next host is removed, so `web` does not carry API volume ([04-frontend-platform](../04-frontend-platform/README.md)).

## Open decisions and risks

The **model's inputs are assumptions**: calls per user per day, the peak factor, sessions per day and connections per user. Instrument them in staging and beta, and re-run the model. No published launch-spike benchmark was collected. The official Cloudflare Waiting Room plan matrix was not fetched. Waiting-room behaviour on low-bandwidth Ethiopian mobile connections (queue page weight, reconnect on drop) must be tested on throttled devices. Internet shutdowns, of which Ethiopia has had at least 26 since 2016 ([Access Now](https://www.accessnow.org/region/ethiopia/)), can turn a launch into a regional outage that no capacity fixes. Avoid launch dates with known political or exam-season shutdown risk.

## Cost pointer

Recurring k6 is $200–1,000/month, the launch k6 campaign is a $3–5k one-off, AWS Enterprise Support starts at $5,000/month, and the waiting room sits inside Cloudflare Enterprise. The stage B launch month totals about $152k including a 25% contingency. See [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[Grafana k6 VUH docs](https://grafana.com/docs/grafana-cloud/k6/get-started/vu-hours), [Grafana k6 pricing](https://grafana.com/docs/grafana-cloud/platform/pricing-and-usage/performance-testing/), [Cloudflare Waiting Room plans](https://developers.cloudflare.com/waiting-room/plans) (not fetched), [TrustRadius Cloudflare vs Queue-it](https://www.trustradius.com/compare-products/cloudflare-vs-queue-it-virtual-waiting-room) (secondary), [Queue-it pricing](https://queue-it.com/pricing/), [AWS Support pricing](https://aws.amazon.com/premiumsupport/pricing), [AWS News Blog: new support plans](https://aws.amazon.com/blogs/aws/new-and-enhanced-aws-support-plans-add-ai-capabilities-to-expert-guidance), [AWS Builder Center: one user vs one million](https://builder.aws.com/content/3KNCzi5SY0duRZujaKE5X6Fs5IF/one-user-vs-one-million-users). Research notes [01](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md), [02](../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md), [06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md).
