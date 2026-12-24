# backend/routes/push.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Web Push: stores browser push_subscriptions, dispatches sendPushToUser used by order/payment/social events. One row per browser endpoint, owned by whoever subscribed last on it (NB-528, `migrate119`); `DELETE /unsubscribe` and its alias `DELETE /subscribe` turn it off (NB-527).

## 3. What does it do?


### Endpoints (3)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/push/vapid-public-key` | public | 54 |
| `POST` | `/api/push/subscribe` | auth | 59 |
| `DELETE` | `/api/push/unsubscribe` | auth | 74 |

## 4. What does it touch?

**Notes:**
- Endpoints and keys are checked with `lib/pushEndpoint.ts`; at most 10 per account; sends time out after 10 s; rows stored before the check are dropped (audit NB-529).
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
