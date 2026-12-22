# Currency, Commission & Seller Payouts — Canonical Reference

> **Single source of truth for how money works in Nodbusiness.**
> Legal documents (`legal/SELLER_AGREEMENT.md`, `legal/TERMS_OF_SERVICE.md`), product docs
> (`product/SELLER_HANDBOOK.md`, `product/NORTH_STAR.md`), and finance docs must match this
> page. Where any document disagrees with this one, this one wins until an ADR changes it.
> Last updated: 2026-12-05 · Owner: Engineering + Finance

> **Rewritten 2026-12-05** to the platform model decided on 2026-10-16
> ([platform-model-decisions.md](../decisions/platform-model-decisions.md)): Nodbusiness never
> holds buyer money, buyers pay sellers directly, revenue is business subscriptions only, and no
> sales commission is collected.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| ETB | Ethiopian Birr — ledger currency |
| FX | Foreign Exchange |
| KYC | Know Your Customer |
| AML | Anti-Money Laundering |

---

## 1. Currency model (decision)

| Concern | Decision |
|---------|----------|
| **Billing currency** | **ETB.** Subscription prices are Premium ETB 500 and Pro ETB 1,000 per month; one small website is free; Normal is no longer sold (`backend/lib/subscriptionPlans.ts`). |
| **USD** | $1 / $5 / $10 equivalents exist only for billing businesses outside Ethiopia (Stripe). |
| **Order prices** | Sellers price products in ETB; the buyer pays the seller directly, so Nodbusiness converts nothing. |
| **Display** | Buyers see ETB. Multi-currency display is a roadmap item; it never changes a stored amount. |

`STRIPE_ETB_TO_USD_RATE` is read only by the retired order-checkout and wallet top-up code
(`backend/routes/orders.ts`, `backend/routes/wallet.ts`); it has no effect on live flows.

## 2. Platform commission (decision)

| Parameter | Value |
|-----------|-------|
| Rate | **0% — no commission on customer purchases.** `GET /api/commission/my-commissions` reports `rate: 0` (`backend/routes/commission.ts`). |
| Config | None. No code reads `COMMISSION_RATE`. |
| Historical rows | `commissions` rows written before 2026-10-16 are kept for accounting only. |
| Creator partnerships | `profile_owner_commissions` are **recorded and reported only**; the business owner and the profile owner settle directly. Nodbusiness transfers nothing. |

## 3. Seller payments (current reality)

| Step | Status |
|------|--------|
| Buyer pays the seller directly (bank, mobile money, cash) | ✅ Live (`/api/direct-orders`) |
| Buyer reports payment; seller confirms; order becomes `paid` | ✅ Live |
| Platform checkout through Stripe / Chapa | ⛔ Retired (410) |
| Platform payouts to sellers | ⛔ None — Nodbusiness never receives order money |

> **Contract rule:** no public-facing document may say that Nodbusiness collects, holds or
> pays out order money, or charges a sales commission.

## 4. Wallet rules

- Top-up, debit, refund and provider top-ups are **retired** (410 `PLATFORM_COLLECTION_RETIRED`).
- Existing balances can still be read (`GET /api/wallet/me`) and withdrawn (`POST /api/wallet/withdraw`, an admin-reviewed request).
- Before the wallet is removed entirely, real production balances must be paid out or zeroed (decision §1).
- A non-cash points ledger (referral points) may remain.

## 5. Compliance hooks that depend on this page

- AML thresholds are denominated in **ETB**; any future sanctions/KYC vendor integration must convert using the same rate config, not hardcoded USD figures. See `compliance/AML_KYC_POLICY.md`.
- Financial reporting counts subscription revenue only; seller GMV is not Nodbusiness revenue. Definitions live in `finance/FINANCIAL_MODEL.md`.

## 6. Change process

Changing anything in §1–§4 requires:
1. An ADR in `architecture/ADR.md`,
2. A code PR with migration-safe defaults,
3. Same-day updates to: SELLER_AGREEMENT §6–7, SELLER_HANDBOOK fees section, NORTH_STAR revenue metric, FINANCIAL_MODEL revenue lines, TERMS_OF_SERVICE §4.
