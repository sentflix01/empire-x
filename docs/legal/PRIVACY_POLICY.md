# Nodbusiness — Privacy Policy

> **Classification:** Confidential — Internal Use Only (Public when published)
> **Version:** 1.0
> **Effective Date:** October 2026
> **Last Updated:** 2026-12-05 (sub-processors in §2.3 and §4.2 aligned with the in-app notice, `frontend-next/views/ServiceAgreement.tsx`); counsel review required before publication

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| API | Application Programming Interface |
| DPA | Data Processing Agreement |
| DPO | Data Protection Officer |
| GDPR | General Data Protection Regulation |
| PII | Personally Identifiable Information |
| SCC | Standard Contractual Clauses |
| ToS | Terms of Service |

---

## 1. Overview

This Privacy Policy explains how Nodbusiness ("Nodbusiness," "we," "us," "our") collects, uses, shares, and protects your personal information when you use the Nodbusiness Platform ("Platform").

**Controller:** Nodbusiness, Addis Ababa, Ethiopia  
**DPO:** nodbusinesses@gmail.com  
**Contact:** nodbusinesses@gmail.com

---

## 2. Information We Collect

### 2.1 Information You Provide

| Category | Examples | Purpose |
|----------|----------|---------|
| **Account** | Name, email, phone, password hash, business name, registration docs | Account creation, verification, communication |
| **Profile** | Bio, avatar, location, website, social links, preferences | Profile display, personalization |
| **Business** | Business name, registration number, address, tax ID, the payment details a seller chooses to show buyers | Verification, showing buyers how to pay the seller directly, compliance |
| **Content** | Product listings, descriptions, images, posts, messages, reviews | Service delivery, marketplace |
| **Payments** | Card tokens (via Stripe), bank details, wallet balance, transaction history | Payment processing, wallet, reconciliation |
| **Communications** | Support tickets, chat with support, feedback | Customer support, improvement |

### 2.2 Information Collected Automatically

| Category | Examples | Purpose |
|----------|----------|---------|
| **Usage** | Pages visited, features used, time spent, clicks, searches | Analytics, product improvement |
| **Device** | IP address, device ID, OS, browser, app version, push token | Security, fraud prevention, push notifications |
| **Location** | Country, city (from IP), GPS (with consent) | Localization, nearby discovery, fraud |
| **Cookies** | Session ID, preferences, analytics, marketing | Authentication, analytics, personalization |

### 2.3 Information from Third Parties

| Source | Data | Purpose |
|--------|------|---------|
| **Payment Providers** (Chapa, Stripe) | Payment status, reference and payer details for business subscription payments | Subscription billing, reconciliation |
| **Auth Provider** (Google) | Email, name, profile picture | "Sign in with Google" |
| **Public Sources** | Business registry data, social profiles | Verification, enrichment |

---

## 3. How We Use Your Information

| Purpose | Legal Basis (GDPR) | Details |
|---------|-------------------|---------|
| **Service Delivery** | Contract | Account, showroom, orders, payments, messaging |
| **Account Management** | Contract | Authentication, verification, security, support |
| **Subscription Payments** | Contract + Legal Obligation | Business plan billing, reconciliation, tax. Customer orders are paid to the seller directly; Nodbusiness never holds customer funds |
| **Marketplace** | Contract | Listing, discovery and direct orders between buyers and sellers (no payouts: Nodbusiness does not handle order money) |
| **Communications** | Legitimate Interest / Consent | Transactional, marketing (opt-in), support |
| **Personalization** | Legitimate Interest / Consent | Recommendations, discovery ranking, feed |
| **Analytics & Improvement** | Legitimate Interest | Usage analysis, A/B testing, feature development |
| **Security & Fraud** | Legitimate Interest / Legal Obligation | Fraud detection, abuse prevention, account security |
| **Compliance** | Legal Obligation | Tax and law enforcement requests |
| **Marketing** | Consent (opt-in) | Email, push, in-app (opt-out anytime) |

---

## 4. Information Sharing

### 4.1 We Do Not Sell Your Data

### 4.2 We Share With:

