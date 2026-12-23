# Nodbusiness — Monthly Investor Update Template

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> Last reviewed: 2026-12-05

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
> investor and finance documents also disagree with each other (Year-1 ARR of
> $90K, $230K and $300K). **Owner action:** rebuild one financial model as the
> single source of truth and regenerate these tables from it before sending
> this document to anyone. Figures below are kept only as history.

> **Classification:** Confidential
> **Purpose:** Send this to all investors and key advisors every month.
> Consistent updates build trust, keep investors engaged, and often lead
> to introductions, advice, and follow-on investment.
>
> **When to send:** First week of the following month (e.g., August update sent Sept 1–5)
> **Who receives it:** All SAFE holders, shareholders, board members, key advisors
> **Format:** Email + optionally a PDF attachment

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| MAU | Monthly Active Users — unique users active at least once per month |
| MRR | Monthly Recurring Revenue — total subscription revenue in one month |
| SAFE | Simple Agreement for Future Equity — pre-seed investment instrument |
| KPI | Key Performance Indicator — measurable value tracking business goal progress |
| MoM | Month over Month — comparing a metric to the previous month |
| D7 | Day 7 Retention — percentage of users still active 7 days after registration |
| D30 | Day 30 Retention — percentage of users still active 30 days after registration |
| CAC | Customer Acquisition Cost — total cost to acquire one paying customer |

---

## Why Monthly Updates Matter

```text
Most founders SKIP investor updates. This is a huge mistake.

Investors who receive regular updates:
  → Trust you more (you're transparent, not hiding problems)
  → Are more likely to make introductions
  → Are more likely to invest in the next round
  → Will support you in board votes
  → Will give you advice you didn't know you needed

Investors who DON'T receive updates:
  → Forget about you
  → Assume things are bad (silence = problems)
  → Are harder to reach when you actually need help
  → Are less enthusiastic in future fundraising
```

---

## The Update Structure (Keep It Under 500 Words)

```text
Subject line: Nodbusiness Update — [Month Year] | [One key metric]

Example: "Nodbusiness Update — August 2026 | 2,847 MAU (+18%)"

Why this subject line works:
  → Immediately shows progress (the key metric)
  → Investors scan dozens of emails — yours stands out with a number
  → Even if they don't read the full update, they see you're growing
```

---

## Email Template

```text
Subject: Nodbusiness Update — [Month] [Year] | [Key metric]

Hi [First name or "Everyone"],

Here's Nodbusiness's monthly update. As always, short and to the point.

━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 KEY METRICS
━━━━━━━━━━━━━━━━━━━━━━━━━━
Monthly Active Users: [X] ([+/-X% vs last month])
Published Showrooms:  [X] ([+/-X vs last month])
MRR:                  $[X] ([+/-X% vs last month])
Paying Businesses:    [X] ([+/-X vs last month])
Runway remaining:     [X months]

━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ WHAT WE ACCOMPLISHED THIS MONTH
━━━━━━━━━━━━━━━━━━━━━━━━━━
• [Achievement 1 — specific and measurable]
• [Achievement 2 — feature shipped, partnership, milestone]
• [Achievement 3 — user feedback, press, or operational win]

━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ WHAT'S NOT WORKING
━━━━━━━━━━━━━━━━━━━━━━━━━━
• [Honest challenge — what's harder than expected]
• [Specific thing you're trying to fix and how]

(This section builds MORE trust than the wins. Investors know things go wrong.
Hiding problems destroys trust when they eventually surface.)

━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 NEXT MONTH'S GOALS
━━━━━━━━━━━━━━━━━━━━━━━━━━
• [Goal 1 with specific target number]
• [Goal 2 with specific target number]
• [Goal 3 with specific target number]

━━━━━━━━━━━━━━━━━━━━━━━━━━
🙏 WHERE I NEED HELP
━━━━━━━━━━━━━━━━━━━━━━━━━━
1. [Specific ask — "Introduction to X type of investor"]
2. [Specific ask — "Know any [role] looking for work?"]
3. [Specific ask — "Feedback on our pricing page — link below"]

━━━━━━━━━━━━━━━━━━━━━━━━━━

Product update: [nodbusiness.app]
Questions or feedback: reply to this email

Thank you for your support.

[Your name]
Founder, Nodbusiness Technologies
[phone] | [email]
```

---

## Fictional Example (illustration only — NOT a real update)

> Every number, date and event in this example is invented to show the format.
> Nodbusiness has not reached these figures, received this coverage or filed any
> patent (see `docs/patent/filings/FILING_TRACKER.md`). Never send or quote it as real.

