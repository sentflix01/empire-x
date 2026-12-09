# Production — frozen module notes

> Last reviewed: 2026-12-09
>
> **What is here:** 142 hand-written notes on a source file or a group of files, listed in
> [INDEX.md](INDEX.md). They explain why a module exists and what it touches.
>
> **Frozen since 2026-12-09.** Nothing regenerates these pages and nothing checks them
> against the code. When a note and the code disagree, the code is right. For endpoints and
> auth, use the generated [API reference](../backend/API_REFERENCE.md), which CI checks on
> every pull request; the route notes link to it instead of copying its tables.
>
> **Do not add pages here.** Document a new module in the code (a header comment) or in the
> handbook page that owns the topic. The generated placeholder pages, the pages for deleted
> files and the sync script that produced them were removed on 2026-12-09 (decision
> 2026-12-09 "Generated documentation" in `project-brain/DECISIONS.md`, option C). The plan
> is to move these notes into module header comments later; until then, fix a note only
> when it is wrong.

## The four-question standard

Every note answers the same four questions, in this order:

| # | Section | Answers |
|---|---------|---------|
| 1 | **What is this?** | File identity: kind of module, one-line essence |
| 2 | **Why does it exist?** | The problem it solves / reason it was created |
| 3 | **What does it do?** | Functionality in plain language (behavior, tables; endpoints are in the API reference) |
| 4 | **What does it touch?** | Connections: APIs, DB tables, libraries, related docs |

## Navigation

Start at [INDEX.md](INDEX.md) for the list of notes.
