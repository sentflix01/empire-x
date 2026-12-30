# Nodbusiness — Due Diligence Checklist

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **Rebuilt 2026-12-30. Status: funding plan accepted by the owner (2026-12-30);
> growth cases and team cost are still assumptions.** Figures come from one model,
> `docs/finance/investor-model.mjs`, explained in [FINANCIAL_PROJECTIONS.md](../pitch/FINANCIAL_PROJECTIONS.md).
> Facts today: no paying customers; no registered company; no patents or trademarks filed. Revenue is
> **business subscriptions only**: Premium ETB 700, Pro ETB 1,500 a month (USD $9 / $19 outside Ethiopia),
> Enterprise by agreement (`backend/lib/subscriptionPlans.ts`). Commission is **0%** and buyers pay sellers directly.
> Older figures are kept under "History" and must not be used. A lawyer must review anything sent to an investor.

> Last reviewed: 2026-12-30

> **Classification:** Confidential
> **Purpose:** Every document an investor will request before closing.
> Prepare all of these BEFORE you start fundraising so you can close fast.
> Slow due diligence kills deals. Be ready.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| DD | Due Diligence — investor verification of all company information before investing |
| VC | Venture Capital — professional investment firm |
| NDA | Non-Disclosure Agreement — confidentiality contract required before sharing sensitive data |
| IP | Intellectual Property — patents, trademarks, copyrights, trade secrets |
| SAFE | Simple Agreement for Future Equity — pre-seed investment instrument |
| ESOP | Employee Stock Ownership Plan — option pool for employee equity |
| SHA | Shareholders Agreement — legal contract governing shareholder rights |
| SPA | Share Purchase Agreement — investment transaction document |
| TIN | Tax Identification Number — government-issued business tax ID |
| PLC | Private Limited Company — standard Ethiopian business structure |
| GDPR | General Data Protection Regulation — European Union data privacy law |
| WCAG | Web Content Accessibility Guidelines — international web accessibility standard |
| JWT | JSON Web Token — compact signed token used for user authentication |
| API | Application Programming Interface — how software systems communicate |
| TAM | Total Addressable Market — entire global market for the product |
| SAM | Serviceable Addressable Market — portion of TAM you can realistically reach |
| CAC | Customer Acquisition Cost — total cost to acquire one paying customer |
| LTV | Lifetime Value — total revenue from one customer over their lifetime |
| MAU | Monthly Active Users — unique users active at least once per month |
| MRR | Monthly Recurring Revenue — total subscription revenue in one month |

---

## What Is Due Diligence?

After a term sheet is signed, investors verify everything you've told them.
They will ask for documents. You provide them in a "data room" — a shared
folder (Google Drive or Dropbox) organized clearly.

**Timeline:** Usually 2–6 weeks. Longer if you're slow.
**Your goal:** Close in 2 weeks. Have everything ready before they ask.

---

## How to Organize Your Data Room

```text
Nodbusiness Data Room/
│
├── 01_Company/
│   ├── Certificate of Incorporation (country not decided yet)
│   ├── Articles of Association / Bylaws
│   ├── Board Resolutions
│   └── Registered Office + TIN
│
├── 02_Capitalization/
│   ├── Cap Table (current, fully diluted)
│   ├── All SAFE agreements signed
│   ├── Option pool documentation
│   └── Shareholder register
│
├── 03_Financial/
│   ├── Bank statements (last 6 months)
│   ├── Financial model + projections
│   ├── Revenue history (if any)
│   └── Expense history
│
├── 04_Legal_IP/
│   ├── Trademark filings + certificates
│   ├── Patent applications (provisional numbers)
│   ├── Copyright registrations
│   ├── License file from codebase
│   └── IP assignment agreements from all developers
│
├── 05_Team/
│   ├── Founder CVs / LinkedIn profiles
│   ├── All employee contracts
│   ├── All contractor agreements with IP assignment
│   ├── All NDAs signed
│   └── Option grant agreements
│
├── 06_Product/
│   ├── Product demo video (2–3 min)
│   ├── Screenshots of key features
│   ├── Technical architecture document
│   ├── Code review (see the rule below; not access to this repository)
│   └── Security documentation (encryption, auth, data storage)
│
├── 07_Market/
│   ├── Market size research (TAM/SAM/SOM)
│   ├── Competitor analysis
│   ├── Customer development interviews (if done)
│   └── Letters of Intent from potential customers
│
├── 08_Legal_Agreements/
│   ├── Terms of Service (live version)
│   ├── Privacy Policy (live version)
│   ├── Any customer contracts
│   └── Any vendor agreements
│
└── 09_Previous_Financing/
    ├── All previous investment documents
    ├── All SAFE agreements
    └── Any debt instruments
```

---

## Checklist — Prepare Each Item

