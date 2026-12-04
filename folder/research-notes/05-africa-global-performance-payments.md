# Africa-first global performance, payments and messaging infrastructure (Nodbusiness)

Research date: 2026-12-01. Method: web search (about 17 queries). Note on method: in this cloud session WebFetch could not resolve `datareportal.com` and `www.accessnow.org` (outside the allowed network domains), so primary pages from those sites, and from most provider pricing pages, were **not** read in full. Most figures below come from search-result snippets and many from secondary or aggregator sites. Each item says which kind of source it is. **Before contracting, check every price against the provider's live pricing page or a written quote.**

## Network reality in Ethiopia/Africa, cloud-region latency, CDN PoPs and local data centres

### Takeaway
Ethiopia is a large mobile-first market with slow networks: about 28.6M internet users (Jan 2025), 93.2M cellular connections (late 2025) and fixed broadband at about 9 Mbps median. The country also has the worst record in Africa for internet shutdowns. There is **no hyperscaler cloud region in East Africa**. AWS Cape Town (af-south-1) is closer than Frankfurt for Nairobi and Lagos, but I found **no measured Addis Ababa latency figures**. For local hosting or edge, Addis Ababa has Tier III colocation (Wingu Africa, Raxio). CDN coverage nearby is Cloudflare (Djibouti and Mombasa, with an Addis Ababa PoP listed only by a third party) and CloudFront (Nairobi, Lagos, Cairo, Johannesburg, Cape Town).

