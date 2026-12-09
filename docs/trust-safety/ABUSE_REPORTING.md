# Nodbusiness — Abuse Reporting & Response

> **Classification:** Confidential — Internal Use Only
> **Version:** 1.0
> **Last Updated:** 2026-12-09 — 2026-12-09: templates use the in-app and `/appeal` route, 180 days (NB-012)

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| ATO | Account Takeover |
| CSAM | Child Sexual Abuse Material |
| DPA | Data Protection Authority |
| GDPR | General Data Protection Regulation |
| IP | Intellectual Property |
| LE | Law Enforcement |
| PII | Personally Identifiable Information |
| SLA | Service Level Agreement |
| SOP | Standard Operating Procedure |
| T&S | Trust & Safety |

---

## 0. What Exists Today (read first)

> Added 2026-12-05. Much of this document is the **target** design. The
> implemented reporting flow is:
>
> 1. A signed-in user reports a user, post, product, comment, message or
>    business review: `POST /api/moderation/report` (`backend/routes/moderation.ts`),
>    from the report actions in the app (for example `lib/socialApi.ts`, `views/ChatRoom.tsx`).
> 2. The report is stored in the `reports` table (one per reporter and target).
>    Text posts and chat messages also pass the Clef text classifier
>    (`backend/lib/clef.ts`): clear breaches are blocked, uncertain ones are
>    published and queued as an **automated** report (`reason = 'auto_flagged'`,
>    `is_automated = TRUE`, no reporter, one open flag per target).
> 3. An admin works the queue in Admin → Reports (`GET /api/moderation/reports`).
>    Open reports are sorted by severity of the reason (violence, nudity,
>    hate, harassment, scam, fake business, inappropriate, automated flag,
>    spam, other), then oldest first. Each shows the target's owner, a short
>    preview and a link.
> 4. The admin picks an action with a reason (`POST /api/moderation/reports/:id/action`):
>    `remove_content` (posts, listings, comments, business reviews), `warn`,
>    `ban` (the owner is signed out at once) or `dismiss`. The action closes the
>    report and every other open report on the same target, records who
>    resolved it (`resolved_by`, `resolution_action`, `resolution_note`), writes
>    an `audit_logs` row (`moderation.<action>`, with the report id and reason)
>    and sends an in-app notification to the owner (the statement of reasons)
>    and to each person who reported it. `PUT /api/moderation/reports/:id`
>    changes only the status, with a note, and is audit-logged too.
> 5. Removed content is **hidden, not deleted**: `removed_at`, `removed_by` and
>    `removal_reason` on `posts`, `products` and `comments` (a removed listing is
>    also archived and its seller cannot list it again; a removed review is
>    `hidden`). Public reads leave it out. The admin Content tab's remove
>    buttons (`DELETE /api/admin/posts/:id`, `/products/:id`) do the same and
>    require a reason. Admin bans, unbans, role changes, verification grants
>    and revocations and account deletions are audit-logged.
> 6. Admin "delete user" anonymizes the account exactly like "Delete my account"
>    (`lib/accountData.ts`): orders and payments stay for the other party, and
>    it is refused while the user has open orders or a wallet balance.
>
> **Open:** how long removed content is kept and when it is purged (the
> retention table in §3.3 is the target), and whether an account deletion may
> erase content that moderators removed, have no owner decision yet. Today a
> deleted account's posts and comments are deleted with it.
>
> **Not implemented:** automatic action beyond blocking clear text breaches, image classification, PhotoDNA/PDQ
> or any CSAM hash matching, CAPTCHA, breached-password (HIBP) checks, a SIEM,
> a Safety Center site, a phone line, an NCMEC API integration and end-to-end
> message encryption. NCMEC and law-enforcement reports are made **manually**.
> Nodbusiness does not hold order funds, so it cannot freeze, refund or
> release order payments; it can warn, suspend or ban accounts.
>
> **Contact:** every channel below goes to the one monitored inbox,
> **nodbusinesses@gmail.com** (`frontend-next/lib/legalIdentity.ts`), until
> a company domain exists. Addresses on `nodbusiness.app` do not work: the
> project does not own that domain.

## 1. Reporting Channels

### 1.1 User-Facing Channels

| Channel | Access | Use Case | SLA (Ack) |
|---------|--------|----------|-----------|
| **In-App Report** | Users, posts, products, comments, messages, business reviews | Content, user, message abuse | Stored immediately; reviewed by an admin |
| **Email** | nodbusinesses@gmail.com (subject "Abuse report") | Complex reports, legal, law enforcement | Target: 1 business day |
| **Emergency** | Local emergency services (Ethiopia: police 991) | Imminent harm | Immediate — then email us |