```text
Subject: Nodbusiness Update — [Month YYYY] | [N] MAU ([+X]%)

Hi everyone,

Short update on Nodbusiness's progress this month.

📊 KEY METRICS
Monthly Active Users: 4,200 (+31% vs September)
Published Showrooms:  187 (+42 this month)
MRR:                  $0 (paid tier not yet live — Phase 2 starts November)
Waitlist for paid:    94 businesses
Runway remaining:     14 months (at current burn)

✅ WHAT WE ACCOMPLISHED THIS MONTH
• Launched Stories feature — 20% of users post a story in their first week
• Fixed mobile layout issues on 6 pages (375px breakpoint — all clean now)
• First media coverage: Disrupt Africa featured Nodbusiness in their weekly newsletter
• Onboarded 3 content creators in Addis Ababa as Beta Pioneers (500–12K followers each)
• [Example milestone — e.g. "Signed first enterprise pilot"]

⚠️ WHAT'S NOT WORKING
• User retention: 40% of registered users are not returning after 7 days
  → We suspect the feed is not personal enough yet
  → Testing: sending push notification with "3 new showrooms near you" on Day 3
  → Early result: 12% re-engagement rate (will update next month)
• Business onboarding: 60% of showroom builders drop off before publishing
  → We're adding an "auto-publish" option and video walkthrough this month

🎯 NEXT MONTH'S GOALS
• 6,000 MAU (43% growth target)
• 250 published showrooms
• Onboard the first 100 waitlist businesses onto the Premium plan (ETB 700/mo)
• Fix the D7 retention problem (target: improve from 40% to 55%)

🙏 WHERE I NEED HELP
1. Intro to any seed-stage VC focused on Africa + marketplace — we plan to raise
   $500K in Q1 2027 and want to start conversations now
2. Anyone who knows a strong React developer available for part-time contract work?
3. If you use Nodbusiness yourself (or know businesses who should): share
   nodbusiness.app — word of mouth is our only growth channel right now

Try the latest build: nodbusiness.app
Feedback welcome — reply directly to this email.

[Founder Name]
Founder, Nodbusiness Technologies
+251 9XX XXX XXX
```

---

## What Makes a Great Update vs. a Bad One

| Great Update | Bad Update |
|-------------|------------|
| Specific numbers ("4,200 MAU") | Vague language ("good growth") |
| Honest about challenges | Only talks about wins |
| Short (under 500 words) | Long essay nobody finishes |
| Specific ask ("intro to X") | No ask or vague ask ("any help appreciated") |
| Sent consistently every month | Sent randomly or only when things are good |
| Shows momentum even if numbers are small | Hides slow periods |
| Proactively addresses big problems | Waits until investors ask |

---

## Metrics Dashboard to Track Monthly

Build a simple spreadsheet. Update it the 1st of every month.

| Metric | M1 | M2 | M3 | M4 | M5 | M6 | M12 | Target |
|--------|----|----|----|----|----|----|-----|--------|
| Registered Users | | | | | | | | 10,000 |
| Monthly Active Users (MAU) | | | | | | | | 10,000 |
| Published Showrooms | | | | | | | | 500 |
| Paying Businesses | | | | | | | | 100 |
| MRR | | | | | | | | $3,500 |
| D7 Retention % | | | | | | | | 50%+ |
| D30 Retention % | | | | | | | | 35%+ |
| MoM Growth % | | | | | | | | 20%+ |
| Cash Burn (monthly) | | | | | | | | |
| Runway Remaining | | | | | | | | 12+ months |

---

## Investor Communication Rules

```text
1. Send every month — even if numbers are bad
   → "We had a tough month — here's what happened and what we're doing"
   → This builds MORE trust than only updating when things are good

2. Reply to all investor emails within 24 hours
   → Even if just: "Got it — will respond fully by [date]"

3. Never surprise investors with bad news
   → If something major happens (key person leaves, technical issue, legal),
     tell investors BEFORE it becomes public
   → "I wanted to let you know directly before you hear elsewhere..."

4. Ask for specific help — not general support
   → "Can you introduce me to [specific person]?" converts much better than
     "Let me know if you can help with anything"

5. Celebrate investors publicly (when they want it)
   → LinkedIn post: "Excited to announce [investor] joined our pre-seed round"
   → Investors like public credit — it helps them too
   → Always ask permission before announcing an investment publicly

6. Share wins that aren't in the numbers
   → "A customer sent this message..." (screenshot)
   → "Our first international user signed up from [country]..."
   → Human stories make investors feel connected to the mission
```

---

*This template should be used every month without exception.*
*Consistency is the most important quality in investor communication.*
