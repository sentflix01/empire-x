# Nodbusiness — Remote Work & Distributed Team Policy

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **How Nodbusiness operates as a distributed, globally-minded team — and how remote work is done right.**
> Remote is not a compromise. It is a competitive advantage — when done with the right systems, culture, and discipline.
>
> **Last reviewed:** 2026-12-05
> **⚠ Conflicts with other people docs (owner decision needed):** core hours here are
> 10:00–14:00 UTC (13:00–17:00 EAT) but [CULTURE.md](CULTURE.md) says 10:00–16:00 EAT;
> the setup allowance is $500 here but $1,000 in [COMPENSATION.md](COMPENSATION.md); the
> co-working and internet amounts also differ. Pick one set of values and update all three.
> Labour-law and tax lines are marked for counsel review.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| WFH | Work From Home |
| UTC | Coordinated Universal Time — the global standard for scheduling |
| EOR | Employer of Record — a company that employs workers on behalf of another in a foreign country |
| PTO | Paid Time Off |
| SLA | Service Level Agreement |
| OKR | Objectives and Key Results — goal-setting framework |
| KPI | Key Performance Indicator |
| 1:1 | One-on-one meeting |
| RFC | Request for Comments — a document proposing a decision for team input |
| API | Application Programming Interface |
| VPN | Virtual Private Network |
| MFA | Multi-Factor Authentication |
| SSO | Single Sign-On |
| NDA | Non-Disclosure Agreement |
| IP | Intellectual Property |
| GDPR | General Data Protection Regulation |

---

## 1. Our Remote Philosophy

Nodbusiness is remote-first by design, not by default.

**Remote-first** means:
- Processes are designed for remote from day one — not retrofitted
- All important decisions are written down (async-first communication)
- In-person time is intentional and high-value, not assumed
- Timezone diversity is a strength, not a scheduling problem

We operate as a global platform for global users. Our team should reflect and understand the world we serve.

---

## 2. Where Team Members Can Work

### Eligible Work Locations
Team members can work from:
- Their home country (primary location)
- Any country on our approved list for up to 90 days/year (tax and immigration effects depend on the country; check before travelling)
- Co-working spaces (approved for reimbursement up to $200/month)

### Legal Constraints
Working from a country creates potential tax and legal obligations:

| Duration | Status | Requirements |
|---------|--------|-------------|
| < 30 days in a country | Temporary | No action required; inform HR |
| 30–90 days | Extended stay | Check Permanent Establishment risk with Finance |
| > 90 days | Residency concern | Must be discussed with CEO and legal counsel |
| Permanent relocation | New home base | Contract update, EOR arrangement, or local entity required |

**Rule:** Always inform HR before working from a new country for more than 2 weeks.

---

## 3. Working Hours and Availability

### Core Overlap Hours
Nodbusiness requires all team members to be available for synchronous collaboration during:

**Core hours: 10:00–14:00 UTC, Monday–Friday**

This window works for:
- UTC-7 (West Coast US): 3–7 AM (stretch — not required to be available)
- UTC+0 (UK/West Africa): 10–14:00
- UTC+3 (East Africa / Middle East): 13–17:00
- UTC+5:30 (India): 15:30–19:30
- UTC+8 (Southeast Asia): 18–22:00

Team members choose their own schedule outside core hours.

### Expected Availability
```text
Engineers:     Core hours + flexible (own schedule for deep work)
Support:       Rotating schedule covering time zones (separate rota)
CEO/Management: Core hours + async response within 4 hours generally
```

### Response Time Expectations
| Channel | Expected Response |
|---------|-----------------|
| Direct message (urgent) | Within 1 hour during work hours |
| Direct message (normal) | Within 4 hours |
| Email | Within 24 hours |
| GitHub PR review requests | Within 48 hours |
| RFC documents | Within 5 business days |

---

## 4. Communication Tools & Norms

### Tool Stack
| Tool | Purpose |
|------|---------|
| Slack / Discord | Day-to-day async communication |
| Google Meet / Zoom | Video calls and team meetings |
| GitHub | Code, PRs, technical discussions |
| Linear / Jira | Task management, sprint tracking |
| Notion / Docs | Long-form documentation |
| Loom | Async video messages (instead of a meeting) |
| Email | External communication, formal communication |

### Communication Rules

**Default to async.** If a meeting can be a Loom video or a written document, it should be.

**Write things down.** Verbal decisions don't exist. If it matters, document it in Notion or Slack and link to it.

**Be explicit in text.** Tone is lost in text. Add context: "I'm not sure about this — can we discuss?" is better than "???"

**Meeting rules:**
- Every meeting has an agenda posted 24 hours before
- Every meeting ends with written action items, owners, and due dates
- Recurring meetings are reviewed quarterly — default is to cancel if no clear value
- No meeting longer than 60 minutes without a break

