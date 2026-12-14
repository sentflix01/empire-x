# Nodbusiness — Go-to-Market Strategy (Zero to 1M Businesses)

> **SUPERSEDED — do not use for pricing or sales (2026-12-05).** This file duplicates
> [GO_TO_MARKET.md](GO_TO_MARKET.md), which is canonical. Its Free/$19/$49/$99 tiers,
> 3% commission, 1% wallet fee, M-Pesa rail and wallet escrow are all retired or never
> built: live plans are Normal ETB 100 / Premium ETB 500 / Pro ETB 1,000 (USD $1/$5/$10),
> 0% commission, no wallet, no M-Pesa (`backend/lib/subscriptionPlans.ts`,
> `docs/decisions/platform-model-decisions.md`). Deleting this file after merging
> anything unique into GO_TO_MARKET.md is an owner decision.

> **Classification:** Confidential — Internal Use Only
> **Version:** 1.0
> **Last Updated:** 2026-12-05

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| ARR | Annual Recurring Revenue |
| B2B | Business to Business |
| B2C | Business to Consumer |
| CAC | Customer Acquisition Cost |
| CLV | Customer Lifetime Value |
| CRM | Customer Relationship Management |
| GTM | Go-to-Market |
| IC | Ideal Customer |
| ICP | Ideal Customer Profile |
| LTV | Lifetime Value |
| MAU | Monthly Active Users |
| MQL | Marketing Qualified Lead |
| MRR | Monthly Recurring Revenue |
| PLG | Product-Led Growth |
| PQL | Product Qualified Lead |
| SEO | Search Engine Optimization |
| SMB | Small and Medium Business |
| SQL | Sales Qualified Lead |
| TAM | Total Addressable Market |
| UGC | User-Generated Content |

---

## 1. GTM Philosophy

### The Core Insight: **Businesses Bring Their Customers**

Every business that publishes a showroom brings their existing customers (WhatsApp contacts, Instagram followers, walk-ins) onto the platform. **The business IS the acquisition channel.**

```text
1 Business publishes showroom
        │
        ▼
  Shares link on WhatsApp/Instagram/Telegram
        │
        ▼
  50–500 existing customers click
        │
        ▼
  10–50 create accounts (customers)
        │
        ▼
  Customers follow, browse, buy
        │
        ▼
  Network effects compound
```

**This is not B2B SaaS. This is B2B2C network-led growth.**

---

## 2. Ideal Customer Profile (ICP)

### 2.1 Primary ICP: "The Digital-Ready SMB"

| Attribute | Specification |
|-----------|---------------|
| **Revenue** | $10K–$5M ARR |
| **Employees** | 1–50 |
| **Digital Maturity** | Uses WhatsApp/Instagram for business; no website or basic Wix |
| **Pain Points** | "Customers ask for catalog on WhatsApp", "Orders lost in chat", "No online payments" |
| **Budget** | Willing to pay $19–$99/mo for professional presence |
| **Location** | Urban / peri-urban (Addis, Nairobi, Lagos, Accra, Kigali, Johannesburg) |
| **Categories** | Food & Beverage, Fashion, Beauty, Electronics, Home & Garden, Services |

### 2.2 Secondary ICP: "The Scale-Up"

| Attribute | Specification |
|-----------|---------------|
| **Revenue** | $5M–$50M ARR |
| **Employees** | 50–500 |
| **Pain Points** | "Multiple locations, no central system", "ERP too expensive", "Need customer data" |
| **Budget** | $99–$299/mo + integrations |
| **Needs** | Multi-location, ERP sync, team roles, analytics, API access |

### 2.3 Tertiary ICP: "The Micro-Entrepreneur"

| Attribute | Specification |
|-----------|---------------|
| **Revenue** | <$10K ARR (side hustle, informal) |
| **Pain Points** | "No capital for website", "Cash only", "Hard to look professional" |
| **Budget** | Free tier → $19/mo when revenue grows |
| **Value** | Free showroom → upgrade when orders come |

---

## 3. Market Sizing

### 3.1 Total Addressable Market (TAM)

| Segment | Businesses | Avg Spend/yr | TAM |
|---------|------------|--------------|-----|
| **Global SMB Website + Commerce** | 400M | $300 | $120B |
| **Africa + Diaspora SMB** | 150M | $120 | $18B |
| **Ethiopia SMB** | 2.5M | $100 | $250M |
| **Kenya SMB** | 1.8M | $150 | $270M |
| **Nigeria SMB** | 4M | $180 | $720M |

### 3.2 Serviceable Addressable Market (SAM) — Year 1–3

