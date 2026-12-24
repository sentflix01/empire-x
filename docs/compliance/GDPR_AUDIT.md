# Nodbusiness — GDPR Gap Assessment

> **Status register:** the single source for compliance status is [LEGAL_COMPLIANCE_CHECKLIST.md](LEGAL_COMPLIANCE_CHECKLIST.md). If this page disagrees with it, the register wins.

> **Classification:** Confidential — Internal Use Only
> **Version:** 1.0
> **Status:** Aligned, with known gaps — not a legal opinion. The November 2026 audit found gaps (public identity documents, files kept after account deletion, guest order links in logs: findings F-013, F-014, F-015). Fixes are in the code on branch `claude/charming-lamport-n3ppii` but not yet deployed; legal review pending.
> **Last Updated:** 2026-12-21 (request procedure, NB-132) — 2026-12-09 (several sections and the dashboard corrected to evidenced facts only; sections renumbered to remove duplicate numbers); other content from August 2026 — 2026-12-09: vendor table rebuilt from the code (NB-031)
>
> **This is a gap assessment, not an audit result.** No external or internal audit has been carried out. Earlier versions reported measured DSR response times, completed DPIAs, signed DPAs with ten vendors (five of them unused) and an appointed EU representative, none of which is evidenced in the repository. Statuses below show only what can be verified; "Not evidenced" means the owner must supply proof or do the work.

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| DPA | Data Processing Agreement |
| DPIA | Data Protection Impact Assessment |
| DPO | Data Protection Officer |
| DSR | Data Subject Request |
| EEA | European Economic Area |
| GDPR | General Data Protection Regulation |
| LIA | Legitimate Interests Assessment |
| PII | Personally Identifiable Information |
| ROP | Records of Processing Activities |
| SCC | Standard Contractual Clauses |
| SLA | Service Level Agreement |
| ToS | Terms of Service |

---

## 1. GDPR Applicability

| Criterion | Status | Detail |
|-----------|--------|--------|
| **Establishment in EU** | No | HQ in Ethiopia |
| **Targeting EU Residents** | Yes | Diaspora customers, EU businesses |
| **Monitoring Behavior** | Yes | Analytics, tracking (with consent) |
| **Article 27 Representative** | Required | ⬜ Not evidenced: no representative is recorded |

**Conclusion:** GDPR applies (Article 3.2). Full compliance required.

---

## 2. Lawful Basis Register

| Processing Activity | Personal Data | Lawful Basis (Art. 6) | Legitimate Interest (if Art. 6.1.f) |
|---------------------|---------------|----------------------|-------------------------------------|
| **Account Registration** | Name, email, phone, password hash | 6.1.b (Contract) | — |
| **Identity Verification** (optional badge) | Gov ID photo, selfie photo (no liveness, no face matching) | 6.1.a (Consent) — to be confirmed by counsel; there is no AML obligation since the platform holds no funds | — |
| **Showroom Creation** | Business info, content, images | 6.1.b (Contract) | — |
| **Order Processing** | Buyer/seller info, address, payment | 6.1.b (Contract) | — |
| **Payment Processing** | Financial data, transaction history | 6.1.b + 6.1.c | — |
| **Wallet Operations** | Balance, transactions, KYC | 6.1.b + 6.1.c | — |
| **Messaging/Chat** | Messages, contacts | 6.1.b (Contract) | — |
| **Analytics (Product)** | Usage, events, device info | 6.1.f (Legitimate Interest) | LIA documented |
| **Marketing Communications** | Email, push, in-app | 6.1.a (Consent) | Opt-in required |
| **Fraud Prevention** | Device, IP, velocity, behavior | 6.1.f (Legitimate Interest) | LIA documented |
| **Security Monitoring** | Logs, IP, device, actions | 6.1.f (Legitimate Interest) | LIA documented |
| **Legal Compliance** | All categories | 6.1.c (Legal Obligation) | — |

---

## 3. Special Category Data (Art. 9)

| Data Type | Collected? | Basis (Art. 9.2) | Safeguards |
|-----------|------------|------------------|------------|
| **Biometric** | No — the verification selfie is reviewed by an admin by eye; no biometric template, liveness or face matching is processed | — | Private bucket, signed links, owner and admins only |
| **Health** | No | — | — |
| **Racial/Ethnic** | No | — | — |
| **Political/Religious** | No | — | — |
| **Genetic** | No | — | — |
| **Sexual Orientation** | No | — | — |
| **Trade Union** | No | — | — |
| **Criminal Convictions** | No (no AML or sanctions screening is performed) | — | — |

