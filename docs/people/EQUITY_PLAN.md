# Nodbusiness — Equity Plan

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **DRAFT TEMPLATE — not adopted (2026-12-05).** No company is registered yet
> (`frontend-next/lib/legalIdentity.ts`: "Business registration pending"), so there is
> no board, no plan and no shares. The entity and plan names below are placeholders.
> ISOs are a US tax instrument that only a US-taxed issuer can grant; they are not
> available from an Ethiopian company. Counsel must review before this is shown to
> anyone. See also the conflict note in `COMPENSATION.md` (DOC-098).

> **Classification:** Confidential — Internal Use Only
> **Version:** 1.0
> **Effective:** August 2026
> **Review:** Annual (Board Approval)
> **Last Updated:** 2026-12-05

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| 83(b) | IRS Section 83(b) Election |
| ESOP | Employee Stock Option Plan |
| FMV | Fair Market Value |
| ISO | Incentive Stock Option (US) |
| NSO | Non-Qualified Stock Option |
| RSU | Restricted Stock Unit |
| SAR | Stock Appreciation Right |
| SEC | Securities and Exchange Commission |

---

## 1. Plan Overview

| Element | Detail |
|---------|--------|
| **Plan Name** | [Placeholder — pending incorporation] Equity Incentive Plan |
| **Entity** | Not yet registered (pending incorporation; jurisdiction to be decided with counsel) |
| **Plan Administrator** | Board of Directors (delegated to Compensation Committee) |
| **Effective Date** | [Date of Board Adoption] |
| **Expiration** | 10 years from effective date |
| **Shares Authorized** | 15% of fully diluted (post-Series A) |
| **Share Class** | Common Stock (single class) |

---

## 2. Share Pool Allocation

| Phase | Total Authorized | Allocated | Available | % of FD |
|-------|------------------|-----------|-----------|---------|
| **Pre-Seed** | 10% | 10% | 0% | 10% |
| **Seed** | 15% | 12% | 3% | 15% |
| **Series A** | 15% | 12% | 3% | 15% |
| **Series B** | 15% | 12% | 3% | 15% |

**Pool Management:**
- **Top-ups:** Annual refresh (Board approval)
- **Anti-dilution:** Pro-rata participation rights for major holders
- **Recapture:** Expired/cancelled options return to pool

---

## 3. Eligibility

| Category | Eligible | Grant Type |
|----------|----------|------------|
| **Full-time Employees** | ✅ | ISO/NSO/RSU/Phantom |
| **Part-time Employees (≥20hrs)** | ✅ | NSO/RSU/Phantom |
| **Contractors (>6 months)** | ✅ | NSO/Phantom |
| **Advisors** | ✅ | NSO/Phantom |
| **Directors (Non-employee)** | ✅ | NSO/Phantom |
| **Consultants (<6 months)** | ❌ | Cash only |

---

## 4. Award Types

| Award Type | Jurisdiction | Tax Treatment | Use Case |
|------------|--------------|---------------|----------|
| **ISO** | US only (requires a US-taxed issuer) | Tax-deferred, AMT risk | US employees of a US entity |
| **NSO** | All | Ordinary income at exercise | All employees, contractors |
| **RSU** | US/EU | Ordinary income at vest | US/EU employees, late-stage |
| **Phantom Stock** | Ethiopia, others | Cash bonus at liquidity | Ethiopia, Africa, others |
| **SAR** | All | Cash at exercise | Alternative to options |

**Default (draft, counsel to confirm):** Phantom Stock for Ethiopia/Africa; ISO/NSO only if a US parent entity exists; RSU for US/EU late-stage.

---

## 5. Grant Guidelines

### 5.1 Initial Grants (Fully Diluted %)

| Role/Event | Grant Range | Vesting | Cliff |
|------------|-------------|---------|-------|
| **Founder/CEO** | 15-25% | 4 years | 1 year |
| **Co-Founders** | 10-20% | 4 years | 1 year |
| **First 10 Employees** | 0.5-2.0% | 4 years | 1 year |
| **Senior Hires (L4+)** | 0.5-1.5% | 4 years | 1 year |
| **Standard Hires (L1-L3)** | 0.1-0.5% | 4 years | 1 year |
| **Annual Refresh (Top 30%)** | 10-20% of initial | 4 years | None |
| **Promotion** | 25-50% of level delta | 4 years | None |
| **Advisors** | 0.1-0.25% | 2 years | Monthly |
| **Board Members** | 0.25-0.5% | 3 years | Monthly |

