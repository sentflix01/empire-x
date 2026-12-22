# Nodbusiness — Ethiopia Data Protection Compliance

> **Status register:** the single source for compliance status is [LEGAL_COMPLIANCE_CHECKLIST.md](LEGAL_COMPLIANCE_CHECKLIST.md). If this page disagrees with it, the register wins.

> **Classification:** Confidential — Internal Use Only
> **Version:** 1.0
> **Status:** Aligned, with known gaps — not a legal opinion. The November 2026 audit found gaps (public identity documents, files kept after account deletion, guest order links in logs: findings F-013, F-014, F-015). Fixes are in the code on branch `claude/charming-lamport-n3ppii` but not yet deployed; legal review pending.
> **Last Updated:** 2026-12-22 (§1.1, §6.1, §9, §15 compared with the gazette text, NB-030; the rest was not re-checked) — 2026-12-21 (restriction and objection are by email, NB-132) — 2026-12-09 (several sections corrected to evidenced facts only; sections renumbered to remove duplicate numbers); other content from August 2026 — 2026-12-09: law numbers sourced (NB-030); unsourced SCC and penalty rows marked unverified — 2026-12-20: §6.1 and §6.3 transfer mechanisms marked as gaps, backup rows corrected (NB-317, NB-319)

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| DPA | Data Protection Authority (Ethiopia) |
| DPIA | Data Protection Impact Assessment |
| DPO | Data Protection Officer |
| DSR | Data Subject Request |
| ECA | Ethiopian Communications Authority |
| EDP | Personal Data Protection Proclamation No. 1321/2024 (see §1.1) |
| NCA | National Cybersecurity Agency |
| PII | Personally Identifiable Information |
| SAD | Sensitive Authentication Data |

---

## 1. Legal Framework

### 1.1 Primary Legislation

> **Needs legal review (audit F-054):** confirm the proclamation numbers and the obligations below against the official Negarit Gazeta before relying on this document.

| Law | Status | Relevance |
|-----|--------|-----------|
| **Personal Data Protection Proclamation No. 1321/2024** (Federal Negarit Gazette No. 35, 24 July 2024, in force the same day, Art. 70; gazette text read 2026-12-22 in a hosted copy — counsel to confirm; this document earlier cited No. 1309/2024, which no source supports) | Enacted 2024 | Primary data protection law; Ethiopian Communications Authority supervises |
| **Proclamation No. 1156/2019** (Labor) | Enacted | Employee data |
| **Computer Crime Proclamation No. 958/2016** (this row earlier also cited No. 1247/2021; no source found for that number) | Enacted | Security incidents, cybercrime |
| **Electronic Transactions Proclamation No. 1205/2020** (in force 30 June 2020; this row earlier cited No. 1234/2021, which no source supports) | Enacted | E-contracts, e-commerce consumer information, electronic receipts |
| **Trade Competition and Consumers Protection Proclamation No. 813/2013** (in force March 2014) | Enacted | Consumer protection: accurate listings, refunds |
| **Hate Speech and Disinformation Prevention and Suppression Proclamation No. 1185/2020** | Enacted | Duties of social media service providers; Community Guidelines |
| **Federal Tax Administration Proclamation No. 983/2016** | Enacted | Record keeping: at least 5 years from the tax declaration, or the Commercial Code period if longer (retention schedule) |
| **NBE Directives** | Ongoing | Financial data, payments |
| **Ethiopian Communications Authority (ECA) Regulations** | Ongoing | Telecom, internet services |

### 1.2 Key Definitions (EDP Art. 2)

| Term | Definition |
|------|------------|
| **Personal Data** | Any information relating to an identified or identifiable natural person |
| **Sensitive Personal Data** | Racial/ethnic origin, political opinions, religious beliefs, health, genetic, biometric, sexual orientation, criminal records |
| **Data Controller** | Entity determining purposes/means of processing |
| **Data Processor** | Entity processing on behalf of controller |
| **Data Subject** | Natural person to whom data relates |
| **Processing** | Any operation on personal data (collection, storage, use, disclosure, etc.) |

---

## 2. Nodbusiness Classification