### Company Documents
- [ ] Certificate of Incorporation (Ethiopian PLC registration certificate)
- [ ] Articles of Association (Memorandum of Association)
- [ ] TIN (Tax Identification Number) certificate
- [ ] Registered office address proof
- [ ] Board of Directors resolution authorizing fundraising
- [ ] If Delaware Corp: Certificate of Incorporation + Bylaws
- [ ] Lawyer's written answer on foreign investors: minimum capital, the exemption in Startup Proclamation 1396/2025, registration of the money, and share classes
- [ ] Startup certificate from the Ministry of Innovation and Technology, if the company applies for one

### Cap Table & Equity
- [ ] Cap table in Carta, Pulley, or Excel — fully diluted
- [ ] All SAFE agreements (signed copies)
- [ ] Founder share certificate(s)
- [ ] Founder vesting agreement
- [ ] Option pool resolution + any granted options
- [ ] Shareholder register (official record of all shareholders)

### Financial Records
- [ ] Business bank account statements (last 6 months)
- [ ] Revenue records (invoices, Stripe dashboard exports, etc.)
- [ ] Expense records (rent, salaries, subscriptions)
- [ ] Financial model with 3-year projections
- [ ] Current burn rate calculation

### Intellectual Property
- [ ] Trademark application receipt(s) with filing dates
- [ ] Provisional patent application numbers
- [ ] OriginStamp blockchain timestamp certificate (codebase)
- [ ] Code review: a guided screen share, or a separate export of the code. **Do not invite investors to this repository:** it also holds the valuation, negotiation, pay, patent and trade-secret documents
- [ ] IP assignment clause in all developer/contractor agreements
- [ ] LICENSE file from repository (proprietary license)
- [ ] List of all open-source dependencies + their licenses

### Team & HR
- [ ] Founder CV / resume (1 page)
- [ ] Co-founder CV (if applicable)
- [ ] All employee employment contracts
- [ ] All contractor/freelancer agreements (with IP assignment clause)
- [ ] All signed NDAs
- [ ] Any advisor agreements + equity grants
- [ ] Proof that no team member is a non-compete violation from previous employer

### Product & Technology
- [ ] 2–3 minute product demo video
- [ ] Screenshots of all major features
- [ ] Technical architecture document (high-level diagram)
- [ ] Security documentation:
  - Authentication method (JWT + HttpOnly cookies ✅)
  - Data encryption at rest (Supabase PostgreSQL ✅)
  - Data encryption in transit (HTTPS/TLS ✅)
  - Penetration testing (if done)
- [ ] Uptime/reliability record (if live)
- [ ] API documentation

### Market Validation
- [ ] Market size research with sources
- [ ] Competitive analysis (your honest assessment vs. competitors)
- [ ] Customer development interviews:
  - Who did you talk to?
  - What did they say about willingness to pay?
- [ ] Letters of Intent (LOIs) from potential customers
- [ ] Waitlist size and quality
- [ ] Any press coverage, awards, or recognition

### Legal & Compliance
- [ ] Terms of Service (live on website)
- [ ] Privacy Policy (live on website, GDPR compliant)
- [ ] Developer Agreement (for marketplace — even if not live yet)
- [ ] Seller Agreement
- [ ] Any existing customer contracts (signed)
- [ ] Proof of compliance: GDPR data export and deletion (`GET /api/auth/me/export`, `DELETE /api/auth/me`); no cookie banner is needed while only essential cookies are set (`legal/COOKIE_POLICY.md`)
- [ ] List of any pending litigation or disputes (even small ones)

### Previous Financing
- [ ] All previous investment documents
- [ ] All SAFE notes signed
- [ ] Any debt, loans, or convertible notes outstanding
- [ ] Any grants received + grant terms

---

## Common Due Diligence Questions Investors Ask

### About the Market
```text
Q: How did you calculate your market?
A: From the bottom up: 153,000 small businesses in Addis Ababa and 440,100 Telebirr
   merchants, at $4.47 a month before tax. Sources: finance/PRICING_RESEARCH.md.

Q: Why is this the right time?
A: More than half of the small businesses in Addis Ababa use no digital tool, while
   60.6 million people use Telebirr, so sellers can pay in birr by phone.

Q: Who is your ideal customer?
A: A shop, hotel or restaurant that needs orders or bookings, sells on Telegram or by
   word of mouth today, and has no technical skills.
```

### About the Product
```text
Q: What is your unfair advantage?
A: Three-layer answer:
   1. We combine a website, a business feed and direct orders in one place
   2. Direct buyer-to-seller payments with 0% commission — no platform fees on sales
   3. We built this — a working platform with backend, frontend and Playwright test
      suites run in CI (quote current counts from the repo, not from this file)

Q: How defensible is this?
A: Not very yet. We have no network effect today. The aim is that each business brings buyers
   and buyers find other businesses.
   Data moat: discovery ranking can improve with engagement data (not tuned yet).
   Patents: none filed (FILING_TRACKER.md); four concepts are drafted.
   (Do not claim a template marketplace or developer ecosystem: neither exists.)

Q: What's the biggest technical risk?
A: Scale — we're on Render + Vercel + Supabase which is sufficient for early stage but may need upgrading at 100K+ users.
   Mitigation: Architecture is cloud-agnostic. All data is in external services (Supabase database and Storage; Upstash Redis when configured) so we can migrate compute (Render → AWS/GCP) without moving the data. A move has not been tested.
```

