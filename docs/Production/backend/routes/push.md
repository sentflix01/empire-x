# backend/routes/push.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Web Push: stores browser push_subscriptions, dispatches sendPushToUser used by order/payment/social events. One row per browser address, owned by whoever subscribed last on it (`migrate119`, audit NB-528).

## 3. What does it do?


### Endpoints (4)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/push/vapid-public-key` | public | 58 |
| `POST` | `/api/push/subscribe` | auth | 63 |
| `DELETE` | `/api/push/unsubscribe` | auth | 106 |
| `DELETE` | `/api/push/subscribe` | auth | 109 |

## 4. What does it touch?

**Notes:**
- Addresses and keys are checked with `lib/pushEndpoint.ts`; at most 10 browsers per account; a send waits at most 10 seconds.
- Ending all sessions (sign out everywhere, password change or reset, ban, deletion) deletes the account's rows: `revokeAllSessions` in `lib/authSecurityStore.ts`.
- `DELETE /subscribe` is an alias of `/unsubscribe` for older app versions (audit NB-527).
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
