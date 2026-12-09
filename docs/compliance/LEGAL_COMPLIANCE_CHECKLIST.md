# Nodbusiness — Legal Compliance Checklist (compliance status register)

> This document maps the platform's legal obligations by jurisdiction and feature area.
> **Last updated:** 2026-12-09 — 2026-12-09: placeholder contact replaced (NB-118)
>
> **This checklist is the single compliance status register.** Other
> compliance documents (`GDPR_AUDIT.md`, `ETHIOPIA_DATA_PROTECTION.md`,
> `SOC2_ROADMAP.md`, `PCI_SAQ_A_EVIDENCE.md`) describe requirements and
> evidence, and must link here for status. When they disagree, this page and
> the evidence it links win. "Not evidenced" means no record is in the repo.
> [REGULATORY_MAP.md](REGULATORY_MAP.md) lists which laws apply where; this page tracks status against them.

---

## Ethiopia (Primary Jurisdiction)

### Applicable Laws

| Law | Relevance to Nodbusiness |
|---|---|
| **Personal Data Protection Proclamation No. 1321/2024** (added 2026-12-09; number from secondary sources, Proposed citation — counsel to confirm against the Negarit Gazeta) | Primary data protection law; cited in the in-app Privacy Policy |
| **Computer Crime Proclamation No. 958/2016** (the 1247/2021 citation in ETHIOPIA_DATA_PROTECTION.md was unsourced and was replaced on 2026-12-09) | Governs online fraud, hacking, cyberstalking, unauthorized access |
| **Electronic Transactions Proclamation No. 1205/2020** (added 2026-12-09) | E-commerce consumer information and electronic contracts; counsel to confirm how it relates to the 1067/2018 row below |
| **Trade Competition and Consumers Protection Proclamation No. 813/2013** (added 2026-12-09) | Consumer protection: accurate listings, refunds (Refund Policy) |
| **Hate Speech and Disinformation Prevention and Suppression Proclamation No. 1185/2020** (added 2026-12-09) | Social media duties; Community Guidelines |
| **Mass Media and Freedom of Information Proclamation No. 590/2008** | User-generated content standards, platform liability |
| **Anti-Terrorism Proclamation No. 652/2009** | Prohibited content; platform must remove terrorist content |
| **Electronic Signature & E-Commerce Proclamation No. 1067/2018** | Validity of digital contracts, e-commerce obligations |
| **National Bank of Ethiopia (NBE) Directives** | Relevant only if the platform held or moved customer funds; since 2026-10-16 it does not (direct orders; legacy wallet withdrawals only). Counsel to confirm |
| **Ethiopian Investment Commission** | Business registration for operating in Ethiopia |
| **Ethiopian Revenue and Customs Authority (ERCA)** | VAT on digital services, income tax on platform revenue |
| **Ministry of Labor and Social Affairs** | Employment terms if hiring staff |

### Payment Compliance (NBE)
- Since 2026-10-16 Nodbusiness does not hold buyer funds: orders are paid to
  sellers directly, wallet top-ups are retired (410) and only withdrawals of
  legacy balances remain. Commission is 0%.
- Remaining money flows: business subscription payments (Chapa, Stripe) and
  legacy wallet withdrawals.
- **Action required:** counsel to confirm which NBE, KYC and AML obligations
  still apply to this non-custodial model (see `AML_KYC_POLICY.md`).

### Tax Obligations (ERCA)
- Value Added Tax (VAT): 15% on digital services to Ethiopian users
- Tax on subscription revenue (no commission income: rate is 0%)
- **Action required:** Register with ERCA; confirm VAT on subscription invoices with a tax adviser

---

## European Union (GDPR)

Applies when serving users in EU member states.

| Requirement | Nodbusiness Status | Action |
|---|---|---|
| Privacy Policy | ✅ Draft exists | Finalize + publish |
| Lawful basis for processing | ✅ Documented in Privacy Policy | Review with DPO |
| Right to access data | ✅ Self-service export `GET /api/auth/me/export` | — |
| Right to deletion | ✅ `DELETE /api/auth/me` anonymises the account (`backend/lib/accountData.ts`) | Verify every table holding PII is covered |
| Data breach notification (72h) | ⚠️ Partial: process written (`ETHIOPIA_DATA_PROTECTION.md` §9, `operations/RUNBOOKS.md`), never exercised | Run a tabletop drill |
| Cookie consent | ✅ Not required today: only essential cookies are set (`legal/COOKIE_POLICY.md`) | Add a banner before any analytics or advertising cookie |
| Data Protection Officer (DPO) | ⬜ Not evidenced (no appointment recorded) | Owner/counsel: decide whether one is required and record it |

---

## United States

### COPPA (Children's Online Privacy Protection Act)
- Nodbusiness prohibits users under 18
- Must not knowingly collect data from minors
- **Required:** Age gate on registration — **not built** (registration asks for no age or birth date; status checked 2026-12-05). With an 18+ policy no parental-consent flow is needed

### CCPA (California Consumer Privacy Act)
- Applies when serving California residents
- Rights: know, delete, opt-out of sale (we don't sell data — document this)
- **Required:** "Do Not Sell My Personal Information" link (even though we don't sell)

### DMCA (Digital Millennium Copyright Act)
- Register a DMCA agent with the US Copyright Office
- Implement take-down and counter-notice process
- Safe harbor only applies if we respond promptly to valid notices
- **Contact:** nodbusinesses@gmail.com

---

## Payment Card Industry (PCI-DSS)

We use Stripe and Chapa for **business subscription payments only** — we do NOT store card data. Order card checkout was retired on 2026-10-16. Expected scope: **SAQ A** for the subscription checkout (to be confirmed).

| Requirement | Status |
|---|---|
| No card data stored | ✅ Stripe/Chapa handle all card data |
| HTTPS on all pages | ✅ TLS enforced |
| Subscription webhook verification (Stripe signature, Chapa HMAC) | ✅ Implemented |
| Annual SAQ A completion | ❌ Not yet done |

---

## Accessibility (ADA / WCAG 2.1)

| Standard | Status |
|---|---|
| WCAG 2.1 Level AA | ⚠️ Partial — not formally audited |
| Screen reader compatibility | ⚠️ Some ARIA labels missing |
| Color contrast ratio (4.5:1 minimum) | ⚠️ Not audited |
| Keyboard navigation | ⚠️ Not fully tested |

**Action:** Schedule quarterly accessibility audit with axe DevTools + manual testing.

---

## Financial Compliance Checklist

Before charging businesses for subscriptions:

- [ ] Counsel confirms NBE/KYC/AML position for the non-custodial model
- [ ] ERCA VAT registration and invoice requirements
- [ ] PCI-DSS SAQ A completion for the subscription checkout
- [ ] Terms of Service reviewed by an Ethiopian lawyer
- [ ] Privacy Policy reviewed by a data protection specialist
- [ ] Plan for settling legacy wallet balances (no new funds are held)

---

## Platform Safety Obligations

Under Ethiopian law and international best practices:

- [ ] CSAM (child sexual abuse material) reporting pipeline to NCMEC + Ethiopian authorities
- [ ] Terrorist content removal within 1 hour of notice (EU DSA standard, good practice globally)
- [ ] Transparency report published annually (user reports, takedowns, law enforcement requests)
- [ ] Government data request policy published
