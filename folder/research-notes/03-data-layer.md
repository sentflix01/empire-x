# Production Data Layer for Nodbusiness (database, cache, queues and workflows, realtime, search, media and CDN, analytics): research notes, 2026-12-01

Scope: choose a winner and a runner-up per layer for nodbusiness.com, based on quality first (performance, scalability, durability, operability), with 2026 pricing for budgeting. The current stack is PostgreSQL + Redis + Socket.IO + BullMQ-style jobs on Node.js/TypeScript. Targets are a launch spike of about 1M sign-ups, growth to 1M+ DAU, and users in Ethiopia/Africa, the EU/UK and the US.

**Method and limits (read first).** In this session, WebFetch could not resolve `aws.amazon.com`, `ably.com` or `developers.cloudflare.com`; they are outside the session's allowed network domains. So no vendor pricing page was fetched directly. Prices below come from web-search syntheses, which are mostly third-party 2026 pricing guides, plus official doc URLs that the search surfaced. Every price is marked with its source and should be **re-verified against the vendor page before budgets are committed**. Where sources conflict, both are given. All prices are us-east-1 / USD and on-demand unless stated. Research budget: about 15 searches. Several sub-questions are therefore in Gaps.

---

## 1. Primary database (Postgres): Aurora PG, Serverless v2, Limitless/DSQL, RDS, AlloyDB/Cloud SQL, Neon, Supabase, CockroachDB, Spanner, PlanetScale Postgres

### Takeaway
**Winner: Amazon Aurora PostgreSQL (I/O-Optimized). Use provisioned Graviton writer + reader instances, or Serverless v2 for the spiky launch phase, with RDS Proxy/PgBouncer in front.** It keeps full Postgres compatibility with the existing schema and migrations, and it provides managed read replicas, PITR and a Global Database path. **Runner-up: PlanetScale Postgres.** It is a strong price/performance alternative (Metal / local NVMe) with a clear HA tier, but it is younger on Postgres. Aurora DSQL (distributed, multi-region active-active) is *not* recommended as the primary store yet: it implements a Postgres subset (no foreign keys, triggers or sequences), which would force schema and app rewrites. Horizontal scale should follow the Notion pattern (application-level sharding by tenant/merchant into logical shards) only once a single writer is exhausted.