| Geography | Urban SMBs | Digital-Ready % | SAM |
|-----------|------------|-----------------|-----|
| **Ethiopia (Addis + 5 cities)** | 400K | 15% | 60K |
| **Kenya (Nairobi + 3 cities)** | 350K | 20% | 70K |
| **Nigeria (Lagos + 3 cities)** | 800K | 10% | 80K |
| **Diaspora (US/EU/ME)** | 2M | 5% | 100K |
| **Total** | | | **310K businesses** |

### 3.3 Serviceable Obtainable Market (SOM) — 3 Years

| Year | Penetration | Paying Businesses | ARR |
|------|-------------|-------------------|-----|
| **Year 1** | 0.2% | 500 | $300K |
| **Year 2** | 1% | 2,500 | $1.5M |
| **Year 3** | 3% | 10,000 | $6M |

---

## 4. GTM Phases

### Phase 0: Foundation (Months 0–3) — **NOT COMPLETE** (legal entity, trademark and patents are open)
| Objective | Metric | Status |
|-----------|--------|--------|
| Product ready | [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029] (live counts: see the CI test runs) | — |
| Patents filed | 4 provisionals planned, none filed | 🔴 |
| Team hired | [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029]. The people docs are templates, not a record of the current team (docs/people/ORG_CHART.md) | — |
| Legal entity | Registration pending | 🔴 |
| Trademark | Not yet filed (Ethiopia, then US/EU) | 🔴 |

### Phase 1: Product-Led Growth (Months 3–12) — **"10K MAU, 500 Paid"**

#### Strategy: **Business-Led Organic Growth**

| Channel | Tactics | Target |
|---------|---------|--------|
| **Business Referral** | Every showroom has "Powered by Nodbusiness" + referral link | 40% of signups |
| **Customer Viral Loop** | Customers follow → create account → get their own showroom | 25% of signups |
| **WhatsApp/Telegram Share** | One-tap share from showroom → WhatsApp group | 20% of signups |
| **SEO (Showroom Pages)** | Every public showroom = indexed page | 15% of signups |

#### Key Programs

| Program | Description | Incentive |
|---------|-------------|-----------|
| **"First 500 Free"** | Free Pro plan for first 500 businesses | $49/mo value |
| **"Referral Credits"** | Business refers another → both get 1 month free | Viral coefficient >1.2 |
| **"Customer-to-Maker"** | Customer clicks "Start My Showroom" from purchase flow | 5% conversion |
| **"Agency Partner"** | Web agencies get 20% rev share for client showrooms | Channel scale |

#### Phase 1 Metrics

| Metric | Month 3 | Month 6 | Month 9 | Month 12 |
|--------|---------|---------|---------|----------|
| **MAU** | 2,000 | 5,000 | 7,500 | 10,000 |
| **Showrooms Published** | 100 | 250 | 400 | 500 |
| **Paid Businesses** | 0 | 50 | 200 | 500 |
| **MRR** | $0 | $2,500 | $10,000 | $25,000 |
| **Referral Rate** | 1.1 | 1.3 | 1.4 | 1.5 |

---

### Phase 2: Paid Growth + Marketplace (Months 12–24) — **"100K MAU, 5K Paid"**

#### Strategy: **PLG + Marketplace + Paid Acquisition**

| Channel | Tactics | Budget Allocation |
|---------|---------|-------------------|
| **Organic (60%)** | Referral, SEO, viral loops, marketplace | $0 |
| **Content + SEO (20%)** | "How to build X website", category pages | $1,500/mo |
| **Paid Social (15%)** | Meta/Instagram ads (lookalike from purchasers) | $5,000/mo |
| **Partnerships (5%)** | Agencies, chambers of commerce, telcos | Revenue share |

#### New Revenue Streams

| Stream | Launch | Target (Month 24) |
|--------|--------|-------------------|
| **Subscriptions** | Month 7 | $50K MRR |
| **Template Marketplace** | Month 13 | $15K MRR |
| **Featured Placement** | Month 13 | $5K MRR |
| **Developer Revenue** | Month 13 | $5K MRR |

#### Phase 2 Metrics

| Metric | Month 15 | Month 18 | Month 21 | Month 24 |
|--------|----------|----------|----------|----------|
| **MAU** | 25,000 | 50,000 | 75,000 | 100,000 |
| **Paying Businesses** | 1,000 | 2,500 | 4,000 | 5,000 |
| **MRR** | $40,000 | $75,000 | $100,000 | $125,000 |
| **CAC** | $30 | $30 | $35 | $35 |
| **LTV:CAC** | 23:1 | 25:1 | 22:1 | 20:1 |

