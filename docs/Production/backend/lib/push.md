# backend/lib/push

> Last reviewed: 2026-12-21

## 1. What is this?

**Shared backend library.** Sends Web Push notifications to a person's subscribed browsers.

## 2. Why does it exist?

Moved out of a route file in batch 18 (audit NB-052), so routes and lib modules no longer import a route file. The old route file re-exports the functions for older imports; `backend/__tests__/moduleLayers.test.ts` fails when a lib module imports a route or one route imports another.

## 3. What does it do?

`sendPushToUser(userId, title, body, url)` sends to every subscription of the person, drops subscriptions whose endpoint fails the allowlist (NB-529) or that the push service says are gone (404/410), and never throws. `VAPID_PUBLIC_KEY` is exported for `routes/push.ts`. Without VAPID keys it does nothing.

## 4. What does it touch?

`push_subscriptions`; env `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