| Role | Classification | Basis |
|------|----------------|-------|
| **Primary** | **Data Controller** | Determines purposes/means for Platform data |
| **Secondary** | **Data Processor** | Processes on behalf of Business users (their customers) |
| **Sub-processor User** | Engages Sub-processors | Supabase, Render, Vercel, Cloudflare, Chapa, Stripe, etc. (§10) |

---

## 3. Lawful Basis Register (EDP Art. 7)

| Processing Activity | Personal Data | Lawful Basis (EDP Art. 7) | Detail |
|---------------------|---------------|---------------------------|--------|
| **User Registration** | Name, email, phone, password | Art. 7(1)(b) - Contract | ToS acceptance |
| **Identity Verification** (optional badge) | Gov ID photo, selfie photo (no liveness or face matching) | Consent (user requests verification) — legal basis to be confirmed by counsel | — |
| **Business Onboarding** | Business docs, tax ID, address | Art. 7(1)(b) - Contract | Business ToS |
| **Order Processing** | Buyer/seller info, address, payment | Art. 7(1)(b) - Contract | Order fulfillment |
| **Plan billing** (business subscriptions via Chapa/Stripe; customer orders are paid directly to sellers) | Billing, transaction reference | Art. 7(1)(b) - Contract | Subscription contract |
| **Legacy wallet** (read and withdraw only; top-up, debit and refund retired 2026-10-16) | Balance, withdrawal requests | Art. 7(1)(b) - Contract | Existing balances only |
| **Messaging/Chat** | Messages, contacts | Art. 7(1)(b) - Contract | Platform feature |
| **Analytics** | Usage, device, behavior | Art. 7(1)(f) - Legitimate Interest | LIA documented |
| **Marketing** | Contact, preferences | Art. 7(1)(a) - Consent | Opt-in, opt-out anytime |
| **Fraud/Security** | Device, IP, behavior | Art. 7(1)(f) - Legitimate Interest | LIA documented |
| **Legal/Regulatory** | All categories | Art. 7(1)(c) - Legal Obligation | Court orders, regulatory |

---

## 4. Data Subject Rights (EDP Chapter 3)

| Right (Art.) | EDP Article | Implementation | SLA |
|--------------|-------------|----------------|-----|
| **Access** | Art. 13 | Dashboard export + email | 30 days |
| **Rectification** | Art. 14 | Profile edit / API | 10 days |
| **Erasure** | Art. 15 | Anonymize (retain legal) | 30 days |
| **Restriction** | Art. 16 | By email ([procedure](../operations/DATA_REQUESTS.md)); no switch in the app | 30 days |
| **Portability** | Art. 17 | JSON export | 30 days |
| **Objection** | Art. 18 | By email (same procedure); no switch in the app | 30 days |
| **Automated Decisions** | Art. 19 | Human review / appeal | 30 days |
| **Compensation** | Art. 20 | Claims process | Per case |

**How users exercise rights today:** signed in, **Privacy & Security** (`/privacy`) offers a
data export (`GET /api/auth/me/export`, JSON) and account deletion (`DELETE /api/auth/me`,
which anonymises the account). Every table that refers to an account is listed, with what the export and deletion do with it and why, in `backend/lib/userDataMap.ts`; a test fails when a new table is not listed (audit NB-037, 2026-12-20). An export names any list cut at 10,000 rows in `export_notes.truncated`. Other requests go to the legal contact in
`frontend-next/lib/legalIdentity.ts`. There is no separate DSR portal; the app has an Amharic locale (`frontend-next/locales/am.json`).

---

## 5. Sensitive Personal Data (EDP Art. 10)