---

### Phase 3: Scale + International (Months 24–36) — **"500K MAU, 25K Paid"**

#### Strategy: **Multi-Country + Developer Platform + Enterprise**

| Expansion | Timeline | Approach |
|-----------|----------|----------|
| **Kenya** | Month 18 | Local entity, M-Pesa, local team |
| **Nigeria** | Month 24 | Flutterwave, local team, Yoruba/Igbo |
| **Ghana** | Month 30 | Mobile money, English |
| **South Africa** | Month 30 | Rand, English/Afrikaans, B2B focus |
| **Diaspora** | Month 24 | USD pricing, Stripe, remittance flow |

#### New Capabilities

| Capability | Revenue Impact |
|------------|----------------|
| **Developer Platform** | $50K MRR (templates + widgets) |
| **Enterprise (API, SSO, SLA)** | $25K MRR |
| **Financing (BNPL for inventory)** | $10K MRR (interest) |
| **Logistics Marketplace** | $15K MRR (commission) |

#### Phase 3 Metrics

| Metric | Month 30 | Month 36 |
|--------|----------|----------|
| **MAU** | 250,000 | 500,000 |
| **Paying Businesses** | 15,000 | 25,000 |
| **MRR** | $300,000 | $500,000 |
| **Countries** | 5 | 8 |

---

## 5. Pricing Strategy

### 5.1 Subscription Tiers

| Feature | Free | Starter ($19) | Pro ($49) | Business ($99) | Enterprise (Custom) |
|---------|------|---------------|-----------|----------------|---------------------|
| **Showrooms** | 1 | 1 | 3 | 10 | Unlimited |
| **Products** | 10 | 100 | 1,000 | 10,000 | Unlimited |
| **Orders/mo** | 20 | 200 | 2,000 | 20,000 | Unlimited |
| **Team Members** | 1 | 2 | 5 | 20 | Unlimited |
| **Custom Domain** | ❌ | ✅ | ✅ | ✅ | ✅ |
| **Analytics** | Basic | Standard | Advanced | Advanced + Export | Custom |
| **Template Access** | 3 free | All free | All free + 5 premium | All + 20 premium | All |
| **API Access** | ❌ | ❌ | Read-only | Read/Write | Full + Webhooks |
| **Integrations** | ❌ | 1 | 3 | 10 | Unlimited |
| **Support** | Community | Email (48h) | Priority (24h) | Phone + Slack | Dedicated CSM |
| **SLA** | ❌ | 99.5% | 99.9% | 99.95% | 99.99% |

### 5.2 Transaction Fees

| Payment Method | Fee | Who Pays |
|----------------|-----|----------|
| **Stripe (Cards)** | 2.9% + $0.30 | Business (pass-through) |
| **Chapa (ETB)** | 2.5% + ETB 5 | Business (pass-through) |
| **M-Pesa (KES)** | 2.0% + KES 5 | Business (pass-through) |
| **COD** | 3% platform commission | Business |
| **Wallet (Internal)** | 1% | Business |

### 5.3 Marketplace Commission

| Stream | Platform | Developer |
|--------|----------|-----------|
| **Template Sales** | 30% (quality-adjusted) | 70% |
| **Widget Usage** | 20% | 80% |
| **Integration Installs** | 15% | 85% |
| **Featured Placement** | 5% (auction fee) | 95% |

---

## 6. Marketing Playbooks

### 6.1 Content Strategy

| Content Type | Frequency | Channel | Owner |
|--------------|-----------|---------|-------|
| **"How I Built My Showroom"** (case study) | 2/week | Blog, LinkedIn, Twitter | Marketing |
| **"Category Deep Dive"** (e.g., "Build a Restaurant Site") | 1/week | Blog, YouTube | Marketing |
| **"Developer Spotlight"** | 1/week | Blog, Discord | DevRel |
| **"Feature Friday"** (new feature demo) | 1/week | Twitter, LinkedIn, Email | Product |
| **"Business Tip Tuesday"** | 1/week | Instagram, WhatsApp broadcast | Marketing |

### 6.2 SEO Strategy

| Target | Keywords | Pages |
|--------|----------|-------|
| **Showroom Pages** | "{business_name} {city}", "{category} near me" | Auto-generated (500+ by Month 12) |
| **Category Pages** | "build {category} website", "{category} website template" | 50+ |
| **How-To** | "how to sell online in {country}", "accept payments online" | 100+ |
| **Comparison** | "Nodbusiness vs Shopify", "Wix alternative Africa" | 20+ |

