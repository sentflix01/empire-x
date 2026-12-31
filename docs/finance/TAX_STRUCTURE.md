# Nodbusiness — Tax Structure & Corporate Entity Strategy

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> Last reviewed: 2026-12-31

> **How Nodbusiness Technologies is structured legally and how it handles tax obligations globally.**
> This document guides entity setup, cross-border transactions, and tax compliance as the company expands.
>
> **Read section 0 first (added 2026-12-31).** It covers Ethiopia, where the first sales will be. Sections 1 to 9 describe a
> possible structure for later. **The company's country is not decided**, so do not follow them as instructions.
>
> **⚠ Open decision (flagged 2026-12-05):** this page puts the ESOP in a future Delaware
> holding company, while `people/EQUITY_PLAN.md` says the plan is administered by
> "Nodbusiness Technologies PLC (Ethiopia)". The legal entity today is "Nodbusiness",
> registration pending (`frontend-next/lib/legalIdentity.ts`). **Owner action:** decide which
> entity issues equity, record it in `project-brain/DECISIONS.md`, then align both pages.
> Tax rates below were corrected on 2026-12-05 from general knowledge and still **need
> confirmation by a tax adviser** before any filing.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| LLC | Limited Liability Company |
| PLC | Private Limited Company (in Ethiopia) |
| LTD | Limited (private company) |
| HQ | Headquarters |
| VAT | Value Added Tax |
| GST | Goods and Services Tax |
| WHT | Withholding Tax |
| PE | Permanent Establishment — a taxable presence in a foreign country |
| OECD | Organisation for Economic Co-operation and Development |
| BEPS | Base Erosion and Profit Shifting |
| IP | Intellectual Property |
| SPV | Special Purpose Vehicle |
| SHA | Shareholders' Agreement |
| USD | United States Dollar |
| CPA | Certified Public Accountant |
| R&D | Research and Development |
| EIN | Employer Identification Number |
| ITIN | Individual Taxpayer Identification Number |
| DTT | Double Tax Treaty |
| SaaS | Software as a Service |

---

## 0. Ethiopia: what applies first

From professional guides, not from the laws themselves. **An Ethiopian accountant must confirm every line.**

| Tax | Rule | What it means for us |
|---|---|---|
| Company income tax | 30% of profit | Nothing on a loss, but see the next line |
| Minimum tax | 2.5% of yearly sales if the normal tax is lower | **Due even in a loss year.** About $400 in year 3 of the normal case |
| Digital services | Income tax of up to 5%; the rate is left to a regulation | Ask whether it applies to our subscriptions, and at what rate |
| VAT | 15%. Register when sales reach ETB 2 million in 12 months | About 200 paying sellers in the usual mix |
| Turnover tax | Ended in 2025 | Nothing to pay below the VAT limit; the accountant confirms |
| Pay | Income tax held back from salaries. Pension: employer 11%, worker 7% of basic pay | Add 11% to every basic salary |
| Money sent to owners or abroad | Dividends 15%. Royalties 10%. Technical and management fees to a foreign company 15% | Makes a foreign parent company cost more |
| Books | Every company keeps full books, whatever its size | An accountant from the first month |

- **Tax year:** normally 8 July to 7 July. The company return is due within four months after it ends.
- **Prices:** the Terms say taxes are added, while the plan page shows one price. Ask how the price must be shown before and after
  VAT registration.
- **Startup certificate:** it can bring relief from income tax, but the minimum tax is said to apply to companies with
  incentives too. Ask about both together ([FUNDRAISING_STRATEGY.md](../investor/FUNDRAISING_STRATEGY.md)).

