# backend/routes/subscriptionsEtb

<!-- AUTO-STUB  2026-10-17 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 199 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?


### Endpoints (10)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/subscriptions/quote` | auth | 56 |
| `POST` | `/api/subscriptions/checkout` | auth | 65 |
| `POST` | `/api/subscriptions/webhook/chapa` | public | 82 |
| `GET` | `/api/subscriptions/chapa/callback` | public | 105 |
| `GET` | `/api/subscriptions/payments` | auth | 130 |
| `GET` | `/api/subscriptions/payments/deleted-businesses` | auth | 140 |
| `GET` | `/api/subscriptions/payments/:ref/status` | auth | 148 |
| `GET` | `/api/subscriptions/payments/:id/receipt` | auth | 165 |
| `GET` | `/api/subscriptions/chapa/sandbox` | public | 183 |
| `POST` | `/api/subscriptions/chapa/sandbox/pay` | public | 200 |

## 4. What does it touch?

**Source:** `backend/routes/subscriptionsEtb.ts`
