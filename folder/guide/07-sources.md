# 07 – Sources

[← Guide home](README.md)

## Acronyms on this page

Every acronym used on this page, A to Z. The full list for the whole guide is in [09 – Glossary](09-glossary.md).

| Acronym | Stands for | What it means here |
|---|---|---|
| **ASVS** | Application Security Verification Standard (OWASP) | A detailed security checklist the app is tested against |
| **CDN** | Content Delivery Network | Servers around the world that keep copies of pages and images close to users |
| **COP32** | 32nd Conference of the Parties | The UN climate summit in Addis Ababa, reported for 8–19 Nov 2027 |
| **CPU** | Central Processing Unit | The processor; server sizes are given as CPUs and GB of memory |
| **CU** | Compute Unit | Neon's billing unit for database compute (per CU-hour) |
| **DAU** | Daily Active Users | How many different people use the app on a given day |
| **DSA** | Digital Services Act (EU) | EU law on online platforms and marketplaces |
| **FX** | Foreign Exchange | Converting birr to dollars and back; regulated by the NBE |
| **FXD** | Foreign Exchange Directive (NBE) | The NBE directive series; FXD/04/2026 allows international virtual cards |
| **GB** | Gigabyte | Unit of memory or storage |
| **GDPR** | General Data Protection Regulation | The EU privacy law; the strictest common standard, used as the baseline |
| **MB** | Megabyte | 1,000 KB |
| **NBE** | National Bank of Ethiopia | Ethiopia's central bank and payments regulator |
| **NDPA** | Nigeria Data Protection Act (2023) | Nigeria's privacy law |
| **ODPC** | Office of the Data Protection Commissioner (Kenya) | Kenya's privacy regulator |
| **OWASP** | Open Worldwide Application Security Project | The non-profit behind the Top 10 and ASVS security standards |
| **PAYG** | Pay As You Go | Billing only for what you use, no fixed plan |
| **PDF** | Portable Document Format | A document file |
| **PDP** | Personal Data Protection Proclamation (Ethiopia) | Ethiopia's privacy law, Proclamation No. 1321/2024 |
| **PITR** | Point-In-Time Recovery | Restoring the database to any minute in the past days, not just last night's backup |
| **POPIA** | Protection of Personal Information Act (South Africa) | South Africa's privacy law |
| **R2** | Cloudflare R2 | Cloudflare's file storage for uploads and images (free up to 10 GB) |
| **SMS** | Short Message Service | Text messages, used for OTP codes |
| **SSL** | Secure Sockets Layer | Old name for TLS; "SSL certificate" still means the HTTPS certificate |
| **TLS** | Transport Layer Security | The encryption behind HTTPS |
| **UN** | United Nations | The organisation that hosts the COP climate summits |
| **UNFCCC** | UN Framework Convention on Climate Change | The UN body that runs the COP summits |
| **WCAG** | Web Content Accessibility Guidelines | The accessibility standard; WCAG 2.2 AA is the target |

Checked 2026-12-15 by web search. Where official pages could not be read in full, the figure is marked **(secondary)**. Verify every price on the provider's live pricing page before paying.

## Hosting and infrastructure prices

