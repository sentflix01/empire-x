# Nodbusiness — Content Policy

> **⚠ Unresolved policy conflict (flagged 2026-12-05, owner decision):** four documents
> disagree on enforcement and appeals — `legal/CONTENT_POLICY.md` (7-day suspension; appeals by
> email, answered in 7 business days), `trust-safety/CONTENT_POLICY.md` (24 h–30 d suspensions;
> in-app appeal within 30 days; 48 h / 5-day SLAs), `trust-safety/CONTENT_MODERATION_OPS.md`
> (appeal queue, 24 h / 72 h SLAs, second appeal) and `trust-safety/MODERATION_POLICY.md`
> (different severity tiers; CSAM 15 min vs a 2 h SEV-1 queue elsewhere). **No appeal route
> or table exists in the backend**, and the automated detection these documents describe
> (ML classifiers, hash matching) is not built. Until the owner picks one ladder and one SLA
> set, the 15-minute CSAM response in `TRUST_SAFETY_FRAMEWORK.md` and manual review by admins
> are the only commitments that match the product.

> **Proposed resolution (2026-12-09, owner to confirm):** the user-facing rules, enforcement and
> appeal route are the [Community Guidelines](COMMUNITY_STANDARDS.md) §7–8, published in the app at
> `/community-guidelines` and matching the code: an automatic check of post and message text,
> human review of reports, and three actions (remove content, warn, suspend), each with a
> notification giving the reason. Appeals are by email to nodbusinesses@gmail.com within 30 days,
> with a 14-day reply target; there is no in-app appeal or second-appeal tier yet. Where this page
> promises more (suspension lengths, 24–72 h SLAs, portals), treat it as the target design, not a
> commitment to users. See `project-brain/DECISIONS.md`, 2026-12-09.

> **Classification:** Confidential — Internal Use Only (Public Summary Published)
> **Version:** 1.0
> **Effective Date:** [Date]
> **Last Updated:** 2026-12-09 — 2026-12-09: unregistered addresses removed (NB-119); proposed enforcement resolution added

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| AI | Artificial Intelligence |
| API | Application Programming Interface |
| CSAM | Child Sexual Abuse Material |
| DMCA | Digital Millennium Copyright Act |
| GDPR | General Data Protection Regulation |
| IP | Intellectual Property |
| ML | Machine Learning |
| NLP | Natural Language Processing |
| PII | Personally Identifiable Information |
| T&S | Trust & Safety |
| UGC | User-Generated Content |

---

## 1. Purpose & Scope

This Content Policy defines what content is allowed, restricted, or prohibited on the Nodbusiness Platform. Applies to all UGC across all surfaces: showrooms, marketplace, social feed, messages, reviews, profiles, marketplace listings.

---

## 2. Universal Standards

### 2.1 Zero Tolerance (Immediate Removal + Permanent Ban + Report)

| Category | Description |
|----------|-------------|
| **CSAM** | Any sexual content involving minors |
| **Terrorism/Extremism** | Promoting violent extremist ideologies |
| **Exploitative Sexual Content** | Non-consensual intimate imagery, deepfake porn |
| **Severe Violence/Gore** | Graphic violence, beheadings, torture |
| **Human Trafficking** | Recruitment, exploitation, sale of humans |

### 2.2 Prohibited Content (Removal + Account Action)

| Category | Definition | Examples |
|----------|------------|----------|
| **Hate Speech** | Attacks on protected groups | Slurs, dehumanization, calls for violence |
| **Harassment/Bullying** | Targeted abuse, intimidation, stalking | Doxxing, coordinated attacks, threats |
| **Violence/Threats** | Credible threats of physical harm | Death threats, weapon photos with threats |
| **Illegal Goods/Services** | Prohibited by law | Drugs, weapons, counterfeit, stolen goods |
| **Financial Fraud/Scams** | Deceptive schemes for financial gain | Ponzi, advance-fee fraud, phishing |
| **Non-Consensual Sexual Content** | Revenge porn, deepfakes, hidden camera | Leaked nudes, AI-generated sexual content |
| **Self-Harm Promotion** | Encouraging suicide, eating disorders | "How to kill yourself", pro-ana content |
| **Dangerous Activities** | Instructions for harmful acts | Bomb-making, dangerous challenges |
| **Coordinated Inauthentic Behavior** | Bot networks, coordinated manipulation | Bot networks, vote brigading |