### 6.3 Email / WhatsApp Automation

| Flow | Trigger | Sequence |
|------|---------|----------|
| **Welcome** | Signup | Day 0: Welcome + tutorial → Day 2: Template picker → Day 5: Publish prompt |
| **Abandoned Showroom** | Draft >3 days | Day 3: "Finish your showroom" → Day 7: Template suggestion |
| **First Order** | First paid order | Day 0: Celebrate → Day 2: Analytics tour → Day 7: Growth tips |
| **Churn Risk** | No login 14 days | Day 14: "We miss you" → Day 21: Feature highlight → Day 30: Offer |
| **Upgrade** | Usage >80% limit | In-app banner + email: "Unlock more" |

---

## 7. Partnerships

### 7.1 Strategic Partners

| Partner Type | Target Partners | Value Exchange |
|--------------|-----------------|----------------|
| **Telcos** | Safaricom, MTN, Ethio Telecom | Bundled data + Nodbusiness → revenue share |
| **Banks** | Commercial Bank of Ethiopia, KCB, Access Bank | Business banking + showroom → co-branded |
| **Logistics** | Sendy, Lori, GIG Logistics, DHL | Integrated shipping → commission |
| **Payment** | Flutterwave, Chipper Cash, Wave | Payment volume → preferred rates |
| **Agencies** | Web dev agencies, marketing firms | 20% rev share for client referrals |
| **Chambers** | ECCSA, KNCCI, NACCIMA | Member discount → bulk deals |

### 7.2 Integration Partnerships

| Category | Target | Timeline |
|----------|--------|----------|
| **ERP** | Odoo, SAP Business One, Zoho | Phase 2 |
| **Accounting** | QuickBooks, Xero, Sage | Phase 2 |
| **POS** | Square, Toast, Lightspeed | Phase 2 |
| **CRM** | HubSpot, Pipedrive, Zoho CRM | Phase 3 |
| **Marketing** | Mailchimp, Brevo, Klaviyo | Phase 3 |

---

## 8. Team & Budget (Phase 1–2)

### 7.1 Marketing Team (Phase 1–2)

| Role | Count | Monthly Cost | Start |
|------|-------|--------------|-------|
| **Head of Growth** | 1 | $3,500 | Month 1 |
| **Content Marketer** | 1 | $2,500 | Month 2 |
| **SEO Specialist** | 1 | $2,500 | Month 3 |
| **Paid Ads Manager** | 1 | $2,500 | Month 6 |
| **Community Manager** | 1 | $2,000 | Month 3 |
| **Designer (Marketing)** | 1 | $2,500 | Month 2 |

### 7.2 Budget (Phase 1: Months 1–12)

| Category | Monthly | Annual |
|----------|---------|--------|
| **Team** | $15,500 | $186,000 |
| **Paid Ads** | $0–$5,000 | $25,000 |
| **Content Production** | $1,000 | $12,000 |
| **Tools (Analytics, Email, SEO)** | $500 | $6,000 |
| **Events/Hackathons** | $500 | $6,000 |
| **Referral Credits** | $2,000 | $24,000 |
| **Contingency** | $1,000 | $12,000 |
| **Total** | **~$22,500** | **~$271,000** |

---

## 8. Key Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| **Low Viral Coefficient** | Medium | High | Optimize share flow, improve incentives, test copy |
| **High Churn (Free → Paid)** | High | High | Usage-based triggers, value demonstration, onboarding |
| **Payment Failures (Local)** | High | High | Multiple gateways, COD fallback, wallet escrow |
| **Competitor Copy** | High | Medium | Patents (4 planned, not yet filed), speed, network effects, brand |
| **Regulatory (Data/Payments)** | Medium | High | Local counsel, compliance roadmap, SOC2 |
| **Talent Retention** | Medium | High | Equity, mission, culture, competitive comp |

---

## 9. Success Dashboard (Weekly Review)

| Metric | Green | Yellow | Red |
|--------|-------|--------|-----|
| **Weekly New Showrooms** | >20 | 10–20 | <10 |
| **Weekly Paid Conversions** | >5 | 2–5 | <2 |
| **Weekly MAU Growth** | >10% | 5–10% | <5% |
| **Referral Rate** | >1.4 | 1.1–1.4 | <1.1 |
| **CAC** | <$30 | $30–50 | >$50 |
| **MRR Growth (MoM)** | >15% | 5–15% | <5% |
| **NPS** | >50 | 30–50 | <30 |

---

*This GTM strategy is a living document. Review monthly. Update with every phase gate and market learning.*

---

*Confidential. For Nodbusiness Technologies internal use only.*