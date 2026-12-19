# backend/lib/pushEndpoint

## 1. What is this?

**Shared backend library.** Which push subscriptions a browser may register (audit NB-529, 2026-12-19).

## 2. Why does it exist?

The server sends a request to each subscription's endpoint whenever a notification fires. With no check, a member
could register any https address and make the server call it repeatedly (blind server-side request forgery), with
unlimited rows per account.

## 3. What does it do?

- `isAllowedPushEndpoint(url)`: `https`, no user name or password, port 443, at most 2,048 characters, and a host
  on a browser push service: `fcm.googleapis.com` (Chrome, Edge, Opera, Samsung Internet),
  `updates.push.services.mozilla.com` (Firefox), `web.push.apple.com` and `*.push.apple.com` (Safari),
  `*.notify.windows.com` (Windows). `PUSH_EXTRA_HOSTS` adds exact hosts.
- `arePushKeysValid(keys)`: base64url `p256dh` (80–100 characters) and `auth` (16–32 characters).
- `MAX_SUBSCRIPTIONS_PER_USER = 10`, `PUSH_SEND_TIMEOUT_MS = 10000`.

## 4. What does it touch?

**Source:** `backend/lib/pushEndpoint.ts`. **Used by:** `routes/push.ts`. **Tests:**
`backend/__tests__/pushEndpoint.test.ts`, `backend/test/db/auditMediumBatch3.db.test.js`.
