# Nodbusiness — Financial Controls & Internal Audit Framework

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **Updated 2026-12-31.** Use "Controls for now" below while the founder works alone. Sections 1 to 11 are for later, when there is
> a team; their billing rules now match the app.

> **⚠ Model correction (2026-12-05) — read before using any figure here.**
> Current facts: revenue is **business subscriptions only** —
> Premium ETB 700, Pro ETB 1,500 per month (USD $9 / $19 only for
> businesses outside Ethiopia), Enterprise custom (`backend/lib/subscriptionPlans.ts`).
> Free publishes one small website; Normal (ETB 100) is no longer sold (2026-12-22).
> Commission is **0%**, buyers pay sellers **directly**, Nodbusiness holds **no
> customer funds** and the **wallet is retired** (decision 2026-10-16,
> `docs/decisions/platform-model-decisions.md`). There is **no M-Pesa
> integration** (Telebirr/CBE Birr are reached only through Chapa, for
> subscriptions), **no template marketplace or featured-placement auction**,
> and **no patents filed** (`docs/patent/filings/FILING_TRACKER.md`).
> Prices such as $12/$19/$29/$49/$99, transaction-fee and marketplace revenue,
> and the ARR/LTV figures derived from them come from the retired model. The
> one model for all figures is now `investor-model.mjs` (2026-12-30).

> **The internal control system that keeps Nodbusiness's money safe, accountable, and audit-ready.**
> Every financial process has a control. Every control has an owner. Every deviation is escalated.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| CFO | Chief Financial Officer |
| CEO | Chief Executive Officer |
| AP | Accounts Payable — money the company owes |
| AR | Accounts Receivable — money owed to the company |
| SOC 2 | Service Organization Control 2 — security and financial audit standard |
| PCI-DSS | Payment Card Industry Data Security Standard |
| ERP | Enterprise Resource Planning — integrated business management software |
| KPI | Key Performance Indicator |
| SHA | Shareholders' Agreement |
| ESOP | Employee Stock Ownership Plan |
| OTP | One-Time Password |
| MFA | Multi-Factor Authentication |
| ACH | Automated Clearing House — US bank-to-bank transfer system |
| SWIFT | Society for Worldwide Interbank Financial Telecommunication |
| USD | United States Dollar |

---

## Controls for now (one founder)

One person cannot approve their own payment, so these rules rest on separate accounts, records and an outside check.