### Cited Findings
**Connectivity and users (Ethiopia)**
- About 28.6M internet users in Ethiopia in January 2025, up 1.2M (+4.3%) year on year. Ookla median fixed download speed was 9.01 Mbps in early 2025. — [DataReportal Digital 2025: Ethiopia](https://datareportal.com/reports/digital-2025-ethiopia) (search snippet)
- 85.4M cellular connections (63.8% of population) at the start of 2025, and 93.2M (68.4%) in late 2025. Fixed speed fell 0.11 Mbps (-1.2%) in the 12 months to August 2025. — [DataReportal Digital 2025](https://datareportal.com/reports/digital-2025-ethiopia); [DataReportal Digital 2026: Ethiopia](https://datareportal.com/reports/digital-2026-ethiopia) (snippets)
- The Digital 2024 report gave a median mobile (cellular) download speed of 27.19 Mbps (data from about early 2024). I found no 2025/2026 mobile median in the snippets. — [DataReportal Digital 2024: Ethiopia](https://datareportal.com/reports/digital-2024-ethiopia)
- User counts conflict. The government claims more than 42M users by end of 2024 (a broader measure that includes mobile subscribers), against DataReportal's 28.6M. — [Capital Ethiopia](https://capitalethiopia.com/?p=83832) via search snippet
- Ethio Telecom reported 72.09M active mobile subscribers at June 2026. — [TechTrendsKE, Sept 2026](https://techtrendske.co.ke/2026/09/07/safaricom-ethiopia-profitability/)
- Safaricom Ethiopia figures: 13.6M 90-day active customers and **59% 4G population coverage** (FY26, to March 2026); about 14.7M customers by June 2026 and more than 15M later; more than 3,500 sites. M-Pesa Ethiopia had about 5.2M active users at FY-end March 2026 (+119%) and 5.69M by June 2026. — [Ecofin Agency](https://www.ecofinagency.com/news-digital/0805-55402-m-pesa-ethiopia-subscriber-base-jumps-120-to-5-2-million); [Safaricom Ethiopia](https://www.safaricom.et/en/whats-new/latest/news-and-blogs/safaricom-ethiopia-hits-10-million-customers-demonstrates-strong-performance-investment-and-job-creation); [Africa Business Communities](https://africabusinesscommunities.com/tech-24/safaricom-ethiopia-nears-break-even-as-customer-base-hits-14.7-million/); [Biznakenya](https://biznakenya.com/safaricom-ethiopia-surpasses-15m-subscribers/)
- M-PESA Ethiopia **lost about 510,000 active users in one quarter** (reported November 2026) while Safaricom Ethiopia neared break-even, with currency losses. — [tech-ish, 2026-11-06](https://tech-ish.com/2026/11/06/safaricom-ethiopia-break-even-currency-losses/)

**Shutdowns**
- Access Now/#KeepItOn have documented **at least 26 shutdowns in Ethiopia since 2016**, calling it Africa's leader for shutdowns. The page date is unclear. — [Access Now, Ethiopia region page](https://www.accessnow.org/region/ethiopia/)
- Regional blackouts have hit Amhara and Tigray (the Tigray outage lasted years). — [Access Now: Amhara](https://www.accessnow.org/keepiton-in-conflict-the-human-impact-of-internet-shutdowns-in-amhara-region-ethiopia/); [Scoop/Access Now on Tigray](https://www.scoop.co.nz/stories/WO2212/S00082/petition-au-must-take-urgent-steps-to-help-reconnect-tigray-to-the-internet.htm)
- The KeepItOn 2025 report gives two different counts in search snippets: at least 313 shutdowns in 52 countries (global), and "296 shutdowns in 54 countries". Africa had its worst year on record. — [Access Now 2025 Africa release](https://www.accessnow.org/press-release/resilience-and-resistance-internet-shutdowns-in-africa-in-2025/); [Daily Maverick, Dec 2025](https://www.dailymaverick.co.za/article/2025-12-19-offline-and-silenced-africas-quiet-rise-of-internet-repression/). The two counts were not reconciled because the page could not be fetched.

**Latency to cloud regions**
- af-south-1 is in **Cape Town**, not Johannesburg. — [Ernest Chiang latency tool](https://ernestchiang.com/tools/latency/)
- 2026 probe set (TCP to DynamoDB endpoints): **Lagos→AWS Cape Town 56 ms**, Lagos→Vultr Johannesburg 73 ms; **Nairobi→Vultr Johannesburg 62 ms**, **Nairobi→AWS Cape Town 73 ms**; Johannesburg→AWS Cape Town 35 ms. — [Tracemapper: Cloud latency from 33 cities](https://tracemapper.com/blog/cloud-latency-33-cities). The Lagos→Cape Town figure looks low for that geography; treat it as unverified.
- From Johannesburg: Frankfurt about 170 ms, Nairobi 30–40 ms, Lagos 90–100 ms. — [Africloud latency report](https://africloud.com/news/africa-latency-measured)
- From a European probe: Nairobi 181 ms, Lagos about 115 ms. — [Winheberg 2026](https://winheberg.com/en/blog/winheberg-network-latency-2026)
- AWS inter-region: af-south-1→eu-central-1 about 172 ms; af-south-1→eu-west-1 about 163 ms. — [Bluegoat AWS latency matrix](https://latency.bluegoat.net/)

**CDN PoPs**
- CloudFront PoPs in Africa: Cairo, Nairobi, Lagos (launched June 2023), Cape Town, Johannesburg. There are none in Addis Ababa. — [AWS CloudFront features](https://aws.amazon.com/cloudfront/features/); [TechNext, 2023-06-16](https://technext24.com/2023/06/16/amazon-cloudfront-edge-location/)
- Cloudflare: a third-party directory lists an "africa-addis-ababa" Cloudflare location (1 in Ethiopia, 312 worldwide). There is **no official Cloudflare confirmation**. Cloudflare's Djibouti PoP sits at Ethiopia's main international gateway. Mombasa (2015) was announced as serving Ethiopia, among other countries. — [getdeploying.com](https://getdeploying.com/datacenters-in-ethiopia); [Cloudflare blog: Curaçao and Djibouti](https://blog.cloudflare.com/curacao-and-djibouti); [Cloudflare blog: Mombasa](https://blog.cloudflare.com/mombasa-kenya-cloudflares-43rd-data-center/)

**Local data centres (Addis Ababa, Ethio ICT Park)**
- Wingu Africa ETH1: about $50M build; the **only Uptime Tier III facility-certified DC in Ethiopia**; signed a lease with Ethiopian Electric Utility in 2025; a 22 MW hyperscale campus is planned. Launch date conflicts between sources (DCD: Sept 2022; Baxtel: June 2023). — [Shega](https://shega.co/news/wingu-africa-becomes-first-certified-tier-iii-data-center-in-ethiopia); [DCD](https://datacenterdynamics.com/en/news/winguafrica-inaugurates-ethiopia-data-center); [Capacity Media](https://capacitymedia.com/article/29otcvon80h8p2a9k0qv4/news/wingu-africa-breaks-ground-on-hyperscale-data-centre-in-ethiopia); [PeeringDB](https://www.peeringdb.com/org/32918)
- Raxio ET1: carrier-neutral, about 2,000 m², with Tier III **design** (not facility) certification. Safaricom (Sun Data World) and Red Fox are also in the ICT Park. — [Baxtel: Raxio ET1](https://baxtel.com/data-center/raxio-ethiopia-et1); [datacentermap](https://datacentermap.com/ethiopia/addis-ababa/raxio-ethiopia); [CIO](https://www.cio.com/article/3606782/ethiopia-south-africa-data-centres-expand-sub-sahara-cloud-options.html)

### Inferences
- With no measured Addis latency data, the choice between af-south-1 and eu-central-1/eu-south-1 for the Ethiopian user base cannot be settled from desk research. Ethiopian international traffic exits mainly via Djibouti submarine cables, which go north (Red Sea → Europe/Middle East) as well as south. Frankfurt/Milan/Bahrain may therefore be competitive with Cape Town from Addis. **Run RUM/TCP probes from Ethio Telecom and Safaricom Ethiopia networks (e.g. RIPE Atlas probes, or a test page measuring fetch timings to each region) before choosing the primary region.**
- A practical architecture: primary origin in one region (decided by the probes), an edge cache/CDN with a Djibouti/Nairobi/Addis presence (Cloudflare looks best placed), and optionally a small Addis colo footprint (Wingu) later. That footprint would cache static assets and could help with data residency (Ethiopia's 2024 Personal Data Protection Proclamation is mentioned in [this vendor blog](https://bossbot.uk/blog/manychat-alternativa-et) and was not verified further).
- Shutdown resilience: offline-first PWA (cached shell plus queued actions), SMS/USSD fallbacks for critical flows (OTP, order status), idempotent retryable writes, and status messaging that degrades gracefully. Regional shutdowns (Amhara, Tigray) mean "Ethiopia up" does not mean "all Ethiopian users up".
- Safaricom Ethiopia has 59% 4G population coverage and Ethio Telecom has a much larger base, so design for intermittent 3G/4G with high RTT, not average-speed figures.

### Gaps
- Measured latency from Addis Ababa to any cloud region (AWS, Azure South Africa North, GCP africa-south1 Johannesburg, EU, Bahrain/UAE): none found.
- Azure and GCP Africa region latencies; Akamai, Fastly and Google CDN presence in Addis Ababa: not found.
- 2025/2026 Ethiopia median mobile speed, mobile data price per GB (Cable.co.uk/ITU), device/OS mix (low-end Android share): not retrieved.
- Ethiopia-specific 2025–2026 shutdown events in the KeepItOn 2025 report: page could not be fetched.
- GSMA Mobile Economy Sub-Saharan Africa 2025/2026 figures: not retrieved.

## Performance techniques for low-bandwidth users

### Takeaway
I found no new 2026-specific sources in the search budget. The recommendations are standard web-performance practice applied to the network facts above. The Core Web Vitals "good" thresholds (LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 at p75) are Google's published thresholds; they were **not re-fetched in this session**.

### Cited Findings
- Core Web Vitals thresholds: LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1, measured at the 75th percentile of page loads. — [web.dev: Web Vitals](https://web.dev/articles/vitals) (canonical source, not re-fetched this session)
- Ethiopian fixed broadband median about 9 Mbps, and mobile 4G coverage is partial (Safaricom 59%). — see the citations in the section above.

### Inferences
- Budgets for the Ethiopian market (proposal, not sourced): ≤170 KB compressed critical JS on initial routes; ≤1 MB total first-load page weight; LCP image ≤100 KB AVIF with WebP/JPEG fallback (Next.js `images.formats` supports both); fonts subset to Latin + Ge'ez (Ethiopic) and self-hosted. Ethiopic fonts are large, so subset them.
- Prefer static/ISR and streaming SSR with React Server Components (which reduce client JS) for catalog and listing pages. Serve over Brotli and HTTP/3 (QUIC helps on lossy mobile links) through the CDN. Use a service worker to cache the app shell and recently viewed listings, and support offline cart/message drafts.
- Add a data-saver mode: respect `Save-Data` / `navigator.connection.saveData`, then serve low-quality image placeholders, disable autoplay video, and use smaller page sizes.
- RUM: collect CWV with the `web-vitals` library, segmented by country/ASN (Ethio Telecom AS24757 vs Safaricom Ethiopia), plus test on throttled low-end Android devices. AS numbers should be verified on PeeringDB.

### Gaps
- No 2026 web.dev/HTTP Archive data specific to African device mix or CrUX p75 for Ethiopia was retrieved.

## Payment infrastructure per market and orchestration

### Takeaway
Ethiopia has to be served through **local, NBE-licensed rails**. Telebirr is the dominant wallet (merchant fee reportedly about 0.5%, quoted case by case). Aggregators (Chapa, ArifPay, SantimPay) cost about 2–3%, a range that only secondary sources confirm. M-Pesa Ethiopia is growing but volatile. In Nigeria, Paystack (1.5% + ₦100, capped at ₦2,000) and Flutterwave (about 2% effective as of Oct 2026) are the standard choices. In EU/UK/US, Stripe Connect has transparent marketplace pricing; Adyen for Platforms prices by quote. Payment orchestration vendors (Spreedly, Primer) price by quote, and Hyperswitch can be self-hosted for free. None of them clearly covers Ethiopian rails, so build a thin in-house provider abstraction.

### Cited Findings
**Ethiopia: regulation**
- NBE Directive ONPS/10/2025 (amendment to the Payment Instrument Issuer licensing directive), in force 12 May 2025: e-money daily limit raised to **ETB 300,000**; PII minimum capital **ETB 100M**; single-owner cap 60%; mandatory interoperability via the national or a licensed switch. — [Addis Insight, 2025-05-27](https://addisinsight.net/2025/05/27/national-bank-of-ethiopia-issues-new-directive-to-strengthen-digital-payment-ecosystem/); [NBE on X](https://x.com/NBEthiopia/status/1927349786488840515?lang=en); [Stockmarket.et](https://www.stockmarket.et/ethiopia-tightens-the-rules-for-digital-payment-providers/)
- National Payment System (Amendment) Proclamation 1282/2023 opened the sector to foreign investment (which enabled M-Pesa). Operating a payment system or issuing a payment instrument requires NBE authorization, and instruments are issued against ETB. — [NBE draft National Digital Payments Strategy 2026–2030](https://nbe.gov.et/wp-content/uploads/2025/12/NATIONAL_DIGITAL_PAYMENT_STRATEGY_2026-2030_Draft_Document.pdf); [Afriwise](https://www.afriwise.com/blog/ethiopias-virtual-asset-ban-explained-what-the-nbes-july-2026-notice-actually-covers)
- The NBE issued a **virtual-asset ban notice in July 2026**, so crypto payments are off the table. — [Afriwise](https://www.afriwise.com/blog/ethiopias-virtual-asset-ban-explained-what-the-nbes-july-2026-notice-actually-covers)
- FX: the birr was floated under the July 2024 FX policy. An amended forex directive lets banks issue international payment cards and lets foreign investors remit profits and dividends without prior NBE approval (with reporting). — [Wikipedia: 2024 Ethiopian FX policy](https://en.wikipedia.org/wiki/2024_Ethiopian_foreign_exchange_rate_policy); [Addis Standard](https://addisstandard.com/national-bank-amends-forex-directive-allowing-international-payment-cards-easing-fx-account-rules/)
- NBE payment-system directives index. — [NBE](https://nbe.gov.et/directives/poyment-system/)

**Ethiopia: providers and fees (low confidence; mostly secondary sources)**
- Telebirr: 310,000+ merchants; merchant fee about 0.5%, per a fintech report. Another source says direct rates are unpublished and set per agreement. — [KEENGS Africa Fintech Report 2026](https://geniecapital.co/storage/drive/ZcfOnNbygYAaVBpUc5OZUHU7KkGhrCJG7NSUqDZ2.pdf); [Telebirr fee calculator](https://metricsuite.tools/telebirr-ethio-payment-fee-calculator/)
- Chapa: the only Ethiopian gateway with a full public fee schedule, according to a comparison site; fees cited at about 2–3% (not confirmed on chapa.co). Telebirr through Chapa allows ETB 1–75,000 per payment. — [payment.et compare](https://payment.et/compare); [Chapa docs](https://developer.chapa.co/charge/initiate-payments); [Dreamtech guide](https://dreamtech.et/guides/chapa-payment-integration-ethiopia)
- ArifPay and SantimPay: no published fees found. — [payment.et compare](https://payment.et/compare)

**Nigeria**
- Paystack: local 1.5% + ₦100 (₦100 waived under ₦2,500; capped at ₦2,000); international cards 3.9% + ₦100; plus 7.5% VAT on fees. Pricing page as of Oct 2026, per secondary sources. — [Pryme](https://www.mypryme.com/blog/nigerian-clients-paying-via-paystack-flutterwave-links-us); [Awajis](https://awajis.com/online-payment-gateways-in-nigeria/)
- Flutterwave: Oct 2026 figures put local at 1.4% + 0.6% platform fee = **2%**, international at 4.8%, plus 7.5% VAT. Older 2026 sources say 1.4% local / 3.8% international. Sources also disagree on whether a cap applies. — [Nivarix](https://nivarix.com/insights/best-payment-gateways-nigeria-2026); [Kudicompass](https://kudicompass.com/paystack-vs-flutterwave-nigeria-payment-gateway-comparison-2026/); [Startupik](https://startupik.com/payment-gateways-for-startups-in-nigeria/)

**Global marketplaces**
- Stripe Connect: when Stripe handles seller pricing, the platform pays no Connect fees. When the platform handles pricing, the cost is **$2 per monthly active connected account plus 0.25% + 25¢ per payout** (a review cites a screenshot of Stripe's page dated 12 Nov 2026). The US card base rate is 2.9% + 30¢. — [Whop](https://whop.com/blog/stripe-connect/); [ISV Payment Integration](https://isvpaymentintegration.com/reviews/stripe/); [Drop-desk](https://drop-desk.com/blog/guides/stripe-fees-for-marketplace-operators/)
- Adyen for Platforms: platform pricing is not published. Secondary sources cite interchange++ plus about 13¢ per transaction (the 0.60% figure is disputed); deals are negotiated. One third-party estimate puts a $100K/month GMV marketplace at about $2,000–2,500/month on Adyen vs about $3,975 on Stripe Connect. — [Marketplace Payments Lab](https://marketplacepaymentslab.com/compare/stripe-connect-vs-adyen-for-platforms); [Hackceleration](https://hackceleration.com/labs/best/marketplace-payment-gateway)

**Orchestration**
- Hyperswitch has a free self-hosted Community Edition (90+ integrations, unified checkout SDK, payout orchestration); its cloud and enterprise tiers are priced by quote. — [Toolradar](https://toolradar.com/tools/hyperswitch-prism/pricing)
- Spreedly is subscription or usage based, reportedly from about $1,500/month (unverified). Primer is enterprise pricing only. — [Capterra: Spreedly](https://capterra.com/p/114956/Spreedly/); [Gartner](https://www.gartner.com/reviews/product/spreedly-payments-orchestration-platform); [Fungies](https://fungies.io/best-payment-orchestration-platforms-saas-2026/)

### Inferences
- Ethiopia: start with **Chapa** (public fees, developer documentation, supports Telebirr, CBE Birr and cards) for speed to market. Then negotiate **direct Telebirr** (about 0.5%) once volume justifies it, and add M-Pesa Ethiopia through an aggregator. Marketplace split payouts and escrow will need NBE-compliant settlement in ETB, possibly through a licensed partner bank. **This is a legal/product decision to surface, not to make silently** (AGENTS.md rule).
- Cross-border: foreign buyers paying Ethiopian sellers, or the reverse, runs into FX controls. Keep Ethiopia as a domestic ETB ledger at launch and run international flows through Stripe/Adyen entities outside Ethiopia.
- Build an internal `PaymentProvider` interface (initiate, verify webhook, refund, payout) with idempotency keys. Hyperswitch is the best candidate if an orchestrator is wanted (it is open source and self-hosted), but it is unlikely to ship Telebirr/Chapa connectors out of the box (unverified).
- Cash on delivery remains important in Ethiopia and Nigeria. Model it as a payment method with a delivery-confirmation state and seller risk limits.

### Gaps
- Kenya M-Pesa Daraja/Lipa na M-Pesa tariffs, South Africa (PayFast, Peach, Ozow), DPO Pay, Cellulant, Moniepoint, Checkout.com, CBE Birr API, and M-Pesa Ethiopia merchant fees: not retrieved within the search budget.
- Official Chapa, ArifPay, SantimPay and Telebirr fee schedules: none verified at the primary source.
- Whether Stripe or Adyen can onboard Ethiopian-domiciled sellers (almost certainly not; unverified).

## Communications: SMS/OTP, WhatsApp, push, email

### Takeaway
SMS to Ethiopia through global CPaaS is **very expensive** (Twilio about $0.34 per segment). Local or African aggregators quote about $0.03. WhatsApp authentication messages cost about $0.004 under "Rest of Africa". Use local SMS routes for Ethiopian OTP, WhatsApp as the primary OTP and notification channel where users have it, and push/email as free or cheap channels.

### Cited Findings
- Twilio outbound SMS to Ethiopia: **$0.3425 per segment** (listings dated Sept and Oct 2026). One other guide gives $0.05–0.08, which looks out of date. — [Textbee: Twilio SMS pricing](https://textbee.dev/sms-pricing/twilio); [DroidSender](https://droidsender.com/sms-prices-by-country); contra [sent.dm](https://www.sent.dm/en/resources/sms-pricing/ethiopia-sms-pricing)
- eSMS Africa index (updated 3 Nov 2026): Ethiopia about **$0.0331 per SMS** on Ethio Telecom and Safaricom, with volume tiers. — [eSMS Africa pricing index](https://esmsafrica.io/sms-pricing)
- Africa's Talking publishes per-country SMS and WhatsApp pricing; WhatsApp service-window replies are listed at $0.002 per message. The Ethiopia SMS rate was not visible in the snippet. — [Africa's Talking pricing](https://africastalking.com/pricing)
- WhatsApp Business (Meta rate card, Oct 2026, per delivered message): **Rest of Africa authentication $0.0040, marketing $0.0225**. Nigeria authentication $0.0067 and marketing $0.0516 (possibly an older card). South Africa authentication rose to $0.0095 on 1 Oct 2026. Rates were rechecked on 20 Nov 2026 and found unchanged. — [Nonito](https://www.nonito.io/whatsapp-business-api-pricing); [A2Z Tech](https://a2ztech.co.za/insights/a2z-insights-whatsapp-business-pricing-public-facing); [Flowcall](https://www.flowcall.co/blog/whatsapp-business-api-pricing); [wha.tools pricing history](https://wha.tools/whatsapp-api-pricing-history)

### Inferences
- At 1M sign-ups with about 1.5 OTPs each, Ethiopian SMS would cost roughly $514K through Twilio vs roughly $50K through a local aggregator vs roughly $6K through WhatsApp authentication. This is an order-of-magnitude reason to route Ethiopian OTP locally (AfroMessage, eSMS Africa, or a direct Ethio Telecom/Safaricom sender ID) and to offer WhatsApp/Telegram OTP first.
- Use multi-provider failover for OTP (a primary local route plus Africa's Talking or Infobip as backup), and track delivery rate per carrier.

### Gaps
- AfroMessage pricing, Infobip and Vonage Africa rates, Kenya, Nigeria, EU and US SMS rates: not retrieved.
- Push (FCM is free; APNs is free; OneSignal tiers) and email (SES, Postmark, Resend, SendGrid 2026 pricing): not retrieved. The search tool returned no email results.

## Maps/geolocation and AI providers/gateway

### Takeaway
Google Maps Platform replaced the $200 monthly credit with **per-SKU free caps** on 1 March 2025 (10K Essentials / 5K Pro / 1K Enterprise calls per month). Dynamic Maps then cost about $7 per 1,000. At 1M+ DAU, this argues for OSM-based vector tiles (MapTiler/self-hosted, Protomaps) with Google used only for geocoding/Places where coverage matters. I did not retrieve 2026 pricing for Mapbox or the AI gateways.

### Cited Findings
- Since 1 March 2025, Google gives free usage caps instead of the $200 credit: 10,000 Essentials, 5,000 Pro and 1,000 Enterprise calls per SKU per month. Discounts apply per SKU, not pooled. — [Google Maps Platform pricing overview](https://developers.google.com/maps/billing/overview/); [Google billing FAQ](https://developers.google.com/maps/billing-and-pricing/faq?hl=en)
- Dynamic Maps: 10K free, then about $7.00 per 1,000 (third-party figure). Subscription plans start at $100/month for 50K combined calls. — [StoreRocket](https://storerocket.io/learn/google-maps-api-pricing); [Woosmap](https://www.woosmap.com/blog/is-google-maps-api-free)

### Inferences
- Address quality in Ethiopia is poor (landmark-based). Use pin-drop plus a free-text landmark field, and do not rely on geocoding alone.
- AI assistant: no Africa region exists for Anthropic or OpenAI. Route through a gateway (LiteLLM self-hosted, or Cloudflare/Vercel AI Gateway) for failover, caching and spend limits, served from the same region as the API. Stream responses so the slow round trip to Africa matters less. Not sourced this session.

### Gaps
- Mapbox, MapTiler and Protomaps 2026 pricing; Google Maps coverage quality in Ethiopia.
- Anthropic, OpenAI, Bedrock and Vertex regional availability and pricing; Vercel AI Gateway, Cloudflare AI Gateway, LiteLLM and Portkey pricing: the search returned nothing relevant within the budget.
