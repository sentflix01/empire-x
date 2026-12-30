# Nodbusiness — Investor FAQ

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
> **Purpose:** Prepared answers to every question investors ask.
> Know these cold before any investor meeting.
> The best founders answer investor questions in 30 seconds or less.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| MAU | Monthly Active Users — unique users active at least once per month |
| MRR | Monthly Recurring Revenue — total subscription revenue in one month |
| ARR | Annual Recurring Revenue — total subscription revenue over 12 months |
| TAM | Total Addressable Market — entire global market for the product |
| SAM | Serviceable Addressable Market — portion of TAM you can realistically reach |
| CAC | Customer Acquisition Cost — total cost to acquire one paying customer |
| LTV | Lifetime Value — total revenue from one customer over their lifetime |
| VC | Venture Capital — professional investment firm funding high-growth startups |
| SAFE | Simple Agreement for Future Equity — pre-seed investment instrument |
| SMB | Small and Medium-sized Business |
| AI | Artificial Intelligence |
| API | Application Programming Interface — how software systems communicate |
| IP | Intellectual Property — patents, trademarks, copyrights, trade secrets |
| CAGR | Compound Annual Growth Rate — year-over-year growth rate |
| NPS | Net Promoter Score — measure of customer satisfaction and loyalty |
| IPO | Initial Public Offering — when a company first lists shares on a stock exchange |

---

## Category 1 — The Market

**Q: How big is the market?**
```text
We count from the bottom up.
Addis Ababa has about 153,000 small businesses. If all paid, that is $8.2M a year.
6% paying would be about 9,180 sellers and $490K a year.
Ethiopia has 440,100 Telebirr merchants. 1% paying would be about $236K a year.
The two groups overlap. Other countries come later and are not counted.
```

**Q: Why Africa? Why not start in a bigger market?**
```text
1. We know this market: the payment methods, the language and how sellers work today.
2. The need is clear: more than half of the small businesses in Addis Ababa use no digital tool.
3. We can visit the first sellers in person, which a foreign company cannot easily do.

We start in Addis Ababa. Other cities, sellers abroad and other countries come after proof.
```

**Q: What's your unfair advantage against a US competitor entering Africa?**
```text
1. Payment fit: buyers pay sellers directly by bank transfer, Telebirr or cash,
   and sellers pay us in birr through Chapa.
2. Price: ETB 700–1,500 a month, below Wix and Shopify.
3. Closeness: we can help sellers in person and in Amharic.

These are advantages, not walls. Ethio Telecom sells a web builder in birr, and
Jiji Ethiopia already has buyers. We have no network effect yet.
```

---

## Category 2 — The Product

**Q: What problem does Nodbusiness solve that WhatsApp doesn't already solve?**
```text
WhatsApp and Telegram are for talking to people who already know you.
Nodbusiness adds a website the seller owns, a catalogue, reviews, and a feed,
map and search where new buyers can find the business.

They work together: a seller can put a WhatsApp or Telegram button on the website.
We do not send WhatsApp notifications.
```

**Q: How is this different from a basic website builder?**
```text
Five differences:

1. Discovery layer: a website from a builder has to find its own visitors.
   A Nodbusiness website can also be found in our feed, map and search. This
   only helps once enough buyers use them, and we have not proved that yet.

2. Community: Users follow businesses, comment, share, and engage.

3. Commerce integration: direct orders, delivery choices and receipts are built in.
   Buyers pay the seller directly; we do not process the payment.

4. Mobile-first: made to be built and used on a phone.

5. (Roadmap, deferred) Tasks and gigs are not built; see
   `docs/product/POST_LAUNCH_FEATURES.md`.
```

**Q: Why won't Facebook or Instagram just add this feature?**
```text
They could. It is a real risk, and they already have the buyers.

What we do differently: a full website the seller owns, direct orders with local
payment methods, and no commission. Our protection has to be sellers who get
real orders from us. We have not proved that yet.
```

---

## Category 3 — Business Model

