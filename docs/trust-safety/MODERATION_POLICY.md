# Nodbusiness — Moderation Policy

> **⚠ Unresolved policy conflict (flagged 2026-12-05, owner decision):** four documents
> disagree on enforcement and appeals — `legal/CONTENT_POLICY.md` (7-day suspension; appeals by
> email, answered in 7 business days), `trust-safety/CONTENT_POLICY.md` (24 h–30 d suspensions;
> in-app appeal within 30 days; 48 h / 5-day SLAs), `trust-safety/CONTENT_MODERATION_OPS.md`
> (appeal queue, 24 h / 72 h SLAs, second appeal) and `trust-safety/MODERATION_POLICY.md`
> (different severity tiers; CSAM 15 min vs a 2 h SEV-1 queue elsewhere). **An appeal route now exists
> (`backend/routes/appeals.ts`, migrate101, 2026-12-09)**, and the automated detection these documents describe
> (ML classifiers, hash matching) is not built. Until the owner picks one ladder and one SLA
> set, the 15-minute CSAM response in `TRUST_SAFETY_FRAMEWORK.md` and manual review by admins
> are the only commitments that match the product.

> **Proposed resolution (2026-12-09, owner to confirm):** the user-facing rules, enforcement and
> appeal route are the [Community Guidelines](COMMUNITY_STANDARDS.md) §7–8, published in the app at
> `/community-guidelines` and matching the code: an automatic check of post and message text,
> human review of reports, and three actions (remove content, warn, suspend), each with a
> notification giving the reason. Appeals (accepted 2026-12-09, DECISIONS.md "App batch" decision 3):
> once per decision within 180 days, in the app (Account standing) or signed out at `/appeal` with an
> emailed code, reviewed by a different admin where one exists, 14-day reply target; no second-appeal tier. Where this page
> promises more (suspension lengths, 24–72 h SLAs, portals), treat it as the target design, not a
> commitment to users. See `project-brain/DECISIONS.md`, 2026-12-09.

> **Classification:** Confidential — Internal Use Only
> **Version:** 1.0
> **Last Updated:** 2026-12-09 — 2026-12-09: unregistered addresses removed (NB-119); proposed enforcement resolution added

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| AI | Artificial Intelligence |
| API | Application Programming Interface |
| CSAM | Child Sexual Abuse Material |
| DMCA | Digital Millennium Copyright Act |
| DSA | Digital Services Act (EU) |
| GDPR | General Data Protection Regulation |
| IP | Intellectual Property |
| ML | Machine Learning |
| PII | Personally Identifiable Information |
| SLA | Service Level Agreement |
| SOP | Standard Operating Procedure |
| T&S | Trust & Safety |
| UGC | User-Generated Content |

---

## 1. Policy Overview

### 1.1 Purpose
This policy defines how Nodbusiness moderates user-generated content (UGC) on the Platform to ensure a safe, trustworthy, and legally compliant environment for all users.

### 1.2 Scope
Applies to all UGC on the Platform:
- Showroom content (descriptions, images, products)
- Posts, comments, reviews, ratings
- Messages (chat, broadcasts)
- Marketplace listings (templates, widgets, integrations)
- Profile content (bio, avatar, links)

### 1.3 Principles
| Principle | Application |
|-----------|-------------|
| **Safety First** | Harm prevention over engagement |
| **Proportionality** | Action matches severity |
| **Transparency** | Clear rules, clear appeals |
| **Consistency** | Same rules for all users |
| **Human-in-the-Loop** | AI flags, humans decide on high-risk |

---

## 2. Prohibited Content

### 2.1 Zero Tolerance (Immediate Removal + Account Action)

