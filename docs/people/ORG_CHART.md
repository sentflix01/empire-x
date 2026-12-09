# Nodbusiness — Org Chart

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **Classification:** Confidential — Internal Use Only
> **Version:** 1.0
> **Last Updated:** 2026-12-05

> **⚠ Planning template, not a record of the current team (2026-12-05).** Names are
> `[Name]` placeholders and headcounts, dates and budgets are illustrative targets.
> The repository shows a founder-led project with no recorded employees; do not
> present these figures to investors as fact. Canonical equity numbers:
> [EQUITY_PLAN.md](EQUITY_PLAN.md) and [../investor/EQUITY_AND_CAP_TABLE.md](../investor/EQUITY_AND_CAP_TABLE.md).

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| CEO | Chief Executive Officer |
| CTO | Chief Technology Officer |
| VP | Vice President |
| EM | Engineering Manager |
| PM | Product Manager |
| IC | Individual Contributor |
| TL | Team Lead |
| SRE | Site Reliability Engineer |
| DevRel | Developer Relations |
| BD | Business Development |
| CS | Customer Success |

---

## 1. Target Org Chart (Seed template — 21 roles, placeholders)

```text
┌─────────────────────────────────────────────────────────────────────┐
│                        CEO / FOUNDER                                │
└─────────────────────────────┬───────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌───────────────┐    ┌───────────────┐    ┌───────────────┐
│   CTO /       │    │ HEAD OF       │    │ HEAD OF       │
│ ENG LEAD      │    │ PRODUCT       │    │ GROWTH        │
│ (1)           │    │ (1)           │    │ (1)           │
└───────┬───────┘    └───────┬───────┘    └───────┬───────┘
        │                    │                    │
 ┌──────┼──────┐        ┌────┴────┐        ┌─────┴─────┐
 ▼      ▼      ▼        ▼         ▼        ▼           ▼
BE x4  FE x2  DevOps   PM x1    Designer  Growth Mkt  Content  Community
(1)   (1)    x1      (1)       (1)       x1         x1      Mgr x1
        QA x1
```

### Detailed Roster (Seed)

| # | Role | Name | Level | Start Date | Location |
|---|------|------|-------|------------|----------|
| 1 | CEO / Founder | [Name] | C-Level | 2024-01 | Addis Ababa |
| 2 | CTO / Eng Lead | [Name] | L7 | 2024-02 | Addis Ababa |
| 3 | Backend Engineer | [Name] | L3 | 2024-03 | Addis Ababa |
| 4 | Backend Engineer | [Name] | L2 | 2024-04 | Addis Ababa |
| 5 | Backend Engineer | [Name] | L2 | 2024-05 | Remote (Kenya) |
| 6 | Backend Engineer | [Name] | L1 | 2024-06 | Addis Ababa |
| 7 | Frontend Engineer | [Name] | L3 | 2024-03 | Addis Ababa |
| 8 | Frontend Engineer | [Name] | L2 | 2024-05 | Addis Ababa |
| 9 | DevOps / Platform | [Name] | L3 | 2024-04 | Addis Ababa |
| 10 | QA / Test Engineer | [Name] | L2 | 2024-06 | Addis Ababa |
| 11 | Head of Product | [Name] | L6 | 2024-02 | Addis Ababa |
| 12 | Product Designer | [Name] | L3 | 2024-04 | Addis Ababa |
| 13 | UX Researcher (PT) | [Name] | L2 | 2024-05 | Remote |
| 14 | Head of Growth | [Name] | L6 | 2024-03 | Addis Ababa |
| 15 | Growth Marketer | [Name] | L2 | 2024-05 | Addis Ababa |
| 16 | Content/SEO Specialist | [Name] | L2 | 2024-05 | Addis Ababa |
| 17 | Community Manager | [Name] | L2 | 2024-05 | Addis Ababa |
| 18 | Head of Operations | [Name] | L5 | 2024-03 | Addis Ababa |
| 19 | Support Lead | [Name] | L3 | 2024-04 | Addis Ababa |
| 20 | Support Agent | [Name] | L1 | 2024-05 | Addis Ababa |
| 21 | Support Agent | [Name] | L1 | 2024-06 | Addis Ababa |
| 22 | Office/Finance Admin | [Name] | L1 | 2024-03 | Addis Ababa |

