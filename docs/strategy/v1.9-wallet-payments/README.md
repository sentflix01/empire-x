> **RETIRED (2026-10-16):** Do not build this version. Nodbusiness no longer holds customer funds: wallet top-ups, debits, refunds and platform order checkout return 410, commission is 0%, and buyers pay sellers directly. Only `GET /api/wallet/me` and withdrawals of legacy balances remain. Holding customer funds would need a payment-institution licence. See `docs/decisions/platform-model-decisions.md` and `project-brain/DECISIONS.md` (2026-10-16). Kept as historical planning material only.

# v1.9 — Wallet & Payments

> Last reviewed: 2026-12-05

> **Theme:** Money Flow
> **Goal:** Every financial transaction on Nodbusiness is fast, transparent, and trustworthy. Users always know their balance, where money came from, and where it went.

---

## Scope

| Section | File |
|---------|------|
| Wallet dashboard | [audit.md](./wallet-dashboard/audit.md) · [tasks.md](./wallet-dashboard/tasks.md) |
| Top-up flow | audit.md (not written) · tasks.md (not written) |
| Withdrawal flow | audit.md (not written) · tasks.md (not written) |
| Transaction history | audit.md (not written) · tasks.md (not written) |
| Stripe integration | audit.md (not written) · tasks.md (not written) |
| Chapa integration | audit.md (not written) · tasks.md (not written) |
| Commission system | audit.md (not written) · tasks.md (not written) |
| Referral & points | audit.md (not written) · tasks.md (not written) |
| Invoice generation | audit.md (not written) · tasks.md (not written) |

---

## Success Criteria

- [ ] Wallet balance visible in header/nav at all times (updates in real-time)
- [ ] Transaction history: infinite scroll, filter by type (credit/debit/all), date range
- [ ] Each transaction: icon, description, amount (green/red), date, running balance
- [ ] Top-up via Stripe: amount → payment → instant balance update
- [ ] Top-up via Chapa (Telebirr, CBE): amount → redirect → return → balance update
- [ ] Withdrawal: bank account form → submit → pending → admin approval → done
- [ ] Withdrawal status tracked: pending → approved → transferred
- [ ] Commission deducted automatically on order completion (3% platform fee)
- [ ] Seller sees commission breakdown per order
- [ ] Referral: code sharing page, points balance, history of earned points
- [ ] Points can be redeemed for discounts at checkout
- [ ] PDF invoice downloadable for every completed order
- [ ] All amounts in ETB with optional USD display

---

## Dependencies

- Backend: wallet, orders/webhook, commission, referral routes (all exist)
- Frontend: Stripe.js (configured), Chapa redirect flow
- Admin: withdrawal approval interface