| Data Type | Collected? | Legal Basis | Safeguards |
|-----------|------------|-------------|------------|
| **Biometric** | No biometric processing: a selfie photo is uploaded for manual admin review only (no liveness, no face templates). Counsel to confirm whether a selfie counts as biometric data | Explicit consent if it does | Private bucket, 5-minute signed links, owner and admins only; deleted 30 days after the review decision, uploads never submitted after 24 h (daily `verification-cleanup` job, audit NB-472, owner decision 2026-12-18); a text record of the decision stays until account deletion |
| **Health** | No (see note) | — | Booking at a health business asks no health details and its note field warns not to add any (DECISIONS 2026-11-28). **Open:** the booking itself (e.g. at an addiction-treatment centre) can reveal health information and orders have no retention period yet — owner decision pending. The same applies to bookings at Weight Loss, Body Sculpting and Cosmetic Dentistry businesses (Beauty & Personal Care, DECISIONS 2026-11-28) |
| **Client photos (beauty)** | Not by the platform (see note) | — | Before & after and gallery photos are posted by the owner; the editors remind them to post client photos only with permission and to remove them on request (Beauty & Personal Care audit F-008, 2026-11-28). The platform does not record that consent; owner decision pending. Staff for booking hold a display name only |
| **Racial/Ethnic** | No | — | — |
| **Political/Religious** | No | — | — |
| **Genetic** | No | — | — |
| **Sexual Orientation** | No | — | — |
| **Criminal Records** | No (no AML or sanctions screening is implemented) | — | — |

---

## 6. Data Localization & Transfer (EDP Art. 24-25)

### 6.1 Localization Requirement

~~**EDP Art. 24:** "Personal data shall be stored within Ethiopia unless..."~~

> **Corrected 2026-12-20 (audit NB-317).** The quotation above has no source in the
> repository and its wording is not confirmed against Proclamation No. 1321/2024; it is
> struck through, not removed. The table below said consent, SCCs and a documented
> legal basis exist. None of them exists in the app or in the documents: there is no
> cross-border consent screen, no signed transfer clauses and no AML screening. Every
> row is now a gap for counsel, tracked in
> [LEGAL_COMPLIANCE_CHECKLIST.md](LEGAL_COMPLIANCE_CHECKLIST.md).

| Exception | Applies? | Mechanism |
|-----------|----------|-----------|
| **Data Subject Consent** | Not assessed | None — gap (counsel). The app asks for no consent to transfers. Earlier text: "Yes (explicit) — Explicit opt-in for cross-border" (not true) |
| **Contract Performance** | Not assessed | None — gap (counsel). No transfer clauses are signed with any provider. Earlier text: "Yes (payments) — SCCs + supplementary measures" (not true) |
| **Legal Obligation** | No | None. No AML or sanctions screening is implemented (§4). Earlier text: "Yes (AML) — Legal basis documented" (not true) |
| **Vital Interests** | No | — |
| **Public Interest** | No | — |

> **Gazette text read 2026-12-22 (NB-030), hosted copy; counsel to confirm.** The rule is **Art. 22**, not Art. 24:
> controllers "shall ensure the storage, on a server or data center located in Ethiopia, of personal data collected or
> obtained locally". Sensitive data needs the Authority's prior approval to leave. Arts. 18–21 allow transfers with an
> appropriate level of protection decided by the Authority, explicit informed consent, listed necessity, or from a public
> register. How Art. 22 and Arts. 18–21 work together is a question for counsel. **Status: not met.** No free hosting
> inside Ethiopia is known to this project, so this may need a paid provider.

### 6.2 Current Data Locations

> **Corrected 2026-12-05.** An earlier version said Ethiopian users' data was stored
> in Ethiopia ("Neon Addis") with backups in Addis. That was never true. No data is
> stored in Ethiopia today, so the localization rule in §6.1 is **not met by storage
> location**, and reliance on an exception (consent, contract) has not been assessed.
> **Action:** counsel to assess the legal basis for transferring Ethiopian users'
> data to the EU/US before launch.

| Data Category | Primary Location | Backup | Legal Basis |
|---------------|------------------|--------|-------------|
| **User accounts and app data (all users)** | Supabase PostgreSQL, EU (AWS eu-west-1, per the documented connection host) | Daily `pg_dump` to a private R2 bucket when configured (no Supabase backups on the free plan; NB-319); `backend/scripts/verify-backup.js` checks a dump | Unassessed (counsel) |
| **Uploaded files** | Supabase Storage (same project); Cloudflare R2 only as a fallback when configured | Provider-managed | Unassessed (counsel) |
| **Subscription payments (Chapa)** | Chapa, Ethiopia | Chapa | Contract |
| **Subscription payments (Stripe, businesses outside Ethiopia)** | Stripe, US/EU | Stripe | Contract |
| **Customer order payments** | Not processed: buyers pay sellers directly | — | — |
| **Error data** | Sentry (region to confirm) | — | Legitimate interest (to confirm) |