### About the Team
```text
Q: Why are you the right person to build this?
A: Be specific. What experience, connections, or knowledge do you have that
   another founder would not? Don't be generic.

Q: What happens if the technical co-founder leaves?
A: The codebase is documented. We have an SOP. I am also technical.
   [Have a real answer — investors fear this]

Q: Have you worked together before?
A: [Honest answer about team history]
```

### About the Business Model and Financials
```text
Q: What does it cost to win a customer, and what is your churn?
A: Not measured: there are no paying customers. We plan at most $16 for each paying seller
   once channels work, but year 1 is about $350 in the normal case. We assume 6.1% leave each month.

Q: What are your unit economics?
A: Estimate, normal case: after tax, fee, hosting and the free websites beside it, a seller leaves
   $1.83 a month, or $30 over the time they stay. That is 1.9 to 1 against $16; the usual target is
   3 to 1. Before free websites it is $3.27, $54 and 3.3 to 1. Gross margin 73%.

Q: When do you break even?
A: Not on subscriptions alone: the model finds no break-even up to 100,000 businesses, because the
   team grows faster than the income. The pre-seed money tests a second source of income.

Q: How long does the money last?
A: $100,000 lasts about 24 months in the normal case, 15 months if the team costs double.

Q: What happens if a large competitor copies you?
A: It can happen. Our protection is sellers who get real orders, local payment and help in
   person. No patents are filed.

Q: Why this valuation?
A: $500,000–$1,500,000 before the money, open to discussion. It rests on a finished product
   and a clear first market, not on revenue.
```

---

## Data Room Tips

```text
1. Use numbered folders (01_, 02_) so files appear in logical order
2. Name files clearly: "Cap_Table_Nodbusiness_2026-08-15.xlsx" not "final.xlsx"
3. Share with named people only (Google Drive "Restricted" + each investor's email, view-only,
   with an access expiry and download/print disabled) or use a data-room tool. Never use
   "Anyone with the link": a forwarded link reaches people who never signed the NDA
4. Send the data room link ONLY after NDA is signed
5. Track who accesses what (Google Drive tracks views)
6. Remove access immediately if deal falls through
7. Never put actual secrets (algorithm code, algorithm weights) in the data room
8. Update the data room promptly when documents change
```

---

*This checklist is confidential. Prepare all items before any investor conversation.*
*A fully prepared data room signals professionalism and closes deals faster.*

---

## History (retired figures, do not use)

> Kept for the record under the "keep everything" rule. These figures assume prices and income that do not
> exist (the old $29–$99 plans, a template marketplace, featured placement) or have no source.

### About the Market
```text
Q: How did you calculate your TAM?
A: Cite sources. Use bottom-up analysis. "X million businesses × $Y average spend."

Q: Why is this the right time for this market?
A: Mobile internet adoption in Africa growing 20% annually. Digital payments
   infrastructure matured. COVID accelerated SMB digitization.

Q: Who is your ideal customer?
A: Small business owner with 1–50 employees, selling physical goods or services,
   currently using WhatsApp or word-of-mouth. No technical skills.
```


### About the Business Model
```text
Q: What is your CAC?
A: Currently $0 (organic only). Business-led growth — each business brings customers.
   Phase 2 paid CAC target: $30/business based on comparable platforms.

Q: What is your churn rate?
A: Pre-launch, no data. Target: <3% monthly based on high switching cost
   (businesses have published content, customer relationships, order history on platform).

Q: What happens if a large competitor (Shopify/Meta) copies you?
A: They would need to: (1) add a social feed to their commerce tool
   OR (2) add commerce to their social platform.
   Both are architecture changes requiring years. We'll have network effects
   and a data moat before either happens. Patent applications are planned but not yet filed.
```

### About Financials
```text
Q: How long does $1M last you?
A: 46 months at our current burn ($21,500/month at full team).
   At Month 18 we should hit $25K MRR — approaching break-even.
   Series A would be raised from a position of strength, not desperation.

Q: What are your unit economics?
A: CAC: $30 target | LTV: $696 (24-month retention × $29 avg ARPU) | LTV:CAC: 23:1
   Gross margin: 82% | Payback period: 1.2 months

Q: Why this valuation?
A: Comparable seed rounds in African SaaS: $2M–$8M pre-money.
   We are at the lower end because we have no revenue yet.
   But: We have a fully built platform (saves 18+ months dev time = $300K+ value)
   (patents and trademark not yet filed). $4M is conservative.
```
