# Pricing Research: Free, Premium, Pro and Enterprise

> **Confidential: do not copy to the production clone** (same rule as the rest of `docs/finance/`).
> **Date:** 2026-12-23. **Status:** research and recommendation. No price or limit in the app has changed.
> The owner decides (`project-brain/DECISIONS.md`, 2026-12-23).
> **Numbers:** run `node docs/finance/pricing-model.mjs`. Change an assumption there and the tables change.

Costs are for the real production app, **nodbusiness.com, with every service paid**, not for the free test site.
Money is USD unless marked ETB. Rate used: 1 USD = 162 ETB ([Xe, December 2026](https://www.xe.com/currencycharts/?from=ETB&to=USD)).

## 1. The answer

| Level | Now | Recommended | Why |
|---|---|---|---|
| Free | 0 | **0** | A normal Free business costs about ETB 15 a month. It brings buyers and future payers |
| Premium | ETB 500 | **ETB 700** (first sellers keep 500 for 12 months) | At 500 we keep about $1.85 a month from a normal seller, at 700 about $2.90 |
| Pro | ETB 1,000 | **ETB 1,500** (first sellers keep 1,000 for 12 months) | A normal Pro seller costs about 3.6 times a Premium one, but pays only twice as much |
| Enterprise | Custom | **Custom, from ETB 15,000** | Must cover one very heavy business plus people's time |
| Outside Ethiopia | $5 / $10 | **$9 / $19** | Still well below Wix and Shopify |
| Yearly | No discount | **Pay 10 months, get 12** | About 17% off, inside the usual 15–25% range |

Three findings matter more than the exact price:

1. **Today's limits can lose money.** A heavy Premium seller costs about $9.40 a month and pays us $2.62 after tax and
   fees. The storage limits are not enforced in the code, and one person can use the AI chat 50 times every hour.
2. **Hosting is not the big cost. People are.** At 1,000 businesses the shared bills are about $385 a month. Even a very
   small team costs several times more.
3. **Subscriptions alone need thousands of payers.** With 0% commission, price cannot do it alone. See section 7.

## 2. What the paid production app costs

### Bills that do not depend on one user (per month)

| Service | Start (up to about 1,000 businesses) | About 10,000 | About 100,000 |
|---|---|---|---|
| Servers (Render, 2 or more for reliability) | $50 | $255 | $1,575 |
| Database, with recovery to any minute (Supabase) | $175 | $325 | $2,000 |
| Render and Vercel team plans | $45 | $65 | $560 |
| Redis | $19 | $55 | $200 |
| Email plan, error tracking, domain, monitoring | $56 | $120 | $500 |
| Test (staging) copy | $40 | $60 | $200 |
| **Total** | **$385** | **$880** | **$5,035** |

Unit prices come from the public price pages. Server sizes for 10,000 and 100,000 are estimates, not load tests.
The $27 in `docs/infrastructure/COST_BREAKDOWN.md` is only the first two upgrades, so it is not used here.

### Cost of one business (per month, including its visitors)

| Business | Visits a month | Hosting | Support | Total | In ETB |
|---|---|---|---|---|---|
| Free, normal | 300 | $0.07 | $0.02 | **$0.09** | 15 |
| Free, heavy | 5,000 | $0.97 | $0.08 | $1.05 | 170 |
| Premium, normal | 2,000 | $0.52 | $0.25 | **$0.77** | 125 |
| Premium, heavy | 30,000 | $8.55 | $0.83 | $9.39 | 1,521 |
| Pro, normal | 8,000 | $2.13 | $0.63 | **$2.76** | 446 |
| Pro, heavy | 100,000 | $31.61 | $2.50 | $34.11 | 5,526 |

- **Measured:** a first page visit downloads about 0.42–0.47 MB of code from the live site; photos are shrunk to 1,920
  pixels before upload (`frontend-next/lib/optimizeImage.ts`).
- **Assumed:** visits, photos, emails, AI use and support minutes. We have no real sellers to measure yet.
- **Not counted:** SMS. International providers quote about $0.34 for one message to Ethiopia, which would eat a Free
  or Premium price quickly. Keep email and app notices, or get a local quote first.
- The AI cost assumes the cheaper Gemini 3.5 Flash-Lite ($0.30 / $2.50 per million tokens). The app's default,
  `gemini-flash-latest`, may point to a newer model that costs several times more.

### What reaches us from each payment

| Price | VAT inside (15%) | Chapa (2%) | We receive | After the seller's own cost |
|---|---|---|---|---|
| ETB 500 | 65 | 10 | ETB 425 ($2.62) | $1.85 |
| ETB 700 | 91 | 14 | ETB 595 ($3.67) | $2.90 |
| ETB 1,000 | 130 | 20 | ETB 850 ($5.24) | $2.49 |
| ETB 1,500 | 196 | 30 | ETB 1,274 ($7.87) | $5.11 |

VAT registration starts at ETB 2 million of sales in 12 months, about 333 Premium sellers at ETB 500. The Terms now say
taxes are added; the plan page shows one price. **An accountant must confirm the VAT rule and how prices are shown.**

## 3. Other platforms

### Ethiopia: the prices our sellers will compare

| Platform | Price | Note |
|---|---|---|
| Ethio Telecom web builder | ETB 478 site, 956 store, 1,076 store with bookings, a month | **Check by hand:** seen in search results of its page; the page did not open on 23 December |
| Box.et | From ETB 5,500 a year (about 458 a month) | Website with hosting and domain |
| Jiji Ethiopia | Free to post; pay to be shown higher | Birr prices were not readable |
| Agencies | About ETB 20,000–24,000 once | Shop website |

### Similar markets

| Platform | Price | Note |
|---|---|---|
| Bumpa (Nigeria) | ₦5,000 and ₦10,000 a month | About $3.10 and $6.25, so near our 500 and 1,000. Billed every 3 months, 20% off yearly |
| Dukaan (India) | Free with 4.99% of each order; paid from about ₹2,500 a year | From a secondary source |
| Shopify India | ₹1,994 monthly, ₹1,499 a month paid yearly | Lower local price |
| Shopify Nigeria | $27 monthly, $19 a month paid yearly | Hardly any local discount |

### Global

| Platform | Price | Commission |
|---|---|---|
| Wix | $17, $29, $39, $159 a month, paid yearly | Payment fees |
| Squarespace | About $16–49 a month, paid yearly; raised in July 2026 | Lower or none on higher plans |
| Etsy | No plan needed | $0.20 a listing, 6.5% of a sale, plus payment fees |

### Where big companies spend their income (2025 results)

| Company | Income | Cost to serve | Marketing and sales | Lesson |
|---|---|---|---|---|
| Shopify | $11.56 bn | Subscriptions 19% of their income; whole company 52% | 14% | **76% of income is not subscriptions**, mostly payments |
| Wix | $1.99 bn | Subscriptions 17%; whole company 32% | 26% | Closest to us; still adds payment income |
| Etsy | $2.88 bn | 28% | 32% | Takes 24% of what is sold |
| Jumia | $0.19 bn | 46%, plus 24% for delivery work | 10% | In Africa, delivery and office costs still made a $63 m loss |

**Lesson for us:** a healthy subscription costs under 20% of its price to serve and leaves about 15–30% for marketing.
At ETB 700, a normal Premium seller costs about 18% of the price before tax and fees. At ETB 500 it is 25%.

## 4. Market, people and community

| Fact | What it means for price |
|---|---|
| 31.1 million people online, 22% of the population; median age 19 | The market is growing and young, but many cannot pay yet: keep Free |
| Income per person about $1,081 a year | World prices do not work here |
| Entry pay for a graduate in government: ETB 11,500 a month | ETB 700 is 6% of it; ETB 1,500 is 13% |
| About 153,000 small businesses in Addis Ababa, 43% owned by women | A real first market, close to our team |
| More than half of them use no digital tool; internet is the main barrier | Light pages, Amharic and personal help matter more than features |
| Telebirr: 60.6 million users, 440,100 merchants | People can pay in birr by phone. 1% of these merchants is 4,400 payers |
| Prices rose 14.6% in a year (October 2026) | A price fixed for two years loses about a quarter of its value |
| Many sell free on Telegram and Facebook | Our real competitor is "free". We must bring buyers, not only a website |
| Ethiopians abroad | A group that can pay the dollar price, or pay for family at home |

Community ideas that cost little: a first-sellers group, help days with trade associations, a discount for women-owned or
new businesses (a policy choice for the owner), and rewards for sellers who bring other sellers.

## 5. Limits that protect the price

| | Free | Premium | Pro |
|---|---|---|---|
| Websites / products | 1 / 50 | 3 / 10,000 | Unlimited, fair use |
| Storage now | 5 GB | 50 GB | 500 GB |
| **Storage recommended** | **1 GB** | **10 GB** | **40 GB** |
| **AI requests a month** | **20** | **100** | **200** |
| **Visits before we contact the seller** | 3,000 | 12,000 | 25,000 |
| Cost when all limits are full | $0.62 | $3.65 | $7.88 |

- With these limits, a Premium or Pro seller who uses everything still about breaks even at 700 / 1,500.
- **Never hide a site because it is popular.** Contact the seller and offer the next level.
- Storage promises are in the Terms. Lower them only for new purchases and renewals, with the 30 days' notice.
- One AI user at today's limit all month would cost about $106.

## 6. Three price choices

Profit on one normal seller a month, after tax, fees and their own cost:

| Premium / Pro | Premium | Pro | Payers to cover launch bills | Payers to cover bills and a $2,000 team |
|---|---|---|---|---|
| 500 / 1,000 (now) | $1.85 | $2.49 | 757 | 4,684 |
| **700 / 1,500 (recommended)** | **$2.90** | **$5.11** | **212** | **1,311** |
| 900 / 2,000 | $3.95 | $7.73 | 123 | 762 |

700 stays below the store price we saw at Ethio Telecom. 900 earns more but is close to it, and we are not yet known.
Pro at 1,500 is above their 1,076, so **Pro must offer more than today**: now it adds only live location, priority
support and no fixed limits. Until more is built, expect most sellers to choose Premium.

## 7. Bad, normal and good cases

Result each month after all bills and a small team, at 700 / 1,500. "Pays" is the share of businesses on a paid level.
Similar freemium products report about 3–5% as good and 6–10% for small-business tools.

| Businesses | Team cost assumed | Bad: 3% pay | Normal: 6% | Good: 10% |
|---|---|---|---|---|
| 1,000 | $2,000 | –$2,377 | –$2,276 | –$2,141 |
| 10,000 | $8,000 | –$8,796 | –$7,788 | –$6,444 |
| 100,000 | $35,000 | –$39,190 | –$29,113 | –$15,677 |

Marketing and Enterprise contracts are not in this table. **Subscriptions alone lose money in every one of these cases
once a team is paid.** To change that:

1. **Earn more from businesses that already pay.** Options that keep 0% commission: paid boosts in the business feed
   (how Jiji earns), set-up help for a fee, a custom domain, and Enterprise contracts. One Enterprise contract at
   ETB 15,000 brings about as much as 21 Premium sellers.
2. **Raise the share that pays.** Go after shops, hotels and restaurants that need booking, not everyone at once.
3. **Hire slowly.** Team size decides the loss, more than hosting or price.

### Marketing

A seller at this price stays about 16 months (6.1% leave each month in similar products). A Premium seller at ETB 700 is
then worth about $47. A common rule is to spend at most a third: **no more than $16 (about ETB 2,500) to win one paying
seller**, or $10 at ETB 500. That is too little for wide paid advertising, so use Telegram, referrals and visits. The
$9.75 average in `FINANCIAL_MODEL.md` includes $30–45 channels that this price cannot support.

## 8. What we do not know

- What Ethiopian sellers will really pay. Web research cannot answer it; the survey below can.
- Real use per business. Measure visits, storage, emails and AI for the first 100 sellers, then run the model again.
- Current Ethio Telecom and Jiji prices: check by hand or by phone.
- Chapa shows 2%, and says large volumes get a special price: ask them.
- Income per person and population differ between sources. The birr can fall again: hosting is paid in dollars, so review
  birr prices every 6 months.

### Survey for 30–50 sellers (10 minutes, by phone or visit)

Ask shops, restaurants, hotels and services, in and outside Addis, women and men. Do not collect ID or bank details.

1. What do you sell, and how many people work with you?
2. Where do customers find you today? (Telegram, Facebook, TikTok, shop, other)
3. What do you pay each month for internet, adverts or a website?
4. What is hardest: finding buyers, showing products, taking orders, or getting paid?
5. *Show the app.* What would you use first?
6. At what monthly price is this **so cheap you would doubt it**?
7. At what price is it **a good deal**?
8. At what price is it **expensive, but you would think about it**?
9. At what price is it **too expensive**?
10. Would you rather pay monthly, every 3 months or yearly? By Telebirr, bank or card?
11. Would you pay to be shown higher in the feed? How much for a week?
12. Would you join today at ETB 700? If not, why not?

Questions 6–9 are the Van Westendorp price test. Our own rule of thumb: if fewer than about 4 in 10 say 700 is a good deal or acceptable, start at 500.

## 9. Sources

**Costs:** [Vercel](https://vercel.com/docs/pricing.md), [Vercel CDN](https://vercel.com/docs/pricing/flat-rate-cdn),
[Render](https://render.com/pricing.md), [Supabase](https://supabase.com/pricing.md),
[Supabase recovery](https://supabase.com/docs/guides/platform/manage-your-usage/point-in-time-recovery),
[Resend](https://resend.com/pricing.md), [Gemini](https://ai.google.dev/gemini-api/docs/pricing),
[Chapa](https://chapa.co/pricing), [Twilio SMS Ethiopia](https://www.twilio.com/en-us/sms/pricing/et).
**Platforms:** [Ethio Telecom](https://www.ethiotelecom.et/web-builder/), [Box.et](https://box.et/pricing.html),
[Jiji billing](https://jiji.com.et/billing-policy.html), [Bumpa](https://getbumpa.com/pricing),
[Dukaan (eChai)](https://echai.ventures/startingup/r/dukaan-pricing--t5-su-tools-money-c038),
[Shopify India](https://www.shopify.com/in/pricing), [Shopify Nigeria](https://www.shopify.com/ng/pricing),
[Wix](https://www.wix.com/blog/how-much-is-a-wix-website),
[Squarespace](https://petapixel.com/2026/07/17/squarespace-is-increasing-prices-by-up-to-26/),
[Etsy fees](https://checkoutpage.com/blog/etsy-fees).
**Company results:** [Shopify](https://www.shopify.com/news/shopify-q4-2025-financial-results),
[Wix](https://finviz.com/news/329087/wix-reports-fourth-quarter-and-full-year-2025-results),
[Etsy](https://finviz.com/news/315419/etsy-inc-reports-fourth-quarter-and-full-year-2025-results),
[Jumia](https://finviz.com/news/305355/jumia-reports-fourth-quarter-and-full-year-2025-results).
**Market:** [DataReportal](https://datareportal.com/reports/digital-2027-ethiopia),
[income per person](https://www.worldometers.info/fi/bkt/etiopia-bkt/),
[government pay](https://allafrica.com/stories/202508190029.html),
[Addis small businesses](https://shega.co/news/more-than-half-of-addis-ababas-mses-likely-operate-without-digital-tools-study-shows),
[Telebirr](https://techafricanews.com/2026/07/23/ethio-telecom-reports-record-revenue-growth-tops-90-million-customers/),
[inflation](https://www.riotimesonline.com/ethiopia-inflation-october-2026/),
[VAT](https://www.ey.com/en_gl/technical/tax-alerts/ethiopia-introduces-new-vat-proclamation-introducing-raft-of-changes).
**Benchmarks:** [share that pays (ChartMogul)](https://chartmogul.com/reports/saas-conversion-report/),
[small-business tools (Databox)](https://databox.com/freemium-conversion-rate),
[sellers who leave](https://chartmogul.com/blog/good-customer-churn-rate/),
[yearly discount](https://www.getmonetizely.com/faqs/what-s-the-standard-discount-percentage-for-annual-versus-monthly-subscriptions-in-saas).