### 6.3 Cross-Border Transfer Mechanisms

| Transfer | Mechanism | Safeguards | Review |
|----------|-----------|------------|--------|
| **Ethiopia → EU/US** | None recorded. "SCCs (Ethiopia DPA approved)" was stated here without a source; no approved Ethiopian clauses are known (2026-12-09) | Encryption, access controls, no bulk access | Counsel |
| **Ethiopia → Kenya/Nigeria/Ghana** | None — gap (counsel). No data is sent to these countries today; "Bilateral adequacy / SCCs" was stated without a source (corrected 2026-12-20, NB-317) | Encryption, local compliance | Counsel |
| **Intra-Africa** | None — gap (counsel). "AU Convention / SCCs" was stated without a source; no transfer happens today (NB-317) | Local law compliance | Counsel |

---

## 7. Data Protection Impact Assessment (DPIA - Art. 23)

> **Corrected 2026-12-05.** Earlier versions marked six DPIAs "Completed". No DPIA
> document exists in the repository, so every status below is "Not evidenced"
> until the DPIA itself is written and linked.

| Processing | High Risk? | DPIA Status | Key Mitigations (planned) |
|------------|------------|-------------|-----------------|
| **Identity verification documents** | Yes | ⬜ Not evidenced | Explicit consent, private storage, deletion on request |
| **AI features (assistant, descriptions, discovery)** | To assess | ⬜ Not evidenced | Transparency, human review |
| **Fraud and abuse controls** | To assess | ⬜ Not evidenced | Human review, appeal, data minimization |
| **Cross-border transfers (Ethiopia → EU/US)** | Yes | ⬜ Not evidenced | Counsel assessment, transfer mechanism |

**DPIA Register:** not yet created.

---

## 8. Data Protection Officer (Art. 28)

> **Corrected 2026-12-05.** Earlier versions showed a DPO as appointed and certified
> while the name was a placeholder. No appointment is recorded in the repository.

| Requirement | Status | Detail |
|-------------|--------|--------|
| **DPO Appointed** | ⬜ Not evidenced | Owner to confirm; no name recorded |
| **Independence** | ⬜ Not evidenced | — |
| **Resources** | ⬜ Not evidenced | — |
| **Expertise** | ⬜ Not evidenced | — |
| **Contact Published** | ⚠️ Partial | The only published contact is the general `CONTACT_EMAIL` in `frontend-next/lib/legalIdentity.ts`; no DPO is appointed and no role address exists yet (owner decision) |

**DPO Responsibilities (Art. 28(3)):**
- Monitor compliance
- Advise on DPIAs
- Cooperate with DPA
- Act as contact point
- Training & awareness

---

## 9. Data Breach Notification (Art. 26-27)

