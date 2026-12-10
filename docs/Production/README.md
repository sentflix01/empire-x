# Production — The Codebase Encyclopedia

> Last reviewed: 2026-12-10
>
> **Status 2026-12-10 (owner decision, `project-brain/DECISIONS.md` entry 2026-12-10):** these
> pages were removed on 2026-12-09 and restored unchanged on 2026-12-10, because the owner keeps
> every doc. The generator (`scripts/production-docs-sync.cjs`) and the `docs-sync` workflow
> were **not** restored, since the workflow used paid GitHub Actions minutes, so no page here is
> updated automatically. The "Proposed" deletion below is withdrawn. When a page and the code
> disagree, the code is right; for endpoints and auth use the
> [API reference](../backend/API_REFERENCE.md).
>
> **What is here (counted 2026-12-09):** 779 pages. About 142 are hand-written notes on a
> source file or a group of files. 621 are generated placeholders (marked `AUTO-STUB`,
> "narrative pending curation") that hold only a line count and a source path. 45 pages (some
> of them placeholders) describe files that have since been deleted (marked `HISTORICAL`).
>
> **How fresh it is:** pages are created and updated by `scripts/production-docs-sync.cjs`.
> Its output reaches `main` only when someone merges the `docs-sync` branch, which last
> happened on 2026-11-24 (#281); on 2026-12-09 `npm run production:sync:check` reported 88
> pending changes. Endpoint tables in route pages can therefore be out of date.
> When a page and the code disagree, the code is right. For endpoints and auth, use the
> generated [API reference](../backend/API_REFERENCE.md), which CI checks on every pull
> request.
>
> **Proposed (owner to confirm):** delete the placeholder and historical pages and the sync
> script, and keep the hand-written notes until they move into module header comments.
> See `project-brain/DECISIONS.md`, entry 2026-12-09 "Generated documentation". Nothing has
> been deleted.

## The four-question standard
Every document answers the same four questions, in this order:

| # | Section | Answers |
|---|---------|---------|
| 1 | **What is this?** | File identity: kind of module, one-line essence, size |
| 2 | **Why does it exist?** | The problem it solves / reason it was created |
| 3 | **What does it do?** | Functionality in plain language (endpoints, tables, behavior) |
| 4 | **What does it touch?** | Connections: APIs, DB tables, libraries, related docs |

## Conventions
- Meaningful files get one document each; trivial boilerplate (thin page
  wrappers, numbered migrations) is grouped into a single doc with a table.
- Route endpoint tables are generated from backend/api-catalog.json and can be
  refreshed with `npm run docs:api`.
- Pages were verified against source during the August 2026 audit passes; later
  code changes reach this folder only when the docs-sync branch is merged, and the
  automatic docs-sync run is paused since 2026-12-09 (run it by hand from the Actions tab).

## Navigation
Start at INDEX.md for the full map.
