# Nodbusiness — Data Processing Agreement (DPA) Template

> **Classification:** Confidential — Legal Document
> **Version:** 1.0
> **Last Updated:** 2026-12-05 (sub-processor list in §5.1 and security measures in §3.2 and Annex B corrected)

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| DPA | Data Processing Agreement |
| DPO | Data Protection Officer |
| DPIA | Data Protection Impact Assessment |
| GDPR | General Data Protection Regulation |
| PII | Personally Identifiable Information |
| SCC | Standard Contractual Clauses |
| SLA | Service Level Agreement |
| Sub-processor | Third-party data processor engaged by Processor |

---

## 1. Parties

**Controller:** [Customer Business Name], [Address], [Registration Number] ("Controller")

**Processor:** Nodbusiness, Addis Ababa, Ethiopia (business registration pending) ("Processor")

---

## 2. Scope & Duration

| Element | Detail |
|---------|--------|
| **Subject Matter** | Processing of Personal Data on behalf of Controller in connection with the Nodbusiness Platform services |
| **Duration** | Term of the ToS + 90 days post-termination (for data export) |
| **Nature of Processing** | Hosting, storage, payment processing, analytics, communications, marketplace operations |
| **Purpose** | Providing Platform services per ToS: showroom builder, commerce, payments, marketplace, messaging |
| **Categories of Data Subjects** | Controller's employees, customers, business partners, end users |
| **Categories of Personal Data** | See Annex A |

---

## 3. Processor Obligations

### 3.1 General
- Process **only on documented instructions** from Controller (including this DPA)
- Ensure **confidentiality** of all personnel accessing Personal Data
- Implement **appropriate technical and organizational measures** (see Annex B)
- **Notify Controller** immediately if instruction violates GDPR/law
- **Engage Sub-processors** only per Section 5

### 3.2 Security Measures (Annex B Summary)

Annex B lists the measures **implemented today**, each tied to evidence, and
separately the measures that are planned. Only the implemented column is a
commitment under this DPA. (Rewritten 2026-12-05; counsel must review before
this template is signed.)

| Control | Implemented today (evidence) | Planned |
|---------|------------------------------|---------|
| **Encryption in transit** | HTTPS on all public endpoints (Render, Vercel); HSTS (Helmet); TLS with certificate verification to the database | — |
| **Encryption at rest** | Hosting providers' disk encryption (Supabase database and storage); AES-256-GCM field encryption **only** for external-API credentials and MFA secrets (`services/credentialEncryption.ts`, `lib/mfa.ts`) | Field encryption for other sensitive fields |
| **Access control** | Role-based (user/admin), ownership checks on every change, optional TOTP MFA (required for admins in production) | Periodic access reviews |
| **Logging / audit** | `audit_logs` table for admin and money-related actions; structured application logs; Sentry error tracking | Append-only storage and a defined retention |
| **Backup / recovery** | Supabase managed backups; backup script (`npm run backup`) with optional R2 target; manual restore check (`scripts/verify-backup.js`) | Scheduled restore tests |
| **Vulnerability management** | Dependabot; `npm audit` and type/lint/test gates in CI; upload type and signature checks; SSRF protection | SAST/DAST, penetration test |
| **Availability** | Single hosted instance (Render), no redundancy or uptime guarantee | Paid plan, redundancy |
| **Network** | Provider-managed network isolation; rate limiting | Edge proxy / WAF |

### 3.3 Data Subject Rights Support
Processor shall **assist Controller** in fulfilling data subject requests:
| Right | Processor Action | SLA |
|-------|-----------------|-----|
| **Access/Export** | Provide data in machine-readable format | 10 business days |
| **Rectification** | Enable correction via API/dashboard | 5 business days |
| **Erasure** | Anonymize (retain audit/financial per law) | 30 business days |
| **Portability** | Machine-readable export (JSON) | 10 business days |
| **Restriction/Objection** | Implement restriction flags | 5 business days |

### 3.4 Breach Notification
- **Notify Controller** within **24 hours** of becoming aware of a Personal Data breach
- **Provide:** Nature, categories/approx. number of subjects/records, likely consequences, measures taken/proposed
- **Cooperate** with Controller's supervisory authority notification

