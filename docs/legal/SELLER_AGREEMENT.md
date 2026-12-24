# Nodbusiness — Seller Agreement (Draft)

> The contractual relationship between Nodbusiness and sellers on the platform.
> **Status:** Internal draft — requires legal review before publication.
> **Last updated:** 2026-12-22 (plan names). 2026-12-21 (§4 currency, §5 and §8 time limits, §10 marketing and the §13 cross-reference aligned with the in-app agreement and the code: audit NB-126. Earlier wording: `git show bee82d9f:docs/legal/SELLER_AGREEMENT.md`). 2026-12-09 (Sections 8, 12 and 13 corrected to what the product does — no admin auto-refunds, no platform evidence or "final and binding" mediation, appeals in the app or at `/appeal` within 180 days (NB-012) — audit NB-027; the in-app Seller Agreement tab was corrected the same way. Earlier wording: `git show 0a49d138:docs/legal/SELLER_AGREEMENT.md`.) The in-app agreement in `frontend-next/views/ServiceAgreement.tsx` is what users see. A lawyer should review it before the production clone launches.

---

## 1. Who This Agreement Is Between

This agreement is between **Nodbusiness** ("the platform") and you, the **seller** ("you"), when you list products or services for sale on Nodbusiness.

By clicking "Start Selling" or listing your first product, you agree to these terms.

---

## 2. Seller Eligibility

You may sell on Nodbusiness if:
- You are 18 or older (canonical age policy: `trust-safety/TRUST_SAFETY_FRAMEWORK.md` §8; there is no minor tier)
- You have a valid Ethiopian phone number or email address
- You are selling items you own or have authority to sell
- Your products comply with the Content Policy and Ethiopian law

---

## 3. What You Can Sell

You must only list:
- Items you legally own or have authorization to sell
- Accurately described items (condition, size, material, age)
- Items that comply with the Content Policy

You are solely responsible for product legality in your jurisdiction. Nodbusiness is a platform, not a seller.

---

## 4. Pricing & Currency

- You choose the currency of each listing; it is **ETB** unless you change it (`backend/routes/products.ts`). The price and currency shown on the listing are what the buyer owes you
- **For counsel:** whether foreign-exchange rules limit pricing in other currencies between people in Ethiopia. Until then, sellers in Ethiopia should price in ETB
- You may change prices at any time, but changes do not apply to existing orders
- A product needs a price above 0 (`backend/lib/productLimits.ts`); services, classes and tickets can be free

---

## 5. Order Fulfillment Obligations

When a buyer places an order, you must:

| Timeline | Action |
|---|---|
| Within 24 hours | Confirm the order or notify buyer of stock issue |
| Within 48 hours | Answer buyer messages and return requests |
| Within the delivery time you stated | Deliver or arrange pickup, and keep the order status up to date |
| 7 days | An order you have not confirmed expires by itself |

**Repeated failure to fulfill orders** may lead to a warning or a suspension of the account. A person decides, there is no automatic count, and you can appeal (Section 12).

---

## 6. Commission & Fees

> **Changed 2026-10-16** ([platform-model-decisions.md §1](../decisions/platform-model-decisions.md)):
> the 3% commission and wallet settlement in earlier drafts no longer apply.

| Item | Rate |
|---|---|
| **Platform commission on orders** | **None (0%).** Nodbusiness takes nothing from customer purchases |
| **Subscription** | Your Business profile's plan fee (Premium, Pro or Enterprise; one small website is free), per the Terms of Service Section 4 |
| Payment processing | Charged by whichever bank, mobile-money or payment provider you use to receive money, not by Nodbusiness |

---

## 7. Payments & Payouts

**Nodbusiness never holds customer funds.** Buyers pay you directly, outside Nodbusiness.

**How you receive payment:**
1. You add your own payment accounts (bank, mobile money) to your Business profile; buyers see them at checkout
2. The buyer pays you directly and may report the payment with a reference and receipt
3. You confirm in Nodbusiness that the money arrived; only you can mark an order paid
4. Orders you do not confirm within 7 days expire

There are no Nodbusiness payouts, wallet credits or withdrawal steps for order money.

---

## 8. Returns & Refunds

**Your obligations as a seller:**
- You must accept returns for items that are materially different from their listing
- You must accept returns for damaged items
- You are encouraged (not required) to accept change-of-mind returns

**How returns work** (`backend/routes/returns.ts`):
- A buyer can request a return on a paid, processing or completed order, with a reason
- You approve it (optionally with an agreed refund amount up to the order total) or reject it; the buyer is notified. Respond within 48 hours
- You refund the buyer directly, through the same channel the buyer paid you; Nodbusiness does not move refund money and does not approve refunds on your behalf

**Your protection:**
- You may reject unreasonable return requests with an explanation
- Buyers who abuse returns can be reported and are subject to the Community Guidelines

---

## 9. Prohibited Conduct

You may not:
- List the same product multiple times to inflate search results
- Use fake reviews or pay for reviews
- Mark an order paid before you have received the money, or ask a buyer to pay an account that is not listed on your Business profile
- Share buyer personal data with third parties
- Post competitor links or redirect buyers to other platforms
- Create multiple seller accounts

---

> Note: the in-app Seller Agreement lists only the core of §9 (no marking unpaid orders paid,
> no unlisted payment accounts). The rest of this section stays in the draft for counsel.

## 10. Intellectual Property

- You must own or have rights to all images, text, and trademarks in your listings
- You allow Nodbusiness to show your content inside Nodbusiness so the service works (Terms of Service Section 7.1)
- We ask you first before using your name or product images in our own marketing

---

## 11. Tax Obligations

You are responsible for:
- Declaring income from Nodbusiness sales to the Ministry of Revenues (which replaced ERCA in 2018; counsel to confirm)
- Collecting and remitting VAT if your annual sales exceed the VAT registration threshold
- Nodbusiness will provide transaction records on request for tax reporting

Nodbusiness does NOT collect or remit taxes on your behalf (except where legally required).

---

## 12. Account Suspension & Termination

Nodbusiness may suspend or terminate your seller account for:
- Selling prohibited items
- Repeated order fulfillment failures
- Fraud or deception
- Harassment of buyers
- Violation of this agreement

We tell you the reason in a notification (`backend/lib/moderation.ts`). Because Nodbusiness
never holds customer money, a suspension never holds back your payments.

**Appeal process:** You may appeal any removal, warning or suspension once, within 180
days of the decision: in the app under Privacy & Security → Account standing, or, if your
account is suspended, on the signed-out `/appeal` page with a one-time code emailed to the
account address (accepted 2026-12-09, DECISIONS.md "App batch" decision 3). Where possible
a different person from the one who decided reviews it, and we aim to reply within 14 days.
If we reverse the decision, we restore the listing (as a draft) or lift the suspension. See
the Community Guidelines §8.

---

## 13. Dispute Resolution

In case of disagreement with a buyer:
1. Try to resolve it with the buyer in Nodbusiness chat
2. Either side can report the other in the app or by email if the rules are broken
   (for example, goods not delivered or an agreed refund not paid)
3. Nodbusiness does not judge the dispute or move money. We may warn, restrict or
   suspend an account that breaks these terms or the Community Guidelines; courts and
   consumer-protection authorities remain available to both sides

For disputes with Nodbusiness itself: see Terms of Service §14.

---

## 14. Changes to This Agreement

Nodbusiness may update this agreement with 30 days' notice via in-app notification. Continued selling after the effective date constitutes acceptance.

---

> ⚠️ Draft — requires review by Ethiopian commercial lawyer before publishing to sellers.
