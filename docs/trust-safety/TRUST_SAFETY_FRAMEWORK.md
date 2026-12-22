# Nodbusiness — Trust & Safety Framework

> Last updated: 2026-12-22 (photo check exists, off); 2026-12-21 (§3.2 stories, §4 points to the one policy); 2026-12-09: today's in-app appeal route stated (NB-012)

> **The platform-wide system for keeping Nodbusiness safe, fair, and trustworthy.**
> Trust is Nodbusiness's most valuable product. Without it, the marketplace fails, the community disappears, and the platform dies. This framework is not optional — it is foundational.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| T&S | Trust and Safety |
| KYC | Know Your Customer |
| AML | Anti-Money Laundering |
| PII | Personally Identifiable Information |
| IP | Intellectual Property / Internet Protocol (context-dependent) |
| CSAM | Child Sexual Abuse Material |
| DMCA | Digital Millennium Copyright Act (US) |
| NLP | Natural Language Processing |
| ML | Machine Learning |
| API | Application Programming Interface |
| SLA | Service Level Agreement |
| ToS | Terms of Service |
| GMV | Gross Merchandise Value |
| SaaS | Software as a Service |
| NCMEC | National Center for Missing and Exploited Children (US) |
| CyberTipline | NCMEC mandatory reporting system for CSAM |
| CSAT | Customer Satisfaction Score |
| QA | Quality Assurance |

---

## 1. Trust & Safety Philosophy

Nodbusiness's Trust & Safety model is built on four principles:

1. **Prevention first** — Stop harm before it happens through design, onboarding, and signals
2. **Fast detection** — Catch harm within minutes using automated systems
3. **Fair enforcement** — Apply rules consistently; give users a chance to appeal
4. **Continuous learning** — Every incident improves the system

We do NOT apply a zero-tolerance, instant-ban approach to everything. Different violations require different responses. The goal is a safe platform, not a sterile one.

---

## 2. Threat Categories

### 2.1 Content Threats
| Category | Severity | Response |
|---------|---------|---------|
| CSAM (Child Sexual Abuse Material) | Critical | Immediate removal, account ban, report to NCMEC CyberTipline |
| Terrorism / violent extremism | Critical | Immediate removal, account ban, report to authorities |
| Hate speech | High | Remove content, warn user, escalate to ban on repeat |
| Graphic violence | High | Remove content, warn user |
| Spam / mass unsolicited content | Medium | Remove, rate-limit, ban on repeat |
| Misinformation / fake news | Medium | Label (do not remove), context added |
| Nudity / adult content | Medium | Remove if against policy, age-gate if platform allows |
| Copyright infringement | Medium | DMCA takedown process |
| Misleading business claims | Medium | Request verification, remove on confirmed fraud |

### 2.2 Commerce / Marketplace Threats
| Category | Severity | Response |
|---------|---------|---------|
| Counterfeit goods | High | Remove listing, ban seller, report if requested |
| Prohibited items (weapons, drugs) | Critical | Remove, ban, report |
| Fake reviews | High | Remove, penalize review score, ban account |
| Shill bidding / review manipulation | High | Remove, suspend account |
| Non-delivery fraud | High | Escalate to buyer protection, suspend seller |
| Bait-and-switch pricing | Medium | Remove listing, warn seller |
| False advertising | Medium | Request correction or remove |

### 2.3 Account & Identity Threats
| Category | Severity | Response |
|---------|---------|---------|
| Account takeover / unauthorized access | Critical | Lock account, notify owner, force re-authentication |
| Impersonation (fake brand/person accounts) | High | Remove, ban |
| Fake identity (KYC fraud) | Critical | Ban, report to payment processor |
| Bot accounts / artificial engagement | Medium | Ban, reverse fake engagement |
| Multiple accounts (multi-accounting) | Medium | Merge or ban depending on intent |

### 2.4 Financial Threats
| Category | Severity | Response |
|---------|---------|---------|
| Payment fraud / stolen cards | Critical | Freeze transaction, refund buyer, ban seller |
| Money laundering via marketplace | Critical | Freeze funds, file SAR, ban account |
| Chargeback abuse (friendly fraud) | High | Dispute chargeback, suspend abusive buyer |
| Price manipulation / collusion | Medium | Remove, warn, escalate |

---

## 3. Detection Systems