### 3.5 DPIA Assistance
Processor shall **assist** Controller with DPIAs where processing is likely to result in high risk.

### 3.6 Records
Processor maintains **records of processing activities** per GDPR Art. 30, available to Controller on request.

---

## 4. Controller Obligations

- Provide **lawful basis** for all processing instructions
- Ensure **data accuracy** and **data minimization** in instructions
- Respond **promptly** to Processor requests for clarification
- Conduct **DPIAs** where required for Controller-controlled processing
- Notify Processor of **data subject requests** received directly

---

## 5. Sub-processors

### 5.1 Authorized Sub-processors (Current)

| Sub-processor | Purpose | Location | Safeguards |
|---------------|---------|----------|------------|
| **Supabase** | PostgreSQL database and file storage | EU (AWS eu-west-1) | To confirm: DPA signed? |
| **Render** | Backend API hosting | To confirm | To confirm |
| **Vercel** | Frontend hosting | To confirm | To confirm |
| **Cloudflare** | Network in front of the API (IP addresses, requests) | Global | To confirm |
| **Upstash** | Redis cache, when enabled | To confirm | To confirm |
| **Chapa** | Business subscription payments (ETB) | Ethiopia | To confirm |
| **Stripe** | Business subscription payments (USD, cards) | US/EU | To confirm; PCI DSS handled by Stripe |
| **Google (Gmail SMTP)** | Transactional email; Resend if configured | To confirm | To confirm |
| **Google (Gemini)**; OpenAI or Anthropic if switched | AI assistant and AI-written descriptions | To confirm | To confirm |
| **Sentry** | Error monitoring | To confirm | To confirm |

> This list mirrors the in-app privacy notice (`frontend-next/views/ServiceAgreement.tsx`,
> "3. Data Sharing") as of 2026-12-05. "To confirm" means no signed DPA, region or
> certification is recorded in the repository; the owner must fill these in from the
> vendor contracts before this template is sent to a customer.

### 5.2 New Sub-processors
- **Notice:** 30 days written notice before engagement
- **Objection:** Controller may object within 14 days (material impact only)
- **Agreement:** Sub-processor bound by same data protection obligations
- **Liability:** Processor remains fully liable for Sub-processor acts/omissions

---

## 6. International Transfers

| Transfer | Mechanism | Supplementary Measures |
|----------|-----------|------------------------|
| **EU → US** | SCCs (2021/914) | Encryption, access controls, no bulk access, transparency |
| **EU → Africa** | Adequacy (ZA) / SCCs | Local law compliance, encryption |
| **Africa → EU/US** | SCCs / Adequacy | Encryption, access controls |
| **Intra-Africa** | Local adequacy / SCCs | Local law compliance |

---

## 7. Data Retention & Deletion