### 1.2 Internal Channels

| Channel | Purpose | Access |
|---------|---------|--------|
| **Slack #triage** | Real-time escalation | T&S Team + On-call |
| **Slack #incidents-sev1** | SEV-1 coordination | All hands |
| **Case Management** | Jira/Linear | T&S Team |
| **Admin Dashboard** | Admin users only | Admins, T&S Lead |

### 1.3 External Channels

| Source | Contact | Integration |
|---------|---------|-------------|
| **Law Enforcement** | nodbusinesses@gmail.com | Manual |
| **NCMEC** | CyberTipline web form (report.cybertip.org) | Manual (no API integration) |
| **Industry Partners** | nodbusinesses@gmail.com | Email |
| **Government/Regulators** | nodbusinesses@gmail.com | Manual |

---

## 2. Report Categories & Routing

| Category | Auto-Route | Human Review | SLA (First Response) |
|----------|------------|--------------|----------------------|
| **CSAM** | → NCMEC + L1 Analyst | Immediate | 15 min |
| **Terrorism/Extremism** | → L1 + Legal | 1 hour | 1 hour |
| **Violence/Threats** | → L1 Analyst | 4 hours | 4 hours |
| **Hate Speech** | → L1 Analyst | 4 hours | 4 hours |
| **Harassment/Bullying** | → L1 Analyst | 4 hours | 4 hours |
| **Fraud/Scam** | → L1 + Fraud Team | 4 hours | 4 hours |
| **Spam** | Auto-filter + L1 | 24 hours | 24 hours |
| **IP Infringement (DMCA)** | → Legal + L1 | 24 hours | 24 hours |
| **Account Takeover** | → Security + T&S | 1 hour | 1 hour |
| **Data Breach/Privacy** | → DPO + Legal + Security | 1 hour | 1 hour |
| **Self-Harm** | → Crisis Resources + L1 | 15 min | 15 min |

---

## 3. Report Handling Workflow

### 3.1 Triage (Automated + Human)

```text
REPORT RECEIVED
       │
       ▼
AUTO-ENRICH (User context, history, content hash, risk score)
       │
       ▼
AUTO-CLASSIFY (ML + Rules)  ← planned; today every report goes to the admin queue
       │
       ├── AUTO-ACTION (High confidence, clear policy)
       │
       ├── ROUTE TO QUEUE (Priority by severity)
       │
       └── ESCALATE (SEV-1: Legal, CEO, Authorities)
```

### 3.2 Investigation Standards

| Step | Requirement |
|------|-------------|
| **Evidence Preservation** | Screenshot, hash, metadata, timestamps |
| **Context Review** | Full conversation, user history, related reports |
| **Policy Mapping** | Exact policy section violated |
| **Precedent Check** | Similar past cases, consistency |
| **Proportionality** | Action matches severity |
| **Documentation** | Every decision logged with reasoning |

### 3.3 Evidence Standards

| Evidence Type | Collection | Retention |
|---------------|------------|-----------|
| **Screenshots** | Full page + element | 90 days |
| **Content Hash** | SHA-256 (PhotoDNA, PDQ, Perceptual) | 1 year |
| **Metadata** | User IDs, timestamps, IPs, device | 1 year |
| **User History** | Prior violations, warnings, appeals | Account lifetime |
| **Network Analysis** | Connected accounts, IPs, devices | 90 days |
| **Communication Logs** | Relevant messages (redacted) | 90 days |

---

## 4. Account Takeover (ATO) Response

### 4.1 Detection Signals

| Signal | Action |
|--------|--------|
| **New Device/Location** | Step-up auth (OTP/email) |
| **Credential Stuffing** | Rate limit, CAPTCHA, HIBP check |
| **Password Reset + Login** | Force re-auth, notify user |
| **Session Anomaly** | Revoke sessions, force re-auth |
| **Credential Leak (HIBP)** | Force reset, notify user |

### 4.2 ATO Response Playbook

| Step | Action | Timeline |
|------|--------|----------|
| **1. Detect** | Alert (SIEM, user report, anomaly) | T+0 |
| **2. Contain** | Revoke all sessions, force re-auth | T+5 min |
| **3. Verify** | Contact user (email/SMS/push), confirm identity | T+15 min |
| **4. Investigate** | Access logs, device fingerprints, IP geo | T+30 min |
| **5. Remediate** | Reset password, revoke API keys, rotate secrets | T+1 hour |
| **6. Notify** | User (email + in-app), affected parties | T+2 hours |
| **7. Monitor** | Enhanced monitoring 30 days | Ongoing |
| **8. Postmortem** | Root cause, prevention | 48 hours |