### 5.2 Grant Sizing Formula

```text
Grant % = Base % × Location Multiplier × Role Multiplier × Seniority Multiplier
```

| Factor | Multiplier |
|--------|------------|
| **Location** | Addis=1.0x, Nairobi=1.0x, Lagos=1.0x, Remote=1.0x |
| **Role** | Eng=1.0x, Product=0.9x, Design=0.9x, GTM=0.8x, Ops=0.7x, G&A=0.6x |
| **Seniority** | L1=0.5x, L2=0.75x, L3=1.0x, L4=1.5x, L5=2.0x, L6=2.5x, L7=3.0x |

---

## 6. Vesting & Exercise

### 6.1 Standard Vesting

| Schedule | Detail |
|---------|---------|
| **Standard** | 4 years, monthly after 1-year cliff |
| **Advisors** | 2 years, monthly vest, no cliff |
| **Board Members** | 3 years, monthly vest, no cliff |
| **Refresh/Promotion** | 4 years, no cliff |

### 6.2 Acceleration Triggers

| Trigger | Single | Double |
|---------|--------|--------|
| **Change of Control alone** | ❌ (no single-trigger by default) | — |
| **Change of Control + termination within 12 months** | — | ✅ (Founders/Executives) |
| **Involuntary Termination (w/o Cause)** | ✅ (12 months) | ✅ (12 months) |
| **Termination for Cause** | ❌ | ❌ |
| **Voluntary Resignation** | ❌ | ❌ |
| **Death/Disability** | ✅ (Full) | ✅ (Full) |

**Single Trigger:** Vesting accelerates on trigger event
**Double Trigger:** Requires both CoC + termination within 12 months

### 6.3 Exercise Mechanics

| Provision | Detail |
|-----------|--------|
| **Exercise Window** | 90 days post-termination (extendable to 10 years for 5+ yr tenure) |
| **Early Exercise** | Allowed (83(b) election supported) |
| **Cashless Exercise** | Available at liquidity events |
| **Cashless Sell-to-Cover** | Available at liquidity |
| **Transfer Restrictions** | Right of First Refusal (ROFR), Lock-up per financing |
| **Transfer to Family Trust** | Permitted (with Board consent) |

---

## 7. Equity Mechanics by Jurisdiction

| Jurisdiction | Instrument | Tax at Grant | Tax at Vest | Tax at Exercise | Tax at Sale |
|--------------|------------|--------------|-------------|-----------------|-------------|
| **Ethiopia** | Phantom Stock | None | None | Ordinary Income | Capital Gains |
| **Ethiopia (US Citizen)** | ISO/NSO | None (ISO) / Ordinary (NSO) | None | AMT (ISO) / Ordinary (NSO) | Capital Gains |
| **Kenya** | Phantom Stock | None | None | Ordinary Income | Capital Gains |
| **Nigeria** | Phantom Stock | None | None | Ordinary Income | Capital Gains |
| **Ghana** | Phantom Stock | None | None | Ordinary Income | Capital Gains |
| **South Africa** | Phantom Stock | None | None | Ordinary Income | Capital Gains |
| **US** | ISO/NSO/RSU | None/Ordinary | Ordinary (RSU) | AMT/Ordinary | Capital Gains |
| **EU** | RSU | None | Ordinary | N/A | Capital Gains |

---

## 8. Equity Pool Management

### 8.1 Pool Top-Up Schedule

| Event | Top-Up | Approval |
|-------|--------|----------|
| **Seed Close** | 15% FD | Board |
| **Series A** | Replenish to 15% | Board |
| **Annual Refresh** | 1-2% FD | Board (Annual) |
| **Promotion Pool** | 1% FD | Comp Committee |
| **Acquisition/Pool** | As needed | Board |

### 8.2 Pool Recapture

| Event | Shares Returned |
|-------|-----------------|
| **Option Expiration** | Full |
| **Forfeiture (Pre-vest)** | Full |
| **Cancellation** | Full |
| **Repurchase (CoC)** | Per agreement |

---

## 9. Liquidity Programs

### 9.1 Tender Offers