| Category | Definition | Examples |
|----------|------------|----------|
| **Child Sexual Abuse Material (CSAM)** | Any sexual content involving minors | Images, videos, text depicting minors sexually |
| **Terrorism/Extremism** | Promoting violent extremist ideologies | Propaganda, recruitment, manifestos |
| **Violence/Physical Harm** | Credible threats, incitement, instructions | Death threats, bomb-making, self-harm encouragement |
| **Child Exploitation** | Sexualization of minors, grooming | Sexualized depictions, solicitation |

**Action:** Immediate removal → Permanent ban → Report to authorities (NCMEC, local law enforcement)

### 2.2 High Severity (Removal + Account Action)

| Category | Definition | Examples |
|----------|------------|----------|
| **Hate Speech** | Attacking protected groups | Race, ethnicity, religion, gender, sexuality, disability |
| **Harassment/Bullying** | Targeted abuse, intimidation | Doxxing, stalking, coordinated attacks |
| **Violence/Threats** | Credible threats of harm | "I'll kill you", "I'll find you", weapon photos |
| **Illegal Goods/Services** | Prohibited by law | Drugs, weapons, counterfeit, stolen goods, human trafficking |
| **Financial Fraud** | Scams, phishing, Ponzi | Fake investments, advance-fee fraud, money mule recruitment |
| **Non-Consensual Intimacy** | Revenge porn, deepfakes | Leaked nudes, AI-generated sexual content |

### 2.3 Medium Severity (Removal + Warning/Restriction)

| Category | Definition | Examples |
|----------|------------|----------|
| **Spam/Scam** | Unsolicited commercial, deceptive | Fake listings, bulk DMs, clickbait, phishing links |
| **Misinformation** | Harmful false claims | Medical misinformation, election interference, financial scams |
| **IP Infringement** | Copyright, trademark, patent | Pirated content, counterfeit logos, patent violation |
| **Adult Content (Non-Consensual/Explicit)** | Pornography, sexual services | Explicit images, sexual service ads |
| **Self-Harm** | Suicide, eating disorders, cutting | Encouragement, instructions, glorification |

### 2.4 Low Severity (Label/Reduce Distribution)

| Category | Definition | Action |
|----------|------------|--------|
| **Clickbait** | Sensationalist, misleading headlines | Reduce distribution |
| **Low Quality** | Incoherent, spammy, duplicate | Reduce distribution |
| **Controversial** | Polarizing but not illegal | Label "sensitive", reduce |
| **Political Content** | Election, partisan | Label, reduce during elections |

---

## 3. Content-Specific Policies

### 3.1 Marketplace Listings (Templates, Widgets, Integrations)

| Requirement | Violation Action |
|-------------|------------------|
| **Accurate Description** | Features match actual functionality | Removal + warning |
| **No Malicious Code** | No backdoors, data exfiltration | Permanent ban + report |
| **IP Compliance** | Original or licensed assets only | Removal + DMCA |
| **No Deceptive Pricing** | Clear pricing, no hidden fees | Removal + warning |
| **Compatibility Claims** | Tested on stated versions | Removal if false |

### 3.2 Showroom Content (Business Pages)

| Requirement | Violation Action |
|-------------|------------------|
| **Accurate Business Info** | Name, address, contact, hours | Warning → suspension |
| **Product Accuracy** | Images, descriptions, prices match | Removal + warning |
| **No Prohibited Products** | Weapons, drugs, counterfeit, regulated | Removal + account action |
| **Authentic Reviews** | No fake/review manipulation | Remove reviews + account action |

### 3.3 Posts & Social Feed

| Content Type | Policy |
|--------------|--------|
| **Text Posts** | Same as general prohibited content |
| **Images/Videos** | Visual policy; CSAM scanning planned (not implemented) |
| **Links** | No phishing, malware, illegal sites (automated checking planned) |
| **Mentions/Hashtags** | No coordinated harassment/brigading |

### 3.4 Messages (Chat)