---

## 5. Fraud & Scam Response

### 5.1 Payment Fraud

| Step | Action | Owner |
|------|--------|-------|
| **Detect** | User report (ML scoring planned) | T&S + Fraud |
| **Freeze** | Suspend the account (Nodbusiness holds no order funds to freeze) | Fraud Team |
| **Investigate** | Velocity, geo, device, BIN, email domain | Fraud Analyst |
| **Decide** | Refund / Release / Escalate | Fraud Lead |
| **Refund** | Between buyer and seller; subscription refunds through Stripe/Chapa only (no wallet credit) | Finance |
| **Account Action** | Warn / Suspend / Ban | T&S |

### 5.2 Seller Fraud (Non-delivery, Fake Tracking)

| Step | Action | Timeline |
|------|--------|----------|
| **Detect** | Buyer report, tracking API mismatch, pattern | T+0 |
| **Suspend Payouts** | Hold current + future | T+15 min |
| **Investigate** | Carrier API, buyer/seller comms, evidence | T+2 hours |
| **Decide** | Refund buyer, suspend seller, or release | T+4 hours |
| **Account Action** | Warning → Suspension → Ban | Per severity |

---

## 6. IP Infringement (DMCA / Trademark)

### 6.1 DMCA Process

| Step | Action | Timeline |
|------|--------|----------|
| **Receive Notice** | Validate format (Art. 512) | T+0 |
| **Acknowledge** | Auto-reply with case ID | T+1 hour |
| **Remove Content** | Disable access | T+24 hours |
| **Notify User** | Inform of removal, provide counter-notice info | T+24 hours |
| **Counter-Notice** | Accept, forward to claimant | T+48 hours |
| **Restore** | If no lawsuit in 10-14 days | T+14 days |
| **Repeat Infringer** | 3 strikes → account termination | Automatic |

### 6.2 Trademark/Brand

| Step | Action | Timeline |
|------|--------|----------|
| **Receive** | Validate registration, scope | T+0 |
| **Verify** | Check listing vs. mark | T+4 hours |
| **Action** | Remove / restrict / warn | T+24 hours |
| **Appeal** | 180 days | Per appeal process (in-app / `/appeal`) |

---

## 7. Data Breach / Privacy Incident

### 7.1 Breach Response (GDPR Art. 33-34 / EDP Art. 26-27)

| Phase | Action | Timeline |
|-------|--------|----------|
| **Detect** | Alert (SIEM, user report, vendor) | T+0 |
| **Triage** | Confirm breach, classify data, assess risk | T+1 hour |
| **Contain** | Revoke access, rotate keys, isolate systems | T+2 hours |
| **Assess** | DPO + Legal: High risk? | T+4 hours |
| **Notify DPA** | If high risk | **72 hours** (GDPR/EDP) |
| **Notify Subjects** | If high risk to rights | Without undue delay |
| **Remediate** | Patch, rotate, monitor | T+24 hours |
| **Postmortem** | Root cause, prevention | 48 hours |

---

## 8. Self-Harm / Crisis Response

### 8.1 Detection & Response

| Signal | Action |
|--------|--------|
| **Explicit Threat** | Immediate crisis resources + wellness check |
| **Implicit Signals** | "I want to die", "ending it" → Resources + optional check |
| **Community Report** | Take seriously, prioritize |

### 8.2 Response Protocol

```text
1. IMMEDIATE: Post crisis resources in chat/thread
   - Ethiopia: Police 991, Ambulance 907 (Addis Ababa), Fire 939.
     Ethiopia has no national suicide-prevention line on record here; give
     findahelpline.com (country: Ethiopia) for crisis support.
     (988 is the US crisis line and does not work in Ethiopia.)
   - Kenya: 1199, 116 (Childline)
   - Nigeria: 0800-720-720 (Lagos), 112
   - International: findahelpline.com

   ⚠️ Verified 2026-12-05 against UK FCDO and Australian Smartraveller
   advice for Ethiopia only. T&S must re-check every number above
   before each publication and at least every 6 months.

2. WELLNESS CHECK: If imminent risk + location known
   - Contact local emergency services
   - Provide user info (minimal necessary)

3. FOLLOW-UP: 24h, 72h, 7d check-ins (if engaged)

4. DOCUMENT: All actions in case log
```

