# Nodbusiness — Go-To-Market Strategy

> **Model update (2026-10-16, `docs/decisions/platform-model-decisions.md`):** paid
> plans are live at fixed prices (Normal ETB 100 / Premium ETB 500 / Pro ETB 1,000
> per month; USD $1/$5/$10 outside Ethiopia; Enterprise custom — source
> `backend/lib/subscriptionPlans.ts`). There is no free business tier, no wallet,
> 0% commission, and Nodbusiness holds no customer funds. The template marketplace
> and featured placement below are **concepts, not built**. This is the canonical
> GTM file; `GO_TO_MARKET_STRATEGY.md` is superseded.

> **The Three-Phase Platform Launch**
>
> Nodbusiness is not launched all at once. It is grown in three deliberate phases,
> each phase funding and enabling the next. This is how Telegram, LinkedIn, and
> Shopify all became platforms — they mastered one thing first, then expanded.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| GTM | Go-To-Market — strategy for bringing a product to market |
| MAU | Monthly Active Users — unique users active at least once per month |
| MRR | Monthly Recurring Revenue — total subscription revenue in one month |
| ARR | Annual Recurring Revenue — total subscription revenue over 12 months |
| GMV | Gross Merchandise Value — total value of goods sold through the platform |
| TAM | Total Addressable Market — entire global market for the product |
| SAM | Serviceable Addressable Market — portion of TAM you can realistically reach |
| CAGR | Compound Annual Growth Rate — year-over-year growth rate |
| SMB | Small and Medium-sized Business |
| AI | Artificial Intelligence |
| API | Application Programming Interface |
| B2B | Business to Business — selling to other businesses |
| SLA | Service Level Agreement — contract specifying uptime and performance guarantees |
| NDA | Non-Disclosure Agreement — confidentiality contract |
| ToS | Terms of Service — legal agreement between platform and users |
| SDG | Sustainable Development Goals — UN's 17 global development goals |

---

## The Core Insight

| Platform | Phase 1 Focus | Why It Worked |
|----------|--------------|---------------|
| Facebook | Social connections | Users before monetization. Network effect compounded. |
| LinkedIn | Professional identity | Niche value proposition. Not "another social network." |
| Telegram | Free messaging + bots | Developers built on it. Value created by ecosystem, not Telegram alone. |
| Shopify | Easy store creation | Democratized commerce. Then opened to app developers. |
| **Nodbusiness** | **Business ↔ User connection via showrooms** | Businesses bring their customers. Showrooms are the hook. |

---

## Phase 1 — Community & Beta Foundation

> **Theme:** "Connect before you sell"
> **Goal:** 10,000 active users + 500 business showrooms before Phase 2 launch
> **Duration:** Launch → 3 months (or until user target is hit)

### What Phase 1 Is

Phase 1 is about building the community that will sustain everything else.
Like Facebook's early focus on connecting people before introducing ads,
Nodbusiness's Phase 1 focuses on connecting business owners with their customers
through the social feed, messaging, and showroom discovery — not on monetizing.

**The hidden engine:** The showroom is the product. Every business that creates
a showroom brings their own customers onto the platform. Those customers then
discover other businesses. The more businesses join, the more valuable the
platform becomes for every user.

### What Users Get in Phase 1

**All users (free):**
- Social feed (posts, stories, likes, comments)
- Direct messaging
- ~~Tasks & gigs board~~ deferred (corrected 2026-12-21)
- ~~Jobs, events, courses~~ deferred (corrected 2026-12-21)
- Nearby map (find local businesses)
- AI assistant

**Beta business users (free, invite-only):**
- Full showroom builder (all templates)
- Products marketplace listing
- Direct orders (buyer pays the seller; receipt upload and seller confirmation)
- Seller analytics
- "Beta Pioneer" badge on profile (permanent, exclusive)
- **Early Adopter Benefit:** First access to Phase 2 developer tools
- **Revenue share priority:** Beta builders get higher revenue share % in Phase 2

### Beta User Criteria

Beta business users are selected based on:
1. Active on the platform (posts, engages, messages)
2. Has a real business (not just created an account)
3. Invites at least 3 other users (referral gate)
4. Completes their profile 100%

This scarcity creates desire. People want what they cannot freely have.

### Phase 1 Growth Mechanics

```text
1. Referral Program
   Every user gets a referral code.
   Refer 3 users → unlock early access to new features.
   Refer 10 users → Beta Pioneer status.

2. Business Onboarding Events
   Monthly free "Build Your Showroom" workshops (online).
   Each workshop brings 20–50 new business owners.

3. Content Creators First
   Identify 50–100 active creators in target cities.
   Give them Beta Pioneer access.
   Their content drives organic user acquisition.

4. Integration Partners
   WhatsApp Business, Telegram bot, Google Business listing.
   Every business that connects an external profile brings their followers.
```

### Phase 1 Success Metrics