**No-meeting blocks:**
- Every team member is entitled to at least 2 consecutive no-meeting hours per day for deep work
- Engineers are encouraged to block mornings for deep work

---

## 5. Team Rituals

### Weekly
- **Monday async kickoff** — Each person posts in Slack: "This week I'm working on: [X]. My blockers are: [Y]."
- **Friday async recap** — Each person posts: "This week I completed: [X]. Next week: [Y]."

### Monthly
- **All-hands call (video, 60 minutes)** — Company updates, KPI review, shoutouts, Q&A
- **1:1 meetings** — Manager with each direct report: 30 minutes, recurring

### Quarterly
- **OKR review** — Team-wide review of objectives, results, and next quarter planning
- **Retrospective** — What went well? What did not? What do we change?

### Annually
- **Team offsites** — IRL (In Real Life) gatherings once or twice per year for bonding and strategic planning (once budget allows)

---

## 6. Equipment and Home Office

### Provided by Nodbusiness
```text
Engineer:        Laptop (up to $2,000 for MacBook Pro or equivalent)
All team:        Headset / earbuds for video calls (up to $100)
All team:        Webcam if laptop camera is inadequate (up to $80)
Setup allowance: One-time $500 for desk, chair, or home office setup
```

### Co-Working Spaces
- Reimbursed up to $200/month with receipt
- Team members encouraged to use co-working 1–2 days/week for social health

### Internet
- If home internet is insufficient for remote work, Nodbusiness reimburses up to $50/month for an upgrade

### Equipment Return
- All company-provided equipment must be returned within 30 days of employment ending
- Damage beyond normal wear: handled under the employment contract; any wage deduction must comply with Ethiopia's Labour Proclamation No. 1156/2019 (counsel to confirm)

---

## 7. Security Requirements for Remote Work

All team members must:

```text
□ Use a Nodbusiness-provided or approved device for work (no personal devices for code access)
□ Enable full disk encryption on their work machine
□ Use MFA (Multi-Factor Authentication) on all company accounts
□ Connect via VPN when accessing internal systems from public networks
□ Not use public Wi-Fi without a VPN
□ Lock their computer when stepping away (auto-lock after 5 minutes)
□ Never share passwords — use a password manager (1Password or Bitwarden)
□ Report lost or stolen devices within 1 hour to IT/CEO
□ Sign an NDA and IP assignment agreement before accessing any codebase
```

---

## 8. Travel and In-Person Policy

### Company Travel
- Approved trips: team offsites, customer visits (if approved), conferences (if approved)
- Book flights economy class (business class permitted for flights > 8 hours: CEO approval)
- Hotel: up to $150/night in standard cities; up to $250/night in NYC, London, SF, Tokyo
- Book via company card or expense and submit within 30 days

### Visa and Immigration
- Nodbusiness assists with letters of support for business travel visas
- Work visa sponsorship: available for key hires where required; discussion with CEO before offer

---

## 9. Mental Health and Disconnection

### Right to Disconnect
Team members are not expected to respond to messages outside their declared working hours except in genuine emergencies (P0 incidents). Managers must not pressure team members to respond outside hours.

### Paid Time Off (PTO)
- 20 days per year (accrued or upfront depending on contract)
- Unlimited PTO policy under consideration for Phase 2 (with tracking to ensure it is actually used)
- Minimum: Team members encouraged to take at least 10 days per year

### Sick Leave
- Unlimited sick days — team members should not work when ill
- No questions asked for sick days up to 5 consecutive days
- Doctor's note requested for 5+ consecutive sick days

### Mental Health
- Access to mental health support via company wellness program (Phase 2+)
- "No meeting Fridays" encouraged when possible
- Managers trained to check in, not just check up

---

## 10. Performance in a Remote Context

### How We Measure Performance
We measure **outcomes, not presence**:
- Did you ship what you committed to?
- Did you communicate proactively when blocked?
- Did your work meet quality standards?
- Did you support your teammates?

We do NOT use surveillance software, screenshot tools, or time-tracking that is invasive. We trust people we hire, and we hire people we can trust.

### Performance Issues
If a team member is underperforming remotely:
1. First: Check if it is a process/tooling/clarity problem (most common)
2. Second: 1:1 conversation with clear, specific feedback
3. Third: 30-day written improvement plan with specific outcomes
4. Fourth: Employment decision

---

*Owner: CEO (Phase 1), Head of People (Phase 2+)*
*Review cycle: Annually, or when team structure changes significantly*
*Remote work questions: the people contact (`CONTACT_EMAIL` in `frontend-next/lib/legalIdentity.ts` until a role address exists)*
