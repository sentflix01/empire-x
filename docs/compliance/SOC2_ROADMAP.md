# Nodbusiness — SOC 2 Type II Readiness Roadmap

> **Classification:** Confidential — Internal Use Only
> **Version:** 1.0
> **Target:** Type II Audit by Month 18 (Series A)
> **Last Updated:** 2026-12-05

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| AICPA | American Institute of CPAs |
| CC | Common Criteria (Trust Services Criteria) |
| CUEC | Complementary User Entity Controls |
| DR | Disaster Recovery |
| IAM | Identity and Access Management |
| MFA | Multi-Factor Authentication |
| PII | Personally Identifiable Information |
| RACI | Responsible, Accountable, Consulted, Informed |
| SOC | System and Organization Controls |
| SOP | Standard Operating Procedure |
| TSC | Trust Services Criteria |

---

## 1. SOC 2 Overview

| Aspect | Detail |
|--------|--------|
| **Standard** | AICPA SOC 2 (Trust Services Criteria) |
| **Type** | Type II (operating effectiveness over period) |
| **Scope** | Nodbusiness Platform (API, Frontend, Marketplace and direct orders, plan billing, DevOps). The wallet is out of scope: top-up, debit and refund are retired (410) since 2026-10-16 |
| **Trust Criteria** | Security (CC6.1-CC6.8), Availability (A1.1-A1.3), Confidentiality (C1.1-C1.2), Processing Integrity (PI1.1-PI1.3) |
| **Audit Period** | 6 months minimum (target: 9 months) |
| **Auditor** | Big 4 or Top 10 (target: PwC, Deloitte, EY, KPMG) |
| **Target Completion** | Month 18 (Series A milestone) |

---

## 2. Trust Services Criteria Mapping

> **Statuses reset to evidence on 2026-12-05.** ✅ is used only where the
> evidence named in the row exists in this repository. Earlier versions marked
> a status page, Grafana, PagerDuty, SSO, field-level encryption, VPC/WAF,
> SAST/DAST, a pen test, staging/canary deploys, Trivy and Loki as done; none
> of them exists. Overall status lives in
> [LEGAL_COMPLIANCE_CHECKLIST.md](LEGAL_COMPLIANCE_CHECKLIST.md).