| Metric | Target |
|--------|--------|
| Registered users | 10,000 |
| Monthly Active Users (MAU) | 6,000 (60% of registered) |
| Published showrooms | 500 |
| Daily posts in feed | 200+ |
| Referral rate | 1 user refers 1.5 others |
| Beta business users | 200 |

---

## Phase 2 — Developer Marketplace & Paid Showrooms

> **Theme:** "Build and earn"
> **Goal:** Self-sustaining revenue + thriving developer ecosystem
> **Duration:** Month 4 → Month 12

### What Phase 2 Is

Phase 2 is the Telegram Bot Store moment. Like how Telegram opened bots to
developers and became far more valuable, Nodbusiness opens the showroom system to
developers who can build and sell templates — and to paying businesses that want
professional, unique showrooms.

**Revenue in Phase 2:**
1. Business subscriptions (live today)
2. Template marketplace (concept; any revenue share would need a payout model, since the platform holds no funds)
3. Featured placement (concept)

### 2A — Paid Showroom Access

**Pricing:** fixed plan prices from `backend/lib/subscriptionPlans.ts`
(the earlier AI-adjusted ~$19/$49/$99 design was not built and is retired).

```text
No free business tier: an unsubscribed draft showroom is deleted after 3 days.

Normal  — ETB 100/month (USD $1)    Entry plan
Premium — ETB 500/month (USD $5)    + webhooks, API keys, analytics, bulk import
Pro     — ETB 1,000/month (USD $10) + live location tracking
Enterprise — custom
```

Billing runs through Chapa (ETB) or Stripe (USD). Buyers pay sellers
directly for orders; Nodbusiness takes 0% commission.

### 2B — Developer Template Marketplace (concept — not built)

Any developer can build a showroom template and publish it to the marketplace.
This is exactly how Telegram Mini Apps and the Shopify App Store work.

**How it works:**

```text
Developer creates a template
    ↓
Submits for review (quality check: mobile, accessibility, brand)
    ↓
Approved → listed in Template Marketplace
    ↓
Businesses discover and install the template
    ↓
Revenue split: 70% developer / 30% Nodbusiness
    ↓
Developer earns every month a business stays on their template
```

**Template Categories** (each maps to a showroom category):
- Food & Dining
- Shop & Retail
- Health & Wellness
- Beauty & Grooming
- Education & Training
- Real Estate
- Technology & IT
- Creative & Design
- Legal & Consulting
- Finance & Insurance
- Construction & Engineering
- Automotive
- Agriculture
- Manufacturing
- Transport & Logistics
- Entertainment & Events
- NGO & Non-profit
- Hotel & Travel
- Online Store
- (Other — developer defines)

**Developer benefits:**
- Recurring revenue (monthly share while template is in use)
- "Developer" badge on their public profile
- Analytics: installs, active businesses, revenue earned, ratings
- Featured placement in marketplace (based on quality score)
- Early access to new platform APIs

**Template pricing:**
- Developer sets a base price range
- AI adjusts within that range based on demand
- Developer can set "Free" templates to build reputation
- Premium templates can be 10–50× the base price if high demand

**Quality gate (what gets approved):**
- Renders correctly on 375px mobile
- Loads in < 2s
- Accessibility: alt text, labels, keyboard navigation
- No broken links or placeholder content
- Follows Nodbusiness design system
- At least 3 category-specific section types

### 2C — Featured Placement (concept — not built)

Businesses can pay to appear:
- Top of showroom discovery page in their category
- "Sponsored" in nearby map results
- "Featured" in the social feed sidebar

This is low-friction revenue — businesses already on the platform, spending extra for visibility.

```text
Category Featured (monthly): $29/month
City-wide Featured (monthly): $99/month
Feed Promoted Post (per post): $9–$49 (AI-priced by estimated reach)
```

### Phase 2 Metrics

| Metric | Target |
|--------|--------|
| Paying businesses (any plan) | 500 |
| Template marketplace listings | 100+ |
| Active developer accounts | 50 |
| Monthly Recurring Revenue (MRR) | $25,000 |
| Template developer payouts | $50,000/year total |
| Average revenue per user (ARPU) | $35/month |

---

## Phase 3 — Universal Builder (Everyone Can Build)

> **Theme:** "Democratize business presence"
> **Goal:** Any person, anywhere, in 10 minutes, has a professional business website
> **Duration:** Month 13 onward

### What Phase 3 Is

Phase 3 is when the builder becomes available to everyone with no gatekeeping.
Like Shopify opened to all merchants, Nodbusiness opens the builder to every user —
free and paid tiers both available.

**The key difference from Phase 2:** The developer marketplace from Phase 2 still
exists and still earns. Phase 3 adds the self-serve builder on top. Developers
who built great templates in Phase 2 now have a massive new distribution channel.

### What Changes in Phase 3

**Free tier gets richer:**
- Every user can build 1 showroom using any free template
- Nodbusiness branding visible ("Powered by Nodbusiness" badge)
- This is the growth engine — every free showroom is a distribution channel

