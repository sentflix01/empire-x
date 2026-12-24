# Nodbusiness — Data Governance Framework

> Last reviewed: 2026-12-21 · Version 1.2 · Owner: the founder (data protection lead until a DPO is appointed) — 2026-12-09: retention aligned with the one schedule (NB-025); placeholder contacts replaced (NB-118) — 2026-12-21: date of birth, uploads, agreements, retention and requests corrected (NB-186, NB-132)

> **How data flows, who owns it, how it is protected, and how long it is kept.**
> Data governance is the foundation of user trust, regulatory compliance, and platform integrity.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| GDPR | General Data Protection Regulation (EU) |
| CCPA | California Consumer Privacy Act (US) |
| PDPA | Personal Data Protection Act (varies by country) |
| PII | Personally Identifiable Information |
| PHI | Protected Health Information |
| DPA | Data Processing Agreement |
| DPO | Data Protection Officer |
| DSR | Data Subject Request |
| DPIA | Data Protection Impact Assessment |
| SLA | Service Level Agreement |
| API | Application Programming Interface |
| CDN | Content Delivery Network |
| S3 | Amazon Simple Storage Service |
| DB | Database |
| TLS | Transport Layer Security |
| AES | Advanced Encryption Standard |
| RBAC | Role-Based Access Control |
| SSO | Single Sign-On |
| MFA | Multi-Factor Authentication |
| IP | Internet Protocol (address) |
| KYC | Know Your Customer |
| TTL | Time to Live |

---

## 1. Data Classification

All data on the Nodbusiness platform is classified into one of four tiers:

### Tier 1 — Public
Data intentionally made available to anyone:
- Showroom names, descriptions, categories
- Public posts and reviews
- Product listings and prices
- Business locations (city/country level only)

**Controls:** None — this data is meant to be indexed and shared.

### Tier 2 — Internal
Data accessible to authenticated users within their own scope:
- User profile information (visible to the user, not public)
- Order history and status
- Private messages
- Notification preferences
- Device tokens

**Controls:** Authentication required, RBAC (Role-Based Access Control), HTTPS (TLS 1.2+).

### Tier 3 — Confidential
Data that is sensitive and restricted to Nodbusiness employees and systems:
- Full names + addresses + phone numbers (combined)
- KYC documents and identity verification data
- Payment card metadata (not full card numbers — Stripe handles those)
- Financial transaction records
- Internal analytics and revenue data
- Admin activity logs

**Controls:** MFA required, access logged, encrypted at rest (AES-256), need-to-know basis.

### Tier 4 — Restricted
Highest sensitivity — legal, financial, and identity data:
- Bank account numbers and routing information
- Government ID documents (passport, national ID scans)
- Investor and cap table data
- Legal agreements and contracts
- SAR (Suspicious Activity Report) filings
- Security credentials (API keys, private keys)

**Controls:** Encryption in transit and at rest, no external sharing without legal basis, access limited to ≤3 people.

---

## 2. Data Inventory

