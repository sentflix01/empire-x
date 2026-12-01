# Route money through local rails, never hold it

**Decision:** nodbusiness.com connects to one payment provider per market behind an internal `PaymentProvider` interface. **Chapa** serves Ethiopia, with **Telebirr direct** added for lower fees once volume justifies it. **Paystack** serves Nigeria, **M-Pesa Daraja** serves Kenya, **Flutterwave** covers the rest of Africa, and **Stripe (Connect for marketplace payouts)** covers the EU, UK, US and the rest of the world. Every card flow uses the provider's hosted checkout or iframe, so the platform stays at **PCI DSS SAQ A**. The existing business rule holds without exception: **the platform never holds customer funds** ([project-brain/DECISIONS.md](../../../project-brain/DECISIONS.md)). Payment state changes run as Temporal sagas with a Postgres outbox, so no webhook, timeout or retry can double-charge or drop an order. Escrow and seller payouts in Ethiopia remain an **open legal decision**. They depend on NBE licensing, birr settlement and FX rules, and this blueprint does not decide them.

## Purpose

This section fixes the payment rails per market, the integration and reliability pattern, the PCI scope, and the regulatory questions that block marketplace payouts.

## Decision: one provider per market behind one interface

| Market | Provider | Indicative fee (verify) | Notes |
|---|---|---|---|
| Ethiopia | Chapa (Telebirr, CBE Birr, cards), then Telebirr direct | Chapa ~2–3% ([payment.et](https://payment.et/compare)); Telebirr ~0.5%, set per agreement ([KEENGS 2026](https://geniecapital.co/storage/drive/ZcfOnNbygYAaVBpUc5OZUHU7KkGhrCJG7NSUqDZ2.pdf)) | Already integrated ([backend/lib/chapaClient.ts](../../../backend/lib/chapaClient.ts)); Telebirr via Chapa allows ETB 1–75,000 per payment ([Chapa docs](https://developer.chapa.co/charge/initiate-payments)) |
| Nigeria | Paystack | 1.5% + ₦100, capped at ₦2,000 local; 3.9% + ₦100 international; +7.5% VAT ([Pryme](https://www.mypryme.com/blog/nigerian-clients-paying-via-paystack-flutterwave-links-us)) | Secondary source, Oct 2026 |
| Kenya | M-Pesa Daraja | not retrieved | Tariffs need confirmation |
| Rest of Africa | Flutterwave | ~2% local, ~4.8% international, sources conflict ([Nivarix](https://nivarix.com/insights/best-payment-gateways-nigeria-2026)) | Subaccounts for split settlement |
| EU/UK/US/global | Stripe + Stripe Connect | 2.9% + 30¢ US cards; Connect $2 per active account + 0.25% + 25¢ per payout when the platform handles pricing ([Whop](https://whop.com/blog/stripe-connect/)) | Already integrated for subscriptions |

The interface exposes `initiate`, `verifyWebhook`, `refund`, `payout` and `reconcile`, with idempotency keys on every call. Provider selection is data-driven by buyer country, currency and merchant settlement country. **Cash on delivery** is modelled as a payment method with a delivery-confirmation state and seller risk limits, because it stays important in Ethiopia and Nigeria ([research note 05](../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md)).

## Why: local rails win on conversion, and hosted checkout wins on risk

Ethiopia has to be served through NBE-licensed rails. Operating a payment system or issuing an instrument requires NBE authorisation against ETB ([NBE draft strategy](https://nbe.gov.et/wp-content/uploads/2025/12/NATIONAL_DIGITAL_PAYMENT_STRATEGY_2026-2030_Draft_Document.pdf)). The July 2026 virtual-asset notice rules out crypto ([Afriwise](https://www.afriwise.com/blog/ethiopias-virtual-asset-ban-explained-what-the-nbes-july-2026-notice-actually-covers)). Telebirr dominates, with 310,000+ merchants, and M-Pesa Ethiopia is volatile: it **lost about 510k active users in one quarter** ([tech-ish](https://tech-ish.com/2026/11/06/safaricom-ethiopia-break-even-currency-losses/)). An aggregator that already speaks Telebirr, CBE Birr and cards is therefore the fastest reliable start.

Hosted fields and checkout keep card data off Nodbusiness servers. Since 31 March 2025, though, SAQ A carries a new eligibility criterion: the merchant must confirm its site is **not susceptible to script attacks** that could affect its e-commerce systems ([PCI SSC](https://blog.pcisecuritystandards.org/important-updates-announced-for-merchants-validating-to-self-assessment-questionnaire-a)). QSAs disagree on how much of 6.4.3/11.6.1 that pulls back in ([TrustedSec](https://trustedsec.com/blog/the-hidden-trap-in-the-pci-dss-saq-a-changes) vs [Compass IT](https://www.compassitc.com/blog/saq-a-requirements-6.4.3-11.6.1-what-the-eligibility-change-means)). So the checkout page gets a strict CSP, SRI, a script inventory and Cloudflare client-side security monitoring ([13-security](../13-security/README.md)). Temporal and the outbox ([07-cache-queue-events](../07-cache-queue-events/README.md)) make payment flows durable: retries, timers for unpaid-order expiry, and compensation for refunds are all part of the workflow history rather than in-process `setInterval`s.

## Alternatives considered

**Adyen for Platforms** is the runner-up for global marketplace payments. One third-party estimate puts a $100k/month GMV marketplace at about $2,000–2,500/month on Adyen vs about $3,975 on Stripe Connect ([Marketplace Payments Lab](https://marketplacepaymentslab.com/compare/stripe-connect-vs-adyen-for-platforms)). Adyen is quote-only and slower to onboard, so revisit it once global GMV is material. **Payment orchestrators** were deferred: Spreedly reportedly starts around $1,500/month, Primer is enterprise-only, and Hyperswitch has a free self-hosted community edition ([Toolradar](https://toolradar.com/tools/hyperswitch-prism/pricing)). None clearly covers Ethiopian rails, so the in-house interface comes first, with Hyperswitch as the optional later layer. **Direct card acquiring (SAQ D)** was rejected: it brings full PCI scope and no benefit at this stage.

## Configuration baseline

| Area | Setting |
|---|---|
| Card capture | Provider-hosted checkout or iframe only; no PAN, CVV or track data ever reaches `api`; PSP vault or network tokens only |
| Checkout page | Strict CSP plus SRI; script inventory; Cloudflare client-side security alerts; quarterly ASV-style review; annual SAQ A |
| Webhooks | Raw-body endpoints (today `/api/orders/webhook`, `/api/subscriptions/webhook`; [backend/index.ts](../../../backend/index.ts)); signature verified, 5-minute replay window, idempotency via `webhook_events`; persisted then acknowledged within 2 s; processing in Temporal |
| Sagas | Order → reserve stock → payment intent → await webhook or timer → confirm/expire → notify; compensation on failure; ~20 Actions per order (budget basis) |
| Ledger | Append-only `payment_events`; daily reconciliation job per provider; amount/currency mismatch pages on-call |
| SCA | 3DS2 on all EU/UK card payments (PSD2 SCA); risk-based elsewhere |
| Secrets | Provider keys in AWS Secrets Manager per environment, rotated; test and live keys never share an account |
| Network | Fixed egress IPs (NAT) for providers that allowlist; inbound webhook paths exempted from bot challenges but rate-limited and IP-allowlisted where the provider publishes ranges |

## What changes from the current empire-x app

Today Chapa calls go directly from route handlers ([backend/routes/orders.ts](../../../backend/routes/orders.ts), [backend/routes/wallet.ts](../../../backend/routes/wallet.ts), [backend/routes/subscriptionsEtb.ts](../../../backend/routes/subscriptionsEtb.ts)), and an in-memory sandbox map lives in [backend/lib/chapaClient.ts](../../../backend/lib/chapaClient.ts). That map breaks once there is more than one API task. Both move behind the provider interface. The direct-order expiry timer that runs in-process on every instance ([backend/lib/directOrderExpiry.ts](../../../backend/lib/directOrderExpiry.ts)) becomes a Temporal timer. A Stripe ETB rate set through an environment variable (`STRIPE_ETB_TO_USD_RATE` in [backend/.env.example](../../../backend/.env.example)) is not acceptable for real money. FX must come from the provider or a dated rate table with an audit trail. The **wallet** feature (top-up through Chapa) needs legal review, because a stored-value balance can look like holding customer funds. TD-002 already restricts it ([TECHNICAL_DEBT.md](../../../docs/operations/TECHNICAL_DEBT.md)).

## Open decisions and risks

**Escrow, split payouts and FX for Ethiopian merchants (owner decision 3).** Directive ONPS/10/2025 sets ETB 100M minimum capital and ownership caps for payment-instrument issuers ([Addis Insight](https://addisinsight.net/2025/05/27/national-bank-of-ethiopia-issues-new-directive-to-strengthen-digital-payment-ecosystem/)). If Nodbusiness ever holds or splits funds, it may need an NBE licence or a licensed partner bank, and it would become a PCI service provider and lose SAQ A simplicity ([research note 04](../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md)). The safe default is to keep Ethiopia as a domestic ETB flow paid directly to sellers, and to run international flows through Stripe entities outside Ethiopia. **Ethiopian sellers on Stripe/Adyen** are almost certainly unsupported (unverified). **Fee data** for Chapa, Telebirr, ArifPay and SantimPay is unverified at the primary source. Get signed fee schedules before modelling revenue.

## Cost pointer

PSP fees are GMV-driven and are recorded as zero-cost pass-through rows in [budget.csv](../20-infrastructure-budget/budget.csv). Temporal Cloud ($0 / $200 / $100 / $875 per month across stages A–D) and Cloudflare client-side security (inside Cloudflare Enterprise) carry the infrastructure cost. See [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[PCI SSC SAQ A update](https://blog.pcisecuritystandards.org/important-updates-announced-for-merchants-validating-to-self-assessment-questionnaire-a), [PCI SSC FAQ](https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants), [Addis Insight on ONPS/10/2025](https://addisinsight.net/2025/05/27/national-bank-of-ethiopia-issues-new-directive-to-strengthen-digital-payment-ecosystem/), [NBE payment directives](https://nbe.gov.et/directives/poyment-system/), [Addis Standard on forex directive](https://addisstandard.com/national-bank-amends-forex-directive-allowing-international-payment-cards-easing-fx-account-rules/), [payment.et](https://payment.et/compare) (secondary), [Chapa docs](https://developer.chapa.co/charge/initiate-payments), [Whop on Stripe Connect](https://whop.com/blog/stripe-connect/) (secondary), [Temporal pricing](https://temporal.io/pricing). Research notes [04](../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) and [05](../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md).
