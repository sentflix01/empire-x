# backend/routes/mfa

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 149 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?


### Endpoints (5)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/auth/mfa/status` | auth | 47 |
| `POST` | `/api/auth/mfa/setup` | auth | 65 |
| `POST` | `/api/auth/mfa/enable` | auth | 86 |
| `POST` | `/api/auth/mfa/disable` | auth | 106 |
| `POST` | `/api/auth/mfa/recovery-codes` | auth | 132 |

## 4. What does it touch?

**Source:** `backend/routes/mfa.ts`