### 2.3 Restricted Content (Label/Reduce/Warning)

| Category | Handling |
|----------|----------|
| **Adult/Sexual** (Consensual) | Not allowed in discovery; accounts are 18+ by the Terms (no technical age gate yet) |
| **Graphic Medical/Gore** (Educational) | Blur, warning label, opt-in |
| **Political Content** | Label, reduce during elections, no targeting |
| **Controversial/Sensitive** | Label "Sensitive", user opt-in |
| **Alcohol/Tobacco/Gambling** | Must follow local law; age gate and geo-restriction planned (not implemented) |
| **Medical Claims** | Unverified labeled "Unverified", link to source |

### 2.4 Allowed with Conditions

| Content Type | Conditions |
|--------------|------------|
| **Business Promotion** | In showroom/marketplace only |
| **Affiliate Links** | Disclosed, relevant, not deceptive |
| **User Reviews** | Verified purchase only, no rating incentives |
| **Political Speech** (Personal) | In profile/bio, not feed spam |
| **Religious Content** | Personal expression, not proselytizing |
| **Artistic Nudity** | Artistic/educational, non-sexual, age-gated |

---

## 3. Content-Type Specific Policies

### 3.1 Showroom & Business Pages

| Requirement | Violation Consequence |
|-------------|----------------------|
| **Accurate Business Info** | Name, address, contact, hours current | Warning → Suspension |
| **Product Accuracy** | Images, descriptions, prices match reality | Removal + Warning |
| **No Prohibited Products** | Weapons, drugs, counterfeit, regulated | Removal + Account Action |
| **Authentic Imagery** | Real photos of actual products | Removal + Warning |
| **Clear Pricing** | No hidden fees, bait-and-switch | Removal + Warning |

### 3.2 Marketplace Listings (Templates, Widgets, Integrations)

| Requirement | Violation Consequence |
|-------------|----------------------|
| **Accurate Description** | Features match functionality | Removal + Warning |
| **No Malicious Code** | No backdoors, data exfiltration | Permanent Ban + Report |
| **IP Compliance** | Original or licensed assets | Removal + DMCA |
| **No Deceptive Pricing** | Clear pricing, no hidden fees | Removal + Warning |
| **Compatibility Claims** | Tested on stated versions | Removal if False |

### 3.3 Posts, Feed & Social Content

| Content Type | Policy |
|--------------|--------|
| **Text Posts** | General prohibited content rules |
| **Images/Videos** | Visual policy; CSAM scanning planned (not implemented) — enforced through reports and admin review |
| **Links** | No phishing, malware, illegal sites (automated checking planned) |
| **Mentions/Hashtags** | No coordinated harassment/brigading |

### 3.4 Messages (Chat)

| Type | Policy |
|------|--------|
| **Private DMs** | Not end-to-end encrypted (encrypted in transit; stored on our database provider); no proactive scanning; user reports only |
| **Group Chats** | Same as posts; admin moderation tools |
| **Broadcasts** | Business-to-customer; same as posts |
| **File Sharing** | Max `MAX_FILE_SIZE_MB` (default 10 MB); type and signature validation; no malware scan yet |

### 3.5 Reviews & Ratings

| Violation | Action |
|-----------|--------|
| **Fake Reviews** (bought, incentivized, bot) | Remove + Account Action |
| **Review Manipulation** (gating, swapping) | Remove + Account Action |
| **Defamatory/False** | Remove if proven false |
| **Off-Topic** | Remove (not a review) |

### 3.6 Marketplace Developer Content

| Requirement | Violation Consequence |
|-------------|----------------------|
| **Security** | No malware, backdoors, data theft | Permanent Ban |
| **Functionality** | Works as described | Removal + Warning |
| **Licensing** | Clear license terms | Removal + Warning |
| **Updates** | Timely security updates | Warning → Suspension |
| **Support** | Documented support level honored | Warning → Suspension |

---

## 4. Intellectual Property

### 4.1 Copyright (DMCA)

| Process | Timeline |
|---------|----------|
| **Valid Notice** | Acknowledge <24h |
| **Removal** | <48 hours |
| **User Notification** | <24h (with counter-notice info) |
| **Counter-Notice** | Accept, forward to claimant |
| **Restoration** | 10-14 days if no lawsuit |
| **Repeat Infringer** | 3 strikes → Termination |