| Criterion | Description | Current Status (evidence) | Target Date | Owner |
|-----------|-------------|----------------|-------------|-------|
| **CC1.1** | Control Environment - Integrity & Ethics | 🟡 Community and content policies exist (`docs/trust-safety/`); no staff code of conduct | Month 3 | Legal |
| **CC1.2** | Board Independence & Oversight | ⬜ Not evidenced | Month 6 | Founder |
| **CC2.1** | Communication - Internal | ⬜ Not evidenced | Month 3 | Ops |
| **CC2.2** | Communication - External | 🟡 Public docs and support email; **no status page** | Month 3 | Ops |
| **CC3.1** | Risk Assessment - Process | 🟡 Threat model (`docs/architecture/THREAT_MODEL.md`); no annual risk assessment | Month 3 | Security |
| **CC3.2** | Risk Assessment - Fraud | 🟡 Fraud prevention policy (`docs/trust-safety/FRAUD_PREVENTION.md`); no fraud model in code | Month 6 | T&S |
| **CC4.1** | Monitoring - Ongoing | 🟡 Sentry, UptimeRobot, application logs (`docs/operations/MONITORING.md`); **no Grafana or PagerDuty** | Month 3 | SRE |
| **CC4.2** | Monitoring - Reporting | ⬜ Not evidenced | Month 3 | Security |
| **CC5.1** | Control Activities - Selection | ⬜ No control matrix | Month 3 | Security |
| **CC5.2** | Control Activities - IT General | 🟡 Engineering standards (`docs/ENGINEERING_STANDARDS.md`) | Month 3 | SRE |
| **CC6.1** | Logical Access - Provisioning | 🟡 Roles (user/admin) and admin MFA in code; no provisioning procedure | Month 2 | Engineering |
| **CC6.2** | Logical Access - Authentication | ✅ JWT with HttpOnly refresh cookie, TOTP MFA (`backend/routes/mfa.ts`); **no SSO** | Done | Engineering |
| **CC6.3** | Logical Access - Authorization | ✅ Role checks and ownership checks (`backend/middleware/auth.ts`, route checks) | Done | Engineering |
| **CC6.4** | Logical Access - Removal | ⬜ No offboarding procedure | Month 2 | Engineering |
| **CC6.5** | Logical Access - Privileged | ⬜ No PAM / just-in-time access | Month 4 | SRE |
| **CC6.6** | Logical Access - Network | 🟡 Provider-managed isolation (Render, Vercel, Supabase); **no VPC, security groups or WAF** | Month 6 | SRE |
| **CC6.7** | Logical Access - Data | 🟡 Provider disk encryption; field encryption only for API credentials and MFA secrets | Month 6 | Engineering |
| **CC6.8** | Logical Access - Monitoring | 🟡 `audit_logs` table (`backend/lib/auditLogger.ts`); no alerting on it | Month 3 | SRE |
| **CC7.1** | System Operations - Vulnerability | 🟡 Dependabot and `npm audit` in CI; **no SAST/DAST, no pen test** | Month 6 | Security |
| **CC7.2** | System Operations - Malware | ⬜ No upload malware scanning | Month 8 | Security |
| **CC7.3** | System Operations - Patch Mgmt | ✅ Dependabot (`.github/dependabot.yml`) | Done | Engineering |
| **CC7.4** | System Operations - Incident | 🟡 Runbooks (`docs/operations/RUNBOOKS.md`, `ON_CALL.md`); no paging, no drills | Month 3 | SRE |
| **CC7.5** | System Operations - Change | ✅ CI gates, feature flags, provider rollback (`.github/workflows/ci.yml`, `deploy.yml`) | Done | Engineering |
| **CC8.1** | Change Management - Authorization | 🟡 Pull requests; review not enforced for a single maintainer | Month 3 | Engineering |
| **CC8.2** | Change Management - Testing | 🟡 CI unit, DB and e2e tests; **no staging environment, no canary** | Month 6 | Engineering |
| **CC8.3** | Change Management - Deployment | ✅ CI-gated deploy with migrations and health checks (`deploy.yml`) | Done | Engineering |
| **CC9.1** | Risk Mitigation - Business | 🟡 Disaster recovery plan (`docs/infrastructure/DISASTER_RECOVERY.md`), not tested | Month 4 | Ops |
| **CC9.2** | Risk Mitigation - Vendor | ⬜ No vendor risk assessments | Month 6 | Security |

---

## 3. Control Implementation Status

Not counted. The earlier counts (84 defined / 70 implemented / 48 evidence
ready) could not be traced to any control list or evidence and were removed.
Build a control register first, then count from it.

---

## 4. Implementation Roadmap

### Phase 1: Foundation (Months 1-3)

| Milestone | Target | Owner |
|-----------|--------|-------|
| **Engage Auditor** | Month 1 | Founder |
| **Readiness Assessment** | Month 1 | Security Lead |
| **Control Matrix Documented** | Month 2 | Security Lead |
| **Policy Suite Finalized** | Month 2 | Legal + Security |
| **Evidence Collection Process** | Month 3 | Security Lead |
| **Automated Evidence Collection** | Month 3 | SRE |

### Phase 2: Implementation (Months 4-9)

| Milestone | Target | Owner |
|-----------|--------|-------|
| **Automated Offboarding** | Month 4 | Engineering |
| **Privileged Access Management** | Month 4 | SRE |
| **EDR Deployment** | Month 5 | Security |
| **Vendor Risk Program** | Month 6 | Security + Legal |
| **BCP/DRP Test** | Month 7 | SRE |
| **Penetration Test (Annual)** | Month 8 | Security |
| **Employee Security Training** | Month 3, 6, 9 | HR + Security |
| **Evidence Automation >80%** | Month 9 | SRE |

### Phase 3: Audit Period (Months 10-15)