Sources: PwC, reviewed 21 December 2026: [income tax](https://taxsummaries.pwc.com/ethiopia/corporate/taxes-on-corporate-income),
[VAT and pay](https://taxsummaries.pwc.com/ethiopia/corporate/other-taxes),
[payments abroad](https://taxsummaries.pwc.com/ethiopia/corporate/withholding-taxes),
[filing](https://taxsummaries.pwc.com/ethiopia/corporate/tax-administration). 2025 changes:
[EY](https://www.ey.com/en_gl/technical/tax-alerts/ethiopia-issues-a-new-income-tax-proclamation),
[Chambers](https://chambers.com/articles/what-s-changed-under-ethiopia-s-new-income-tax-amendment-proclamation-no-1395-2025).

### Ethiopian company or a company abroad?

| | Ethiopian company | Delaware parent with an Ethiopian company below it |
|---|---|---|
| Good for | First sales, birr payments through Chapa, the startup certificate | US investors and accelerators, standard SAFE contracts |
| Problem | Foreign investors may need a minimum amount; a SAFE may not fit | Two companies to run and file for. PwC's list of Ethiopia's tax treaties does not include the US, so money sent up may be taxed at the full rates above |

**Suggested order, for the owner to decide with a lawyer and a tax adviser:** settle the country first. If the first money comes from
people in Ethiopia or grants, an Ethiopian company is the simpler start. Add a company abroad only when a real investor asks for it.

### Questions for the accountant

1. Which taxes apply from the first birr of sales, and must we register before we sell?
2. Does the digital services tax apply to us, and at what rate?
3. May we register for VAT early, and should we?
4. How must prices and receipts show tax?
5. How much tax do we hold back when we pay freelancers and foreign services such as hosting?
6. Do VAT rules on services bought from abroad apply to our hosting bills?

---

## 1. Possible Corporate Structure (later, not decided)

### Phase 1 (Pre-seed / Bootstrap)
```text
Nodbusiness Technologies [Country of Incorporation]
  └── Operating Entity (single company)
      All revenue, IP, employees in one entity
```

### Phase 2 (Post-seed / Series A)
```text
Nodbusiness Technologies Inc. (Delaware, USA)  ← Holding Company + IP Owner
  └── Nodbusiness Technologies Ltd. (UK or Singapore)  ← EMEA/APAC Operating Company
  └── Nodbusiness Technologies PLC (Ethiopia or home country)  ← Africa/MENA Operations
```

### Phase 3 (Global expansion)
```text
Nodbusiness Technologies Inc. (Delaware)  ← Global HQ + IP holder
  └── EU Entity (Ireland or Estonia) ← EU data compliance, VAT registration
  └── Asia-Pacific Entity (Singapore)  ← APAC hub, favorable tax rates
  └── Africa Entity (home country)  ← Local operations, regulatory compliance
  └── Middle East Entity (Dubai DIFC)  ← GCC market access (0% corporate tax zone)
```

---

## 2. Why Delaware (USA) as Holding Company

Delaware is the global standard for tech startups because:

- **Investor familiarity** — US VCs (Venture Capitalists) and accelerators (YC, a16z) require or strongly prefer Delaware C-Corps
- **SAFE and convertible note** frameworks are US-law instruments
- **No state income tax** on revenue earned outside Delaware
- **Flexible shareholder structure** — classes of shares, drag-along rights, ESOP (Employee Stock Ownership Plan) administration
- **Strong legal precedent** — Delaware Court of Chancery handles corporate disputes efficiently
- **IP ownership** — best jurisdiction to hold the core platform IP (Intellectual Property)

**If the owner chooses this route:** set it up before the first large investor, not before.
**Cost:** about $500 to start through Stripe Atlas or Clerky, plus US tax filings every year.

---

## 3. Tax Obligations by Entity Type

### 3.1 Delaware C-Corp (USA)
```text
Federal corporate income tax:    21%, not only on profit made in the US (see the key rule)
State tax (Delaware):            0% on income from outside Delaware
Payroll taxes:                   Required if US employees on payroll
Sales tax:                       SaaS often exempt (varies by state)
Annual franchise tax:            ~$400–$200,000 (based on share structure — use authorized shares method to minimize)
```

**Key rule (corrected 2026-12-31):** do not assume a Delaware company with no US sales owes no US tax. Income it earns itself, such as
licence fees from Ethiopia, can be taxed, and US rules also count some profit of the companies it owns
([PwC](https://taxsummaries.pwc.com/united-states/corporate/income-determination)). It must file every year. A US CPA must confirm.

### 3.2 UK LTD
```text
Corporation tax:                 25% (2023+) on UK profits
VAT:                             20% (UK-established: register above £90,000 since April 2024; an overseas business selling digital services to UK consumers registers from the first sale)
PAYE:                            Employer payroll tax for UK employees
R&D tax relief:                  Merged R&D expenditure credit (20%) since April 2024; R&D-intensive SMEs may use the enhanced (ERIS) scheme instead
```

### 3.3 Singapore PTE LTD
```text
Corporate income tax:            17% headline rate
Effective rate (startup):        ~8–13% after startup exemptions
GST:                             9% (register when revenue > SGD 1M)
No capital gains tax:            0% on share disposals
No withholding tax on dividends: Dividends to holding company tax-free
```
Singapore is highly recommended for the APAC (Asia-Pacific) entity.

### 3.4 Irish LTD (EU)
```text
Corporate income tax:            12.5% on trading income
R&D credit:                      35% for returns due from 23 September 2027 (PwC); it was 30% before
IP box regime:                   Knowledge Development Box: 10% on qualifying IP income (since October 2023)
VAT:                             23% standard (must register for EU VAT)
```

### 3.5 Dubai DIFC / Freezone
```text
Corporate income tax:            0% only on "qualifying income"; 9% on the rest. Software sold to the public may not qualify
VAT:                             5% (UAE standard)
No personal income tax:          0% for employees
Condition:                       Must not derive income from UAE mainland
```

---

## 4. Cross-Border Tax Issues

### 4.1 Withholding Tax (WHT) on Payments
When Nodbusiness pays contractors or licensees in other countries, WHT may apply:

| Payment Type | Typical WHT Rate | How to Reduce |
|-------------|-----------------|---------------|
| Software license fees to parent | 5–30% | Use DTT between countries |
| Dividends to holding company | 5–15% | Route through treaty-friendly entity |
| Service fees to foreign contractors | 0–20% | Use proper contractor agreements, check local rules |
| Royalties on IP | 5–30% | Hold IP in low-WHT jurisdiction |

### 4.2 Transfer Pricing
When related Nodbusiness entities transact with each other (e.g., Ethiopia OpCo pays Delaware HoldCo a license fee for using the platform), transfer pricing rules apply:

- **Rule:** All inter-company transactions must be priced at arm's length (as if unrelated parties)
- **Documentation required:** Transfer pricing study (required once revenue > $1M between entities)
- **Risk:** Tax authorities can re-characterize transactions if prices appear artificial
- **Action:** Retain a transfer pricing specialist before creating the multi-entity structure

### 4.3 Permanent Establishment (PE) Risk
Having employees or a physical office in a country can create a PE — meaning you owe corporate tax in that country on profits attributed to the PE.

| Activity | PE Risk |
|---------|---------|
| Remote contractor (no office, no authority to sign contracts) | Low |
| Local sales office | High |
| Employee who concludes contracts | High |
| Server in that country | Low (in most jurisdictions) |

**Action:** Before hiring employees in any new country, consult a local tax advisor about PE risk.

---

## 5. VAT/GST on SaaS

### Key Rule
Digital services (SaaS) are taxable where the customer is located in most jurisdictions, not where the seller is.

| Region | Rule |
|--------|------|
| European Union (EU) | VAT One-Stop Shop (OSS; non-Union scheme for non-EU sellers) — replaced MOSS in July 2021 |
| United Kingdom | Overseas sellers of digital services to UK consumers: register from the first sale. UK-established businesses: above £90,000 |
| Australia | Register for GST if revenue from AU customers > AUD 75,000 |
| Canada | Register for GST/HST if revenue from CA customers > CAD 30,000 |
| India | Register for GST if B2C digital services delivered in India |
| USA | No federal sales tax on SaaS; varies by state |

**Action for Phase 2:** Use a tax automation tool (Stripe Tax, Avalara, or TaxJar) to calculate and collect the correct VAT/GST from customers automatically.

---

## 6. Equity and Tax

### 6.1 ESOP (Employee Stock Ownership Plan) Tax Treatment
| Country | Employee tax event | Rate |
|---------|------------------|------|
| USA | NSOs: at exercise, the spread is ordinary income. ISOs: no regular tax at exercise (AMT may apply); capital-gains rate only on a qualifying sale | Ordinary income (NSO) / capital gains (qualifying ISO sale) |
| UK | At grant / exercise / sale depending on scheme | EMI scheme: favorable |
| Ethiopia | At vesting or exercise | Local income tax rate |

**Action:** the company that will give shares is not decided. If it is a Delaware company, use ISOs (Incentive Stock Options) for US-based employees and EMI (Enterprise Management Incentives) for UK-based employees where possible.

### 6.2 Investor Exit Tax
When investors sell shares in Nodbusiness:
- **Capital gains tax** applies in the investor's home country
- **Delaware:** 0% state tax on capital gains for non-US investors
- **Structure tip:** Many US VCs prefer Delaware C-Corp for clean exit mechanics

---

## 7. R&D Tax Credits

Nodbusiness's engineering work likely qualifies for R&D tax credits in multiple jurisdictions:

| Country | Credit | Notes |
|---------|--------|-------|
| UK | Merged scheme since April 2024 (20% expenditure credit; ERIS for R&D-intensive SMEs) | Claim within 2 years of the accounting period end |
| Ireland | 35% for returns due from 23 September 2027; 30% before | Cash refundable |
| USA | 20% federal credit on qualifying R&D | Requires Form 6765 |
| Singapore | 250% deduction on qualifying R&D | Enhanced by government schemes |
| Canada | SR&ED (Scientific Research & Experimental Development) — 35% for CCPCs | Very generous |

**Action:** Document all engineering work (sprint records, GitHub commits, architectural decisions) to support R&D claims.

---

## 8. Tax Compliance Calendar

| Obligation | Frequency | Responsible Party |
|-----------|-----------|------------------|
| US federal corporate return (Form 1120) | Annual (by April 15 or Oct 15 with extension) | US CPA |
| Delaware franchise tax | Annual (by March 1) | Registered agent |
| VAT/GST returns | Monthly or quarterly (varies by country) | Finance team + tax software |
| Transfer pricing documentation | Annual (once multi-entity) | Tax advisor |
| Payroll tax filings | Monthly (per country) | HR + payroll provider |
| Investor K-1s (if LLC structure) | Annual | US CPA |
| Board-approved tax strategy review | Annual | CEO + CFO + Tax advisor |

---

## 9. Immediate Actions

```text
Now (before any sale or investor):
  □ Find an Ethiopian accountant and a lawyer; take them the questions in section 0
  □ Decide the company's country, and record it in project-brain/DECISIONS.md
  □ Register the company and get its tax number
  □ Move the code, name and designs from the founder to the company in writing

Priority 1 (only if the owner chooses a Delaware parent):
  □ Incorporate Delaware C-Corp
  □ Transfer IP to the Delaware entity (tax advice first)
  □ Issue founder shares with 4-year vesting + 1-year cliff
  □ File 83(b) election within 30 days of share issuance (US founders)
  □ Open US business bank account (for example Mercury; SVB is now part of First Citizens)

Priority 2 (Post-seed, $500K+ raised):
  □ Register for VAT/GST in relevant markets (Ethiopia: at ETB 2 million of sales, whatever has been raised)
  □ Implement Stripe Tax for automatic VAT collection
  □ Set up accounting software (QuickBooks or Xero)
  □ Retain a Big 4 or mid-tier accounting firm
  □ Establish transfer pricing policy between entities

Priority 3 (Pre-Series A, $5M+ raised):
  □ Full multi-entity structure in place
  □ Formal transfer pricing study completed
  □ ESOP pool established and documented
  □ Audited financial statements prepared
  □ Tax opinion letter from qualified attorney
```

---

*This document is for planning purposes only. Consult a qualified tax professional for advice specific to your situation.*
*Tax laws change frequently. Review this document annually and after any major entity or revenue changes.*
