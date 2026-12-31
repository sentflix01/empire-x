# backend/lib/productVisibility

> **Last updated:** 2026-12-30

## 1. What is this?

**Shared backend library.** Which products a signed-in buyer may put in the cart, save or watch for price (audit NB-476).

## 2. Why does it exist?

Those routes took any product id, so a draft's title, price and photos could be read through the cart.

## 3. What does it do?

- `buyerVisibleProductSql(alias, userParam)`: SQL for active or sold-out products not removed by a moderator, plus the seller's own.

## 4. What does it touch?

Source: `backend/lib/productVisibility.ts`. Used by `routes/cart.ts` and `routes/wishlists.ts`.
