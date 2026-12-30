# Nodbusiness — Equity Structure & Cap Table

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **Classification:** STRICTLY CONFIDENTIAL
> **Purpose:** Documents all share ownership, equity grants, option pools,
> and the capitalization table (cap table) for Nodbusiness Technologies.
> **Last Updated:** 2026-12-30
> **Example only.** No company is registered, so no shares exist. The numbers show how the maths works.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| SAFE | Simple Agreement for Future Equity — pre-seed investment instrument that converts to equity later |
| ESOP | Employee Stock Ownership Plan — reserved share pool for employee equity grants |
| MFN | Most Favored Nation — SAFE clause giving investor the same terms as any future better deal |
| ROFR | Right of First Refusal — right to buy shares before they are offered to anyone else |
| SHA | Shareholders Agreement — legal contract governing all shareholder rights and obligations |
| SPA | Share Purchase Agreement — legal document for a direct equity investment transaction |
| FMV | Fair Market Value — price a willing buyer and seller would agree on in a free market |
| VC | Venture Capital — professional investment firm funding high-growth startups |
| LP | Limited Partner — investor in a VC fund who is not actively involved in operations |
| IPO | Initial Public Offering — when a private company first lists shares on a stock exchange |
| PLC | Private Limited Company — standard Ethiopian/UK business structure with limited liability |
| HNW | High Net Worth — individual or entity with significant investable assets |
| MoM | Month over Month — comparing a metric to the previous month |

---

## 1. What Is a Cap Table?

A capitalization table (cap table) is a spreadsheet showing exactly who owns
what percentage of the company. It is the single most important financial
document in a startup.

Every founder, investor, employee with options, and advisor with equity
appears on the cap table. When you raise money, the cap table changes.
When you grant employee options, the cap table changes.

Investors will inspect this document in detail before investing. It must be:
- Accurate at all times
- Consistent with your shareholders register
- Maintained in the company's own documents (the country is an open owner decision: see `finance/TAX_STRUCTURE.md`)

---

## 2. Share Classes Explained

### Common Shares
- Held by founders and employees (via options)
- Last to receive money in a liquidation event
- Carry voting rights (1 share = 1 vote typically)
- You start with 100% common shares

### Preferred Shares
- Given to investors in exchange for their investment
- Have special rights over common shares:
  - **Liquidation preference** — investors get paid first if company is sold
  - **Anti-dilution protection** — protects against future down rounds
  - **Pro-rata rights** — right to invest in future rounds to maintain %
  - **Information rights** — right to receive financial reports
- Typically convert to common shares at IPO

### Option Pool (ESOP)
- Reserved shares for future employees and advisors
- Grants employees the right to buy shares at a fixed "strike price" in the future
- Vests over 4 years with 1-year cliff (standard)
- Example: Engineer joins, gets 1% options vesting over 4 years
  - After 1 year (cliff): 0.25% unlocks
  - Each subsequent month: 0.25/36 unlocks
  - After 4 years: full 1% vested

---

## 3. Nodbusiness Starting Structure

### At Incorporation (Today)

```text
Total authorized shares: 15,000,000
Issued and outstanding: 8,000,000 (reserve 7M: the seed example below needs 11.0M in total)

Share breakdown:
  Founder (you):        7,000,000 shares = 87.5% of issued
  Co-founder (if any):  1,000,000 shares = 12.5% of issued
  Option Pool reserved:         0 shares = 0% (create before seed round)

If solo founder:
  Founder:              8,000,000 shares = 100%
```

### Founder Vesting Schedule
Even as a founder, implement a 4-year vesting schedule on your own shares.
This protects investors (and you) if a co-founder leaves early.

```text
Standard founder vesting:
  Total shares: 7,000,000
  Vesting period: 4 years
  Cliff: 12 months (1,750,000 shares vest after 1 year)
  Monthly after cliff: 145,833 shares/month for 36 months

Why this matters: Investors REQUIRE this. Without founder vesting,
an investor won't fund you — they fear a founder leaving with 100%
of the equity right after funding.
```

---

## 4. Cap Table After Each Round

### Current State (Pre-Investment)

| Shareholder | Shares | % Ownership | Share Class |
|-------------|--------|------------|-------------|
| Founder | 8,000,000 | 100% | Common |
| **Total** | **8,000,000** | **100%** | |

---

### After Option Pool Creation (Before Pre-Seed)

