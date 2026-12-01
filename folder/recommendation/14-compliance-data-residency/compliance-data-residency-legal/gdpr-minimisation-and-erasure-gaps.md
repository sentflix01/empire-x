# Close the audit's GDPR FAIL and PARTIAL rows before EU/UK launch

| Field | Value |
|---|---|
| ID | REC-14-LEGAL-5 |
| Type | legal |
| Priority | P0 — before launch |
| Relates to | [14 Compliance and data residency](../../../real/14-compliance-data-residency/README.md) |
| Evidence | [note/2026-11-05-international-audit/REPORT.md](../../../../note/2026-11-05-international-audit/REPORT.md); [Research note 01 §6](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

> Not legal advice. Confirm with qualified counsel in the named jurisdiction before acting.

## Summary

The international audit recorded FAIL on data minimisation (F-013, F-015), PARTIAL on erasure and UNVERIFIED on international transfers.

## Why it matters

An EU/UK launch with known GDPR failures invites complaints, and erasure must work across new stores (backups, search index, analytics, logs).

## Recommended action

1. Fix the minimisation findings and complete erasure across every new data store.
2. Appoint EU and UK representatives if there is no establishment; maintain a ROPA and DPIA for profiling and AI.
3. Deploy a consent manager for analytics cookies with a real reject option.