---

## 2. Phase 2 Org Chart (Series A — 33 People)

```text
CEO
├── CTO
│   ├── EM Backend (1) → Backend x6, API/Integrations x2
│   ├── EM Frontend (1) → Frontend x4, Mobile/PWA x1
│   ├── Platform/DevOps Lead (1) → DevOps x2, Data Engineer x1
│   ├── QA Lead (1) → QA x2
│   └── Security Engineer (1)
├── VP Product
│   ├── PM x2
│   ├── Design Lead (1) → Product Designers x2, UX Researcher x1
│   └── Design System Engineer (1)
├── VP Growth
│   ├── Growth Marketing Lead (1)
│   ├── Performance Marketing (1)
│   ├── Content/SEO Lead (1)
│   ├── Community Manager (1)
│   ├── Partnerships/BD (1)
│   └── DevRel (1)
├── VP Operations
│   ├── Support Manager (1)
│   ├── Support Agents (4)
│   ├── Customer Success (2)
│   ├── Office/Finance Admin (1)
│   └── People Ops (1)
├── Finance Lead (1)
├── Legal/Compliance (1)
└── People/HR Lead (1)
```

### Phase 2 Hiring Plan (12 New Hires)

| Priority | Role | Count | Target Start | Budget |
|----------|------|-------|--------------|--------|
| 1 | Backend Engineers | 2 | Month 1 | $48K/yr each |
| 2 | Frontend Engineers | 2 | Month 1 | $48K/yr each |
| 3 | DevOps Engineer | 1 | Month 2 | $54K/yr |
| 4 | Data Engineer | 1 | Month 2 | $54K/yr |
| 5 | QA Engineers | 2 | Month 2 | $36K/yr each |
| 6 | Security Engineer | 1 | Month 3 | $60K/yr |
| 7 | Product Manager | 1 | Month 2 | $60K/yr |
| 8 | Product Designer | 1 | Month 2 | $54K/yr |
| 9 | UX Researcher (FT) | 1 | Month 3 | $48K/yr |
| 10 | Growth Marketing Lead | 1 | Month 1 | $60K/yr |
| 11 | Performance Marketer | 1 | Month 2 | $48K/yr |
| 12 | Partnerships/BD | 1 | Month 3 | $60K/yr |
| 13 | DevRel | 1 | Month 3 | $54K/yr |
| 14 | Support Agents | 2 | Month 1 | $24K/yr each |
| 15 | Customer Success | 2 | Month 2 | $36K/yr each |
| 15 | People Ops | 1 | Month 2 | $48K/yr |
| 16 | Finance Lead | 1 | Month 1 | $72K/yr |
| 17 | Legal/Compliance | 1 | Month 2 | $72K/yr |
| 18 | People/HR Lead | 1 | Month 2 | $60K/yr |

**Total New Headcount:** 24 (net +12 from current 21 → 33)

---

## 3. Phase 3 Org Chart (Series B — 52+ People)

