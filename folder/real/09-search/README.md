# Search: Typesense, proven on Amharic first

## Purpose

This section decides how users search products, merchants, showrooms, posts and people, including geo ("near me"), typo tolerance and multilingual text in English and Amharic (Ge'ez script), with French, Arabic and Swahili to follow. It also covers retrieval for the AI assistant.

## Decision

**Typesense** (Typesense Cloud, or self-hosted on ECS in the VPC) is the primary search engine, fed from the Postgres outbox. **The decision is conditional on a proof of concept that verifies Amharic tokenization** on a real catalogue sample. **Postgres full-text search, fixed**, remains the fallback: the English-only configuration is corrected and the `ILIKE` queries are removed. **pgvector** in Aurora serves AI retrieval. Runners-up: **Meilisearch Cloud**, then **Algolia**.

## Why

**Cluster pricing fits a search-heavy social-commerce app.** Typesense bills by cluster resources (RAM/CPU) with **no per-search fee**. It supports typo tolerance, faceting, geo search and built-in vector/hybrid search. Its entry price is cited as $21.60–29.99/month, and one comparison put a ~500K-document catalogue at about **$14–28/month on Typesense vs about $655/month on Algolia**. Figures vary by source ([Codercops](https://blog.codercops.com/blog/full-text-search-typesense-meilisearch-algolia-2026); [buildmvpfast](https://www.buildmvpfast.com/api-costs/search)). Algolia charges per request and per record, roughly **$0.50–$1.00+ per 1,000 searches** ([Ondelva](https://ondelva.com/blog/2026/07/algolia-vs-meilisearch-vs-typesense-vs-elasticsearch-2026-search-pricing)). At 1M DAU with search-as-you-type, that becomes one of the largest variable lines in the stack.

**Postgres alone cannot serve Ethiopian users well.** The app's generated `tsvector` columns use the `english` configuration ([backend/db/migrate32.js](../../../backend/db/migrate32.js)), while the product ships English and Amharic. Postgres has no Amharic stemmer. Showroom and business search still use `ILIKE '%…%'`, and the search route falls back to `ILIKE` on error ([backend/routes/search.ts](../../../backend/routes/search.ts)). The migration that introduced `tsvector` records the cost: `ILIKE` at ~500 ms vs ~5 ms for `@@ to_tsquery`. Moving relevance-ranked, typo-tolerant, faceted and geo search off the OLTP writer also protects checkout latency during the spike.

**The Amharic question is unresolved, so it gates the decision.** No source confirmed Amharic/Ge'ez tokenization quality in Typesense, Meilisearch, OpenSearch or Algolia. Amharic needs tokenization on whitespace and Ethiopic punctuation (፣ ።) without stemming, and ideally normalisation of homophone characters. The PoC must show acceptable recall on real queries before the engine is committed.

## Alternatives considered and why rejected

**Meilisearch Cloud (runner-up):** excellent developer experience. Build plan $30/month (50K searches, 100K documents), with resource-based options ([buildmvpfast](https://www.buildmvpfast.com/alternatives/meilisearch)). Choose it if it handles Amharic better in the PoC. **Algolia:** best relevance tooling, but per-request pricing at 1M DAU and data held outside the VPC. **OpenSearch / Elastic:** most analyzer flexibility, but heavier to operate; OCU pricing was not retrieved. **Postgres-only:** zero new infrastructure and the correct fallback, but it lacks typo tolerance and Amharic analysis and competes with OLTP load. **A dedicated vector database:** unnecessary until pgvector recall or latency degrades at low-millions of vectors.

## Configuration baseline

| Area | Baseline |
|---|---|
| Deployment | Typesense Cloud HA (3 nodes, multi-AZ) in or near the primary region (quote required), or self-hosted 3-node Raft cluster on ECS with EBS-backed task storage in private subnets |
| Collections | `products` (title, description, tags, price, `merchant_id`, category, `location` geopoint, availability, locale fields), `merchants`/`showrooms` (name, category, geopoint, rating), `posts`, `people` (public-profile fields only; respect privacy settings and rounded locations) |
| Multilingual | Per-locale fields (`title_en`, `title_am`, ...) with locale-appropriate tokenization; `symbols_to_index`/`token_separators` set for Ethiopic punctuation; no stemming on Amharic; synonyms list curated with native speakers |
| Geo | `location` geopoint, filtered by radius; distance rounded in results for people (existing privacy rule) |
| Ingestion | Outbox events → `search-index` BullMQ queue → batched upserts (import API, 100–1,000 docs per batch); nightly reconciliation job comparing counts and checksums; full reindex runbook from Postgres |
| Query path | `api` proxies search (no client-side search keys exposed), or issues scoped, short-lived search keys filtered by visibility; per-user rate limit; cache hot queries in `valkey-cache` for 30–60 s |
| Fallback | Feature flag routes to Postgres FTS if Typesense is unhealthy; FTS fixed to `simple` (or `simple` + `pg_trgm`) for Amharic fields and `english` for English fields; `ILIKE '%…%'` removed in favour of trigram indexes |
| AI retrieval | `pgvector` (HNSW index) on product and merchant content embeddings in Aurora for the assistant's RAG; Typesense hybrid search for user-facing semantic product search once validated |
| Security | Search returns only public, non-deleted, visibility-checked documents; authorisation remains in the API |

## What changes from the current empire-x app

Search today is Postgres-only, using `tsvector` on posts, products and user profiles, `ILIKE` on showrooms and businesses, and on-the-fly `to_tsvector` ([backend/routes/search.ts](../../../backend/routes/search.ts); [backend/db/migrate2.js](../../../backend/db/migrate2.js)). The changes are: an outbox-fed indexer worker; a search abstraction in the API with a flag-controlled Postgres fallback; a migration that corrects the FTS configuration and adds trigram indexes (expand/contract); a `pgvector` extension and embeddings job; and removal of `ILIKE '%…%'` from hot paths. The Amharic PoC is a P0 pre-commit task. The full engine rollout is P1 if launch traffic can be served by the fixed Postgres FTS on readers.

## Open decisions and risks

The engine choice is **conditional on the Amharic PoC**; this is an engineering gate, not an owner decision. Ethiopian residency (OPEN decision 2) may require the search index for Ethiopian users' personal data (the `people` collection) to stay in-country. Product and merchant listings are public data, which likely matters less. Risks: index drift between Postgres and Typesense (mitigated by reconciliation); HA cluster sizing and cost unknown until the PoC; Arabic, French and Swahili analyzer support not verified.

## Cost pointer

Indicative (verify before budget approval): Typesense Cloud entry from **$21.60–29.99/month**. A production 3-node HA cluster sized for the full catalogue is **quote required** after the PoC fixes RAM needs. The self-hosted alternative costs Fargate compute and storage. Algolia for comparison: **$0.50–1.00+ per 1,000 searches**. pgvector adds only Aurora storage and compute. Full budget: [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[Note 03 §5](../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [note 01 §3](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md). Search prices are from third-party 2026 comparisons with conflicting figures; Amharic support in every engine is unverified. Suggestions: [../../recommendation/README.md](../../recommendation/README.md).
