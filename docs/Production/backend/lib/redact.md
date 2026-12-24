# backend/lib/redact

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Shared backend library.** Newly added module — narrative pending curation.

Size: roughly 88 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

`scrubText(text)` (audit NB-340, Dec 2026) removes personal data from free text before it is stored or shown: URL secrets (through `redactUrl`), JWTs, `Bearer`/`Basic` tokens, email addresses (`[email]`) and runs of 9 or more digits such as phone or card numbers (`[number]`). `routes/devops.ts` runs every field of a browser error report through it.

Extracted facts (auto):
- Lines: ~88

## 4. What does it touch?

**Source:** `backend/lib/redact.ts`
