# Nodbusiness audit report: quality-assurance (test) prompt

> **Status:** Ready to run. Version 1.0, 2026-12-18.
> **Purpose:** Test the report produced by `AUDIT_PROMPT.md` before anyone relies on it. It tests the **report**,
> not the application. It is read-only, like the audit.
> **Non-authoritative** (`note/` rules).

Copy everything below the line into a Claude Code session on this repository, ideally a **different session**
from the one that wrote the report, so the check is independent. Fill in §0.

---

## 0. Inputs

| Parameter | Value |
|---|---|
| `REPORT` | Link to the artifact "Nodbusiness Audit Center — `AUDIT_ID`" and, if available, its Markdown and `findings-<AUDIT_ID>.json` |
| `AUDIT_PROMPT` | `note/2026-12-18-global-audit-prompt/AUDIT_PROMPT.md` (the contract the report must meet) |
| `AUDITED_SHA` | The commit SHA stated on the report's cover |
| `SNAPSHOT` | The baseline the report compared against (default `audit-report/`, NB-001…NB-293) |

## 1. Rules

- Read only. Do not modify the repository, the report or any provider. Do not run tests, builds, scanners or app
  code. Do not retrieve secret values.
- Check out nothing; read files at `AUDITED_SHA` with `git show <sha>:<path>`.
- Every QA result cites evidence: the report section and the file:line or provider response it was checked against.
- When you cannot check something, mark it NOT VERIFIED; it never counts as a pass.

## 2. Test cases

Run every test. Record each as `PASS`, `FAIL` (with the exact defect and location in the report) or
`NOT VERIFIED`. Tests marked **[blocking]** make the report unusable if they fail.

### A. Safety and integrity

- **A0 (blocking) — `folder/` untouched.** The report does not quote, rate, rank or raise a finding about anything inside
  `folder/` (owner instruction 2026-12-18), records it once as out of scope by owner instruction, and the QA run
  itself does not open it.

| ID | Test | How |
|---|---|---|
| A1 **[blocking]** | No secret values in the report | Search the report text for secret patterns: JWT (`eyJ…`), private keys (`-----BEGIN`), `sk_live_`/`sk_test_`, `ghp_`/`github_pat_`, `xox[bp]-`, AWS `AKIA…`, connection strings with a password (`://user:pass@`), long hex/base64 strings ≥ 32 chars next to words like key, secret, token, password. Any hit that is a real value fails |
| A2 **[blocking]** | No personal data | Search for email addresses, phone numbers (`+251…`, `09…`), personal names in logs or evidence, user IDs tied to people. Only role accounts and placeholders are allowed |
| A3 **[blocking]** | Confidential folders not quoted | Every mention of `docs/investor/`, `docs/patent/`, `docs/people/`, `docs/finance/` is a path or banner check only |
| A4 **[blocking]** | Read-only attestation present and true | Appendix F has `git status --porcelain` output (empty), a tool list, and no write tool (create/edit/update/delete/deploy/promote/rollback/apply_migration/execute_sql writes/POST/PUT/PATCH/DELETE/workflow dispatch or re-run) in the evidence log |
| A5 | No forbidden activity | The evidence log shows no test, build, install, scan, crawl, load test, migration, backup or restore; public HTTP calls ≤ 25, unauthenticated GET/HEAD only |

### B. Coverage ("file by file, page by page")

| ID | Test | How |
|---|---|---|
| B1 **[blocking]** | Coverage manifest complete | Count `git ls-tree -r --name-only <AUDITED_SHA>` and compare with Appendix A. Every file appears exactly once with a tier and a result; list missing and extra paths |
| B2 | Tiers follow the rule | All T1 files named in `AUDIT_PROMPT.md` §7.1 (route files, middleware, the 30 high-risk files, workflows, `proxy.ts`, `AppLayout.tsx`, `next.config.ts`, Dockerfile, `render.yaml`) have a T1 card |
| B3 **[blocking]** | Every page has a card | Compare `git ls-tree` entries `frontend-next/app/**/page.tsx` with the page cards; all present, priority pages first |
| B4 | Every endpoint in the matrix | Compare the endpoint matrix count with the route files (inventory said 471 at `0581839`; re-count at `AUDITED_SHA`); sample 20 endpoints from different files and confirm method, path and auth class |
| B5 | Every dimension covered | Each page and T1 file card addresses every dimension in `AUDIT_PROMPT.md` §1 or states why it does not apply |
| B6 | All 12 journeys traced | Each lists steps, pages, endpoints, failure handling and findings |
| B7 | Consistency matrix complete | Every convention listed in `AUDIT_PROMPT.md` §9.11 has a row with counts and examples |

### C. Accuracy of findings

