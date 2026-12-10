# Implementation Log

> Last reviewed: 2026-12-10
>
> **Status 2026-12-10 (owner decision, `project-brain/DECISIONS.md` entry 2026-12-10):** this
> folder was removed on 2026-12-09 and restored unchanged on 2026-12-10, because the owner keeps
> every doc. Its generator and the `docs-sync` workflow were **not** restored (paid GitHub
> Actions minutes), so no reports are added after commit `34e9490a1` (2026-11-24). The
> "Proposed" deletion below is withdrawn. For later history use `git log` and the
> pull-request list.
>
> **Status: generated, not current.** Each page restates one commit (`git show --stat` plus the
> first lines of the message). The newest report is for commit `34e9490a1` (2026-11-24);
> the 91 commits on `main` after it (69 without merges, counted on 2026-12-09) have none,
> because generated docs reach `main` only when someone merges the `docs-sync` branch,
> and the automatic run is paused (see below). For current history use `git log` and the
> pull-request list, which hold the same facts.
>
> **Proposed (owner to confirm):** delete this folder and its generator and keep a curated
> root `CHANGELOG.md` written at release time instead. See `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Generated documentation". Nothing has been deleted.

> **Every task merged to `main` gets an auditable report here** — auto-generated
> from the commit itself (message, changed files, stats), so the log can never
> disagree with what actually shipped.

## The four questions each report answers
1. **What was this task?** — categorized work item
2. **Why does it exist?** — the commit's stated rationale
3. **What was done?** — files changed, insertions/deletions, test + doc coverage flags
4. **Verification** — merged only after the blocking CI gate passed for that exact commit

## How it works
| Step | What happens |
|---|---|
| You merge a PR (or push to main) | CI runs: typecheck → tests → build |
| `Nodbusiness Docs Sync` (manual run since 2026-12-09) | Regenerates the API reference, syncs `docs/Production/`, generates one report per new commit here, and force-pushes the result to the `docs-sync` branch. It reaches `main` only through a pull request from that branch |
| Locally | `npm run log:sync` — same generation, idempotent |

## Conventions
- File naming: `YYYY-MM-DD-<short-hash>-<slug>.md` — one per commit
- `INDEX.md` is the chronological table (newest first), regenerated every run
- Reports are append-only history — never edit a shipped report; add follow-up commits instead

## Related
- `docs/operations/CHANGE_LOG.md` — user-facing release narrative (curated)
- `docs/Production/` — notes on selected source files (see its README for coverage)
- This folder — **proof of what was done, when, and how big it was**