| Type | Policy |
|------|--------|
| **Private DMs** | Encrypted; no proactive scanning; user reports only |
| **Group Chats** | Same as posts; admin moderation tools |
| **Broadcasts** | Business-to-customer; same as posts |
| **File Sharing** | Max `MAX_FILE_SIZE_MB` (default 10 MB); type and signature validation; no malware scan yet |

### 3.5 Reviews & Ratings

| Violation | Action |
|-----------|--------|
| **Fake Reviews** (bought, incentivized, bot) | Remove + account action |
| **Review Manipulation** (review gating, review swapping) | Remove + account action |
| **Defamatory/False** | Remove if proven false |
| **Off-Topic** | Remove (not a review) |

---

## 4. Moderation Workflow

### 4.1 Detection

| Source | Method | Coverage |
|--------|--------|----------|
| **AI/ML Classifiers** | Planned — not implemented | — |
| **Hash Matching** | Planned — not implemented (CSAM via PhotoDNA/PDQ, copyright) | — |
| **User Reports** | In-app reporting, prioritized queue | User-flagged |
| **Proactive Detection** | Planned — not implemented | — |
| **Trusted Flagger** | Verified orgs (NGOs, law enforcement) | Priority queue |

### 4.2 Decision Flow

```text
CONTENT DETECTED
       │
       ▼
AUTO-CLASSIFY (AI confidence >95%)
       │
       ├── HIGH CONFIDENCE VIOLATION → AUTO-REMOVE + LOG
       │
       ├── MEDIUM CONFIDENCE → HUMAN REVIEW QUEUE (SLA: 2h SEV-1, 24h SEV-2)
       │
       └── LOW CONFIDENCE → MONITOR / USER REPORT TRIGGER
```

### 4.3 Human Review Standards

| Criterion | Standard |
|-----------|----------|
| **Context Awareness** | Consider intent, satire, education, news |
| **Cultural Sensitivity** | Local norms (Amharic, Swahili, Hausa, Yoruba, Zulu) |
| **Proportionality** | Action matches severity |
| **Consistency** | Same violation = same action (precedent database) |
| **Documentation** | Every decision logged with reasoning |

### 4.4 Escalation Path

| Level | Trigger | Response Time | Authority |
|-------|---------|---------------|-----------|
| **L1: Analyst** | Standard queue | 2h (SEV-1), 24h (SEV-2) | T&S Analyst |
| **L2: Senior Analyst** | Appeals, complex, high-profile | 4h | Senior T&S |
| **L3: Policy Manager** | Policy interpretation, new categories | 8h | T&S Lead |
| **L4: Leadership** | Legal risk, media, government requests | Immediate | T&S Lead + Legal + CEO |

---

## 5. Appeals Process

### 5.1 Appeal Eligibility
- **Eligible:** Content removal, account suspension, feature restriction
- **Not Eligible:** Automated spam filter, obvious CSAM/terrorism

### 5.2 Appeal Process

```text
USER SUBMITS APPEAL (Portal/Email)
       │
       ▼
ACKNOWLEDGE (24h) + CASE ID
       │
       ▼
REVIEW BY DIFFERENT ANALYST (48h SLA)
       │
       ├── UPHELD → NOTIFY USER + REASONING
       │
       └── OVERTURNED → RESTORE CONTENT + NOTIFY
```

### 5.3 Appeal Outcomes

| Outcome | User Notification | Internal Action |
|---------|-------------------|-----------------|
| **Upheld** | "Appeal denied. Reason: [specific policy]" | Log, update precedent |
| **Overturned** | "Content restored. Apology for error." | Restore, log, retrain model |
| **Partial** | "Part restored. [Details]" | Partial restore, log |

---

## 6. Enforcement Actions