| Recipient | Purpose | Safeguards |
|-----------|---------|------------|
| **Hosting & database** (Supabase: database and file storage; Render: API; Vercel: website; Cloudflare: network in front of the API; Upstash: Redis cache, when enabled) | Hosting, infrastructure | DPA (owner to confirm per vendor), encryption in transit and at rest |
| **Plan payments** (Chapa, Stripe) | Business subscription payments; card details never reach Nodbusiness | DPA (owner to confirm), PCI DSS handled by the provider |
| **Sellers you order from** | Your name, phone, email and delivery address, so they can confirm and deliver your order. You pay the seller directly | Seller terms |
| **Email** (Google Gmail SMTP; Resend if configured) | Sign-in codes, receipts and order emails | DPA (owner to confirm), encryption in transit |
| **Push notifications** (your browser's Web Push service) | Notification content and a device push endpoint | Encrypted Web Push payloads |
| **AI providers** (Google Gemini; OpenAI or Anthropic if the provider is switched) | Text you send to the AI assistant or AI description tools | DPA (owner to confirm) |
| **Maps and lookups** (OpenStreetMap tile servers; Open Food Facts) | IP address and map area viewed; scanned barcode only | No personal data sent to Open Food Facts |
| **Error monitoring** (Sentry) | Technical error details | DPA (owner to confirm), data scrubbing |
| **Legal/Regulatory** | Law enforcement, courts, regulators | Legal process, data minimization |
| **Professional Advisors** | Legal, accounting, audit | Confidentiality agreements |
| **Business Partners** (with consent) | Integrations, co-marketing | DPA, your control |

### 4.3 Marketplace
- **Developers** see: Business name, order details (for fulfillment)
- **Customers** see: Business name, public profile, public reviews
- **Aggregated analytics** shared with developers (no PII)

### 4.4 Corporate Transactions
- In merger, acquisition, asset sale: data transferred with same protections
- You will be notified; choice to delete before transfer

---

## 5. International Transfers

Our service providers (§4.2) run servers in the European Union and the United States, so data of users in Ethiopia is transferred outside Ethiopia. The production database is documented as hosted in the EU (Supabase on AWS eu-west-1, Ireland; confirm in the Supabase dashboard). The transfer mechanisms below must be confirmed by counsel for each provider.

| Destination | Mechanism | Countries |
|-------------|-----------|-----------|
| **EU/EEA** | Adequacy (where applicable) / SCCs | Germany, Netherlands, etc. |
| **US** | SCCs + Supplementary Measures | California, Virginia, etc. |
| **Africa** | Local adequacy / SCCs | South Africa, Kenya, Nigeria, Ghana |
| **Other** | SCCs + Supplementary Measures | As needed |

**Supplementary Measures:** Encryption in transit/rest, access controls, no government access without legal process, transparency reports.

---

## 6. Your Rights

| Right | Description | How to Exercise |
|-------|-------------|-----------------|
| **Access** | Confirm processing, get copy | Dashboard → Export or email privacy@ |
| **Rectification** | Correct inaccurate data | Dashboard edit or email |
| **Erasure** | Delete (anonymize financial/audit) | Dashboard → Delete Account or email |
| **Portability** | Machine-readable export (JSON) | Dashboard → Export or email |
| **Restriction** | Limit processing | Privacy settings or email |
| **Objection** | Opt-out of marketing, profiling | Privacy settings (opt-out flags) |
| **Automated Decisions** | Human review of significant decisions | Email privacy@ |
| **Withdraw Consent** | For marketing, analytics | Privacy settings (opt-out) |

**Response Time:** 30 days (extendable to 60 for complex requests)

---

## 7. Children's Privacy

- **No one under 18** may create an Account
- We **do not knowingly collect** data from children
- If discovered: immediate deletion + account termination

---

## 8. Data Security

We protect your data with these measures (corrected 2026-12-05 to list only
measures that are in place; draft pending counsel review):

| Measure | Implementation |
|---------|----------------|
| **Encryption in Transit** | HTTPS everywhere, HSTS |
| **Encryption at Rest** | Our hosting providers encrypt stored data on disk; API credentials you give us and two-factor secrets are additionally encrypted with AES-256-GCM |
| **Access Controls** | Role-based access, ownership checks, optional two-factor sign-in (required for our admins), audit log of admin actions |
| **Private files** | Identity documents and payment receipts are kept in private storage and shown only through short-lived links |
| **Vulnerability Management** | Automated dependency checks and tests on every change |
| **Incident Response** | Written incident runbooks; we will notify you and the authorities of a personal-data breach as the law requires |

No system is perfectly secure. We do not yet hold security certifications.

---

## 9. Data Retention

| Data Category | Retention Period | Basis |
|---------------|------------------|-------|
| **Account/Profile** | Account lifetime + 90 days | Contract, legitimate interest |
| **Financial/Transactions** | 7 years | Legal obligation (tax, AML) |
| **Legacy wallet records** (wallet retired 2026-10-16) | 7 years | Legal obligation |
| **Messages/Chat** | Account lifetime + 1 year | Contract, legitimate interest |
| **Audit Logs** | 7 years | Legal obligation, security |
| **Analytics/Telemetry** | 2 years | Legitimate interest |
| **Backups** | 30 days rolling | Operational resilience |
| **Marketing Consent** | Until withdrawn | Consent |
| **KYC/AML Records** | 5 years post-relationship | Legal obligation |

**Anonymization:** After retention, PII removed; aggregated analytics retained indefinitely.

---

## 10. Cookies & Tracking

### 10.1 Cookie Categories

| Category | Purpose | Consent | Examples |
|----------|---------|---------|----------|
| **Essential** | Auth, security, cart, payments | No (strictly necessary) | `session_id`, `csrf_token`, `wallet_nonce` |
| **Preferences** | Language, theme, timezone | Yes (opt-in) | `locale`, `theme`, `currency` |
| **Analytics** | Usage, performance, funnels | Yes (opt-in) | `_ga`, `_gid`, custom events |
| **Marketing** | Attribution, retargeting, personalization | Yes (opt-in) | `_fbp`, `_gcl_au`, custom |

### 10.2 Cookie Management
- **Banner:** First visit, granular toggles per category
- **Settings:** Dashboard → Privacy → Cookies (change anytime)
- **Reject All:** Only essential cookies set
- **Duration:** Essential = session/1yr; Others = 13 months max

### 10.3 Third-Party Cookies
- **Stripe/Chapa:** Payment flow only (essential)
- **Google/Google Maps:** Maps embed (preferences consent)
- **Social Platforms:** Share buttons (marketing consent)

---

## 11. Automated Decision Making

| System | Decision | Human Review | Opt-Out |
|--------|----------|--------------|---------|
| **Discovery Ranking** | Order of posts and showrooms in the feed | N/A (algorithmic) | N/A (core service) |
| **Rate limits and login lockout** | Temporary block after repeated failed attempts | Contact support | N/A (security) |

Account suspensions are decided by people (admins), not automatically. There is no
automated fraud scoring, template pricing or quality-score revenue share.

**Right to Human Review:** Available for all significant automated decisions affecting you.

---

## 12. Data Protection Officer

> **Before publishing:** fill in or remove the DPO name and phone placeholders below (owner action; no DPO is appointed yet).

**DPO:** [Name]  
**Email:** nodbusinesses@gmail.com  
**Phone:** +251-XXX-XXXX  

**Responsibilities:** GDPR compliance, DPIAs, breach response, training, regulator liaison.

---

## 13. Complaints & Supervisory Authority

**Internal:** nodbusinesses@gmail.com (30-day response)

**Supervisory Authorities:**
- **Ethiopia:** Ethiopian Communications Authority / Personal Data Protection Office
- **EU:** Lead supervisory authority (where applicable)
- **UK:** Information Commissioner's Office (ICO)
- **Kenya:** Office of the Data Protection Commissioner
- **Nigeria:** Nigeria Data Protection Bureau

---

## 14. Changes to This Policy

- **Material changes:** 30 days notice via email + dashboard banner
- **Non-material:** Posted to this page with version/date
- **Continued use** after effective date = acceptance
- **Version history** maintained at bottom of this document

---

## 15. Contact

**Nodbusiness**  
Addis Ababa, Ethiopia  
**Privacy Email:** nodbusinesses@gmail.com  
**DPO Email:** nodbusinesses@gmail.com  
**General:** nodbusinesses@gmail.com  

---

*Confidential. For Nodbusiness Technologies internal use only.*