Create a 10% option pool before raising any money.
Investors usually ask for it before they invest, because then only the founders are diluted.
A pool made after the round dilutes everyone. Agree on the smallest pool that covers planned hires.

```text
New shares issued for pool: 889,000
(To create 10% post-creation: 8,000,000 / 0.90 - 8,000,000 = 889,000)
```

| Shareholder | Shares | % Ownership | Share Class |
|-------------|--------|------------|-------------|
| Founder | 8,000,000 | 90.0% | Common |
| Option Pool (ungranted) | 889,000 | 10.0% | Reserved |
| **Total** | **8,889,000** | **100%** | |

---

### After Pre-Seed Round ($100K at $1M pre-money)

```text
Pre-money valuation: $1,000,000
Investment: $100,000
Post-money: $1,100,000
New shares to issue: 8,889,000 × ($100K/$1M) = 888,900 new shares
```

| Shareholder | Shares | % Ownership | Share Class |
|-------------|--------|------------|-------------|
| Founder | 8,000,000 | 81.8% | Common |
| Option Pool | 889,000 | 9.1% | Reserved |
| Pre-Seed Investors (incl. any friends & family in the same $100K) | 888,900 | 9.1% | Preferred A |
| **Total** | **9,777,900** | **100%** | |

Check: $100K / $1.1M post-money = 9.09%, and 888,900 / 9,777,900 = 9.09%.

---

### After seed round ($500K at $4M pre-money, example)

```text
Post-money: $4,500,000
Equity sold: $500K / $4.5M = 11.1%
New shares: 9,777,900 × ($500K / $4M) = 1,222,238 new preferred shares
(No pool top-up is shown. One would lower every earlier holder.)
```

| Shareholder | Shares | % Ownership | Share Class |
|-------------|--------|------------|-------------|
| Founder | 8,000,000 | 72.7% | Common |
| Option Pool | 889,000 | 8.1% | Reserved |
| Pre-Seed Investors | 888,900 | 8.1% | Preferred A |
| Seed Investors | 1,222,238 | 11.1% | Preferred B |
| **Total** | **11,000,138** | **100%** | |

**If the seed uses Y Combinator's post-money SAFE:** a $4M cap means $500K / $4M = **12.5%**, not 11.1%. To sell 11.1%, set the
cap at $4.5M. Always write "pre-money" or "post-money" next to the number.

