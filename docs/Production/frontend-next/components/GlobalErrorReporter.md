# frontend-next/components/GlobalErrorReporter

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 108 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Since audit NB-340 (Dec 2026): it reports uncaught errors and unhandled promise rejections only. It no longer wraps `console.error`, which also carried request bodies, form values and third-party noise. The message, stack and context are scrubbed with `scrubText` and the page path with `redactUrl` before sending. A page sends at most 10 reports (`MAX_REPORTS_PER_PAGE`), and a failed report is logged with `console.warn` so it cannot loop.

Extracted facts (auto):
- Lines: ~108
- API references:
  - `/api/devops/errors/report`
  - `/api/devops/`

## 4. What does it touch?

**Source:** `frontend-next/components/GlobalErrorReporter.tsx`
