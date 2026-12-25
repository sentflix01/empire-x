# backend/routes/subscriptions

<!-- AUTO-STUB  2026-08-29 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 385 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?


### Endpoints (5)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/subscriptions/plans` | public | 87 |
| `GET` | `/api/subscriptions/my` | auth | 123 |
| `POST` | `/api/subscriptions/create` | auth | 158 |
| `POST` | `/api/subscriptions/cancel` | auth | 258 |
| `POST` | `/api/subscriptions/webhook` | public | 302 |

## 4. What does it touch?

**Source:** `backend/routes/subscriptions.ts`

## Event records (25 Dec 2026, QA pass 2 D-6)

The webhook claims each event in `webhook_events` with `endpoint = 'subscriptions'` and releases only its own claim
when handling fails. The order webhook keeps its own (`orders`), so an event sent to both is handled by both; rows
from before migrate141 (`legacy`) count as handled. Checked in `backend/__tests__/subscriptionWebhook.test.ts`.