**Share classes in Ethiopia:** the law knows preference shares, but they are rarely used in practice
([Addis Ababa University thesis](https://etd.aau.edu.et/items/8cdab5c6-086b-4e2b-9e32-d07efcde7449)), and a private limited company
can have only 2–50 shareholders ([Mondaq](https://www.mondaq.com/shareholders/1763736/how-to-register-a-company-in-ethiopia-step-by-step-legal-guide-2026)).
A lawyer must confirm whether these tables are possible.

---

## 5. SAFE Notes — How They Affect the Cap Table

SAFE (Simple Agreement for Future Equity) is the most common pre-seed instrument.
It is NOT equity yet — it is a promise to convert to equity in the future.

```text
How it works:
  1. Investor gives you $50,000 now
  2. No shares are issued yet
  3. When you raise your seed round (priced round), the SAFE converts
     to equity at a discount or valuation cap

SAFE terms to know:

  Valuation Cap ($1,000,000 cap):
  → The SAFE holder's shares are priced as if the company is worth $1M
    even if the actual seed valuation is $4M
  → They get MORE shares than seed investors for the same money
  → This rewards early risk-taking

  Discount Rate (20% discount):
  → SAFE converts at 20% below the seed round price
  → If seed price is $1/share, SAFE converts at $0.80/share
  → They get 25% more shares than seed investors

  MFN (Most Favored Nation):
  → If you offer better terms to a later SAFE investor, the MFN
    investor automatically gets those better terms too

Example SAFE conversion:
  SAFE: $50,000 with $1,000,000 cap
  Seed round: $4,000,000 pre-money / 10,000,000 shares = $0.40/share
  SAFE price: $1,000,000 / 10,000,000 shares = $0.10/share (simple pre-money cap)
  SAFE shares: $50,000 / $0.10 = 500,000 shares
  (vs seed investor who gets: $50,000 / $0.40 = 125,000 shares)
  → SAFE investor gets 4× more shares for same amount — reward for early risk
```

---

## 6. Employee Stock Options (ESOP) — How to Grant

```text
Standard option grant process:

1. Board approves the option pool (done at incorporation)
2. Hire an employee or advisor
3. Board resolves to grant X options at strike price Y
4. Strike price = Fair Market Value (FMV) at time of grant
   (For early-stage: typically $0.01–$0.10/share)
5. Options vest over 4 years (1-year cliff)
6. Employee signs option agreement

Example:
  Engineer joins, gets 100,000 options at $0.05 strike price
  After 4 years fully vested
  Company raises Series A — shares now worth $1.50/share
  Engineer's options value: 100,000 × ($1.50 - $0.05) = $145,000 profit
  
Key rule: Options are worthless if the company is not sold or goes public.
Be honest with employees about this.
```

---

## 7. Liquidation Preferences — Critical to Understand

When the company is acquired, who gets paid first?

```text
Scenario: Company acquired for $3,000,000
(Less than the $4,000,000 seed round valuation — a "down exit")

(Uses the $1M seed example kept under "History" below: seed holds 20%; the founder holds 8,000,000 of the
9,777,900 non-seed shares = 81.8%. Pre-seed preference is ignored for simplicity.)

With 1× non-participating liquidation preference (standard):
  Seed investors take the larger of $1,000,000 (1×) or converting (20% × $3M = $600K)
    → they take $1,000,000
  Remaining $2,000,000 goes to the other holders pro-rata
  Founder (81.8% of the rest): ≈ $1,636,000

With 2× participating liquidation preference (very investor-friendly):
  Seed investors take $2,000,000 first (2× their money)
  THEN 20% of the remaining $1,000,000 = $200,000 → $2,200,000 in total
  Remaining $800,000 goes to the other holders
  Founder (81.8% of the rest): ≈ $654,500 (60% less)

→ NEVER accept participating preferred with >1× liquidation preference.
→ STANDARD is 1× non-participating. Push for this.
```

---

## 8. Cap Table Management Tools

Use these tools to maintain your cap table professionally:

| Tool | Cost | Best For |
|------|------|---------|
| Carta (carta.com) | $2,400/year | Industry standard. Investors expect this. |
| Pulley (pulley.com) | $500/year | Cheaper Carta alternative. |
| Capbase (capbase.com) | $1,200/year | Bundles legal + cap table |
| Google Sheets | Free | Acceptable for pre-seed only |
| AngelList | Free | Pre-seed, integrated with fundraising |

**Recommendation:** Use Google Sheets now. Migrate to Carta before seed round.

---

*This document is confidential and must be updated after every equity event.*
*Share only with authorized investors after NDA is signed.*

---

## History (retired figures, do not use)

> Kept for the record under the "keep everything" rule. These figures are the earlier $1M seed and Series A examples. They are correct sums, but not the current proposal. They need
> more than the 10,000,000 shares that were authorised then.

### After Seed Round ($1M at $4M pre-money)

```text
Pre-money valuation: $4,000,000
Investment: $1,000,000
Post-money: $5,000,000
Equity sold: 20%
New shares: 9,777,900 / 0.80 × 0.20 = 2,444,475 new preferred shares
(An option-pool top-up is usually taken from the pre-money; it is left out here
to keep the arithmetic visible — it would lower every existing holder further.)
```

| Shareholder | Shares | % Ownership | Share Class |
|-------------|--------|------------|-------------|
| Founder | 8,000,000 | 65.5% | Common |
| Option Pool | 889,000 | 7.3% | Reserved |
| Pre-Seed Investors | 888,900 | 7.3% | Preferred A |
| Seed Investors | 2,444,475 | 20.0% | Preferred B |
| **Total** | **12,222,375** | **100%** | |

---

### After Series A ($4M at $12M pre-money)

```text
Equity sold: 25%
New shares: 12,222,375 / 0.75 × 0.25 = 4,074,125
Founder post-Series A: ~49% (before any pool top-up)
```

| Shareholder | Shares | % Ownership | Share Class |
|-------------|--------|------------|-------------|
| Founder | 8,000,000 | 49.1% | Common |
| Option Pool (granted + ungranted) | 889,000 | 5.5% | Reserved / options |
| Pre-Seed Investors | 888,900 | 5.5% | Preferred A |
| Seed Investors | 2,444,475 | 15.0% | Preferred B |
| Series A Investors | 4,074,125 | 25.0% | Preferred C |
| **Total** | **16,296,500** | **100%** | |

---