### Cited Findings
- Aurora Serverless v2 Standard: **$0.12 per ACU-hour**; Standard I/O is **$0.20 per million requests**. Source: [CloudZero](https://www.cloudzero.com/blog/aws-aurora-pricing/), [Cloudburn](https://cloudburn.io/blog/amazon-aurora-pricing), [futuretweets](https://futuretweets.com/rds-vs-aurora-vs-serverless-v2-2026/).
- Aurora Serverless v2 I/O-Optimized: many 2026 guides cite **$0.156/ACU-hr** (the AWS pricing page's worked example). A ClickHouse analysis says the AWS us-east-1 Bulk Price List checked on **2026-11-30** showed **$0.16/ACU-hr**. ClickHouse is a competitor, so treat its figure with caution. Source: [ClickHouse](https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres); [Factualminds](https://www.factualminds.com/blog/amazon-aurora-pricing-io-optimized-serverless-v2-global/).
- Aurora I/O-Optimized storage: **$0.225/GB-month with I/O included**. Source: [Cloudburn](https://cloudburn.io/blog/amazon-aurora-pricing), [ClickHouse](https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres).
- Serverless v2 range: the sources say **0.5 ACU minimum and 256 ACU maximum**. One source says Serverless v2 can scale to zero (0 ACU). This conflicts with the 0.5 floor, so confirm in AWS docs. Source: [Encore](https://encore.dev/articles/aurora-serverless-v2), [usage.ai](https://www.usage.ai/blogs/aws/rds/aurora-serverless-v2/).
- Aurora DSQL: **$8.00 per million DPUs** (us-east-1/2) plus **$0.33/GB-month** storage, with no compute charge when idle. The free tier is 100,000 DPUs and 1 GB per month. Source: [Security Boulevard, Jun 2026](https://securityboulevard.com/2026/06/amazon-aurora-dsql-pricing-the-complete-2026-guide/), [usage.ai](https://www.usage.ai/blogs/aws/database-savings-plans/aurora/dsql-pricing/), [AWS Database Blog](https://aws.amazon.com/blogs/database/monitor-amazon-aurora-dsql-costs-with-the-aurora-dsql-console-and-cloudwatch-alarms/).
- DSQL multi-region: replicated writes cost additional DPUs equal to the originating writes, with no separate replication transfer charge, and the witness Region is free. In November 2026, DSQL added cross-continent clusters, PL/pgSQL and faster writes. Source: [DEV, Nov 2026](https://dev.to/damogallagher/aurora-dsql-november-2026-cross-continent-clusters-plpgsql-faster-writes-j5m).
- DSQL is a PostgreSQL subset with no foreign keys, triggers or sequences (unverified against AWS docs; PL/pgSQL support may be changing this). Source: [Cloudvisor](https://cloudvisor.co/amazon-aurora-dsql/), [DEV practical guide](https://dev.to/aws-builders/amazon-aurora-dsql-a-practical-guide-to-awss-distributed-sql-database-2n58).
- PlanetScale Postgres (third-party captures, not the vendor page): single-node PS-5 from **$5/mo**, a 3-node HA cluster (PS-5 arm64, EBS) from **$15/mo**, and Postgres Metal (M-10) from **$50/mo**. The largest listed is PS-2560 HA at **$4,529/mo (arm64) and $5,599/mo (x86-64)**. The free Hobby tier is gone; sources disagree on whether it ended in 2024 or 2026. Source: [Actual Database](https://actualdatabase.com/planetscale-postgres-pricing-per-month/), [Stackwrite](https://stackwrite.com/blog/planetscale-pricing-2026/), [Budgetforge](https://www.budgetforge.dev/tools/planetscale-pricing-2026).
- Notion's sharding: **32 physical Postgres instances × 15 logical shards (schemas) = 480 shards**, partitioned by workspace so a tenant's data stays on one shard. Routing is in application code (TypeScript) with PgBouncer for pooling. 480 was chosen because it divides evenly many ways. Notion later grew from 32 to 96 instances (5 schemas each). The trigger was VACUUM stalls and TXID-wraparound risk. Source: [Notion engineering blog](https://www.notion.com/blog/sharding-postgres-at-notion), [Quastor](https://blog.quastor.org/p/notion-sharded-postgres-database-8af4).
- Critics of Notion's design note that Vitess-style systems allow arbitrary reshard counts. Source: [Hacker News](https://news.ycombinator.com/item?id=28776786).

### Inferences
- **Budget model (illustrative, Serverless v2 I/O-Optimized at $0.16/ACU-hr, 730 h/mo):**
  - Launch (1M sign-up spike): writer averaging 16 ACU plus 2 readers averaging 8 ACU = 32 ACU, about **$3,740/mo** compute. 500 GB storage is about **$113/mo**.
  - 1M+ DAU: writer averaging 64 ACU plus 3 readers averaging 32 ACU = 160 ACU, about **$18,700/mo** compute. Once load is steady, provisioned Graviton instances with Reserved Instances / Database Savings Plans would likely be cheaper. Instance-hour prices were not captured (see Gaps).
  - I/O-Optimized is the right default for a chat- and feed-heavy, write-heavy workload, because Standard's $0.20/M I/O charges are unpredictable at scale.
- **Path to scale:** single writer + readers → split chat/messages out of the commerce DB → tenant-keyed logical shards (merchant_id), Notion-style. Design keys now: bigint/UUIDv7 IDs, merchant_id on every tenant table, and no cross-merchant FK joins in hot paths. That keeps sharding cheap later.
- **Multi-region:** the primary should live in an EU (or US) region, with readers/Global Database secondaries near users. DSQL could later suit a narrowly scoped, globally written table set (sessions, carts) if its subset limits are acceptable.
- PlanetScale Postgres is the runner-up for raw price/performance (local NVMe Metal). Choose it if AWS lock-in or Aurora I/O cost becomes the dominant concern.

### Gaps
- AWS Aurora/RDS provisioned instance-hour prices (db.r7g/r8g), RDS Proxy price, backup/PITR storage price, and Aurora Limitless pricing were not retrieved; aws.amazon.com was blocked and the searches did not cover them.
- No 2026 pricing was gathered for Neon (post-Databricks), Supabase, CockroachDB, Google Spanner (PG interface), AlloyDB or Cloud SQL. From pre-2026 training knowledge (unverified): Spanner and CockroachDB give true multi-region writes but with PG-compatibility gaps, and AlloyDB is the closest GCP analogue to Aurora. Verify before comparing.
- No benchmark was found comparing PgBouncer, PgCat, Supavisor and RDS Proxy.
- The Figma DBProxy horizontal-sharding post was not retrieved.

---

## 2. Cache, sessions and rate limiting: ElastiCache (Valkey vs Redis OSS), MemoryDB, Upstash, Memorystore, Dragonfly; licensing

### Takeaway
**Winner: Amazon ElastiCache for Valkey.** Use node-based cluster mode for the Socket.IO adapter and BullMQ (predictable latency, no ECPU surprises from pub/sub fan-out), or Serverless for the cache. On serverless it is **about 33% cheaper than ElastiCache Redis OSS** on both meters, and it is governed by the Linux Foundation under BSD. **Runner-up: Redis 8 (Redis Cloud / self-managed)**, which is open source again under AGPLv3 and has strong performance claims.

### Cited Findings
- ElastiCache Serverless us-east-1:
  - Valkey: **$0.084/GB-hour** data stored and **$0.0023 per million ECPUs**.
  - Redis OSS / Memcached: **$0.125/GB-hour** and **$0.0034 per million ECPUs**. That makes Valkey about 32–33% lower on each meter.
  - Minimum metered storage is 100 MB for Valkey (about $6/mo idle) versus 1 GB for Redis OSS (about $91/mo).
  - One outlier guide lists $0.100/GB-hr and $0.0027 per million ECPUs for Valkey; it conflicts with the others.
  - Source: [Upstash blog 2026](https://upstash.com/blog/aws-elasticache-pricing-explained-2026-full-cost-breakdown), [Security Boulevard Jun 2026](https://securityboulevard.com/2026/06/elasticache-serverless-pricing-the-complete-2026-guide/), [Cloudburn](https://cloudburn.io/blog/amazon-elasticache-pricing), [Leanopstech](https://leanopstech.com/blog/elasticache-serverless-vs-node-pricing/).
- Cloudburn reports that ElastiCache Extended Support for older engine versions adds up to 80% to the price. Source: [Cloudburn](https://cloudburn.io/blog/amazon-elasticache-pricing).
- Redis licensing history:
  - In 2024 Redis moved to source-available licenses (RSALv2/SSPL).
  - With **Redis 8 (May 2025) it added AGPLv3**, which is OSI-approved.
  - Source: [The Register](https://www.theregister.com/2025/05/01/redis_returns_to_open_source/), [InfoQ](https://www.infoq.com/news/2025/05/redis-agpl-license), [Techzine](https://www.techzine.eu/news/infrastructure/131056/redis-returns-to-open-source-after-damaging-community-relationship).
- Valkey was forked from Redis in March 2024 under Linux Foundation governance. **Valkey 9** (GA in late 2025) added multi-tenant clustering (numbered databases in cluster mode) and safer shutdowns. Source: [The Register, Sep 2025](https://www.theregister.com/2025/09/29/valkey_9/), [It's FOSS](https://news.itsfoss.com/valkey-9-release).
- Redis claims Redis 8 has 30+ performance improvements, commands up to 87% faster and double the throughput. These are vendor claims. Third-party Valkey vs Redis benchmarks are inconsistent and unverified. Source: [InfoWorld](https://infoworld.com/article/3975620/redis-bets-big-on-an-open-source-return.html), [Techzine on Redis 8.2](https://www.techzine.eu/news/applications/133791/redis-8-2-available-with-significant-performance-improvements).

### Inferences
- **Budget model (Valkey Serverless, illustrative):**
  - 20 GB hot data × $0.084 × 730 h is about **$1,226/mo**.
  - 10k ops/s is about 26B ops/mo, which is about **$60/mo** at 1 ECPU per op.
  - At 100k ops/s, ECPU cost is about **$600/mo**.
  - Cost is dominated by memory, not traffic.
- Valkey is wire-compatible with the Redis OSS 7.2 API. That means the existing ioredis, BullMQ and `@socket.io/redis-adapter` code should work unchanged (inferred from the fork lineage; confirm with BullMQ docs).
- Separate the clusters by failure domain:
  - (a) cache, sessions and rate limits (evictable);
  - (b) BullMQ queues (noeviction, AOF/replicas);
  - (c) Socket.IO pub/sub.
  - Do not put queues on an evicting cache.
- AGPL Redis 8 is fine to *use* as a network service without modification. Valkey avoids the licensing question altogether and is the AWS-native default.

### Gaps
- Node-based cache.r7g pricing for Valkey vs Redis OSS, and MemoryDB pricing, were not retrieved.
- No 2026 pricing was gathered for Upstash, Memorystore for Valkey or Dragonfly Cloud. No independent Dragonfly vs Valkey benchmark was retrieved.

---

## 3. Queues, jobs, events and workflows: SQS/SNS/EventBridge, BullMQ, Kafka (MSK/Confluent), Pub/Sub, Temporal/Inngest, outbox

### Takeaway
**Winner (combination): keep BullMQ on a dedicated Valkey cluster for app jobs (emails, thumbnails, notifications fan-out), and add Temporal Cloud for order/payment sagas.** Temporal gives durable execution, retries, timers and compensation. Pair it with a **transactional outbox** table in Postgres so domain events are never lost between the DB commit and the publish. **Runner-up for workflows: Inngest.** **Runner-up for the event bus: SQS/SNS/EventBridge.** Kafka/MSK is not justified at launch scale; revisit for analytics/CDC streaming.

### Cited Findings
- Temporal Cloud pay-as-you-go:
  - **$50 per million Actions** for the first 5M, then tiers of $45, $40, $35, $30 and **$25/M above 100M**.
  - Active storage $0.042/GB-hr and retained storage $0.00105/GB-hr.
  - Larger discounts are available with a commit.
  - Source: [Temporal pricing](https://temporal.io/pricing), [Orb pricing atlas 2026](https://www.withorb.com/pricing-atlas/temporal), [Temporal Cloud docs](https://docs.temporal.io/cloud/overview).
- About mid-September 2026, Temporal replaced the $100/mo Essentials minimum with pay-as-you-go: no base fee, $50 per million Actions and $150 of credit for 90 days. Older pages still showing "$25/M at $100/mo" look outdated. Source: [whichdevtool 2026](https://whichdevtool.com/tools/temporal-cloud/), [Startupik 2026](https://startupik.com/temporal-cloud-cost-ai-agent-startup-2026/). Single-source claim; verify on temporal.io/pricing.

### Inferences
- **Budget model (Temporal):**
  - Assume about 20 Actions per order saga (create → reserve stock → payment intent → webhook wait/timer → confirm → notify) and 1M orders/mo, which is about 20M Actions.
  - Assuming tier breakpoints at 5M/10M, about 5M×$50 + 5M×$45 + 10M×$40 is roughly **$875/mo**. The breakpoints beyond the first 5M are assumed, not sourced.
  - Temporal is cheap relative to the integrity value it adds on payments.
- Outbox pattern: write the domain event row in the same Postgres transaction as the state change. A relay (a BullMQ worker, or Debezium CDC later) publishes it and marks it sent. Consumers must be idempotent and keyed by event id. This is the standard fix for dual-write inconsistency between Postgres and queue/webhook side effects.
- BullMQ's durability depends on Redis/Valkey persistence. Use a non-evicting, replicated, AOF-enabled cluster, and keep payment-critical state in Postgres or Temporal, not only in Redis.

### Gaps
- SQS/SNS/EventBridge per-million prices, MSK/Confluent and Google Pub/Sub prices, and Inngest pricing were not retrieved. Search results omitted them, and aws.amazon.com was blocked.
- No Temporal-vs-Inngest operability comparison was captured.

---

## 4. Realtime chat and notifications at 1M concurrent: self-hosted Socket.IO + Redis adapter vs Ably / Pusher / PubNub / API Gateway WS / AppSync Events / Cloudflare Durable Objects

### Takeaway
**Winner: Cloudflare Durable Objects (WebSocket Hibernation API), one DO per conversation/room.** It runs globally at the edge, which matters for Ethiopia/Africa latency. Outgoing messages are free, incoming messages are billed at 20:1, and idle hibernated sockets incur no duration charge, so 1M mostly-idle connections are cheap. The trade-off is a rewrite away from Socket.IO semantics. **Runner-up: Ably**, a fully managed pub/sub with SLAs, history and presence that is the lowest-effort path. It costs more at volume, and its 2026 billing model is in flux. Self-hosted Socket.IO + Redis adapter is viable as the **launch-phase bridge** (it is what the code uses today). At 1M concurrent it needs many sharded Node processes plus Redis sharded pub/sub, and carries the most operational burden.

### Cited Findings
- Cloudflare Durable Objects billing:
  - Incoming WebSocket messages are billed at **20:1** against requests (100 messages = 5 requests). **Outgoing messages and protocol pings are free.**
  - Hibernation-eligible idle objects are **not billed for duration**.
  - Paid plan: 1M requests/mo included, then **$0.15 per million**; 400,000 GB-s included, then **$12.50 per million GB-s**; $5/mo minimum.
  - Source: [Cloudflare DO pricing docs](https://developers.cloudflare.com/durable-objects/platform/pricing) (via search; could not be fetched directly), [oflight 2026-07](https://www.oflight.co.jp/en/columns/cloudflare-durable-objects-2026-07).
- Ably usage rates:
  - **$2.50 per million messages**, dropping to **$0.50/M** at volume.
  - **$1.00 per million connection minutes** and $1.00/M channel minutes, both dropping to $0.20/M.
  - $0.25/GiB data transfer.
  - Plans: Free (6M messages/mo), Standard $29/mo, Pro $399/mo plus usage. Standard is reported at 10K connections/channels and Pro at 50K.
  - One November 2026 capture says Ably moved to **MAU-based pricing on 5 Nov 2026**, with 20,000 messages and 2,000 connection-minutes per user per month included. This is unconfirmed.
  - Source: [Ably docs (GitHub)](https://github.com/ably/docs/blob/main/src/pages/docs/platform/pricing/index.mdx), [Budgetforge 2026](https://www.budgetforge.dev/tools/ably-pricing-2026), [usagepricing](https://www.usagepricing.com/blueprint/ably).
- Ably's own Socket.IO guide puts the practical limit at about **10k–30k concurrent connections per Socket.IO instance**. It reports that Trello's Socket.IO setup struggled above about 10k connections per process even with a Redis store. Ably is a vendor with an interest here. Source: [Ably, Scaling Socket.IO](https://ably.com/topic/scaling-socketio).
- A 600k-connection Socket.IO + Redis chat on Fargate is claimed without methodology. Source: [Medium](https://medium.com/@govardhan.s/building-a-scalable-real-time-application-with-socket-io-and-redis-ccbc64bd672b).

### Inferences
- **Budget model at 1M DAU** (assume 30 min connected per user per day, about 900M connection-minutes/mo, and 50 incoming / 500 outgoing messages per user per day):
  - **Durable Objects:** 1.5B incoming/mo ÷ 20 = 75M requests × $0.15/M is about **$11/mo** for messages, plus WebSocket-upgrade requests and the Workers plan. Duration is near zero with hibernation, and outgoing fan-out is free. Expect well **under $500/mo**; storage/SQLite-in-DO costs are not captured.
  - **Ably (per-minute model):** 900M connection-minutes is $180–900. Messages: Ably counts each delivery, so 15B+ deliveries is $7.5k at $0.50/M up to $37.5k at $2.50/M. That gives roughly **$8k–40k/mo**, and the MAU model may change this materially. Get an enterprise quote.
  - **Self-hosted Socket.IO:** at about 20k connections per process, 1M concurrent means about 50+ Node processes plus a sharded Redis/Valkey pub/sub cluster and sticky load balancing. Compute is moderate, but the on-call burden is the real cost.
- Recommended staged path:
  1. Launch on Socket.IO + Valkey adapter, keeping the message persistence path in Postgres as the source of truth.
  2. Abstract the realtime transport behind an interface.
  3. Migrate rooms/DMs to Durable Objects (or Ably) before concurrency crosses about 100k.
- Push notifications for offline users (FCM/APNs/Web Push) sit outside the WebSocket layer and should go through the job queue.

### Gaps
- No pricing was gathered for Pusher, PubNub, AWS API Gateway WebSockets or AppSync Events.
- No credible public 1M-connection Socket.IO benchmark, and no Redis 7 sharded pub/sub benchmark, was found.
- Discord (Cassandra → ScyllaDB, Elixir gateways), Slack and WhatsApp (Erlang) architecture posts were not retrieved, so no cited lessons are available.
- Workers request pricing for WebSocket upgrades and DO SQLite storage pricing were not captured.

---

## 5. Search (product and merchant, geo, multilingual incl. Amharic/Arabic/French/Swahili) and vector search for the AI assistant

### Takeaway
**Winner: Typesense (Cloud or self-hosted).** It is billed by cluster resources, with no per-search fees, which matters for feed/search-heavy social commerce. It supports typo tolerance, faceting, geo search and built-in vector/hybrid search. **Runner-up: Meilisearch Cloud.** Algolia has the best relevance tooling but is priced per request and record, which gets expensive at 1M DAU. **Postgres FTS + pg_trgm + pgvector** is the right *starting point* and fallback (zero new infrastructure), but Amharic (Ge'ez script) has no built-in Postgres stemmer. Dedicated search should take over once catalog relevance matters.

### Cited Findings
- Algolia: free tier about 10K searches and 10K records/mo. Paid is roughly **$0.50–$1.00+ per 1,000 searches** (Grow plan from $0.50/1K), priced per request plus per record. Source: [Ondelva, Jul 2026](https://ondelva.com/blog/2026/07/algolia-vs-meilisearch-vs-typesense-vs-elasticsearch-2026-search-pricing), [Codercops 2026](https://blog.codercops.com/blog/full-text-search-typesense-meilisearch-algolia-2026).
- Typesense Cloud: billed hourly by cluster (RAM/CPU), with no per-search charges. Starting price is cited as **$21.60/mo** in one source and **$29.99/mo** in another. One source puts a ~500K-document catalog at about **$14–28/mo on Typesense vs about $655/mo on Algolia** (figures vary by source). Source: [Codercops](https://blog.codercops.com/blog/full-text-search-typesense-meilisearch-algolia-2026), [buildmvpfast, Jun 2026](https://www.buildmvpfast.com/api-costs/search), [Kanopy Labs](https://kanopylabs.com/blog/algolia-vs-meilisearch-vs-typesense).
- Meilisearch Cloud: Build plan **$30/mo** (50K searches, 100K documents), and one source lists an XS resource instance at **$23/mo**. Both usage-based and resource-based options exist. Source: [buildmvpfast](https://www.buildmvpfast.com/alternatives/meilisearch), [Contra Collective commerce test 2026](https://contracollective.com/blog/meilisearch-vs-typesense-vs-algolia-headless-commerce-2026).

### Inferences
- Index products, merchants and storefronts into Typesense from the outbox/CDC stream, with Postgres as the source of truth. Use Typesense geo fields for "near me" merchants and hybrid (keyword + embedding) search for the AI assistant's product retrieval.
- Use pgvector in Aurora for assistant memory and RAG over merchant content up to low millions of vectors. Move to the search engine's vector index or a dedicated vector DB only if recall or latency degrades.
- Multilingual: Amharic needs tokenization on whitespace/Ethiopic punctuation (፣ ።) with no stemming. Validate the chosen engine with a real Amharic catalog sample before committing (assumption; not tested).

### Gaps
- OpenSearch Serverless OCU pricing and Elastic Cloud pricing were not retrieved.
- No source confirmed Amharic/Ge'ez tokenization quality in Typesense, Meilisearch, OpenSearch or Algolia. Arabic, French and Swahili analyzer support was not verified.
- No pgvector-vs-dedicated vector DB benchmark was captured.

---

## 6. Object storage, media pipeline and CDN: S3/R2/GCS, image optimization, video, malware scanning, egress

### Takeaway
**Winner: Cloudflare R2 for media storage** (zero egress) behind Cloudflare's CDN, with Cloudflare Images (or Next/Image on a cached loader) for resizing and **Cloudflare Stream** for short video. **Runner-up for video: Mux** (more mature analytics/DRM, lower per-minute delivery on paper). S3 remains the runner-up for storage, for backups and private documents next to Aurora. Malware scanning must sit in the upload pipeline (quarantine bucket → scan → promote).

### Cited Findings
- R2 Standard:
  - Storage **$0.015/GB-month**; **Class A (writes/lists) $4.50/M**; **Class B (reads) $0.36/M**; **egress free**.
  - Free tier: 10 GB-month, 1M Class A and 10M Class B per month.
  - Infrequent Access: $0.01/GB-month, $9.00/M Class A, plus a per-GB retrieval fee.
  - Usage rounds up to whole units.
  - Source: [flarelog](https://flarelog.dev/cloudflare-r2-pricing), [egresscost](https://egresscost.com/cloudflare/), [Upstash KB 2026](https://upstash.com/kb/cloudflare-r2-pricing-in-2026-storage-operations-and-real-monthly-bills), [Mecanik](https://mecanik.dev/en/posts/cloudflare-r2-pricing-explained-real-costs-vs-s3-and-backblaze/).
- Cloudflare Stream:
  - **$5 per 1,000 minutes stored** and **$1 per 1,000 minutes delivered**; ingest/encoding is included.
  - There is no perpetual free tier; storage is prepaid.
  - Pro/Business plans add 100 storage minutes and 10,000 delivery minutes per month.
  - Billed per minute.
  - Source: [Kanopy Labs](https://kanopylabs.com/blog/mux-vs-cloudflare-stream-vs-aws-ivs), [apiscout 2026](https://apiscout.dev/guides/mux-vs-cloudflare-stream-api-2026), [LiveAPI](https://liveapi.com/blog/cloudflare-stream/).
- Mux (third-party figures conflict):
  - One source: storage $0.0024/min/mo, delivery $0.0008/min after **100K free delivery minutes/mo**, and encoding free at Basic quality ($0.025–$0.0384/min at Plus/Premium 720p).
  - Another source: $0.005/min encoded, $0.00096/min delivered and $0.003/min/mo stored.
  - Billed per second.
  - Source: [Leanopstech 2026](https://leanopstech.com/blog/mux-vs-cloudflare-stream-vs-cloudfront-2026/), [buildmvpfast](https://www.buildmvpfast.com/alternatives/cloudflare-stream), [apicostcalc](https://apicostcalc.com/mux-vs-cloudflare-stream-vs-bunny-stream-cost-calculator.html).
- Comparisons conflict on which is cheaper overall, because each assumes different volumes and tiers. Source: [Kanopy Labs](https://kanopylabs.com/blog/mux-vs-cloudflare-stream-vs-aws-ivs) vs [buildmvpfast](https://www.buildmvpfast.com/alternatives/cloudflare-stream).

### Inferences
- **Budget model (1M+ DAU, illustrative):**
  - **R2:** 50 TB × $0.015 = $750, plus 100M uploads × $4.50/M = $450, plus 2B origin reads × $0.36/M = $720 (most reads absorbed by CDN cache). Total about **$1.9k/mo with $0 egress**. On S3, serving 200 TB/mo of image egress would cost many thousands more; S3 egress price was not captured.
  - **Stream:** 100K stored minutes = $500/mo, and 10M delivered minutes = **$10,000/mo**. Mux at about $0.0008/min delivered would be about $7,900 for the same delivery, but adds encoding/storage under its own model. Video delivery, not storage, dominates the media bill, so cap clip length and resolution.
- Pipeline:
  1. Presigned PUT to an R2 quarantine bucket.
  2. Queue job: MIME/magic-byte check, size limits, AV scan (ClamAV worker or a managed scanner), EXIF strip, perceptual-hash moderation.
  3. Promote to the public bucket and emit an outbox event.

### Gaps
- Cloudflare Images pricing, imgix pricing, S3/GCS storage and egress prices, AWS MediaConvert pricing, and managed malware-scanning services (e.g. GuardDuty Malware Protection for S3) were not retrieved.
- Cloudflare's Africa PoP coverage (e.g. Addis Ababa) was not verified.

---

## 7. Analytics / warehouse (brief): ClickHouse, BigQuery, Snowflake, PostHog

### Takeaway
No pricing was captured in this session. Provisional recommendation from architecture fit only (unverified): **PostHog** (product analytics, flags, session replay; it runs on ClickHouse) for product metrics, plus **ClickHouse Cloud or BigQuery** for the event warehouse fed by the outbox/CDC stream. Do not run analytics on the OLTP Aurora writer.

### Cited Findings
- ClickHouse publishes Postgres cost analysis comparing Aurora I/O pricing, which shows ClickHouse's own positioning in Postgres-adjacent workloads. As a competitor, it is not a neutral source. Source: [ClickHouse](https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres).

### Inferences
- Event volume at 1M DAU (likely billions of events/mo) favours a columnar store over Postgres. Pick based on team skill (SQL + managed) and data-residency needs for EU/Ethiopia users.

### Gaps
- 2026 pricing for ClickHouse Cloud, BigQuery (on-demand per TiB / editions), Snowflake credits and PostHog event tiers was not researched within the budget.