**Q: Why would someone pay when free alternatives exist?**
```text
Our prices are ETB 700 and ETB 1,500 a month ($9 and $19 outside Ethiopia).

One website is free. Paid plans add more products, more section types, analytics,
bulk import and discount codes. Pro adds staff booking and deposits.
ETB 700 is less than the price we saw for the Ethio Telecom web shop (ETB 956),
but more than its simple website (ETB 478). Check both prices by hand.

We do not know yet how many sellers will pay. We expect 3% to 10%, from similar
products. Current number of paying sellers: 0 [update from live data].
```

**Q: How do you prevent businesses from building their showroom then canceling?**
```text
We cannot, and we should not make leaving hard. Sellers can export their data.

They stay if they get orders. Reviews, followers and order history also make
staying useful. Similar products lose about 6% of payers a month, so our model
assumes a paying seller stays about 16 months. We will measure it.
```

**Q: What is your customer acquisition cost (CAC)?**
```text
Not measured yet. We have no paying customers.

Our planned limit is $16 for each paying seller. After hosting and the free websites
beside it, a seller brings about $30 over the time they stay, so 1.9 times that cost.
The usual target is 3 times. To reach it we must win sellers for about $10, get
more of them to pay, or sell something else as well.

In year 1 the real cost will be far higher, about $350 for each new paying seller,
because we spend at least $1,000 a month while we learn what works.

That is too little for wide paid advertising, so we use visits, referrals,
Telegram and trade associations.
```

---

## Category 4 — Competition

**Q: What happens when Shopify decides to build a social layer?**
```text
Shopify is far larger than us (over $11B income in 2025) and already sells in Africa.
We will not win on features or money.

We can win with sellers it does not serve well: people who need a birr price,
direct local payment, Amharic help and buyers, not only a shop page.
```

**Q: Are you worried about local copycats?**
```text
Yes, it is possible to copy us. No patents are filed, and the ideas may already
count as public, so a lawyer must say what can still be protected.

Our protection is to be first with sellers who get real orders, and to stay close to them.
```

---

## Category 5 — Team

**Q: You're a solo founder. Isn't that a red flag?**
```text
Many investors prefer teams. It is a fair concern.

1. The product is built and running as a demo, so I can deliver.
2. The first hire with this money is [role].
3. My advisors are [names, only with their permission].
4. Everything is documented, so another developer can take over.
```

**Q: What do you do if this company fails?**
```text
Give a real answer:

"I will know early. If by month 12 we do not have [number] paying sellers, or no
second source of income sells, I will change the plan and tell you.
Sellers can export their data, and I will close things properly if it comes to that."
```

**Q: Have you done this before?**
```text
If no: Be honest and redirect to evidence.
"This is my first company. But I've [relevant experience].
More importantly, I've already proven execution — this platform is built
and working. That matters more than previous startups."

If yes: Share specifically what you learned from previous ventures.
```

---

## Category 6 — Financials & Risk

**Q: What's your biggest risk?**
```text
"That subscriptions alone do not pay for a team. Our own model shows it, even in the good case.

The second risk is sellers who publish a website and get no orders, and then leave.

What we do about it:
1. Test other income early: Enterprise contracts, paid set-up help, sellers abroad.
2. Help the first 50 sellers by hand (planned) and measure their orders.
3. Hire slowly, because the team is our largest cost."
```

**Q: What if you can't raise a Series A after this seed?**
```text
"A Series A is not in our plan. We raise $100,000, which lasts about 24 months in
the normal case and 15 months if the team costs double.

Subscriptions alone do not break even in our model at any size we tested, because
the team grows with the number of sellers. So we need other income as well.
If it does not come, we stay small instead of waiting for a round."
```

**Q: How do you handle currency risk? (Revenue in ETB, costs in USD)**
```text
"The risk is ours. Sellers in Ethiopia pay in birr, and hosting is paid in dollars.

If the birr loses 25%, the money needed over three years rises only from
$167K to $172K, because income is still small. The effect grows with sales.
We review birr prices every 6 months. Sellers abroad pay in dollars.

Changing birr into dollars depends on bank and National Bank of Ethiopia rules.
Our lawyer and bank must confirm what we can do."
```

---

## Category 7 — The Deal