### 3.1 Automated Detection (Layer 1)
Planned automated systems (not implemented — see the status note):

> **Status (2026-12-22):** an optional photo check for nudity and violence is built and switched off (CONTENT_MODERATION_OPS.md §0). The rest:
> **Status (2026-12-05): planned — not implemented.** No CSAM hash matching (PhotoDNA/PDQ), image/nudity classifier, malware scan, keyword blocklist, NLP classifier or URL-safety check exists in the code. Uploads are checked only for type (MIME × extension), file signature and size (`backend/middleware/upload.ts`). Today moderation relies on **user reports and admin review** (`backend/routes/moderation.ts`). CSAM reports to NCMEC/law enforcement are made manually. Gap recorded in `docs/architecture/THREAT_MODEL.md` (file upload scanning).


```text
Image scanning:
  → (Planned) uploaded images scanned by PhotoDNA (Microsoft) or equivalent for CSAM
  → Adult content classifier (ML model) for policy violations
  → Trademark/brand logo detection (reduce counterfeit risk)

Text scanning:
  → NLP classifier for hate speech, harassment, spam
  → Keyword blocklist (continuously updated)
  → Spam signal detection (message velocity, duplicate content)

Behavioral signals:
  → Velocity limits (posts per hour, messages per minute)
  → New account action limits (posting, selling, messaging)
  → Anomalous activity detection (unusual login, IP mismatch, device fingerprint)

Transaction signals:
  → See [FRAUD_PREVENTION.md](FRAUD_PREVENTION.md) for the monitoring rules
  → Chargebacks > 1% of GMV → automated account review trigger
```

### 3.2 User Reporting (Layer 2)
Posts, comments, stories, listings, chat messages, business reviews, websites and accounts have a report option
(`reports.target_type`; see `docs/trust-safety/ABUSE_REPORTING.md` for where each one is).

```text
Report reasons (frontend-next/lib/socialApi.ts REPORT_REASONS, checked by reports_reason_check):
  → Child sexual abuse or exploitation (child_safety)
  → This person may be under 18 (underage)
  → Suicide or self-harm
  → Spam
  → Scam or fraud
  → Fake business or pretending to be someone
  → Hate or harassment
  → Nudity or sexual content
  → Violence or dangerous acts
  → Something else
Copyright: by email (see the Terms); there is no in-app copyright reason yet.

Response to user reports (updated 2026-12-20, audit NB-026):
  → Child safety and under 18: the item is hidden from everyone at once, an evidence hold
    is placed and every admin is alerted (Telegram or email) at once. Review is best effort,
    as soon as an admin sees the alert. These reports sort first in the queue.
  → Everything else: reviewed at least once a day, most severe reason first.
There is one operator before launch, so no round-the-clock response time is promised.
Response targets for a staffed team are to be set before the production clone launches
(for counsel review).
```

### 3.3 Human Review (Layer 3)
Trained moderators review:
- All content flagged by automated systems (before action is taken on medium/low severity)
- All user appeals
- All reports above medium severity
- Random 1% QA (Quality Assurance) sample of content passing automated checks

---

## 4. Enforcement Actions

### Action Ladder (Progressive)

> **Outdated (2026-12-21, NB-120):** target ideas, not what the product does. The actions, reply targets and appeals that
> exist are in [MODERATION_POLICY.md](MODERATION_POLICY.md).

```text
Level 1 — Warning:
  Content removed. User receives in-app notification explaining the rule violated.
  No account restriction.
  Used for: First offense, low-severity violations

Level 2 — Temporary Restriction:
  Content removed. Feature access restricted for 7–30 days.
  (e.g., cannot post, cannot message, cannot list products)
  Used for: Repeat low violations, first high violations

Level 3 — Temporary Ban:
  Account suspended for 7–90 days.
  User can still access their data but cannot use the platform.
  Used for: Serious violations, repeated violations

Level 4 — Permanent Ban:
  Account terminated. Data held per legal retention policy.
  Account marked banned (`users.is_banned`); the same email cannot register again
  because emails are unique. IP addresses are not blocked today.
  Used for: CSAM, terrorism, financial fraud, repeated severe violations

Level 5 — Legal Escalation:
  Account banned + data preserved + report filed with authorities.
  Used for: CSAM, credible violence threats, financial crimes
```

### No Double Jeopardy
A user cannot be punished twice for the same incident. If the automated system removes content AND a moderator reviews it, only one enforcement action applies.