---

## 9. Law Enforcement & Government Requests

### 9.1 Request Handling

| Request Type | Process | Timeline |
|-------------|---------|----------|
| **Subpoena/Court Order** | Legal validates → comply | Per court deadline |
| **Search Warrant** | Legal validates → comply | Immediate |
| **Emergency Disclosure** (imminent harm) | Legal validates → comply | <24 hours |
| **Preservation Request** | Legal validates → preserve 90 days | 24 hours |
| **Voluntary Request** (no legal process) | Legal reviews → deny/partial | 30 days |

### 9.2 Data Provided

| Data Type | Standard |
|-----------|----------|
| **Subscriber Info** | Name, email, phone, IP, signup date |
| **Transaction Data** | Orders, subscription payments, legacy wallet records (with court order) |
| **Content** | Messages, posts (with warrant) |
| **Logs** | Access, IP, device (with court order) |
| **Message content** | Messages are not end-to-end encrypted; disclosed only with a warrant or court order |

### 9.3 Transparency

| Report | Frequency | Content |
|--------|-----------|---------|
| **Government Requests** | Semi-annual | Count, type, compliance rate, country |
| **Emergency Disclosures** | Quarterly | Count, nature, outcome |

---

## 10. User Communication Templates

### 10.1 Account Action Notification

```text
Subject: Action Taken on Your Nodbusiness Account

Hi [Name],

We've taken action on your account ([action: warning/suspension/ban]) due to a violation of our [specific policy: Community Guidelines Section X].

Details:
- Content: [description/link]
- Policy: [specific section]
- Action: [warning/24h suspension/permanent ban]
- Effective: [date/time]

You can appeal this decision once within 180 days: in the app under Privacy & Security → Account standing, or, if your account is suspended, at [site]/appeal with a code we email to you.

If you believe this was an error, please let us know.

— The Nodbusiness Trust & Safety Team
```

### 10.2 Content Removal Notification

```text
Subject: Content Removed from Nodbusiness

Hi [Name],

We've removed the following content from Nodbusiness:

Content: [description]
Reason: [specific policy violation]
Policy: [link to Community Guidelines section]

You can appeal this decision once within 180 days: in the app under Privacy & Security → Account standing, or, if your account is suspended, at [site]/appeal with a code we email to you.

— The Nodbusiness Trust & Safety Team
```

### 10.3 Appeal Confirmation

```text
Subject: Appeal Received - Case #[ID]

Hi [Name],

We've received your appeal for case #[ID]. A person will review it again; we aim to reply within 14 days.

Case Details:
- Original Action: [warning/suspension/ban/removal]
- Content: [description]
- Your Statement: [user's appeal text]

We'll notify you of the outcome via email and in-app notification.

— The Nodbusiness Trust & Safety Team
```

---

## 11. Metrics & Reporting

### 11.1 Operational Metrics (Daily)

| Metric | Target |
|--------|--------|
| **Reports Received** | Track volume, trend |
| **Auto-Action Rate** | >80% |
| **Queue Depth (SEV-1)** | <5 |
| **Queue Depth (SEV-2)** | <20 |
| **Median Response (SEV-1)** | <15 min |
| **Median Response (SEV-2)** | <1 hour |

### 11.2 Outcome Metrics (Weekly)

| Metric | Target |
|--------|--------|
| **Accuracy** | >95% (sample audit) |
| **False Positive Rate** | <1% |
| **Appeal Overturn Rate** | <5% |
| **User Satisfaction (Post-Action)** | >4/5 |

### 11.3 Strategic Metrics (Monthly)

| Metric | Target |
|--------|--------|
| **Fraud Loss Rate** | <0.1% GMV |
| **Chargeback Rate** | <0.5% |
| **ATO Rate** | <0.01% MAU |
| **Repeat Offender Rate** | <10% |
| **User Trust Score** | >80% (survey) |

---

## 12. Continuous Improvement

| Process | Frequency | Owner |
|---------|-----------|-------|
| **Policy Review** | Monthly | T&S Lead + Legal |
| **Precedent Review** | Weekly | Senior Analysts |
| **Model Retraining** | Monthly | ML Engineer |
| **Calibration Session** | Weekly | All Analysts |
| **Postmortem (SEV-1)** | Per incident | T&S Lead |
| **Process Audit** | Quarterly | T&S Lead + Legal |
| **User Feedback Review** | Monthly | T&S Lead + Product |

---

*Confidential. For Nodbusiness Technologies internal use only.*