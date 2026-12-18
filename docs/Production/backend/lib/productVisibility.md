# backend/lib/productVisibility

## 1. What is this?

**Shared backend library.** One SQL rule for which products a signed-in buyer may see in the cart, wishlist and
price alerts (audit NB-476, 2026-12-18).

## 2. Why does it exist?

`GET /api/products/:id` hid drafts, archived and moderator-removed products, but the cart, wishlist and price-alert
routes took any product id and returned its title, price, images and stock.

## 3. What does it do?

`buyerVisibleProductSql(alias, userParam)` returns
`((alias.status IN ('active','sold_out') AND alias.removed_at IS NULL) OR alias.seller_id = userParam)`.
Arguments are checked (identifier and `$n` only), so it cannot carry injected SQL.

## 4. What does it touch?

**Source:** `backend/lib/productVisibility.ts`. **Used by:** `routes/cart.ts`, `routes/wishlists.ts`.
**Tests:** `backend/test/db/auditMediumBatch1.db.test.js`.
