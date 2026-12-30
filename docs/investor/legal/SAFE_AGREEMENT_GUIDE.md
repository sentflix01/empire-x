# Nodbusiness — SAFE Agreement Guide

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> Last reviewed: 2026-12-30

> **Classification:** Confidential
> **Purpose:** Understand SAFE notes before signing any with investors.
> SAFE = Simple Agreement for Future Equity — the most common pre-seed instrument.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| SAFE | Simple Agreement for Future Equity — pre-seed investment instrument that converts to equity at a future priced round |
| MFN | Most Favored Nation — clause giving a SAFE investor the same terms as any future better deal |
| YC | Y Combinator — world's most prestigious startup accelerator, creators of the SAFE instrument |
| VC | Venture Capital — professional investment firm funding high-growth startups |
| NDA | Non-Disclosure Agreement — confidentiality contract |
| ROFR | Right of First Refusal — right to purchase shares before they are offered to others |

---

## Before you use a SAFE

**Foreign investors in an Ethiopian company:** the investment law sets a minimum of about $200,000 for one project, or
$150,000 together with a local partner ([Chambers](https://chambers.com/practice-guides/guides/investing-in/ethiopia/law-and-practice)).
The rules changed in 2024 and 2025, so **a lawyer must confirm today's rule**. If it applies, small cheques from foreign or
diaspora investors may need another route, for example a company abroad.

**The 2025 startup law may change this.** Startup Proclamation No. 1396/2025 exempts *foreign startups and startup ecosystem
builders* from that minimum ([Mekdes & Associates, Jan 2026](https://www.legal500.com/intelligence/ethiopia/corporate-commercial-law/ethiopia%27s-new-startup-proclamation-no-1396-2025)).
The article does not say whether one foreign or diaspora person who invests in an Ethiopian startup is covered. **Ask the lawyer.**

Whether a SAFE is valid for an Ethiopian private limited company is also a question for the lawyer.
The standard form: [post-money SAFE with a cap](https://innovation.caltech.edu/documents/5785/Postmoney_Safe_with_Valuation_Cap.pdf).

---

## What Is a SAFE?

A SAFE is an agreement where an investor gives you money TODAY in exchange
for the right to receive equity in the FUTURE (when you raise a priced round).

No interest. No maturity date. No debt. Not a loan.
Just: "I give you $50,000 now. When you raise a seed round, I get shares."

**Created by Y Combinator in 2013. Now the standard pre-seed instrument worldwide.**

---

## Why Use SAFE Instead of Equity?

```text
Problem with giving equity directly at pre-seed:
  → You need to agree on a company valuation
  → At pre-seed, you have no revenue → hard to justify any valuation
  → Too early to price the company fairly

SAFE solves this:
  → Investor gives money now
  → Valuation is determined later (when you raise your seed round)
  → SAFE converts to equity at that point — at a discount or cap
  → Simple, fast, cheap to execute (2–3 page document, no negotiation needed)
```

---

## The 4 Types of SAFE (Know All of These)

### Type 1 — SAFE with Valuation Cap (Most Common)

```text
Investor gives: $50,000
Cap: $2,000,000 (the maximum valuation at which the SAFE converts)

How it converts:
  If seed round values company at $4,000,000:
    SAFE converts as if company is worth only $2,000,000
    → SAFE investor gets 2× more shares than seed investors for the same money
    → This rewards the early risk the SAFE investor took

Formula (simplified, PRE-money style — for intuition only):
  SAFE shares = Investment Amount / (Cap / Total Shares at conversion)

IMPORTANT: the current YC SAFE templates are POST-money SAFEs (since 2018).
With a post-money SAFE the investor's ownership right before the priced round is
  ownership = Investment / Post-money valuation cap
  e.g. $50,000 / $2,000,000 = 2.5%, and every later SAFE dilutes the founders,
  not the earlier SAFE holders. Use the post-money math when you model real terms.
  Example:
    $50,000 / ($2,000,000 / 10,000,000 shares) = 250,000 shares
    vs seed investor: $50,000 / ($4,000,000 / 10,000,000) = 125,000 shares
    SAFE investor gets 2× more shares → fair reward for early risk
```

**Recommended for Nodbusiness pre-seed.**

---

### Type 2 — SAFE with Discount (Less Common)

```text
Investor gives: $50,000
Discount: 20%

How it converts:
  At seed round, SAFE price = seed price × (1 - 20%) = 80% of seed price
  If seed price is $0.50/share, SAFE converts at $0.40/share
  SAFE shares: $50,000 / $0.40 = 125,000 shares
  vs seed investor: $50,000 / $0.50 = 100,000 shares
  SAFE investor gets 25% more shares
```

---

### Type 3 — SAFE with Cap + Discount (Best for investor, risky for founder)

```text
Investor gets BOTH the cap benefit AND the discount.
At conversion, they choose whichever gives them MORE shares.
→ Founders: try to avoid this. Use cap only.
```

---

### Type 4 — MFN SAFE (Most Favored Nation)

```text
No cap. No discount.
BUT: If you give better terms to any future SAFE investor,
the MFN holder automatically gets those same better terms.

Use case: Very early investors who believe in you but can't agree on terms.
Risk: Creates automatic obligations to future investors.
```

---

## Standard SAFE Terms to Negotiate

### Valuation Cap — Set It Right

```text
Too low cap: You give away too much equity to early investors
Too high cap: SAFE investors feel they're getting no discount → won't invest

How to set the cap:
  → Start from what the company can defend today, then check how much is sold
  → Do not take half of a hoped-for seed price: the seed round may not happen

Nodbusiness recommendation:
  → Accepted range (owner, 2026-12-30): $500K–$1.5M pre-money, which is a post-money cap of
    $600K–$1.6M for a $100K raise (6–17% sold)
  → Example: $100K at a $1.1M post-money cap = 9.1%
  → Always write "post-money" or "pre-money" next to the cap
```

### Pro-Rata Rights

```text
Definition: The right for SAFE investors to maintain their ownership %
in future rounds by investing again.

Example: Angel invests in your SAFE for 5%.
Pro-rata right means: In the seed round, they have the right to invest
enough to keep their 5% (not get diluted down to 3%).

→ GIVE THIS to significant angels ($25,000+)
→ It builds loyalty and signals you value them
→ Doesn't cost you anything unless they exercise it
```

### Information Rights

```text
Definition: Investors receive monthly or quarterly financial updates.
Standard: Quarterly financial reports to SAFE investors.
→ You should do monthly investor updates anyway (see INVESTOR_UPDATE_TEMPLATE.md)
```

---

## SAFE Conversion Example — Step by Step

```text
Scenario (same example as EQUITY_AND_CAP_TABLE.md, post-money SAFE):
  Before the SAFE: founder 8,000,000 shares + option pool 889,000 = 8,889,000
  You raise $100,000 on SAFEs with a $1,100,000 POST-money cap
    → For example Angel A $50,000, Angel B $30,000, friend $20,000, all on the same cap

  Later you raise a seed round: $500,000 at $4,000,000 pre-money

Step 1: ownership of the SAFE holders just before the seed round
    → $100,000 / $1,100,000 = 9.09%
Step 2: SAFE shares
    → 8,889,000 × 9.09% / (1 − 9.09%) = 888,900 shares (about $0.1125 each)
    → Angel A 444,450 | Angel B 266,670 | friend 177,780
Step 3: seed price
    → $4,000,000 / 9,777,900 shares (SAFE shares counted) = about $0.409
    → SAFE holders get about 3.6 times more shares for each dollar
Step 4: seed shares
    → 9,777,900 × $500,000 / $4,000,000 = 1,222,238

After the seed round (11,000,138 shares):
    Founder 72.7% | Option pool 8.1% | SAFE holders 8.1% | Seed 11.1%
    → No pool top-up is shown. One would lower the earlier holders.
```

---

## SAFE Red Flags (What to Refuse)

```text
❌ SAFE with no cap and no discount (investor gets free ride with no benefit for early risk)
❌ SAFE converting into debt if no priced round within X months (creates liability)
❌ SAFE with more than a 1× cash-out right. The standard form already works like 1× non-participating
   preferred stock: in a sale the investor gets the money back or the converted value, whichever is larger
❌ Board seat rights before conversion (SAFEs do not grant governance rights)
❌ Veto rights over future fundraising (investors should not be able to block future rounds)
❌ Automatic conversion at a low valuation trigger (creates forced dilution)
```

---

## SAFE Document Template

Download the official YC SAFE templates for free:
**https://www.ycombinator.com/documents**

Four versions available:
1. Valuation Cap, no discount (recommended for Nodbusiness)
2. Discount, no valuation cap
3. Valuation Cap and discount
4. MFN, no valuation cap, no discount

**These are attorney-drafted documents — for a Delaware C-corporation.** Nodbusiness is not
a Delaware corporation (the entity is unregistered/pending; the docs disagree on Ethiopian PLC
vs a future Delaware Inc. — see finance/TAX_STRUCTURE.md). A YC SAFE may not work for an
Ethiopian PLC without local adaptation: have counsel confirm the instrument before use.

---

## Process to Close a SAFE Investment

```text
Step 1: Investor agrees to invest (verbal or email confirmation)
Step 2: Your lawyer confirms the SAFE works for your company's country and this investor, and adapts it
        Then fill in: investor name, amount, cap (say "post-money")
Step 3: Both parties sign electronically (DocuSign free tier works)
Step 4: Investor wires money to your business bank account
Step 5: Update your cap table with the SAFE entry
Step 6: Send investor a signed copy + receipt of funds
Step 7: Record the investment in the cap table and the company's investment register
        (not in patent/filings/FILING_TRACKER.md, which tracks patents)

Time: signing takes a few days once the lawyer has approved the form. The first SAFE takes longer.
Cost: the template and signing tool are free. The lawyer is not: it is part of the $15,000 for
company and legal work in the pre-seed budget.
```

---

*This document is for educational and planning purposes.*
*Have your attorney review any SAFE before signing.*