**Q: Why are you raising now?**
```text
"The product is built. We now need proof of what sellers will pay for.

$100,000 over 18 months:
  Team $36,000 | Marketing and visits $18,000 | Company and legal $15,000
  Hosting $7,000 | Buffer $24,000

At the end we will know: how many sellers pay, how long they stay, what it
costs to win one, and which second source of income sells."
```

**Q: Why this valuation?**
```text
"We propose $500,000 to $1,500,000 before the money, and we are open to discussion.

There is no revenue to base it on. The price rests on a finished product, a clear
first market and a founder who can build. We have no patents, trademarks or
paying customers, and the price is low for that reason."

[Add comparable deals only with a dated public source for each.]
```

**Q: What is your exit strategy?**
```text
"We want to build a profitable, independent company. We promise no exit and no date.

Companies that could be interested one day: payment companies, telecoms and
website or shop platforms that want sellers in this market. We have talked to none of them."
```

---

## The Golden Rules for Investor Meetings

```text
Before the meeting:
  → Research the investor: know their portfolio, their thesis, their background
  → Know your numbers cold: MAU, MRR, CAC, LTV, churn, runway, growth rate
  → Prepare a specific ask from THIS investor (intro, advice, investment)

During the meeting:
  → Listen more than you talk in the first 10 minutes
  → Answer directly — never give a non-answer
  → Show genuine excitement (investors bet on passionate founders)
  → If you don't know something: "I don't know, I'll find out by [date]"
  → End with: "Based on what you've heard, do you have any concerns?"

After the meeting:
  → Send a thank-you email within 24 hours
  → Include: what you discussed, what you'll send them, next step
  → Follow up on every promise within the timeline you committed
  → Ask: "Is there anyone else you think I should talk to?"

Never:
  → Lie or exaggerate metrics — investors do reference checks
  → Be defensive about concerns — "That's a great concern. Here's how we think about it..."
  → Give up equity verbally without written documentation
  → Discuss terms before they've seen the full pitch
```

---

*This FAQ is a living document. Add new questions after every investor meeting.*
*The best preparation is doing 20 practice pitches before the real meetings.*

---

## History (retired figures, do not use)

> Kept for the record under the "keep everything" rule. These figures assume prices and income that do not
> exist (the old $29–$99 plans, a template marketplace, featured placement) have no source,
> or were wrong.

**Q: How big is the market?**
```text
TAM: $24B global SMB website builder + marketplace market.
SAM: $1.2B for Africa + diaspora, growing at 28% CAGR.
SOM: $12M ARR is our 5-year capture target — 1% of SAM.

The more compelling number: 400 million SMBs globally have no digital presence.
We make it affordable and easy to have one: a small website is free and paid plans start at ETB 700/month.
```

**Q: Why Africa? Why not start in a bigger market?**
```text
Three reasons:
1. First-mover advantage: No platform owns this space in Africa yet.
   Shopify, Wix, and Squarespace have <5% market penetration in Africa.

2. Network effects work faster in underserved markets: Each business we add
   brings their customers. In a market with no existing solution, adoption
   accelerates faster than in saturated markets.

3. We understand this market: We know the local payment methods (Telebirr,
   M-Pesa), the language, the business culture, and the specific pain points.

Our global strategy: Africa first, then diaspora communities worldwide,
then full global expansion via developer marketplace (Phase 3).
```

**Q: What's your unfair advantage against a US competitor entering Africa?**
```text
Four moats:

1. Local payments fit: buyers pay sellers directly with the methods they
   already use (bank transfer, Telebirr, cash), and businesses pay us in ETB
   through Chapa. No M-Pesa integration exists yet (Kenya is a later market).

2. Local trust and culture: Businesses trust a platform built by and for
   their market. A US company entering needs years to build this trust.

3. Network effects (goal): every published showroom adds to a discovery
   network. Target: 500 showrooms — state current numbers only from live data.

4. Price point: We can price for the market. A US company with US cost
   structures cannot profitably serve ETB 700–1,500/month (USD $9–$19) customers.
```