| Rule | How |
|---|---|
| Keep company money apart | One bank account for the company only, once it is registered. Before that, write down every cost you pay yourself |
| Keep proof | Save the receipt for every cost, with date, amount, currency and reason. Keep them for at least 10 years ([PwC](https://taxsummaries.pwc.com/ethiopia/corporate/tax-administration)) |
| Pay large amounts through a bank | The 2025 tax law does not allow cash above ETB 50,000 ([Chambers](https://chambers.com/articles/what-s-changed-under-ethiopia-s-new-income-tax-amendment-proclamation-no-1395-2025)) |
| Protect the logins | A strong password and two-factor sign-in on the bank, Chapa, Stripe and email |
| Check payment requests by phone | Call a number you already know before paying a new or changed bank account |
| Wait before a large payment | For anything above $500, wait one day and write why it is needed |
| Check income each month | Compare Chapa and Stripe payouts with the paid receipts in the app. Find the reason for every difference |
| Check costs each month | Compare the bank statement with your receipts, and spending with the plan |
| Know the runway | Money in the bank divided by the average monthly loss of the last 3 months |
| Outside check | An accountant looks at the books every 3 months and files the taxes |

Move to the sections below when a second person can approve payments.

---

## 1. Spending Authority Matrix

*For later, with a team. While there is no CFO, read "CFO" as the outside accountant or a board member.*

All purchases must follow the approval chain below. No exceptions.

| Amount | Who Can Approve | Process |
|--------|----------------|---------|
| Under $100 | Any team member | Expense report within 7 days |
| $100 – $500 | Team member + direct manager sign-off | Email approval + receipt |
| $500 – $2,000 | Department head approval | Written request + business justification |
| $2,000 – $10,000 | CEO approval | Email with cost-benefit analysis |
| $10,000 – $50,000 | CEO + CFO (or board observer) | Board communication required |
| Over $50,000 | Full board approval | Board resolution required |

**Rule:** Splitting a purchase into smaller amounts to avoid the approval threshold is grounds for immediate termination.

---

## 2. Bank Account Controls

### Account Structure
```text
Account 1: Operating Account (day-to-day spending)
  → Holds 2–3 months of operating expenses max
  → Used for payroll, contractor payments, subscriptions

Account 2: Revenue Collection Account
  → Stripe and Chapa payouts land here
  → Transfer to Operating Account weekly (or as needed)

Account 3: Reserve Account (restricted)
  → Holds 6+ months of runway
  → Requires CEO + CFO (or board observer) dual signature to access
  → Never used for day-to-day operations
```

### Transfer Controls
| Transfer Type | Limit | Approval |
|--------------|-------|---------|
| Internal transfer (revenue → operating) | Up to $50,000/week | CEO alone |
| Wire transfer to vendor | Up to $10,000 | CEO + email confirmation |
| Wire transfer to vendor | Over $10,000 | CEO + CFO (or board) |
| International wire | Any amount | CEO + CFO + 24-hour cooling period |
| New payee addition | Any amount | CEO approval + ID verification of payee |

### Access Controls
- Bank accounts accessible only via MFA (Multi-Factor Authentication)
- Debit/credit cards issued to team members have monthly limits set per role
- Engineering team: no financial system access
- All bank logins use company email, never personal email
- Bank statements downloaded and reconciled monthly

---

## 3. Revenue Recognition Controls

### Subscription Revenue
```text
Step 1: A seller pays. Birr plans are prepaid through Chapa for the months chosen; dollar plans
        renew by themselves through Stripe
Step 2: The payment provider tells the backend, which records the payment
Step 3: Monthly recurring revenue (MRR) at month end: for each paid subscription, take the amount
        really paid, take out VAT if the company is registered for it, and divide by the months it covers
        (a year is paid as 10 months; first sellers pay ETB 500 or 1,000 until 23 December 2027)
Step 4: Spread prepaid money over its months. A year paid today is not all this month's income
Step 5: Compare Chapa and Stripe payouts with the payments in the database, after their fees
Step 6: Find the reason for every difference before closing the month
```

### Template Marketplace Revenue

Not applicable: there is no template marketplace and Nodbusiness holds no
customer or developer funds (no escrow, no payouts). Add controls here only if
a marketplace is approved and built.

### Refunds
```text
All refunds require CEO or customer support manager approval
Refunds > $500 require CEO approval
All refunds logged with reason code for monthly refund rate analysis
Scope: subscription charges only. Order payments go buyer → seller directly,
so Nodbusiness cannot refund them. Terms: full refund within 14 days, then none
(docs/legal/REFUND_POLICY.md; proposed, owner and lawyer to confirm).
```

---

## 4. Accounts Payable Controls

### Vendor Payment Process
```text
Step 1: Vendor submits invoice to the finance contact (`CONTACT_EMAIL` in `frontend-next/lib/legalIdentity.ts` until a role address exists)
Step 2: Finance team logs invoice in accounting software
Step 3: Invoice matched against purchase order or approval email
Step 4: Payment approved per spending authority matrix
Step 5: Payment made via approved method (ACH, wire, or card)
Step 6: Payment recorded with invoice number, vendor ID, category
Step 7: Bank statement reconciliation confirms payment posted
```

### Approved Payment Methods
| Method | Use Case | Max per transaction |
|--------|---------|-------------------|
| Company credit card | Subscriptions, small tools | $2,000/month |
| ACH transfer | US vendors, recurring | Unlimited (with approval) |
| Wire transfer | International vendors, large | Unlimited (with approval) |
| PayPal / Wise | Freelancer micro-payments | $500 per transaction |
| Cash | Never | $0 (no cash transactions) |

### Contractor Payments
- All contractors must submit a signed contractor agreement before first payment
- Contractors paid on NET-30 terms (30 days after invoice)
- In Ethiopia: ask the accountant how much tax to hold back from each payment
- Only if a US company pays: a US freelancer paid $2,000 or more in a year needs a 1099 form (raised from $600 for payments
  from 2026), and a contractor abroad fills in a W-8BEN

---

## 5. Accounts Receivable Controls

### Subscription (auto-billed)
- **Birr plans (Chapa) do not renew by themselves.** The seller pays again before the paid time ends
- **Dollar plans (Stripe) renew by themselves.** If a payment fails, the app marks the plan "past due" and notifies the owner.
  Retries follow the Stripe account's settings
- **When the paid time ends** (Terms of Service 4.2): a website that fits Free moves to Free and stays online. A bigger one stays
  public for 24 hours, is then hidden, and is deleted on day 10. The owner is warned on days 3, 7 and 9

### Manual Invoicing (enterprise customers)
```text
Payment terms: NET-30 standard, NET-15 preferred
Invoice due date tracking: automated reminders at 7, 14, 30 days
Overdue > 30 days: CEO notified, account access suspended until paid
Overdue > 60 days: Referred to collections process
```

---

## 6. Payroll Controls

### Payroll Process
```text
Step 1: HR confirms headcount and any salary changes by 20th of month
Step 2: CEO approves payroll summary before processing
Step 3: Payroll processed via approved payroll provider
Step 4: Payroll taxes filed and remitted on schedule
Step 5: Pay stubs issued to all employees
Step 6: Payroll journal entry posted in accounting software
```

### Controls
- No new employee added to payroll without signed offer letter and ID verification
- Salary changes require CEO written approval
- Contractor vs. employee classification reviewed quarterly (misclassification is a legal risk)
- Payroll provider access restricted to HR lead and CFO (or CEO)

---

## 7. Equity and Cap Table Controls

### ESOP (Employee Stock Ownership Plan) Administration
```text
Cap table tool: Carta (recommended) or Pulley
All share issuances require board approval (written resolution)
ESOP grants documented within 30 days of grant date
Vesting tracked monthly — terminated employees' unvested shares cancelled within 90 days
Exercise window: 90 days after termination (standard); review per SHA
```

### Investor Share Administration
```text
All share issuances require:
  □ Board resolution
  □ Signed subscription agreement
  □ Updated cap table
  □ Updated SHA (if terms change)
  □ Legal counsel review
```

---

## 8. Expense Reimbursement Policy

### Eligible Expenses
| Category | Policy |
|---------|--------|
| Business travel (flights) | Economy class only; book 14+ days in advance |
| Business travel (hotels) | Up to $150/night in most cities; $250/night in NYC/SF/London |
| Meals (client entertainment) | Up to $75 per person; receipt + names of attendees required |
| Team meals | Up to $25 per person |
| Home office setup | Up to $500 one-time (approved by CEO) |
| Software tools | Must be on approved tools list; no personal accounts expensed |
| Conferences | CEO pre-approval required; budget allocated annually |

### Ineligible Expenses
- Alcohol (unless specifically approved for client entertainment)
- Personal items (clothing, gym, personal subscriptions)
- Fines, penalties, traffic violations
- Spouse/partner travel costs
- Cash advances

### Reimbursement Timeline
- Submit via accounting software within 30 days of expense
- Reimbursement processed with next payroll run
- Receipts required for all amounts over $25

---

## 9. Financial Reporting Controls

### Monthly Close Process
```text
By 5th of following month:
  □ All invoices entered and approved
  □ Bank accounts reconciled
  □ Stripe/Chapa revenue reconciled to database
  □ Payroll costs confirmed

By 10th of following month:
  □ P&L statement prepared
  □ KPIs calculated (MRR, CAC, churn, burn)
  □ Month-end report sent to CEO and board observer (if any)
  □ Variances > 15% from budget investigated and explained
```

### Quarterly Review
```text
  □ P&L reviewed with board
  □ Cash runway recalculated
  □ Projections updated for next 12 months
  □ Audit of expense categories for policy compliance
```

### Annual Audit
```text
Phase 1 (< $1M ARR): Internal review by CEO + external bookkeeper
Phase 2 ($1M–$5M ARR): Reviewed financial statements by CPA firm
Phase 3 (Series A+): Full audit by Big 4 or reputable CPA firm
```

---

## 10. Fraud Prevention Controls

### Internal Fraud Risks and Mitigations
| Risk | Mitigation |
|------|-----------|
| Employee creates fake vendor | All new vendors require ID verification + bank confirmation |
| Employee inflates expense reports | Random 10% audit of all expense reports monthly |
| Unauthorized bank transfers | Two people approve transfers over $10,000, as in sections 1 and 2 |
| Payroll ghost employees | HR headcount reconciled against payroll monthly |
| IP theft | All employees sign NDA and IP assignment at hire |
| Cap table manipulation | Cap table on Carta, board approval required for all changes |

### External Fraud Risks
| Risk | Mitigation |
|------|-----------|
| Phishing — CEO impersonation wire fraud | All wire transfers confirmed via phone call, never just email |
| Business email compromise (BEC) | MFA on all email accounts, payment policy training |
| Chargeback on a dollar subscription | Stripe Radar; keep the receipt and sign-in records |
| Fake invoices | PO matching process, vendor whitelist |

---

## 11. Financial Systems Access Control

| System | Who Has Access | Review Frequency |
|--------|---------------|-----------------|
| Bank accounts (full) | CEO, CFO | Quarterly |
| Bank accounts (view-only) | Board observer, external auditor | As needed |
| Stripe dashboard | CEO, Finance lead | Monthly |
| Accounting software (QuickBooks/Xero) | CEO, Finance lead | Full; Engineers: never |
| Cap table (Carta/Pulley) | CEO, Legal counsel, Board | Full; Employees: view own grants only |
| Payroll system | CEO, HR lead | Full; Employees: view own payslips |

---

*Maintained by: CEO (Phase 1), CFO (Phase 2+)*
*Review cycle: Quarterly, or after any financial incident*
*Last reviewed: 2026-12-31 — spending authority table in §1 supersedes the spending-authority rules in FINANCIAL_MODEL.md*