---

## 5. Appeals Process

> **Today (2026-12-09, DECISIONS.md "App batch" decision 3):** appeals are in the app
> (Privacy & Security → Account standing) or, while suspended, on the signed-out `/appeal` page
> with an emailed code: once per decision, within 180 days, reviewed in Admin → Appeals by an
> admin other than the one who decided where another exists, outcome upheld or reversed, with a
> 14-day reply target (`backend/lib/appeals.ts`, Community Guidelines §8). Child-safety decisions
> **can** be appealed, but only a second admin may review them (owner confirmed 9 Dec 2026: the
> "CSAM: no appeal" exception below is replaced by "appeal allowed, second admin only"; the content
> stays removed and held as evidence while the appeal is open, and a report already made to the
> authorities is not withdrawn by a reversal). The 24 h / 72 h times,
> the "modified" outcome and CEO escalation below are the target design, not built.

Every user who receives an enforcement action has the right to appeal, except for:
- ~~CSAM cases (zero tolerance, no appeal)~~ Superseded 2026-12-09: child-safety decisions can be appealed, reviewed only by a second admin (see the note above)
- Cases where legal authorities have been notified

### Appeal Flow
```text
Step 1: User submits appeal in-app (explain why decision was wrong)
Step 2: Appeal reviewed by a different moderator (not the original reviewer)
Step 3: Decision within:
  → 24 hours for account bans
  → 72 hours for content removals
Step 4: One of three outcomes:
  → Upheld: original decision stands, user notified with explanation
  → Overturned: action reversed, content restored, user notified
  → Modified: lesser action applied (e.g., ban reduced to restriction)
Step 5: CEO escalation available for permanent bans only
```

---

## 6. Transparency Reporting

Once at scale (> 100,000 users), Nodbusiness publishes a semi-annual Transparency Report covering:
- Total reports received by category
- Total content removed by category
- Total accounts banned
- Total government / law enforcement requests received
- Total CSAM reports filed with NCMEC
- Total appeals received and outcomes

This follows the model of Facebook, Twitter/X, and other major platforms. Transparency builds trust.

---

## 7. Trust Signals on the Platform

These features help users self-assess trustworthiness of sellers/buyers:

| Signal | Meaning |
|--------|---------|
| ✅ Verified badge | Identity verified via KYC |
| ⭐ Star rating | Aggregated from completed transactions |
| 📦 Transaction count | Number of completed orders |
| 🔒 Escrow | Funds held until buyer confirms delivery — **planned, not built** (see `SAFETY_TRUST_PRODUCT.md`) |
| 📋 Response rate | % of messages replied to within 24 hours |
| 📅 Member since | Account age (older = more trusted baseline) |
| 🌍 Location verified | Business address confirmed |

---

## 8. Special Populations Policy

### Minors

> **Canonical age policy: 18+.** This matches `legal/TERMS_OF_SERVICE.md` §2,
> `legal/PRIVACY_POLICY.md`, and `compliance/LEGAL_COMPLIANCE_CHECKLIST.md`. Nodbusiness is a
> marketplace with payments and financial features; there is no minor tier, no parental-consent
> flow, and no DOB collection yet (age gate tracked in TECHNICAL_DEBT).

- No users under 18 are permitted. Terms of Service require users to be 18 or older.
- If we identify a user under 18 in an account, the account is suspended pending review.
- Any future relaxation (e.g., 16+ with verified guardian consent) requires an ADR, a
  consent workflow in code, and synchronized updates to every legal document first.

### Vulnerable Users
- Users who show signs of mental health crisis are shown crisis resources
- No targeted advertising to users in vulnerable states

---

## 9. Law Enforcement Cooperation

Nodbusiness cooperates with law enforcement where legally required:

| Request Type | Response |
|-------------|---------|
| Legal court order | Comply, provide data specified in order |
| Emergency disclosure (imminent threat to life) | Comply immediately, document |
| Informal request without legal process | Decline; require legal process |
| Government takedown request | Review with legal counsel; comply if legally required |

All law enforcement requests are logged. Government requests are included in Transparency Report.

---

*Owner: CEO (Phase 1), Head of Trust & Safety (Phase 2+)*
*Review cycle: Quarterly. Updated after any major incident or policy change.*
*T&S contact: nodbusinesses@gmail.com*