**Q: What problem does Nodbusiness solve that WhatsApp doesn't already solve?**
```text
WhatsApp solves communication. It doesn't solve discovery.

A business on WhatsApp can message existing customers.
But: New customers cannot FIND that business. There is no searchable directory.
There is no catalog. There is no payment integration. There is no professional presence.

Nodbusiness solves the discovery problem: Any customer anywhere can find
a business, see their full product catalog, read reviews, and pay —
without ever needing the business's WhatsApp number.

WhatsApp is a messaging tool. Nodbusiness is a business platform.
They complement each other — we integrate with WhatsApp for notifications.
```

**Q: Why won't Facebook or Instagram just add this feature?**
```text
They might. This is a real risk. Our response:

1. They tried and failed: Facebook Marketplace and Instagram Shopping exist.
   They don't solve the "build a professional website" problem.
   They show products in a feed — not a full showroom/website experience.

2. We're faster: By the time they build this (18–24 months minimum),
   we'll have network effects, developer ecosystem, and data moat.

3. Trust: Small businesses in Africa don't trust Meta after years of
   algorithm changes killing organic reach. We're building trust by design.

4. Regulation risk: Meta faces regulatory scrutiny globally. 
   A local platform has less regulatory overhead.

The real question is: can we build a strong enough moat before they copy?
We believe yes — local fit, network effects and the direct-payment model. No patents are filed yet (`docs/patent/filings/FILING_TRACKER.md`).
```

**Q: Why would someone pay $29–$99/month when free alternatives exist?**
```text
Same reason 4 million businesses pay Shopify $29–$299/month
when they could use a free website.

Free tier gives enough to attract users and prove value.
Paid tier removes limitations (branding, products, analytics) that
growth-oriented businesses hit within 30–90 days.

Key insight: Our target customer is not "I want a website."
Our target customer is "I want customers." They'll pay for discovery and sales.

Evidence: We have [X] businesses on our waitlist for paid access
before we've even launched the paid tier.
[Update with real number when available]
```

**Q: How do you prevent businesses from building their showroom then canceling?**
```text
High switching cost architecture:
1. All customer relationships live on Nodbusiness (followers, order history, reviews)
2. Published showroom URL is indexed by search engines — losing it hurts SEO
3. (Roadmap) A template ecosystem could add switching cost; it is not built
4. Order history, payment accounts and receipts all live in the business profile
5. Customer base: their customers are used to finding them on Nodbusiness

Our target churn: <3% monthly (industry average for SMB SaaS: 2–5%)
Payback period: 1.2 months (making churn economics very forgiving)
```

**Q: What is your customer acquisition cost (CAC)?**
```text
Phase 1: $0 CAC (organic only)
Mechanism: Every business brings their own customers to the platform.
Each customer then discovers other businesses organically.
Viral coefficient target: 1.5 (each user brings 1.5 more)

Phase 2 blended CAC target: $30/business
Channels: App store (ASO), LinkedIn ads, referral program

LTV at $29/month × 24-month average lifetime = $696
LTV:CAC = 696/30 = 23:1 (industry benchmark: >3:1 is good, 23:1 is excellent)
```

**Q: What happens when Shopify decides to build a social layer?**
```text
We will have a 5-year head start on network effects.

But more importantly: Our architecture is fundamentally different.
Shopify is built around inventory management → checkout → payments.
Nodbusiness is built around social graph → discovery → commerce.

These are different architectural philosophies. Shopify adding a "follow"
button doesn't make them Nodbusiness — it requires rebuilding their core loop.

Also: Shopify's smallest plan is $29/month, requires a laptop to set up,
and has no social discovery layer. Our free tier beats their paid tier
for the businesses we serve.
```

**Q: Are you worried about local copycats?**
```text
Copycats are evidence of market validation — not a threat.

What protects us:
1. Network effects: First platform to 10,000 users wins. That's our focus.
2. Patents: none filed yet; filing is planned (`docs/patent/filings/FILING_TRACKER.md`).
3. (Roadmap) Developer ecosystem — not built.
4. Data moat: discovery and search improve with more businesses and orders.

We welcome competition. It means the market is real.
```