**Paid tiers unlock premium templates:**
- Phase 2 developer templates available to paid users
- AI pricing still applies
- Developers keep earning

**Creator / Influencer tier:**
- Users with >1,000 followers get special "Creator Showroom"
- Monetization tools: subscriptions, paid content, digital products
- Direct fan-to-creator payments

**Enterprise tier:**
- White-label: entire Nodbusiness platform under client's domain
- Custom template development by Nodbusiness team
- SLA + dedicated support
- Pricing: custom

### Phase 3 New Features

1. **Template Library (public):** Searchable directory of all approved templates
2. **Clone & Customize:** Install any template and customize it without coding
3. **Template Reviews:** Users rate and review templates publicly
4. **Developer Storefront:** Each developer has their own public profile page
   showing all their templates, reviews, total installs
4. **Affiliate Program:** Users earn commission for referring new paying builders
5. **API Access (all plans):** Connect showroom to external systems (Shopify sync, etc.)

### Phase 3 Metrics

| Metric | Target |
|--------|--------|
| Total published showrooms | 50,000 |
| Active template developers | 500 |
| Platform GMV (orders through showrooms) | $10M/year |
| MRR | $250,000 |
| Developer ecosystem payouts | $1M/year |
| Countries with active users | 50+ |

---

## Revenue Model Summary

```text
Phase 1 Revenue: $0 (investment phase)
    Free forever for early users — build the network

Phase 2 Revenue: Subscriptions (the only live stream)
    Normal / Premium / Pro at ETB 100 / 500 / 1,000 per month
    Target MRR: pending the owner's financial-model rebuild
    (the earlier $25,000 MRR target assumed retired $19/$49/$99 prices
    plus marketplace and featured-placement revenue)

Phase 3 Revenue: Scale subscriptions across markets
    Targets: pending the owner's financial-model rebuild
```

---

## The Competitive Moat

What makes Nodbusiness's position defensible long-term:

```text
1. Network Effect
   More businesses → more users → more value → more businesses
   Each phase multiplies this effect.

2. Developer Ecosystem
   Developers who invest in building templates have a stake in Nodbusiness's success.
   They become advocates and improve quality without Nodbusiness spending money.

3. Data Advantage
   AI pricing uses real platform data (demand, engagement, conversion).
   Competitors can't replicate this without the same user base.

4. Switching Cost
   A business with a published showroom, active customers, order history,
   and reviews has high switching cost. Their customers are on Nodbusiness.

5. Template Lock-in
   Developers publishing on Nodbusiness marketplace earn from the platform.
   Leaving means losing that income stream.
```

---

## Phase Transition Gates

Do NOT move to the next phase until these are met:

### Phase 1 → Phase 2
- [ ] 10,000 registered users achieved
- [ ] 500 published showrooms live
- [ ] MAU retention > 50% (users return after 30 days)
- [ ] Core features stable (no critical bugs in 30 days)
- [ ] Payment infrastructure tested end-to-end (Stripe + at least 1 local gateway)
- [ ] Template marketplace MVP built and approved by 5 beta developers
- [ ] Legal: Terms of Service, Privacy Policy, and Developer Agreement live

### Phase 2 → Phase 3
- [ ] 500 paying businesses on any plan
- [ ] 50 approved developer templates in marketplace
- [ ] MRR > $10,000 (proving willingness to pay)
- [ ] AI pricing model validated (price elasticity data collected)
- [ ] Builder UX tested with 20 non-technical users (can they build in <10 min?)
- [ ] Customer support system operational (can handle 100+ tickets/week)
- [ ] Platform stable at 10,000 MAU without performance degradation

---

## Affiliate & Referral Engine (All Phases)

```text
User refers a new user:
  → Both get 20 points ($0.20 value)

User refers a paying business (Phase 2+):
  → Referrer earns 10% of first 3 months of subscription
  → Example: refer a Pro plan (ETB 1,000/mo) = ETB 300 earned (not built; would need a payout model)

Developer refers a business to their template:
  → (concept — depends on the template marketplace, not built)

Partner program (influencers with >10K followers):
  → Custom referral link
  → 20% commission on all referred subscriptions (lifetime)
  → Public "Partner" badge on profile
```

---

## Implementation in Strategy Roadmap

This GTM strategy maps to the existing development strategy:

| Business Phase | Development Phase | Strategy Versions |
|----------------|-------------------|-------------------|
| Phase 1 (Beta) | Build the foundation | v1.0 → v1.9 (core features) |
| Phase 2 (Paid) | Platform + marketplace | v2.0 → v2.4 (performance, PWA, developer platform) |
| Phase 3 (Scale)| Scale + intelligence | v3.0 (mobile, multi-country, AI, monetization) |

See `docs/strategy/IMPLEMENTATION_ORDER.md` for the technical execution sequence.

---

*Strategy is only as good as its execution. The phases above are milestones, not deadlines.
Move to the next phase only when the gate conditions are met — not by calendar date.*

*Last updated: 2026-12-05*