> The user-facing retention schedule is [../legal/PRIVACY_POLICY.md §9](../legal/PRIVACY_POLICY.md#9-retention-schedule-the-one-schedule)
> (also in the app). This table follows it (aligned 2026-12-09, audit NB-025).

| Data Type | Classification | Storage Location | Retention |
|-----------|---------------|-----------------|-----------|
| User accounts (email, name) | Tier 2–3 | Supabase PostgreSQL (primary DB) | Until account deletion; anonymised at once (`backend/lib/accountData.ts`) |
| User passwords | Tier 3 | Supabase DB (bcrypt hash only) | Until account deletion |
| Showroom / product data | Tier 1–2 | Supabase DB | Until deleted by user |
| Orders and transactions | Tier 3 | Supabase DB | 10 years (proposed); buyer contact, trip and job details, and learner and gift-recipient details removed at once on account deletion. **Gap:** no purge job |
| Verification documents (selfie, ID) | Tier 4 | Private Supabase Storage bucket (provider encryption at rest; links valid 5 minutes, owner and admins only) | 30 days after the review decision; uploads never submitted 24 h; a text record of the decision until account deletion (owner decision 2026-12-18, audit NB-472) |
| Chat messages | Tier 2 | Supabase DB (no application-level encryption) | Until deleted by the sender or account deletion (messages by `sender_id` are deleted then) |
| File uploads (images) | Tier 2 | Supabase Storage. **Public bucket:** post, product, profile and website images, which are meant to be seen. **Private bucket:** receipts and ID documents, opened only through short-lived signed links (`backend/middleware/upload.ts`) | Until deleted by user; ID documents: see above; receipts with the order |
| Telemetry events and audit logs | Tier 3 | Supabase DB (`telemetry_events`, `audit_logs` with IP and user agent) | 1 year; daily `data-retention` job (`backend/lib/dataRetention.ts`). Account deletion removes the email from audit logs at once |
| Date of birth | Tier 3 | Not stored. Checked at signup; only the **year of birth** (`users.birth_year`), the time of the check and the Terms version are kept | Until account deletion |
| Details of a child or another person in an order (name; for a child first name and age or date of birth) | Tier 3 | Supabase DB (`orders.learner_*`, `gift_recipient_name`); given by a parent or guardian who confirms consent | Removed when the buyer deletes the account; otherwise with the order. **To decide:** a shorter period for a child's details |
| Session tokens | Tier 3 | Stateless JWTs: access token 15 min (memory), refresh cookie 7 days; revocation entries in Redis or Postgres | Auto-expiry |
| Error logs | Tier 3 | Sentry (no IP or cookies) | Up to 90 days (plan retention) |
| Server logs | Tier 3 | Render container logs | Up to 30 days (shorter on the free tier) |
| Payment tokens | Tier 4 | Stripe (never in Nodbusiness DB) | Managed by Stripe |
| IP addresses | Tier 3 | Server logs; `audit_logs`; rate-limit keys in Redis | Server logs up to 30 days; audit logs 1 year (proposed); rate-limit keys minutes |
| Backups | Tier 3 | Private R2 bucket | 14 days (`BACKUP_RETENTION_DAYS`) |
| Reports and moderation decisions | Tier 2 | Supabase DB (`reports`) | 2 years after the decision (proposed). **Gap:** no purge job |

---

## 3. Data Flow Map

### User Registration Flow
```text
User submits signup form
  → HTTPS (TLS) in transit
  → Backend validates input (sanitization)
  → Password hashed with bcrypt (12 rounds minimum)
  → User record written to Supabase PostgreSQL
  → Verification code emailed (SMTP today; Resend when RESEND_API_KEY is set)
  → No session until the email code is verified; then a 15-minute access JWT
    (held in browser memory) and a 7-day HttpOnly refresh cookie. Redis, when
    configured, holds only token-revocation entries (Postgres is the fallback)
  → No product-analytics event (no analytics SDK is integrated)
```

### KYC/Identity Verification Flow
```text
User submits ID document
  → Encrypted upload over HTTPS
  → POST /api/verification/documents (photo or PDF, size-limited)
  → Stored in a private Supabase Storage bucket (provider encryption at rest)
  → DB keeps only a private reference ("private:verification/<user>/<file>"),
    never a public URL
  → No third-party KYC provider: an admin reviews the files through
    5-minute signed links and approves or rejects (PUT /api/verification/:id/approve|reject)
  → Owner and admins only can open the files (backend/routes/verification.ts)
```

### Payment Flow
```text
Orders (direct payment, since 2026-10-16)
  → Buyer pays the seller outside Nodbusiness, using the payment accounts
    the seller lists (bank / mobile money details are stored and shown to buyers)
  → Buyer may upload a receipt → private bucket, signed links to buyer and seller only
  → Seller confirms or rejects → order status updated

Business subscriptions
  → Card / Chapa details go directly to Stripe or Chapa
  → Backend stores: plan, amount, currency, provider reference, status
  → Card numbers and CVV: NEVER stored by Nodbusiness
  → Signed webhook confirms payment → subscription activated
```

### Message/Chat Flow
```text
User sends message
  → WebSocket (Socket.IO) connection
  → Message stored in DB: sender ID, conversation ID, content (plain text in the
    database; disk-level encryption by the provider only)
  → Real-time delivery via WebSocket
  → Push notification sent (device token used, message content in notification only if user opts in)
  → Message history kept until deleted (no retention job yet — see the table above)
```

---

## 4. Regulatory Compliance Requirements

### GDPR (EU/EEA Users)
| Right | What Nodbusiness Must Do | SLA |
|-------|-----------------------|-----|
| Right to Access | Provide all personal data held | 30 days |
| Right to Erasure ("be forgotten") | Delete all PII on request | 30 days |
| Right to Portability | Export data in machine-readable format (JSON/CSV) | 30 days |
| Right to Rectification | Correct inaccurate data | 10 days |
| Right to Restriction | Stop processing (not delete) on request | 10 days |
| Right to Object | Stop using data for marketing | Immediate |

**Legal bases for processing:**
- Contract performance: processing necessary to fulfill orders, deliver services
- Legitimate interest: fraud prevention, security
- Consent: marketing emails, push notifications (opt-in only)
- Legal obligation: KYC, tax records, AML reporting

### CCPA (California Users)
- Right to know what data is collected
- Right to delete personal information
- Right to opt out of sale of personal information (Nodbusiness does NOT sell personal data)
- Non-discrimination for exercising rights
- **"Do Not Sell My Personal Information"** link required on website if serving California users

### PDPA / Local Laws
Each country where Nodbusiness operates may have its own data protection law:
- Ethiopia: Personal Data Protection Proclamation No. 1321/2024 (see ETHIOPIA_DATA_PROTECTION.md §1.1; number proposed from secondary sources, counsel to confirm against the Negarit Gazeta) — follow it, with GDPR as the best-practice baseline
- UK: UK GDPR (same as EU GDPR post-Brexit)
- UAE: DIFC Data Protection Law / Federal Decree Law No. 45 of 2021
- Nigeria: NDPR (Nigerian Data Protection Regulation)

---

## 5. Data Subject Request (DSR) Process

The procedure, the identity check, the request log and the reply templates are in
[../operations/DATA_REQUESTS.md](../operations/DATA_REQUESTS.md) (30 days, free of charge). What is kept after a
deletion is in the one [retention schedule](../legal/PRIVACY_POLICY.md#9-retention-schedule-the-one-schedule). The
steps that stood here (an engineering team, financial records 7 years, KYC 5 years) did not match either and were
removed on 2026-12-21.

---

## 6. Data Breach Response Plan

### Severity Levels
| Level | Definition | Response Time |
|-------|-----------|--------------|
| Critical | Exposure of > 1,000 users' PII or any payment data | 1 hour to containment, 72 hours to regulator notification (GDPR) |
| High | Exposure of < 1,000 users' PII | 4 hours to assessment, 72 hours to regulator if threshold met |
| Medium | Internal data exposed (no PII) | 24 hours to assessment, no regulator notification required |
| Low | Single user data misrouted, no malicious actor | 48 hours, user notified directly |

### Immediate Response Steps
```text
Hour 1:
  □ Identify scope (what data, how many users, how long)
  □ Contain the breach (revoke compromised tokens, close vulnerability)
  □ Alert CEO, CTO, legal counsel

Hours 2–24:
  □ Full forensic investigation
  □ Document timeline: when breach occurred, when discovered, when contained
  □ Assess legal notification obligation (GDPR: notify within 72 hours if risk to users)

Days 2–7:
  □ Notify affected users (email with: what happened, what data was exposed, what we're doing)
  □ Notify regulator (if legally required)
  □ Prepare public statement if media-facing
  □ Post-incident review: root cause analysis, prevention plan
```

---

## 7. Third-Party Data Sharing

Nodbusiness shares data with these processors:

The one list of processors, with the data each receives, is
[Privacy Policy §4.1](../legal/PRIVACY_POLICY.md#41-service-providers-the-one-sub-processor-list). It also covers
Cloudflare (R2, Workers AI), Telegram, Gmail, Google sign-in and the push services, which the earlier table missed.

**Signed agreements (DPA):** "Not evidenced" means no signed or accepted agreement is recorded in this repository. The
earlier table said "Yes" for seven providers without a record (corrected 2026-12-21, audit NB-186).

| Processor | DPA recorded | Where | Date | Region confirmed |
|---|---|---|---|---|
| Supabase | Not evidenced | | | Not evidenced |
| Render | Not evidenced | | | Not evidenced |
| Vercel | Not evidenced | | | Not evidenced |
| Upstash | Not evidenced | | | Not evidenced |
| Cloudflare (R2, Workers AI) | Not evidenced | | | Not evidenced |
| Stripe | Not evidenced | | | Not evidenced |
| Chapa | Not evidenced | | | Not evidenced |
| Resend or Google (Gmail) | Not evidenced | | | Not evidenced |
| AI provider in use (OpenAI, Google or Anthropic) | Not evidenced | | | Not evidenced |
| Telegram | Not evidenced | | | Not evidenced |
| Sentry | Not evidenced | | | Not evidenced |

**Owner:** many providers include a DPA in their terms or offer one in the account settings. For each, save the
document in a private folder and fill in its date here (no account details in Git).

**Rule:** Never send PII to a third party without a signed DPA (Data Processing Agreement).

---

## 8. Data Minimization Principles

Only collect data that is:
1. **Necessary** for the stated purpose
2. **Relevant** to the user's use of the platform
3. **Limited** to what the purpose requires

**Examples:**
- Date of birth: ask for it only to check that somebody is 18 or over, and keep only the year. For a child in a school application, ask only for the first name and date of birth, from a parent or guardian
- Do NOT store full address for users who are only buyers (not sellers)
- Do NOT track location continuously — only request when showing location-based results
- Do NOT store credit card numbers — offload to Stripe entirely

---

## 9. DPIA (Data Protection Impact Assessment) — When Required

A DPIA is required before launching any feature that:
- Processes biometric data (face recognition, fingerprints)
- Involves large-scale monitoring of users
- Processes special category data (health, religion, political views)
- Enables tracking across platforms
- Deploys automated decision-making that affects users materially

---

*Owner: CEO (Phase 1), Data Protection Officer/DPO (Phase 2+)*
*Review cycle: Annually, or after any major feature launch or data incident*
*Privacy contact: nodbusinesses@gmail.com*