---

## 4. Data Subject Rights Implementation

| Right (Art.) | Implementation (verified in code) | API/Interface | SLA |
|--------------|----------------|---------------|-----|
| **Access (15)** | Self-service JSON export | `GET /api/auth/me/export` (`backend/routes/auth.ts`) | Immediate (self-service) |
| **Rectification (16)** | Profile edit in the app | `PUT /api/profiles/me/upsert` and settings pages | Immediate (self-service) |
| **Erasure (17)** | Account deletion: personal data anonymised immediately (`backend/lib/accountData.ts`); order rows kept without buyer identifiers | `DELETE /api/auth/me` (`backend/routes/auth.ts`) | Immediate request; see account-deletion decisions |
| **Restriction (18)** | ⬜ No dedicated mechanism | Manual, by email | 30 days (statutory) |
| **Portability (20)** | Same JSON export as Access | `GET /api/auth/me/export` | Immediate (self-service) |
| **Objection (21)** | ⬜ No marketing opt-out setting found in the code | Manual, by email | 30 days (statutory) |
| **Automated Decision (22)** | ⬜ Not assessed | — | — |

**DSR Portal:** none; requests other than export and deletion are handled manually.

---

## 5. Records of Processing Activities (ROPA - Art. 30)

| Processing Activity | Controller/Processor | Categories | Recipients | Transfers | Retention | Security |
|---------------------|---------------------|------------|------------|-----------|-----------|----------|
| **User Accounts** | Controller | Identity, contact, auth | Sub-processors (Auth) | SCCs (US) | Account + 90d | Encryption, MFA |
| **Subscription payments** | Controller | Financial, transaction | Stripe, Chapa | Unconfirmed | 7 years | Provider tokenization |
| **Wallet (retired 2026-10-16; legacy balances only)** | Controller | Financial | — | — | To be set with counsel | Row locks, audit log (no field-level encryption) |
| **Marketplace** | Controller | Business, products, reviews | Developers, buyers | SCCs | Account + 1yr | Encryption, access control |
| **Messaging** | Controller | Messages, contacts | Sub-processors (Socket) | SCCs | Account + 1yr | Encryption |
| **Analytics** | Controller | Usage, device, behavior | Analytics processors | SCCs | 2 years | Pseudonymization |
| **Marketing** | Controller | Contact, preferences | Email/push providers | SCCs | Until withdrawal | Consent logs |
| **Fraud/Security** | Controller | Device, IP, behavior | Security processors | SCCs | 2 years | Encryption, access control |

---

## 6. Data Protection Impact Assessments (DPIA - Art. 35)

No DPIA document exists in the repository (`docs/compliance/DPIA_TEMPLATE.md`,
cited by earlier versions, does not exist).

| Processing | High Risk? | DPIA Status |
|------------|------------|-------------|
| **Identity verification documents** | Yes | ⬜ Not evidenced |
| **AI features (assistant, descriptions, discovery)** | To assess | ⬜ Not evidenced |
| **Fraud and abuse controls** | To assess | ⬜ Not evidenced |
| **Cross-border transfers** | Yes | ⬜ Not evidenced |

---

## 7. International Transfers (Chapter V)

