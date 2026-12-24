# 09 – Glossary: every acronym in this guide

[← Guide home](README.md)

Every acronym used anywhere in the guide, A to Z, with the chapters where it appears. Each chapter also has its own table at the top.

| Acronym | Stands for | What it means here | Chapters |
|---|---|---|---|
| **AA** | Level AA (of WCAG) | The middle accessibility level that laws such as the European Accessibility Act require | 03, 05 |
| **ADR** | Architecture Decision Record | A numbered decision written in the repo, e.g. ADR-016 on paying foreign providers | Home |
| **AI** | Artificial Intelligence | The app's AI assistant, paid per use | 02, 03, 04, 05 |
| **API** | Application Programming Interface | The backend that the website and apps call: `api.nodbusiness.com` | 01, 02, 03, 04, 05, 06 |
| **ASVS** | Application Security Verification Standard (OWASP) | A detailed security checklist the app is tested against | 05, 07, 08 |
| **AVIF** | AV1 Image File Format | A modern image format that is much smaller than JPEG, good for slow networks | 02, 03 |
| **AWS** | Amazon Web Services | Amazon's cloud; used in the Level 3 (High) design | Home, 02, 03, 04, 08 |
| **AZ** | Availability Zone | A separate data centre inside one cloud region; "Multi-AZ" keeps running if one fails | 02, 03 |
| **CA** | Certificate Authority | A company that issues HTTPS certificates (e.g. Let's Encrypt) | 05 |
| **CAA** | Certification Authority Authorization (DNS record) | A DNS record that says which CAs may issue certificates for nodbusiness.com | 05 |
| **CBE** | Commercial Bank of Ethiopia | The largest Ethiopian bank; "CBE Birr" is its mobile money | 03 |
| **CCPA/CPRA** | California Consumer Privacy Act / California Privacy Rights Act | California's privacy laws, relevant if you serve US users | 03 |
| **CD** | Continuous Delivery / Deployment | Automatically releasing tested code to staging or production | 08 |
| **CDN** | Content Delivery Network | Servers around the world that keep copies of pages and images close to users | 02, 05, 07 |
| **CI** | Continuous Integration | Automatically building and testing every change (GitHub Actions) | 01, 05, 08 |
| **CNAME** | Canonical Name (DNS record) | A DNS record that points one name to another, e.g. `www` → Vercel | 05 |
| **COP32** | 32nd Conference of the Parties | The UN climate summit in Addis Ababa, reported for 8–19 Nov 2027 | 03, 04, 06, 07 |
| **COPPA** | Children's Online Privacy Protection Act | US law on data of children under 13 | 03 |
| **CPU** | Central Processing Unit | The processor; server sizes are given as CPUs and GB of memory | 02, 03, 04, 07 |
| **CSP** | Content Security Policy | A browser header that limits which scripts and sources a page may load | 05 |
| **CU** | Compute Unit | Neon's billing unit for database compute (per CU-hour) | 07 |
| **DAU** | Daily Active Users | How many different people use the app on a given day | 02, 04, 07 |
| **DB** | Database | Where the app's data is stored (Postgres) | 01, 04, 05 |
| **DDoS** | Distributed Denial of Service | An attack that floods the site with traffic to knock it offline | 02, 05 |
| **DevOps** | Development + Operations | The practice of the same team building, releasing and running the software | 02, 08 |
| **DKIM** | DomainKeys Identified Mail | Email signing that proves mail really comes from nodbusiness.com | 02, 05 |
| **DMARC** | Domain-based Message Authentication, Reporting and Conformance | Email rule telling inboxes what to do with mail that fails SPF/DKIM | 02, 05 |
| **DNS** | Domain Name System | The internet's address book: turns nodbusiness.com into server addresses | 02, 05, 06, 08 |
| **DNSSEC** | DNS Security Extensions | Signs DNS answers so nobody can fake them | 05 |
| **DORA** | DevOps Research and Assessment | Google research group whose four metrics measure delivery speed and stability | 08 |
| **DPA** | Data Processing Agreement | The contract with each provider that handles personal data for you | 03 |
| **DR** | Disaster Recovery | How the service comes back after a major failure (e.g. a whole region down) | 02, 04 |
| **DSA** | Digital Services Act (EU) | EU law on online platforms and marketplaces | 07 |
| **DSS** | Data Security Standard (PCI DSS) | The card industry's security rules | 01 |
| **ECS** | Elastic Container Service (AWS) | AWS service that runs containers; used in the Level 3 design | 02 |
| **ETH1** | Wingu Africa's Addis Ababa data centre | A local data centre option for data that must stay in Ethiopia | 03 |
| **EU** | European Union | Also the region where the servers run (Frankfurt) | Home, 03, 04 |
| **FX** | Foreign Exchange | Converting birr to dollars and back; regulated by the NBE | 03, 06, 07 |
| **FXD** | Foreign Exchange Directive (NBE) | The NBE directive series; FXD/04/2026 allows international virtual cards | Home, 05, 06, 07 |
| **GB** | Gigabyte | Unit of memory or storage | 02, 03, 07 |
| **GCP** | Google Cloud Platform | Google's cloud, an alternative to AWS | 02 |
| **GDPR** | General Data Protection Regulation | The EU privacy law; the strictest common standard, used as the baseline | 02, 03, 07 |
| **HSTS** | HTTP Strict Transport Security | Header that tells browsers to always use HTTPS for the site | 01, 05 |
| **HTTP** | HyperText Transfer Protocol | How browsers and servers talk; HTTP/3 is the newest, faster version | 01, 02, 03, 05 |
| **HTTPS** | HTTP Secure | HTTP encrypted with TLS: the padlock in the browser | 01, 05 |
| **IBM** | International Business Machines | The company that publishes the Coursera CI/CD course | 08 |
| **ID** | Identifier / Identity document | A unique code, or a national ID / Fayda card in verification | Home, 04, 05, 06 |
| **IO** | Input/Output (in "Socket.IO") | Part of the name of the real-time chat library Socket.IO | 01, 02, 05, 08 |
| **IP** | Internet Protocol (address) | The numeric address of a computer on the internet | 03 |
| **ISO** | International Organization for Standardization | ISO 27001 is the information-security certificate enterprises ask for | 02, 03, 04 |
| **JS** | JavaScript | The language the frontend and backend are written in | 03 |
| **KB** | Kilobyte | 1,000 bytes; used for page-size budgets | 03 |
| **KYC** | Know Your Customer | Checking a seller's identity before paying them out | 05 |
| **LFS162** | Linux Foundation course 162 | The free "Introduction to DevOps and SRE" course | 08 |
| **MB** | Megabyte | 1,000 KB | 02, 03, 07 |
| **MX** | Mail Exchanger (DNS record) | A DNS record saying which server receives email for the domain | 05 |
| **NAT** | Network Address Translation | A cloud gateway that lets private servers reach the internet (charged per GB on AWS) | 03 |
| **NBE** | National Bank of Ethiopia | Ethiopia's central bank and payments regulator | Home, 03, 05, 06, 07 |
| **NDPA** | Nigeria Data Protection Act (2023) | Nigeria's privacy law | 02, 03, 07 |
| **NDPC** | Nigeria Data Protection Commission | The regulator under the NDPA | 03 |
| **OAuth** | Open Authorization | The standard behind "Sign in with Google" | 01, 05, 06 |
| **ODPC** | Office of the Data Protection Commissioner (Kenya) | Kenya's privacy regulator | 02, 03, 07 |
| **OSM** | OpenStreetMap | The free, community-made world map the app uses | 01, 05 |
| **OTP** | One-Time Password | The 6-digit code sent by SMS or email to log in or verify | 01, 02, 03, 05 |
| **OWASP** | Open Worldwide Application Security Project | The non-profit behind the Top 10 and ASVS security standards | 05, 07, 08 |
| **PAYG** | Pay As You Go | Billing only for what you use, no fixed plan | 07 |
| **PCI** | Payment Card Industry | The card networks' security body (PCI DSS) | 01, 03 |
| **PDF** | Portable Document Format | A document file | 07 |
| **PDP** | Personal Data Protection Proclamation (Ethiopia) | Ethiopia's privacy law, Proclamation No. 1321/2024 | 07 |
| **PDPL** | Personal Data Protection Law (Egypt) | Egypt's privacy law | 03 |
| **PITR** | Point-In-Time Recovery | Restoring the database to any minute in the past days, not just last night's backup | Home, 02, 03, 04, 05, 07 |
| **PMTiles** | Protomaps Tiles | A single-file map format you can host cheaply on R2 | 02, 05 |
| **POPIA** | Protection of Personal Information Act (South Africa) | South Africa's privacy law | 03, 07 |
| **PPR** | Partial Prerendering (Next.js) | Serving most of a page from cache and filling the dynamic parts later | 01, 02 |
| **PR** | Pull Request | A proposed change on GitHub, reviewed before merging | 05 |
| **PWA** | Progressive Web App | A website that installs like an app and works offline | 03 |
| **QR** | Quick Response (code) | The square barcode you scan with a phone to pay | 03, 04 |
| **R2** | Cloudflare R2 | Cloudflare's file storage for uploads and images (free up to 10 GB) | 01, 02, 05, 06, 07 |
| **RAM** | Random Access Memory | Server memory | 02, 03 |
| **RDS** | Relational Database Service (AWS) | AWS managed Postgres | 02, 03 |
| **RPO** | Recovery Point Objective | The most data you can afford to lose, measured in time | 02 |
| **RTO** | Recovery Time Objective | How long the service may be down before it is back | 02 |
| **RUM** | Real User Monitoring | Measuring speed on real users' devices (e.g. Vercel Speed Insights) | 05 |
| **SAQ** | Self-Assessment Questionnaire (PCI) | SAQ A is the simplest level, possible because Chapa/Stripe host the checkout | 01, 03 |
| **SES** | Simple Email Service (AWS) | AWS email sending | 02 |
| **SLA** | Service Level Agreement | A provider's written uptime promise, with refunds if missed | 01, 02 |
| **SLO** | Service Level Objective | Your own target, e.g. "99.5% of requests succeed" | Home, 06, 08 |
| **SMS** | Short Message Service | Text messages, used for OTP codes | Home, 01, 02, 03, 04, 05, 06, 07 |
| **SOC** | System and Organization Controls (SOC 2) | An audit report on security controls; Type II covers a period of time | 02, 03, 04 |
| **SPF** | Sender Policy Framework | DNS record listing which servers may send email for the domain | 02, 05 |
| **SRE** | Site Reliability Engineering | Google's discipline for running reliable production services | Home, 02, 08 |
| **SSL** | Secure Sockets Layer | Old name for TLS; "SSL certificate" still means the HTTPS certificate | 01, 05, 07, 08 |
| **TD** | Technical Debt (register) | A known shortcut recorded in the repo, e.g. TD-022 | 01 |
| **TIN** | Taxpayer Identification Number | The business tax number needed for payments and invoices | 05, 06 |
| **TLS** | Transport Layer Security | The encryption behind HTTPS | 01, 05, 07, 08 |
| **TXT** | Text (DNS record) | A DNS record for verification and email rules (SPF, DMARC) | 05 |
| **UK** | United Kingdom | Part of the "global" market (UK privacy law follows GDPR) | 03 |
| **UN** | United Nations | The organisation that hosts the COP climate summits | 03, 04, 06, 07 |
| **UNFCCC** | UN Framework Convention on Climate Change | The UN body that runs the COP summits | 07 |
| **URL** | Uniform Resource Locator | A web address | 01, 05 |
| **US** | United States | Part of the "global" market (state privacy laws such as CCPA) | 03 |
| **USD** | United States Dollar | Currency used for all prices in this guide | Home, 02, 04, 05, 06 |
| **USSD** | Unstructured Supplementary Service Data | The \*123# phone menus used for mobile money on basic phones | 03 |
| **VAPID** | Voluntary Application Server Identification | The key pair that lets the server send web push notifications | 01, 05, 06 |
| **VAT** | Value Added Tax | Sales tax on goods and services; 15% in Ethiopia | 05, 06 |
| **VPS** | Virtual Private Server | A rented virtual machine you manage yourself (e.g. Hetzner) | 04 |
| **WAF** | Web Application Firewall | A filter in front of the site that blocks attacks and bad bots | Home, 02, 05 |
| **WCAG** | Web Content Accessibility Guidelines | The accessibility standard; WCAG 2.2 AA is the target | 03, 05, 07 |
| **XL** | Extra Large | A database compute size on Supabase | 02, 03 |