```text
CEO
├── CTO
│   ├── VP Engineering
│   │   ├── EM Backend → Backend x8, API x3
│   │   ├── EM Frontend → Frontend x6, Mobile x2
│   │   ├── EM Platform → DevOps x4, Data x3, ML Ops x2
│   │   ├── EM Security → Security x3
│   │   └── EM QA → QA x4
│   ├── VP AI/ML
│   │   ├── ML Engineers x4
│   │   ├── ML Platform x2
│   │   └── Applied Scientists x2
│   └── VP Developer Platform
│       ├── DevRel Lead → DevRel x3
│       ├── SDK Engineers x2
│       └── Technical Writers x2
├── VP Product
│   ├── PMs x4
│   ├── Design Lead → Designers x4, UXR x2, Design Sys x2
│   └── PMM x2
├── VP Growth
│   ├── Growth Marketing Lead → Growth x3, Perf Mktg x2
│   ├── Content/SEO Lead → Content x2, SEO x1
│   ├── Community Lead → Community x2, Events x1
│   ├── Partnerships Lead → BD x3, DevRel x2
│   └── Regional GMs (KE, NG, GH, ZA) x4
├── VP Sales
│   ├── Enterprise Sales Lead → AEs x4, SDRs x4
│   └── SMB Sales Lead → AEs x4
├── VP Operations
│   ├── Support Director → Support Mgrs x2, Agents x10
│   ├── CS Director → CSMs x6, Onboarding x2
│   ├── People Ops Lead → HR x2, Recruiting x1
│   └── Office/Finance Admin x2
├── VP Finance
│   ├── Controller x1
│   ├── FP&A x1
│   └── Treasury x1
├── VP Legal/Compliance
│   ├── Counsel x2
│   ├── Compliance x1
│   └── DPO x1
└── VP People
    ├── HRBPs x2
    ├── Recruiting Lead → Recruiters x2
    ├── L&D Lead x1
    └── Comp & Benefits x1
```

---

## 4. Reporting Lines & Span of Control

| Manager | Direct Reports | Max Span | Current Span |
|---------|----------------|----------|--------------|
| **CEO** | 6 (CTO, VP Product, VP Growth, VP Ops, Finance, Legal) | 8 | 6 |
| **CTO** | 5 (EMs, Security, QA) | 7 | 5 |
| **VP Product** | 4 (PMs, Design, PMM) | 6 | 4 |
| **VP Growth** | 5 (Leads) | 7 | 5 |
| **VP Ops** | 5 (Support, CS, People, Admin, Finance) | 7 | 5 |
| **EM Backend** | 8 (Engineers) | 8 | 6 |
| **EM Frontend** | 5 (Engineers) | 8 | 4 |
| **Support Mgr** | 4 (Agents) | 8 | 2 |

---

## 5. Decision Rights (RACI)

| Decision | CEO | CTO | VP Product | VP Growth | VP Ops | EM | PM |
|----------|-----|-----|------------|-----------|--------|----|----|
| **Strategy** | A | C | C | C | C | I | I |
| **Architecture** | I | A | C | I | C | R | C |
| **Product Roadmap** | I | C | A | C | I | C | R |
| **Hiring (Eng)** | A | R | I | I | C | R | I |
| **Hiring (Non-Eng)** | A | I | C | C | R | I | I |
| **Budget** | A | C | C | C | R | I | I |
| **Incident (SEV-1)** | A | R | I | I | C | R | I |
| **Security Policy** | A | R | I | I | C | C | I |
| **Pricing** | A | C | R | C | I | I | C |
| **Marketing Campaign** | A | I | C | R | I | I | C |

---

## 5. Communication Cadence

| Meeting | Cadence | Attendees | Duration |
|---------|---------|-----------|----------|
| **All Hands** | Monthly | All | 60 min |
| **Leadership Sync** | Weekly | CEO + VPs + CTO | 60 min |
| **Eng All Hands** | Bi-weekly | All Engineering | 30 min |
| **Product Review** | Weekly | PMs, Design, Eng Leads | 60 min |
| **Growth Review** | Weekly | Growth Team | 60 min |
| **Ops Review** | Weekly | Ops Team | 30 min |
| **Sprint Planning** | Bi-weekly | Eng + Product | 90 min |
| **Retro** | Bi-weekly | Per team | 60 min |
| **1:1** | Weekly | Manager ↔ IC | 30 min |
| **Skip Level** | Quarterly | CEO ↔ IC | 30 min |
| **Offsite** | Quarterly | Leadership + Team Leads | 2 days |

---

*Confidential. For Nodbusiness Technologies internal use only.*