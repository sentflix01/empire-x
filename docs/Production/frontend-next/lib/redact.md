# frontend-next/lib/redact

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Shared frontend library.** Newly added module — narrative pending curation.

Size: roughly 76 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

`scrubText(text)` (audit NB-340, Dec 2026) removes personal data from free text before it leaves the browser: URL secrets (through `redactUrl`), JWTs, `Bearer`/`Basic` tokens, email addresses (`[email]`) and runs of 9 or more digits such as phone or card numbers (`[number]`). `GlobalErrorReporter` uses it for the message, stack and context of every report. The backend has the same function and scrubs again.

Extracted facts (auto):
- Lines: ~76

## 4. What does it touch?

**Source:** `frontend-next/lib/redact.ts`
