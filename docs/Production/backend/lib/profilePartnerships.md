# backend/lib/profilePartnerships

> Last reviewed: 2026-12-21

## 1. What is this?

**Shared backend library.** Partner attribution and the profile owner's commission for an order.

## 2. Why does it exist?

Moved out of a route file in batch 18 (audit NB-052), so routes and lib modules no longer import a route file. The old route file re-exports the functions for older imports; `backend/__tests__/moduleLayers.test.ts` fails when a lib module imports a route or one route imports another.

## 3. What does it do?

`resolvePartnerAttribution` finds an active partnership for a business and profile owner; `recordProfileOwnerCommission` records the owner's commission (rate at most `RATE_MAX` = 0.5) for a paid order.

## 4. What does it touch?

`profile_partnerships`, `profile_partnership_products`, `profile_owner_commissions`.
