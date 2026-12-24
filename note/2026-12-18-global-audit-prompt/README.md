# Global-standard audit prompt and report QA prompt (2026-12-18)

> **Status:** Non-authoritative work note (`note/README.md`). Date: 2026-12-18. Commit read: `0581839`.
> **Owner:** project owner. Nothing in the application was changed, run or deployed to produce this folder.

## What this is

The owner asked for a detailed, global-standard audit of Nodbusiness: file by file and page by page, covering
security, performance, scalability, UI/UX, accessibility, brand and consistency, run strictly read-only, compared
against the previous snapshot, with six release gates and a timestamped report. This folder prepares that audit.
It does not contain the audit's results.

| File | Purpose |
|---|---|
| [AUDIT_PROMPT.md](AUDIT_PROMPT.md) | The prompt that runs the audit and builds the report artifact |
| [REPORT_QA_PROMPT.md](REPORT_QA_PROMPT.md) | The test prompt that checks the report (coverage, accuracy, safety, gate logic, honesty) before it is used |
| [inventory/backend.md](inventory/backend.md) | Backend inventory: 65 route files, 471 endpoints with auth class, middleware, data layer, 113 migrations, tests, 30 highest-risk files |
| [inventory/frontend-pages.md](inventory/frontend-pages.md) | Every route (71 pages, layouts, error boundaries, `proxy.ts`), access enforcement, states, metadata, 12 traced journeys, 25 priority pages |
| [inventory/frontend-system.md](inventory/frontend-system.md) | Design tokens, brand usage, components and duplicates, a11y and performance infrastructure, i18n coverage, tests |
| [inventory/docs.md](inventory/docs.md) | The baseline audit's structure and scoring, the house finding standard, the project's measurable standards, decisions, open items |
| [inventory/infra.md](inventory/infra.md) | Workflows, deployment topology, environment variable names, observability, read-only live checks per provider, public URLs |

The inventories were written from a static read of the repository. They are a starting list; the audit re-derives
the file list at the commit it audits. They contain no secret values and no personal data.

## Facts found while preparing

- **No "Audit Center" exists yet** in the repository or the owner's artifacts. The latest snapshot is
  `audit-report/` (2026-12-09, NB-001…NB-293, documentation 46/100, app readiness 54/100). The first run of the
  prompt compares against it and names its report "Nodbusiness Audit Center — <AUDIT_ID>", which later runs use as
  their snapshot.
- **No six-gate model existed.** The six gates in `AUDIT_PROMPT.md` §6 are **Proposed (owner to confirm)**,
  recorded in `project-brain/DECISIONS.md` (2026-12-18).
- **The baseline register has no status column**, so the first run must work out the status of every NB finding
  itself (§5.2 of the prompt).
- **Connectors at preparation time (each tested with one read on 2026-12-18):** GitHub REST works; Vercel works
  (team `sentflixs-projects`); Sentry works. **Supabase needs the owner to sign in again** in the claude.ai
  connector settings; **Render has no connector** (a read-only API key can be added through the session's
  credential form); mabl needs sign-in. Missing sources are reported as NOT VERIFIED.
- **The repository is public.** `GET /repos/sentflix01/empire-x` returned `"visibility": "public"` on 2026-12-18,
  while `docs/operations/DEPLOYMENT.md:283` and `DECISIONS.md` describe it as private. Consequences the audit must
  re-rate: the secrets in git history (NB-001) and the confidential folders (`docs/investor/`, `docs/patent/`,
  `docs/people/`, `docs/finance/`) are readable by anyone, and branch protection (NB-002) is now available on the
  free plan. Raised to the owner the same day; owner-only decision.

- **`folder/` is out of scope (owner instruction, 2026-12-18).** It holds the owner's production-ready documents.
  Audits do not open it or raise findings about it; they cover the working app (nodbusiness.vercel.app and what it
  uses) only. See `project-brain/DECISIONS.md`, entry 2026-12-18 "Audit scope excludes folder/".

## How to run

1. Owner: sign in to Supabase (and optionally connect Render) so fewer items end up NOT VERIFIED.
2. Start a new session on this repository and paste `AUDIT_PROMPT.md` from the line onward. Running it is large;
   it uses parallel read-only reviewers.
3. In a second session, paste `REPORT_QA_PROMPT.md` with the report link. Use the report only after ACCEPT or
   ACCEPT WITH FIXES.