Actual vendors: the one list is [../legal/PRIVACY_POLICY.md §4.1](../legal/PRIVACY_POLICY.md#41-service-providers-the-one-sub-processor-list)
(rebuilt from the code on 2026-12-09, audit NB-031). Transfer mechanisms are unconfirmed until
the owner records each vendor's DPA/SCCs.

| Vendor | Use | Mechanism |
|------------|-----------|-----------|
| **Supabase** (EU, AWS eu-west-1 per the documented host) | Database, file storage | ⬜ Not evidenced |
| **Render** | API hosting | ⬜ Not evidenced |
| **Vercel** | Website hosting | ⬜ Not evidenced |
| **Upstash** | Redis cache, rate limits, queues | ⬜ Not evidenced |
| **Cloudflare** | R2 storage and backups; Workers AI text classifier (not a proxy in front of the API) | ⬜ Not evidenced |
| **Stripe** | USD subscription payments | ⬜ Not evidenced |
| **Chapa** (Ethiopia) | ETB subscription payments | ⬜ Not evidenced |
| **Resend or Google Gmail SMTP** | Email | ⬜ Not evidenced |
| **Google** (Sign-in; Gemini if selected) | Sign-in, AI | ⬜ Not evidenced |
| **OpenAI or Anthropic** (if selected; `AI_PROVIDER` defaults to `openai`) | AI | ⬜ Not evidenced |
| **Telegram** | Opt-in notifications | ⬜ Not evidenced |
| **Sentry** | Error monitoring | ⬜ Not evidenced |

**Transfer Impact Assessments (TIA):** not started.

---

## 8. Data Subject Rights - Operational

### 8.1 DSR Workflow

People with an account export or delete their data themselves. Everything else follows
[../operations/DATA_REQUESTS.md](../operations/DATA_REQUESTS.md): log it, confirm the person with a code, act, answer
within 30 days. There is no portal, no automated register and no privacy team (the diagram that showed them was
removed on 2026-12-21, audit NB-132).

### 8.2 SLA Compliance

Not measured yet. The log is a private spreadsheet the owner keeps (columns in the procedure); until it exists, no response times or breach counts
can be reported. (Earlier versions showed Q2 2026 averages with no data source.)

---

## 9. Security Measures (Art. 32)

| Measure | Implementation | Verification |
|---------|----------------|--------------|
| **Encryption at Rest** | Provider-managed (Supabase database and Storage) | Not independently verified |
| **Encryption in Transit** | HTTPS on Vercel and Render; database TLS with certificate verification | Not tested (no SSL Labs report on file) |
| **Field-Level Encryption** | AES-256-GCM for external API credentials and TOTP secrets only; other PII is not field-encrypted | Code review |
| **Pseudonymization** | None in use (no analytics pipeline) | — |
| **Access Control** | Admin role, optional TOTP MFA (`ADMIN_MFA_REQUIRED` for admins) | No periodic access review yet |
| **Vulnerability Mgmt** | Dependency audit in CI (fails on high/critical); no SAST/DAST tool, no external pen test | CI |
| **Incident Response** | Runbooks in `docs/operations/`; alerts by UptimeRobot email and Telegram on deploy failure; no PagerDuty | No drill held yet |
| **Backup/Recovery** | Daily `pg_dump` to a private R2 bucket **only when** `BACKUP_R2_*` is configured (otherwise `not_durable`); `verify-backup.js` exists, no scheduled restore test | Not yet tested |
| **Staff Training** | None yet (no staff besides the founder) | Planned |

---

## 10. Breach Notification (Art. 33-34)

| Scenario | Authority (72h) | Data Subjects (Without Delay) |
|----------|-----------------|-------------------------------|
| **Confirmed PII Breach** | ✅ DPA/Authority | ✅ High risk |
| **Encrypted Data Only** | ✅ If keys compromised | ❌ Low risk |
| **Internal Access Only** | ❌ No external exposure | ❌ No risk |
| **Test Data** | ❌ Not real PII | ❌ N/A |

**Process:** Detect → Triage (15m) → Contain → Assess Risk → Notify (72h) → Document → Postmortem

---

## 11. Vendor Management (Art. 28)

No signed DPA, SCC or audit-rights record exists in the repository for any vendor.
See §7 for the vendor list. Owner action: record each vendor's DPA with its date.

---

## 12. Compliance Dashboard

| Metric | Target | Current | Status |
|--------|--------|---------|--------|
| **DSR Response Time** | <30 days | Procedure written 2026-12-21; not measured | 🟡 |
| **DPIA Coverage** | 100% high-risk | 0 recorded | 🔴 |
| **ROPA Current** | Quarterly review | Draft in §5 | 🟡 |
| **DPA Coverage** | 100% processors | 0 recorded | ⬜ |
| **SCC Coverage** | 100% transfers | 0 recorded | ⬜ |
| **Staff Training** | 100% annual | Not recorded | ⬜ |
| **Breach Response** | <72h | Process in §9; no drill recorded | 🟡 |
| **DPO** | Appointed if required | Not recorded | ⬜ |
| **Art. 27 EU Representative** | Appointed | Not recorded | 🔴 |

---

## 13. Action Items (Open)

| Item | Owner | Target | Status |
|------|-------|--------|--------|
| **Annual Staff Training Completion** | HR | 2026-09 | ⬜ Not recorded |
| **DPIA for New AI Features** | ML Lead | Per feature | 🟡 Ongoing |
| **Appoint an Art. 27 EU Representative** | Legal | Before EU launch | ⬜ Not started |
| **Annual Vendor DPA Review** | Security | 2026-09 | 🟡 |
| **Annual Pen Test** | Security | 2026-10 | 🟡 |

---

*Confidential. For Nodbusiness Technologies internal use only.*