| Topic | Figure used | Source |
|---|---|---|
| Render web services | Free sleeps after 15 min idle, 750 h/month; Starter $7 (0.5 CPU/512 MB); Standard $25 (1 CPU/2 GB); Pro $85 | [Render pricing](https://render.com/pricing), [compute plans update](https://render.com/docs/compute-plans-update), [temps.sh review](https://temps.sh/blog/render-pricing-2026) (secondary) |
| Supabase | Pro $25/org with $10 compute credit; Free pauses after 7 days idle; PITR (Point-In-Time Recovery) $100/month per 7 days | [Supabase pricing](https://supabase.com/pricing), [billing docs](https://supabase.com/docs/guides/platform/billing-on-supabase) |
| Vercel | Pro $20/month per seat with $20 usage credit; Hobby non-commercial | [Vercel Pro plan docs](https://vercel.com/docs/plans/pro-plan), [Vercel pricing](https://vercel.com/pricing) |
| Cloudflare R2 | 10 GB-month, 1M Class A and 10M Class B operations free; $0.015/GB-month; free egress | [R2 pricing](https://developers.cloudflare.com/r2/pricing/) |
| Cloudflare Pro | $20/month annual, $25 monthly | [Cloudflare plans](https://www.cloudflare.com/plans/), [2023 pricing announcement](https://blog.cloudflare.com/adjusting-pricing-introducing-annual-plans-and-accelerating-innovation/) (secondary for 2026) |
| Upstash Redis | Free 256 MB + 500k commands/month; PAYG (Pay As You Go) $0.20 per 100k commands with budget cap; fixed from $10 | [Upstash Redis pricing](https://upstash.com/pricing/redis), [billing docs](https://upstash.com/docs/redis/overall/billing) |
| Neon | Usage-based; Launch $0.106/CU-hour, Scale $0.222/CU-hour; no minimum fee | [Neon pricing](https://neon.com/pricing) |
| Hetzner | Two 2026 price rises; cost-optimised plans temporarily unavailable | [Hetzner price adjustment](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/), [Findstack](https://findstack.com/resources/hetzner-price-increase-2026) (secondary) |
| High-level budgets | Pre-launch $39.5k/month → 1M+ DAU (Daily Active Users) $268.5k/month | [`../real/20-infrastructure-budget`](../real/20-infrastructure-budget/README.md) |

> **✅ My recommendation:** re-check each price **on the day you pay**, save a dated PDF or screenshot of the pricing page, and re-check all prices **every 6 months**, because several providers changed prices in 2026.

## Ethiopia: payments, connectivity, law

| Topic | Source |
|---|---|
| NBE (National Bank of Ethiopia) Directive FXD/04/2026: easier international cards for FX (Foreign Exchange) account holders | [NBE directive PDF](https://nbe.gov.et/wp-content/uploads/2026/02/DIRECTIVE-NO.-FXD042026-1.pdf), [Mondaq summary](https://www.mondaq.com/contracts-and-commercial-law/1762644/nbe-directive-fxd042026-major-relaxation-of-foreign-exchange-rules-what-investors-and-businesses-need-to-know), [African Business](https://african.business/2026/02/quick-reads/overseas-and-e-commerce-payments-to-be-made-easier-in-ethiopia) |
| telebirr virtual Mastercard and Pay Local (15 Dec 2026), with early criticism | [Ethio telecom](https://www.ethiotelecom.et/ethio-telecom-mastercard-and-dashen-bank-officially-launch-a-virtual-prepaid-card-and-eemeas-first-pay-local-merchant-acceptance-solution-in-ethiopia/), [Dashen Bank](https://dashenbanksc.com/dashen-bank-ethio-telecom-sc-and-mastercard-advance-digital-payments-through-virtual-prepaid-cards-and-eemeas-first-pay-local-merchant-acceptance-solution-in-ethiopia/), [Ethiopian Business Review](https://ethiopianbusinessreview.net/ethiopia-gets-eemeas-first-mastercard-pay-local-as-telebirr-opens-up-to-global-payments/), [Ethiopia Today ($500 limit)](https://ethiopiatoday.net/ethio-telecom-launches-virtual-prepaid-card-and-mastercard-pay-local-on-telebirr/), [Addis Insight (criticism)](https://addisinsight.net/2026/12/19/telebirrs-new-mastercard-virtual-card-faces-criticism-over-travel-requirements-and-high-fees/) |
| COP32 in Addis Ababa, 8–19 Nov 2027, 100,000+ visitors | [2027 UN Climate Change Conference](https://en.wikipedia.org/wiki/2027_United_Nations_Climate_Change_Conference), [ENA](https://www.ena.et/web/eng/w/eng_10135840), [allAfrica](https://allafrica.com/stories/202612240056.html). Confirm the dates on the UNFCCC site |
| Bank virtual and prepaid international cards (Abay, Dashen, Awash, Nib) | [The Paypers: Abay Bank](https://thepaypers.com/payments/news/abay-bank-launches-international-visa-prepaid-card), [Capital Ethiopia: EthSwitch settlement account](https://capitalethiopia.com/2026/08/08/ethswitch-opens-international-settlement-account-to-support-global-card-services/) |
| Connectivity, shutdowns, CDN (Content Delivery Network) locations, Addis Ababa data centres, payments, SMS and WhatsApp prices | [`../research-notes/05`](../research-notes/05-africa-global-performance-payments.md) (all sources listed there) |
| Security, identity and compliance (GDPR (General Data Protection Regulation), DSA (Digital Services Act), PDP (Personal Data Protection Proclamation) 1321/2024, NDPA (Nigeria Data Protection Act), ODPC (Office of the Data Protection Commissioner), POPIA (Protection of Personal Information Act)) | [`../research-notes/04`](../research-notes/04-security-identity-compliance.md) |

## Practice and standards

- [The Twelve-Factor App: config per environment](https://12factor.net/config)
- [Semantic Versioning](https://semver.org)
- [GitHub: deployment environments and required reviewers](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment)
- [Vercel: set up a custom domain](https://vercel.com/docs/domains/set-up-custom-domain)
- [Cloudflare: SSL/TLS encryption modes](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/)
- [OWASP (Open Worldwide Application Security Project) ASVS (Application Security Verification Standard)](https://owasp.org/www-project-application-security-verification-standard/), [WCAG (Web Content Accessibility Guidelines) 2.2](https://www.w3.org/TR/WCAG22/)
- [web.dev: Core Web Vitals](https://web.dev/articles/vitals)

## Repository evidence

- What the app requires and the pre-launch fixes: [`../real/01-current-app-requirements`](../real/01-current-app-requirements/README.md)
- Migration approach for data: [`../real/19-migration-from-prototype`](../real/19-migration-from-prototype/README.md)
- Current deployment: `render.yaml`, `.github/workflows/deploy.yml`, `docs/infrastructure/CURRENT_STATE.md`, `backend/.env.production.example`, `frontend-next/.env.example`

> **✅ My recommendation:** for anything legal (NBE directives, data protection), treat these sources as a starting point for your lawyer, not as the final word.