| Event | Processor Action | Timeline |
|-------|-----------------|----------|
| **ToS Termination** | Delete/return all Personal Data (Controller's choice) | 90 days |
| **Data Subject Erasure** | Anonymize (retain audit/financial per law) | 30 business days |
| **Backup Expiry** | Automatic expiry per retention policy | Per schedule (30 days rolling) |
| **Legal Hold** | Suspend deletion, notify Controller | Until released |

**Certification:** Processor provides written certification of deletion on request.

---

## 8. Audit Rights

| Right | Detail |
|-------|--------|
| **Audit** | Controller may audit (or appoint auditor) Processor compliance |
| **Notice** | 30 days written notice |
| **Scope** | Security, Sub-processors, records, deletion, breach response |
| **Frequency** | Max once per 12 months (unless breach or regulatory) |
| **Cost** | Controller bears cost (unless material non-compliance found) |
| **Report** | Shared with Controller; confidential |

---

## 9. Liability & Indemnification

| Provision | Detail |
|-----------|--------|
| **Processor Liability** | Per ToS liability cap (fees paid in 12 months) |
| **Indemnification** | Processor indemnifies Controller for Processor GDPR violations |
| **Controller Indemnification** | Controller indemnifies Processor for Controller instruction violations |
| **Joint Liability** | Per GDPR Art. 82 (joint and several to data subject) |

---

## 10. Term & Termination

| Event | Effect |
|-------|--------|
| **ToS Termination** | DPA terminates automatically |
| **Material Breach** | Non-breaching party may terminate with 30 days cure period |
| **Regulatory Action** | Immediate termination if required by authority |
| **Effect of Termination** | Section 7 (Deletion) applies; surviving clauses: 6, 7, 8, 9, 11 |

---

## 11. General

| Provision | Detail |
|-----------|--------|
| **Governing Law** | Same as ToS (Ethiopia/Kenya/Nigeria/England & Wales) |
| **Disputes** | Same as ToS (negotiation → mediation → arbitration) |
| **Amendments** | Written, signed by both parties |
| **Notices** | Email to legal@ / dpo@ addresses |
| **Entire Agreement** | This DPA + ToS + Annexes = entire agreement on data processing |

---

## Annex A: Categories of Personal Data

| Category | Examples |
|----------|----------|
| **Identity** | Name, email, phone, government ID, business registration |
| **Contact** | Address, email, phone, social handles |
| **Financial** | Bank details, wallet balance, transaction history, tax ID |
| **Authentication** | Password hash, 2FA secret, session tokens, API keys |
| **Usage/Behavioral** | Page views, clicks, searches, orders, messages, session data |
| **Device/Network** | IP, device ID, OS, browser, push token, location (IP/GPS) |
| **Content** | Product listings, descriptions, images, posts, reviews, messages |
| **Verification** | KYC documents, verification status, trust badges |
| **Preferences** | Language, theme, currency, notification settings, consent flags |
| **Analytics** | Aggregated/anonymized usage metrics, funnel data |

---

## Annex B: Technical & Organizational Measures (Detailed)

### B.1 Organizational

| Measure | Status |
|---------|--------|
| Data Protection Officer | Not appointed / not recorded — see `compliance/LEGAL_COMPLIANCE_CHECKLIST.md`; privacy contact: nodbusinesses@gmail.com |
| Staff training, background checks | Not in place (no staff beyond the founder at the time of writing) |
| Confidentiality agreements | To be signed by any person given data access |
| Incident response | Runbooks written (`operations/RUNBOOKS.md`); not yet tested |
| Sub-processor management | Sub-processor list maintained in the in-app Service Agreement; DPAs to be recorded |

### B.2 Technical

| Control | Implemented today (evidence) | Planned |
|---------|------------------------------|---------|
| **Encryption in transit** | HTTPS on all public endpoints (Render, Vercel); HSTS (Helmet); TLS with certificate verification to the database | — |
| **Encryption at rest** | Hosting providers' disk encryption (Supabase database and storage); AES-256-GCM field encryption **only** for external-API credentials and MFA secrets (`services/credentialEncryption.ts`, `lib/mfa.ts`) | Field encryption for other sensitive fields |
| **Access control** | Role-based (user/admin), ownership checks on every change, optional TOTP MFA (required for admins in production) | Periodic access reviews |
| **Logging / audit** | `audit_logs` table for admin and money-related actions; structured application logs; Sentry error tracking | Append-only storage and a defined retention |
| **Backup / recovery** | Supabase managed backups; backup script (`npm run backup`) with optional R2 target; manual restore check (`scripts/verify-backup.js`) | Scheduled restore tests |
| **Vulnerability management** | Dependabot; `npm audit` and type/lint/test gates in CI; upload type and signature checks; SSRF protection | SAST/DAST, penetration test |
| **Availability** | Single hosted instance (Render), no redundancy or uptime guarantee | Paid plan, redundancy |
| **Network** | Provider-managed network isolation; rate limiting | Edge proxy / WAF |

---

## Signatures

**Controller**  
Name: _________________________  
Title: _________________________  
Date: _________________________  
Signature: _________________________  

**Processor (Nodbusiness)**  
Name: _________________________  
Title: _________________________  
Date: _________________________  
Signature: _________________________  

---

*Confidential. For Nodbusiness Technologies internal use only.*