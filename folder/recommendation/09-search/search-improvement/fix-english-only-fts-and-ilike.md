# Fix English-only full-text search and the remaining ILIKE scans

| Field | Value |
|---|---|
| ID | REC-09-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [09 Search](../../../real/09-search/README.md) |
| Evidence | [backend/db/migrate32.js](../../../../backend/db/migrate32.js); [backend/routes/search.ts](../../../../backend/routes/search.ts); [Research note 01 §3](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

Search columns use `to_tsvector('english', …)` while the product ships English and Amharic. Showroom and business search still use `ILIKE '%…%'`, and the search route falls back to ILIKE on error.

## Why it matters

Amharic queries will not match well under the English stemmer, and leading-wildcard ILIKE scans tables, which collapses under spike load. Postgres remains the fallback even after Typesense.

## Recommended action

1. Add a `simple`-config tsvector (or trigram index) for non-English text.
2. Replace remaining ILIKE scans with trigram (`pg_trgm`) indexes.
3. Run search queries on read replicas; add an expand/contract migration.