> **Gazette text read 2026-12-22 (NB-030):** the articles are 43 (the Authority, "within 72 hours after having become
> aware") and 44 (the people affected, also 72 hours), not 26 and 27. Plan for 72 hours for both.

### 9.1 Notification Timeline

| Event | Authority (DPA) | Data Subjects |
|-----------|-----------------|---------------|
| **Confirmed Breach** | **72 hours** (Art. 26) | **Without undue delay** (Art. 27) |
| **High Risk** | 72 hours | Without undue delay |
| **Low Risk (Encrypted)** | If keys compromised | Not required if low risk |

### 9.2 Breach Response Process

```text
DETECT → TRIAGE (15 min) → CONTAIN → ASSESS RISK
    │
    ├── HIGH RISK → NOTIFY DPA (72h) + DATA SUBJECTS (without delay)
    ├── MEDIUM RISK → NOTIFY DPA (72h) + ASSESS SUBJECT NOTIFICATION
    └── LOW RISK → LOG + INTERNAL REVIEW
```

### 9.3 Breach Log (2026 YTD)

| Date | Type | Severity | Notified DPA | Notified Subjects | Root Cause |
|------|------|----------|--------------|-------------------|------------|
| — | — | — | — | — | — |

*No breaches reported in 2026 to date.*

---

## 10. Data Protection Impact Assessment Register

No DPIA has been completed or recorded. (An earlier version listed DPIA-001 to
DPIA-004, dated August 2026, with no underlying documents; that list was removed
on 2026-12-05.)

---

## 11. Data Processing Agreements (Art. 29)

> **Corrected 2026-12-05.** Earlier versions listed ten DPAs as signed, including
> five vendors the product does not use (Neon, Railway, Flutterwave, SendGrid,
> Firebase). No signed DPA is recorded in the repository. The list below is the
> actual vendor set from the in-app privacy notice
> (`frontend-next/views/ServiceAgreement.tsx`).

| Processor | DPA Status | Notes |
|-----------|------------|-------|
| **Supabase** | ⬜ Not evidenced | Database and file storage |
| **Render** | ⬜ Not evidenced | API hosting |
| **Vercel** | ⬜ Not evidenced | Website hosting |
| **Cloudflare** | ⬜ Not evidenced | R2 storage (fallback uploads, backups) when used; no proxy in front of the API |
| **Upstash** | ⬜ Not evidenced | Redis, when enabled |
| **Chapa** | ⬜ Not evidenced | Subscription payments (ETB) |
| **Stripe** | ⬜ Not evidenced | Subscription payments (USD) |
| **Google (Gmail SMTP, Gemini, Sign-in)** | ⬜ Not evidenced | Email, AI, sign-in |
| **Sentry** | ⬜ Not evidenced | Error monitoring |

Owner action: record each vendor's DPA (click-through or signed) with its date.

---

## 12. Records of Processing Activities (ROPA - Art. 30)

| Processing | Controller/Processor | Categories | Recipients | Retention | Security |
|------------|---------------------|------------|------------|-----------|----------|
| **User Accounts** | Controller | Identity, contact, auth | Sub-processors (hosting, email) | Until deletion; deletion anonymises immediately (`lib/accountData.ts`) | bcrypt passwords, optional TOTP MFA, TLS |
| **Subscription payments** | Controller | Business, plan, payment reference | Stripe, Chapa | To be set with counsel (tax records) | Card data stays with Stripe/Chapa |
| **Direct orders** | Controller | Buyer contact, delivery address, payment receipts | The seller | Order data kept; buyer identifiers removed on account deletion | Receipts in a private bucket, signed links |
| **Legacy wallet** | Controller | Balances, withdrawal requests | — | To be set with counsel | Row locks, audit log (top-ups retired) |
| **Identity verification** | Controller | ID photo, selfie | Admins | Until account deletion | Private bucket, 5-minute links |
| **Marketplace** | Controller | Business, products | Public, buyers | Until deleted by the user | Access control |
| **Messaging** | Controller | Messages, contacts | Conversation members | Until deleted (no retention job) | TLS; provider disk encryption |
| **Telemetry / errors** | Controller | Usage, device, errors | Sentry | No retention job (gap) | Access control |
---

## 13. Security Measures (Art. 22)

| Measure | Implementation | Standard |
|---------|----------------|----------|
| **Encryption at Rest** | Provider disk encryption (Supabase database and storage; R2 if used) | Provider default |
| **Encryption in Transit** | HTTPS on Render and Vercel; TLS with certificate verification to Postgres | TLS 1.2+ |
| **Field-Level Encryption** | AES-256-GCM for external-API credentials (`EXTERNAL_API_ENCRYPTION_KEY`) and MFA secrets only; other personal data is not field-encrypted | AES-256-GCM |
| **Access Control** | Roles (user/admin), ownership checks, optional TOTP MFA (required for admins in production) | RBAC + MFA |
| **Vulnerability Mgmt** | Dependabot and `npm audit` in CI; no SAST/DAST job and no pen test yet | — |
| **Incident Response** | Runbooks (`docs/operations/RUNBOOKS.md`); no drills recorded | — |
| **Backup/Recovery** | No Supabase backups on the plan in use (Supabase Free has no restorable backups or point-in-time recovery, `docs/operations/BACKUPS.md`; live plan NOT VERIFIED). Daily `pg_dump` to a private R2 bucket (`npm run backup`, kept 14 days) when configured; manual restore check (`scripts/verify-backup.js`). Paid option for the production clone: Supabase Pro daily backups or PITR (corrected 2026-12-20, audit NB-319); no restore test recorded | Targets not yet validated |
| **Staff Training** | Not evidenced | — |

---

## 14. Compliance Status Dashboard

> **Corrected 2026-12-05.** Statuses now reflect only evidence in the repository.
> "Not evidenced" means no record exists here; the item may still be done, and the
> owner should link the evidence when it is.

| Requirement | Status | Evidence | Owner |
|-------------|--------|----------|-------|
| **DPO Appointed** | ⬜ Not evidenced | — | Founder |
| **Registration with DPA** | ⬜ Not evidenced | — | Legal |
| **ROPA Maintained** | 🟡 Draft only | §11 of this document (no separate ROPA file) | Founder |
| **DPIAs Completed** | ⬜ Not evidenced | — | Founder |
| **DPA with Processors** | ⬜ Not evidenced | §10 | Legal |
| **Cross-Border Transfer Basis** | 🔴 Gap | §6.2: data is stored outside Ethiopia | Legal |
| **DSR Process** | 🟡 Partial | Self-service export `GET /api/auth/me/export` and deletion `DELETE /api/auth/me` (`backend/routes/auth.ts`); procedure for email requests [DATA_REQUESTS.md](../operations/DATA_REQUESTS.md); the private log is the owner's to create | Founder |
| **Breach Response Plan** | 🟡 Partial | §9 of this document; `docs/operations/RUNBOOKS.md` | Security |
| **Staff Training** | ⬜ Not evidenced | — | Founder |
| **Annual Audit** | ⬜ Not scheduled | — | Founder |

---

## 15. Penalties (EDP Art. 31-32)

> **Unverified (2026-12-09, audit NB-030):** the percentages and prison terms below are GDPR-style
> figures with no source in the Proclamation text we could check. Do not rely on them or quote them;
> counsel to replace with the Proclamation's actual penalty articles. Article numbers elsewhere in
> this document are also unverified.

> **From the gazette text (read 2026-12-22, hosted copy; counsel to confirm).** Art. 64: not reporting a breach, or
> unlawful processing: 1–3 years and/or 60,000–100,000 birr. Violating rights to erasure, objection, restriction or
> about automated decisions: 3–5 years and/or 100,000–200,000 birr. Selling data, re-identification or unlawful transfer
> abroad: 5–10 years and/or 200,000–600,000 birr. Arts. 60 and 64(4): up to 4% of worldwide turnover where an institution,
> sensitive data or a minor's data is involved. The table below is the earlier, unsourced one; do not use it.

| Violation | Administrative Fine | Criminal Penalty |
|-----------|---------------------|------------------|
| **Core Principles Violation** | Up to 2% annual turnover | Up to 5 years imprisonment |
| **Data Subject Rights** | Up to 2% annual turnover | Up to 3 years imprisonment |
| **Cross-Border Transfer** | Up to 4% annual turnover | Up to 5 years imprisonment |
| **Security Breach** | Up to 2% annual turnover | Up to 3 years imprisonment |
| **DPO Non-Appointment** | Up to 1% annual turnover | Up to 2 years imprisonment |

**Mitigation:** Full compliance program, DPO independence, audit trail, insurance.

---

## 16. Compliance Roadmap

| Milestone | Target | Status |
|-----------|--------|--------|
| **DPA Registration** | 2026-09 | ⬜ Not evidenced (no application recorded) |
| **DPA Audit** | 2026-12 | 🟡 Preparing |
| **Annual Staff Training** | 2026-09 | ⬜ Not evidenced |
| **Annual DPIA Review** | 2026-08 | ⬜ Not done (no DPIA exists, §9) |
| **Annual DPA Audit** | 2026-12 | 🟡 Planning |
| **DPA Certification** | 2027-06 | 🟡 Target |

---

## 17. Contact

**Data Protection Officer:** [Name]  
**Email:** nodbusinesses@gmail.com  
**Phone:** none published  
**Address:** Addis Ababa, Ethiopia  

**Ethiopia DPA Contact:**  
Ethiopian Communications Authority / Personal Data Protection Office  
[Address, Addis Ababa]  

---

*Confidential. For Nodbusiness Technologies internal use only.*