| Action | Trigger | Duration | Appeal |
|--------|---------|----------|--------|
| **Content Removal** | Policy violation | Permanent | Yes |
| **Warning** | First minor offense | N/A (recorded) | N/A |
| **Feature Restriction** | Repeat abuse (e.g., posting, messaging) | 24h-30 days | Yes |
| **Temporary Suspension** | Severe/repeat | 24h-30 days | Yes |
| **Permanent Ban** | Severe/repeat/CSAM/terrorism | Permanent | Yes (30 days) |
| **Shadow Ban** | Spam/bot behavior | Until behavior stops | No (automated) |
| **Account Verification Required** | Suspicious activity | Until verified | Yes |

---

## 7. Special Categories

### 7.1 CSAM (Child Sexual Abuse Material)

| Step | Action | Timeline |
|------|--------|----------|
| **Detect** | User report or admin discovery (hash matching planned, not implemented) | On report |
| **Remove** | Hide from all users immediately; **do not delete** the evidence while the legal hold applies | <1 hour of discovery |
| **Report** | NCMEC (US), Interpol, local LE | <24 hours |
| **Account** | Permanent ban, device/IP block | Immediate |
| **Preserve** | Hash, metadata, logs (legal hold) | 90 days minimum |

### 7.2 Terrorism/Extremism

| Step | Action | Timeline |
|------|--------|----------|
| **Detect** | Hash matching, keyword, network analysis | Immediate |
| **Remove** | Permanent deletion | <1 hour |
| **Report** | Relevant authorities (UN, local LE) | <24 hours |
| **Account** | Permanent ban | Immediate |
| **Network Analysis** | Identify connected accounts | 24 hours |

---

## 8. Transparency & Reporting

### 8.1 Transparency Report (Quarterly)

| Metric | Reported |
|--------|----------|
| **Total Content Removals** | By category, country, automation % |
| **Account Actions** | Warnings, suspensions, bans, appeals |
| **Government Requests** | Count, type, compliance rate |
| **IP Removals** | DMCA, trademark, counter-notices |
| **Fraud Prevented** | Volume, value, false positive rate |
| **Response Times** | Median by severity |

### 8.2 Public Resources

| Resource | URL |
|----------|-----|
| **Community Guidelines** | In the app at `/community-guidelines` |
| **Report Abuse** | The Report button in the app, or nodbusinesses@gmail.com |
| **Transparency Report** | Not published yet (no address: nodbusiness.app is not registered) |
| **Safety Center** | Not built yet (no address: nodbusiness.app is not registered) |
| **Appeals** | In the app (Privacy & Security → Account standing) or, if suspended, at `/appeal` with an emailed code; within 180 days of the decision (DECISIONS 2026-12-09, decision 3) |

---

## 9. Moderator Wellbeing

| Support | Detail |
|---------|--------|
| **Rotation** | Max 4 hours queue time/day |
| **Counseling** | Free, confidential, on-demand |
| **Debrief** | Mandatory post-SEV-1 |
| **Peer Support** | Monthly moderator circles |
| **Trauma Training** | Quarterly (mandatory) |
| **Career Path** | Analyst → Senior → Lead → Manager |

---

## 10. Training & Quality

| Program | Frequency | Audience |
|---------|-----------|----------|
| **New Moderator Training** | 40 hours (onboarding) | New hires |
| **Policy Updates** | Monthly (2 hours) | All moderators |
| **Cultural Sensitivity** | Quarterly (4 hours) | All moderators |
| **Bias Awareness** | Semi-annual | All moderators |
| **Wellness/Resilience** | Monthly | All moderators |
| **Quality Calibration** | Weekly (sample review) | All moderators |

---

## 11. Quality Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| **Removal Accuracy** | >95% | Precision/Recall on sample |
| **False Positive Rate** | <1% | Appeal overturn rate |
| **Median Response (SEV-1)** | <15 min | PagerDuty |
| **Median Response (SEV-2)** | <1 hour | Case system |
| **Appeal Overturn Rate** | <5% | Appeals / total |
| **Moderator Satisfaction** | >4.5/5 | Quarterly survey |

---

*Confidential. For Nodbusiness Technologies internal use only.*