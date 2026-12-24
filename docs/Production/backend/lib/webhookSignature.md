# backend/lib/webhookSignature

> Last reviewed: 2026-12-21

## 1. What is this?

**Shared backend library.** HMAC-SHA256 signing of business webhook payloads.

## 2. Why does it exist?

Moved out of a route file in batch 18 (audit NB-052), so routes and lib modules no longer import a route file. The old route file re-exports the functions for older imports; `backend/__tests__/moduleLayers.test.ts` fails when a lib module imports a route or one route imports another.

## 3. What does it do?

`signWebhookPayload(payload, secret)` returns the hex signature `lib/queue.ts` sends; `verifyWebhookSignature` compares in constant time.

## 4. What does it touch?

Node `crypto` only.
