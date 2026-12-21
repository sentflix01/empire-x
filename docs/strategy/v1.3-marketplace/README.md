# v1.3 — Marketplace

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../product/ROADMAP.md) and [decisions](../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)

>
> **⚠ Retired flow:** the cart-checkout tasks build on `POST /api/orders/checkout/session`
> (Stripe) and `/checkout/chapa` with "Pay with Card / Wallet". Since 2026-10-16 both return
> 410 `PLATFORM_COLLECTION_RETIRED` (`backend/middleware/platformCollectionRetired.ts`);
> buyers pay sellers directly through `/api/direct-orders`. Do not rebuild the old checkout.
> State management: the frontend uses Redux Toolkit (see TECHNICAL_ARCHITECTURE.md), not a Zustand cartSlice.

> **Theme:** Commerce
> **Goal:** Buying and selling on Nodbusiness feels as smooth and trustworthy as any global e-commerce platform. Every step of the commerce flow — browse, detail, cart, checkout, order tracking — is polished and professional.

---

## Scope

| Section | File |
|---------|------|
| Product listing page | [audit.md](./product-listing/audit.md) · [tasks.md](./product-listing/tasks.md) |
| Product detail page | [audit.md](./product-detail/audit.md) · [tasks.md](./product-detail/tasks.md) |
| Search & filters | audit.md (not written) · tasks.md (not written) |
| Cart & checkout | [audit.md](./cart-checkout/audit.md) · [tasks.md](./cart-checkout/tasks.md) |
| Order management | [audit.md](./order-management/audit.md) · [tasks.md](./order-management/tasks.md) |
| Seller dashboard | audit.md (not written) · tasks.md (not written) |
| Reviews & ratings | audit.md (not written) · tasks.md (not written) |
| Wishlists & price alerts | audit.md (not written) · tasks.md (not written) |
| Returns & refunds | audit.md (not written) · tasks.md (not written) |

---

## Success Criteria

- [ ] Product cards show: image, title, price, rating, seller name
- [ ] Filter by: category, price range, location, rating, condition
- [ ] Sort by: newest, price low-high, price high-low, most popular
- [ ] Product detail: image gallery (swipe), description, variants, reviews, seller info
- [ ] Add to cart is instant (optimistic), cart count updates in nav
- [ ] Checkout flow: cart review → delivery address → payment → confirmation
- [ ] Stripe checkout redirects correctly and order status updates via webhook
- [ ] Order tracking shows delivery timeline with status updates
- [ ] Seller can update order status: processing → shipped → delivered
- [ ] Buyer can leave review only after order is completed
- [ ] Wishlist heart icon on all product cards — persists across sessions
- [ ] Price alert fires notification when product drops below target price

---

## Dependencies

- Backend: products, orders, reviews, cart, wishlists, returns, delivery routes (all exist)
- Backend: Stripe webhook (exists), Chapa (feature-flagged)
- Frontend: image gallery component, variant selector, delivery timeline component