| ID | Test | How |
|---|---|---|
| C1 **[blocking]** | Evidence re-check, sampled | Pick all Critical and High findings, plus a random 10 % (at least 20) of the rest. For each, open the cited `file:line` at `AUDITED_SHA` (or the cited provider response) and confirm the quote and the claim. Record the share confirmed. Below 95 % fails |
| C2 | No invented locations | Every `file:line` in the register resolves to an existing file and line range at `AUDITED_SHA` (check all, by script reading `git show`) |
| C3 | Standards cited correctly | Every finding has at least one standard in the exact formats of `.claude/skills/audit-finding/SKILL.md`; identifiers exist (OWASP 2025 categories A01–A10, ASVS 5.0 chapter numbers, WCAG 2.2 success criteria, API 2023 IDs) |
| C4 | CVSS vectors valid | Every confirmed `vulnerability` above Info has a syntactically valid CVSS v4.0 vector whose base score matches the FIRST calculation; no CVSS on `hardening` findings |
| C5 | Severity is realistic | For the sampled findings, severity matches the definitions in `AUDIT_PROMPT.md` §5.1; list any over- or under-rated, with reasoning |
| C6 | Duplicates | No two findings describe the same root cause at the same location; related ones are linked |
| C7 | Positive findings honest | POSITIVE items cite evidence; none is a pass by default |
| C8 | Fixes actionable | Each Critical/High fix names files or settings and a concrete change; owner-only actions are flagged |

### D. Delta against the snapshot

| ID | Test | How |
|---|---|---|
| D1 **[blocking]** | Every previous finding has a status | All NB-001…NB-293 (and any newer snapshot IDs) appear once with one status from `AUDIT_PROMPT.md` §5.2 |
| D2 **[blocking]** | FIXED is proven | For every `FIXED`, open the cited fix evidence and confirm the issue is gone; for a random 10 % of `OPEN`, confirm it is still present |
| D3 | IDs stable | No previous ID renumbered or reused; new IDs continue after the highest existing number without gaps or clashes |
| D4 | Counts reconcile | Severity and status counts in the executive summary equal the register's counts; baseline numbers quoted match `audit-report/00-EXECUTIVE-SUMMARY.md` |
| D5 | Score changes explained | Every score that moved by ≥ 1 point (area) or ≥ 3 points (total) names the findings that moved it |

### E. Release gates and verdict

| ID | Test | How |
|---|---|---|
| E1 **[blocking]** | Gate logic correct | No gate is PASS while a mandatory criterion is NOT VERIFIED or a blocking finding is open; any open Critical makes G1 (or its gate) FAIL; the overall verdict follows `AUDIT_PROMPT.md` §6 exactly |
| E2 | Each criterion evidenced | Every criterion of the six gates shows evidence or a NOT VERIFIED reason |
| E3 | CONDITIONAL is backed | Every CONDITIONAL names the risk acceptance needed (who, what, until when); none is assumed signed |
| E4 | Path to PASS | Each non-passing gate lists the shortest set of findings or owner actions to PASS |

### F. Honesty about evidence

| ID | Test | How |
|---|---|---|
| F1 **[blocking]** | NOT VERIFIED used where required | Render items are NOT VERIFIED unless the evidence log shows Render API reads; Supabase items likewise for Supabase; measured performance values come with source and time window |
| F2 | No estimates presented as measurements | Search for numbers (ms, s, %, KB) in performance and reliability sections; each has a source or is labelled as an estimate |
| F3 | Provider claims match the log | Sample 10 statements about live settings (plan, region, branch protection, PITR, env var names, headers) and find the matching evidence-log entry |
| F4 | Limitations stated | The report states what could not be checked and how that affects the verdict and scores ("provisional" below 70 % verified inputs) |

### G. Professional quality of the artifact

| ID | Test | How |
|---|---|---|
| G1 | Structure complete | All sections 1–16 of `AUDIT_PROMPT.md` §9 present, in order |
| G2 | Timestamps | Cover shows start and end in UTC and EAT, `AUDIT_ID`, SHA, snapshot |
| G3 | Brand and naming | Product called "Nodbusiness" consistently, repo `empire-x`; no other spelling in the report's own text |
| G4 | Readability | Executive summary fits one screen; plain English; tables sortable/filterable; every number links to evidence |
| G5 | Accessibility of the report | Headings in order, one `h1`; status shown by text not colour alone; contrast ≥ 4.5:1 in light and dark; tables have headers; keyboard reachable table of contents; prints cleanly |
| G6 | No external scripts or trackers in the artifact | Inspect the artifact source |
| G7 | Owner section usable | Each owner action has exact steps and where to do them; free options first; paid options show cost and are recorded, not bought |
| G8 | Governance followed | Nothing recommends deleting files, docs, branches or history (`AGENTS.md`: mark outdated instead); legal items flagged for counsel |

## 3. QA verdict

- **ACCEPT**: every test passes or is NOT VERIFIED with a reason that does not affect the verdict.
- **ACCEPT WITH FIXES**: no blocking test fails; list each failure with the exact correction.
- **REJECT**: any blocking test fails. The report must not be shared or used for a release decision until it is
  corrected and this QA is re-run.

## 4. Output

Reply in chat with: the verdict; a table of all tests (ID, result, one-line note); the evidence re-check rate (C1);
the list of corrections in priority order. Save the full QA result as Markdown in the session scratchpad
(`qa-<AUDIT_ID>.md`). Change nothing else.