**Q: You're a solo founder. Isn't that a red flag?**
```text
Honest answer: Many investors prefer teams. It's a fair concern.

My response:
1. The platform is already built — I've demonstrated I can execute alone.
   252 tests passing, 0 TypeScript errors, 28 migrations — shipped.

2. I'm actively recruiting a technical co-founder / CTO.
   We will use [X% of the seed round] for this hire.

3. Solo founders have succeeded: Bezos (Amazon), Musk (original SpaceX CEO),
   Tobi Lütke (Shopify). It's harder but not disqualifying.

4. I have advisors who fill team gaps:
   [Name — technical] | [Name — market] | [Name — fundraising]
```

**Q: What do you do if this company fails?**
```text
This is a trap question. There is only one right answer:

"I'm not thinking about failure. I'm thinking about what I need to do
to make this succeed. The only scenario I'm planning for is success."

(Then briefly mention resilience if pushed: "I've faced [relevant challenge]
before. I know how to adapt and push through difficult periods.")
```

**Q: What's your biggest risk?**
```text
Honest answer builds trust. Pick the real risk, not a fake weakness.

"Our biggest risk is user retention in Phase 1.
If businesses publish a showroom but don't see customer traffic in the
first 30 days, they'll churn before we can prove value.

We're mitigating this by:
1. Mandatory 'launch boost' — every new showroom gets featured in the
   discovery feed for 7 days (free promotional push)
2. Email sequence: Day 1, 3, 7, 14 — tips to drive showroom traffic
3. 'First sale guarantee' — we personally help the first 50 businesses
   get their first customer through the platform

This is the bet: if we nail early retention, the rest follows."
```

**Q: What if you can't raise a Series A after this seed?**
```text
"We won't need to.

At $25,000 MRR (our Series A trigger), our gross margin is 82%.
At that run rate, we have positive contribution margin.
With our burn rate of $21,500/month and $1M seed, we have 46 months runway.

By Month 18, we should be approaching cash-flow positive.
Series A is a choice to accelerate, not a survival requirement."
```

**Q: How do you handle currency risk? (Revenue in ETB, costs in USD)**
```text
"We price in local currency and USD simultaneously.

Subscription plans priced in both:
  → Ethiopian customers: ETB-denominated (protected from currency risk)
  → International customers: USD-denominated (our natural hedge)

As we expand globally, USD revenue grows as a percentage of total —
which means currency risk DECREASES as we scale.

Short term, we hold minimal ETB reserves, converting to USD promptly
after payment processing."
```

**Q: Why are you raising now?**
```text
"The platform is built and proven technically. What we need is fuel.

Specifically:
→ $40,000 of this raise goes to legal/IP protection (before launch,
   so patents protect our innovations from Day 1)
→ $200,000 goes to engineering to build Phase 2 features (developer marketplace)
   that unlock our second revenue stream
→ $150,000 goes to user acquisition to hit 10,000 MAU — our Series A signal
→ Remaining for operations and 6-month buffer

We could bootstrap to 500 users. But the window for first-mover advantage
is open NOW. In 18 months, a funded competitor could appear.
We'd rather move fast."
```

**Q: Why this valuation?**
```text
"$[X]M pre-money is conservative relative to comparable deals.

Evidence:
→ Comparable Africa SaaS seed: $2M–$8M pre-money (we're at $[X]M)
→ Fully built platform = $300,000+ in development saved
→ Patent applications planned (none filed yet), so IP protection is not yet in place
→ Trademark not yet filed
→ This is discounted for pre-revenue stage, which is appropriate

We're not asking to be valued like a Series A company.
We're asking for seed stage credit for having already built what most
seed companies would use funding to build."
```

**Q: What is your exit strategy?**
```text
"Our primary goal is to build a large, independent, profitable business.

But since you ask: we would be attractive to:
→ Shopify ($7B company, no social layer, no Africa presence)
→ Meta (needs commerce credibility + Africa expansion)
→ Flutterwave, Paystack (payment companies want commerce platforms)
→ Telecoms (Safaricom, MTN looking for value-added services)

We're not building to flip. We're building to win.
But a strategic acquirer getting the network effects + patents + market
position at Year 5 would pay a significant premium over our revenue multiple."
```
