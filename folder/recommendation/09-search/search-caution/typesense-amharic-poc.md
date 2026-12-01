# Prove Amharic search quality in Typesense before committing

| Field | Value |
|---|---|
| ID | REC-09-CAUTION-1 |
| Type | caution |
| Priority | P1 — within 90 days of launch |
| Relates to | [09 Search](../../../real/09-search/README.md) |
| Evidence | [Research note 03 §5](../../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md) |
| Status | Proposed |

## Summary

No source confirmed Ge'ez-script tokenization quality in Typesense, Meilisearch, OpenSearch or Algolia.

## Why it matters

Ethiopia is the first market. A search engine that tokenizes Amharic poorly is a quality failure, whatever its price.

## Recommended action

1. Index a real Amharic + English catalogue sample, including Ethiopic punctuation (፣ ።).
2. Score relevance on a fixed query set against Postgres FTS.
3. Fallback option: Meilisearch Cloud, or stay on Postgres FTS longer.