### 4.2 Trademark

| Process | Timeline |
|---------|----------|
| **Valid Notice** | Validate registration + scope | <4 hours |
| **Action** | Remove / Restrict / Warn | <24 hours |
| **Appeal** | 180 days | Per appeal process (Account standing or `/appeal`) |

---

## 5. Commercial Content & Advertising

### 5.1 Platform Ads (Featured Placement)

| Requirement | Standard |
|-------------|----------|
| **Clear Labeling** | "Sponsored" / "Featured" badge |
| **Truthful Claims** | No misleading, substantiated |
| **Targeting** | No sensitive categories (health, politics, children) |
| **Landing Page** | Functional, matches ad, no malware |

### 5.2 Business Self-Promotion

| Channel | Rules |
|---------|-------|
| **Showroom** | Full control |
| **Social Feed** | No spam; relevant, valuable, non-repetitive |
| **Messages** | Only to followers/customers; opt-out respected |
| **Reviews** | Never solicit specific ratings; no incentives |

### 5.3 Affiliate/Referral Links

| Requirement | Standard |
|-------------|----------|
| **Disclosure** | Clear "Affiliate Link" / "Referral Link" |
| **Relevance** | Relevant to content context |
| **No Deception** | Not disguised as organic |

---

## 6. Platform-Specific Rules

### 6.1 Nodbusiness Platform

- **Single Account** per person/business
- **Real Identity** for businesses (verification for commerce)
- **No Automation** without API access
- **API Use** requires Developer Agreement + rate limits

### 6.2 Embedded Content (Widgets, Iframes)

- **Same Policy** applies
- **No Auto-Play** audio/video
- **Responsive** design required
- **No Cookie Syncing** without consent

---

## 7. Enforcement Actions

| Action | Trigger | Duration | Appeal |
|--------|---------|----------|--------|
| **Content Removal** | Policy violation | Permanent | Yes |
| **Warning** | First minor offense | Record only | N/A |
| **Feature Restriction** | Repeat abuse | 24h-30d | Yes |
| **Temporary Suspension** | Severe/repeat | 24h-30d | Yes |
| **Permanent Ban** | CSAM, terrorism, severe fraud | Permanent | Yes (30d) |
| **Shadow Ban** | Spam/bot behavior | Until stops | No (auto-review) |
| **Verification Required** | Suspicious activity | Until verified | Yes |

---

## 8. Appeals Process

| Step | Timeline |
|------|----------|
| **Submit** | Within 30 days |
| **Acknowledge** | 24 hours |
| **Review (Different Analyst)** | 48h (SEV-1), 5 days (others) |
| **Decision** | Upheld / Overturned / Partial |
| **Final** | No further appeal (except legal) |

---

## 9. Transparency & Reporting

### 9.1 Transparency Report (Quarterly)

| Metric | Reported |
|--------|----------|
| **Content Removals** | By category, country, automation % |
| **Account Actions** | Warnings, suspensions, bans, appeals |
| **Government Requests** | Count, type, compliance rate |
| **IP Removals** | DMCA, trademark, counter-notices |
| **Fraud Prevented** | Volume, value, false positive rate |
| **Response Times** | Median by severity |

### 9.2 Public Resources

| Resource | URL |
|----------|-----|
| **Community Guidelines** | In the app at `/community-guidelines` |
| **Report Abuse** | The Report button in the app, or nodbusinesses@gmail.com |
| **Transparency Report** | Not published yet (no address: nodbusiness.app is not registered) |
| **Safety Center** | Not built yet (no address: nodbusiness.app is not registered) |
| **Appeals** | In the app (Privacy & Security → Account standing) or, if suspended, at `/appeal` with an emailed code; within 180 days of the decision (DECISIONS 2026-12-09, decision 3) |

---

## 10. Policy Updates

- **Material Changes:** 30 days notice via email + dashboard banner
- **Version History:** Maintained at bottom
- **Feedback:** nodbusinesses@gmail.com

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | [Date] | Initial release |

---

## Contact

**Nodbusiness Technologies PLC**  
[Address, Addis Ababa, Ethiopia]  
**Trust & Safety Email:** nodbusinesses@gmail.com  
**Abuse Email:** nodbusinesses@gmail.com  
**Legal:** nodbusinesses@gmail.com  

---

*Confidential. For Nodbusiness Technologies internal use only.*