| Milestone | Target | Owner |
|-----------|--------|-------|
| **Type I Audit (Point in Time)** | Month 10 | Auditor |
| **Remediation Period** | Months 10-11 | All |
| **Type II Period Begins** | Month 11 | — |
| **Continuous Monitoring** | Months 11-15 | All |
| **Type II Audit (Period End)** | Month 15 | Auditor |
| **Report Delivery** | Month 16 | Auditor |
| **Management Letter Response** | Month 16 | Security + Founder |

### Phase 4: Maintenance (Month 16+)

| Activity | Frequency | Owner |
|----------|-----------|-------|
| **Annual Type II Audit** | Annual | Auditor |
| **Quarterly Control Testing** | Quarterly | Security |
| **Semi-Annual Vendor Review** | Semi-annual | Security |
| **Annual Pen Test** | Annual | Security |
| **Annual Policy Review** | Annual | Legal + Security |
| **Continuous Evidence Collection** | Ongoing | SRE |

---

## 5. Evidence Requirements

| Evidence Type | Collection Method | Frequency | Storage |
|---------------|-------------------|-----------|---------|
| **Access Reviews** | Automated (IAM API) | Quarterly | Audit bucket |
| **Vulnerability Scans** | Automated (Dependabot, `npm audit` in CI) | Per change | GitHub |
| **Pen Test Reports** | Manual (auditor) | Annual | Secure drive |
| **Incident Reports** | Manual (post-incident template in `ON_CALL.md`) | Per incident | Repository |
| **Change Logs** | CI/CD (GitHub Actions) | Per deploy | GitHub |
| **Backup Verification** | Automated (scripts) | Weekly | R2 + logs |
| **Access Logs** | Render logs (no central log store yet) | Continuous | Render |
| **Audit Logs** | Application (immutable) | Continuous | DB + R2 |
| **Vendor Assessments** | Manual (Questionnaire) | Annual | Secure drive |
| **Training Records** | HRIS (BambooHR/Deel) | Per session | HRIS |
| **Policy Acknowledgments** | HRIS | Annual | HRIS |
| **Risk Assessments** | Manual (Workshop) | Annual | Notion |

---

## 6. Complementary User Entity Controls (CUECs)

| CUEC | Description | Customer Responsibility |
|------|-------------|-------------------------|
| **CUEC-1** | Customer manages their user access | Provision/deprovision users, enforce MFA |
| **CUEC-2** | Customer configures feature flags | Only enable features they need |
| **CUEC-3** | Customer data classification | Mark PII, configure retention |
| **CUEC-4** | Customer API key management | Rotate keys, monitor usage |
| **CUEC-5** | Customer incident reporting | Report security incidents promptly |

---

## 6. Gap Remediation Tracker

| Gap | Criterion | Status | Target Date | Owner | Blocker |
|-----|-----------|--------|-------------|-------|---------|
| Automated offboarding | CC6.4 | 🟡 In progress | Month 2 | Engineering | — |
| PAM for privileged access | CC6.5 | 🟡 Planned | Month 4 | SRE | Budget |
| EDR deployment | CC7.2 | 🟡 Planned | Month 5 | Security | Vendor eval |
| Vendor risk assessments | CC9.2 | 🟡 In progress | Month 6 | Security | Time |
| Automated evidence >90% | All | 🟡 Planned | Month 9 | SRE | Tooling |
| HR security training | HR | 🟡 Planned | Month 3,6,9 | HR | Content |

---

## 7. Budget Estimate

| Category | Year 1 | Year 2 |
|----------|--------|--------|
| **Auditor Fees (Type I + Type II)** | $35K | $45K |
| **Readiness Consultant** | $25K | $10K |
| **Tooling (Compliance Automation)** | $15K | $20K |
| **Pen Test** | $15K | $15K |
| **Training/Staff Time** | $20K | $15K |
| **Total** | **$110K** | **$105K** |

---

## 7. Success Criteria

| Metric | Target |
|--------|--------|
| **Type I Report** | Clean (no material exceptions) |
| **Type II Report** | Clean (no material exceptions) |
| **Control Effectiveness** | 100% controls operating effectively |
| **Exceptions** | 0 material, <3 minor |
| **Evidence Automation** | >90% |
| **Audit Timeline** | On schedule (Month 16 report) |

---

*Confidential. For Nodbusiness Technologies internal use only.*