| Timing | Eligibility | Size | Price |
|--------|-------------|------|-------|
| **Annual (Post-Series A)** | Vested holders, 1+ yr tenure | 10-20% of vested | 409A FMV / 409A × 1.2 |
| **Pre-IPO** | All vested | Up to 25% | Preferred price |
| **Acquisition** | All | Per deal terms | Per deal terms |

### 9.2 Secondary Sales

| Restriction | Detail |
|-------------|--------|
| **ROFR** | Company + Major Investors |
| **Lock-up** | 180 days post-IPO |
| **Transfer Approval** | Board consent required |
| **Accredited Only** | Yes (Reg D) |

---

## 10. Administration

### 10.1 Plan Administrator

| Role | Responsibility |
|-------|----------------|
| **Board** | Plan adoption, pool top-ups, C-level grants |
| **Comp Committee** | Grant approvals, pool top-ups, refresh, promotions |
| **CEO** | Grants up to 0.5% (delegated) |
| **People Ops** | Administration, tracking, communications |
| **Carta/Pulley** | Platform (cap table, grants, exercises) |

### 10.2 Required Approvals

| Action | Approval Required |
|--------|-------------------|
| **New Hire Grant (≤0.5%)** | CEO |
| **New Hire Grant (>0.5%)** | Comp Committee |
| **Refresh/Promotion** | Comp Committee |
| **C-Level / VP** | Board |
| **Pool Top-Up** | Board |
| **Plan Amendment** | Board + Shareholder (>5% change) |

---

## 11. Compliance & Reporting

| Filing | Frequency | Deadline | Owner |
|--------|-----------|----------|-------|
| **Form D (US)** | Per financing | 15 days post-close | Legal |
| **409A Valuation** | Annual + material events | Annual | CFO + 409A Provider |
| **Rule 701 (US)** | Rolling 12 months | Cap: greater of $1M, 15% of assets, or 15% of the class; extra disclosure above $10M | Legal (counsel to confirm) |
| **Ethiopia Securities** | Per grant | As required | Legal |
| **Annual Report (Ethiopia)** | Annual | Fiscal year end | Finance |
| **Option Exercise Reports** | Per exercise | Real-time | Carta/Pulley |
| **Insider Reporting (SEC)** | Per transaction | Form 4 | Legal |

---

## 12. Tax Considerations

### 12.1 Ethiopia

| Aspect | Treatment |
|--------|-----------|
| **Grant** | No tax |
| **Vest** | No tax (phantom) |
| **Exercise/Liquidity** | Likely employment income (Schedule A, progressive rates up to 35%) — counsel to confirm |
| **Withholding** | Employer withholds at the Schedule A rate (needs verification by Ethiopian tax counsel) |
| **Social Security** | Not applicable to equity gains |

### 12.2 US (Employees)

| Event | ISO | NSO | RSU |
|-------|-----|-----|-----|
| **Grant** | None | None | None |
| **Vest** | None | None | Ordinary Income (FMV) |
| **Exercise** | AMT (spread) | Ordinary Income (spread) | N/A |
| **Sale (Qualifying)** | LTCG | LTCG | LTCG |
| **Sale (Disqualifying)** | Ordinary Income | Ordinary Income | Ordinary Income |

### 12.3 83(b) Election

| Election | Deadline | Benefit |
|----------|----------|---------|
| **Early Exercise** | 30 days from the exercise (transfer of shares), not from grant | Start capital gains clock, avoid ordinary income at vest |
| **RSU** | Not applicable | N/A |

**Recommendation:** Encourage early exercise + 83(b) for all early employees.

---

## 13. Communication & Education

| Program | Frequency | Audience |
|---------|-----------|----------|
| **New Hire Equity Orientation** | Per hire | New hires |
| **Annual Equity Workshop** | Annual | All employees |
| **Tax Workshop** | Annual (Jan) | All option holders |
| **Liquidity Event Prep** | Pre-event | Vested holders |
| **Carta/Pulley Access** | Always | All holders |

---

## 14. Plan Amendments

| Amendment Type | Approval |
|----------------|----------|
| **Minor (admin)** | Comp Committee |
| **Pool Increase** | Board |
| **New Award Type** | Board |
| **Material Change** | Board + Shareholder (>5% pool change) |
| **Termination** | Board + Shareholder |

---

*Confidential. For Nodbusiness Technologies internal use only.*