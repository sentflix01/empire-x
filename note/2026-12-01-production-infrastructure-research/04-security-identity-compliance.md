# Security, Identity and Compliance-Driven Infrastructure (Nodbusiness, as of 2026-12-01)

> Status: exploratory research note (non-authoritative, per `project-brain/README.md`). Not legal advice. Sixteen tool calls were used. Most pricing comes from vendor pages seen through search snippets or from third-party aggregators, and is marked that way. Items marked **[prior knowledge, unverified here]** come from model training data and were not re-confirmed in this session. Verify them before relying on them. `digitalpolicyalert.org` could not be fetched because it is not on the session's network allowlist; Ethiopian article-level detail therefore rests on secondary summaries.
>
> Legend: **[LAW]** = legal requirement; **[BP]** = best practice / standard voluntarily adopted; **[CONTRACT]** = imposed by contract (card schemes, acquirer, PSP).

## 1. Identity and authentication: build vs buy, MFA/passkeys, African phone OTP, pricing at 1M MAU

### Takeaway
Use a managed CIAM product instead of building JWT/session handling in-house. **Winner: Amazon Cognito (Plus tier)** if the platform lands on AWS: it is the cheapest per MAU at this scale (about $0.015–0.02/MAU), offers passkeys, adaptive/threat protection and data residency in the chosen AWS region. **Runner-up on quality and developer experience: Auth0 (Okta CIC) Enterprise** or **Clerk Enterprise**. Both need a negotiated quote at 1M MAU. Public list prices stop far below that volume. Make **WhatsApp authentication messages the main OTP channel in Africa, with SMS as fallback**, because WhatsApp's "Rest of Africa" authentication rate is far cheaper per message than typical SMS. Self-hosting Keycloak or Zitadel is still an option if strict Ethiopian localisation requires in-country identity data (see §5).

### Cited Findings
- Auth0 has four plans (Free, Essentials, Professional, Enterprise), priced separately for B2C and B2B. The Free plan covers up to 25,000 MAU. B2C Essentials now starts at $35/month for 500 MAU, up from $23/month for 1,000 MAU, and B2B Essentials starts at $150/month — [Auth0 blog: pricing changes](https://auth0.com/blog/upcoming-pricing-changes-for-the-customer-identity-cloud/); [Auth0 blog: plans](https://auth0.com/blog/whatever-you-are-building-auth0-has-a-plan)
- Auth0 self-serve stops well below 1M MAU, and sources disagree on where. One says B2C self-serve tops out at 50,000 MAU, another says sales-led deals start at 30,000+ MAU for B2C. Either way, Enterprise pricing is negotiated — [usagepricing.com](https://www.usagepricing.com/blueprint/auth0); [activepieces (aggregator)](https://www.activepieces.com/blog/auth0-pricing-2026-plans-tiers-and-monthly-costs)
- Clerk moved to billing on Monthly Retained Users (MRU) and raised the free allotment to 50,000 MRU on 5 Feb 2026. Pro costs $25/month ($20 billed annually) and Business $300/month ($250 annually). Enterprise is custom and annual-only — [Clerk: pricing explained](https://clerk.com/articles/clerk-pricing-explained); [activepieces (aggregator)](https://www.activepieces.com/blog/clerk-pricing-2026-free-pro-and-business-plans)
- Clerk's overage rate is not reliably published. Aggregators cite about $0.02/MAU on Pro, and roughly $0.01–0.015/MAU on committed Enterprise deals (unverified). Some of these listings are stale — [markaicode (aggregator)](https://markaicode.com/pricing/clerk-pricing/); [budgetforge (aggregator)](https://www.budgetforge.dev/tools/clerk-pricing-2026)
- Amazon Cognito has Lite, Essentials and Plus tiers (launched 22 Nov 2024), and new user pools default to Essentials. Lite and Essentials include 10,000 free MAU per account/organisation; Plus has no free tier. A worked example on AWS's pricing page puts Essentials at $0.015 per MAU and Plus at $0.020 per MAU. Customers who used Advanced Security Features can save "up to 60%" by moving to Plus. Federated (SAML/OIDC) users get only a 50-MAU free tier — [AWS Cognito pricing](https://aws.amazon.com/cognito/pricing); [AWS What's New: Essentials and Plus](https://aws.amazon.com/about-aws/whats-new/2024/11/new-feature-tiers-essentials-plus-amazon-cognito); [AWS Cognito pricing (CN, worked example)](https://aws.amazon.com/cn/cognito/pricing/)
- WhatsApp Business Platform: Ethiopia is in Meta's "Rest of Africa" pricing bucket. A rate card dated 1 Oct 2026 lists Rest-of-Africa **authentication at $0.0040/message** and marketing at $0.0225. South Africa is $0.0095 for domestic authentication and $0.0200 for authentication-international. Nigeria has an "authentication-international" rate (Nigeria's own figure was not retrieved). Sources disagree on the effective date of the rate card — [Meta WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing); [Meta authentication-international rates](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/authentication-international-rates); [SleekFlow rate table](https://help.sleekflow.io/en_US/whatsapp/pricing)
- Meta's documentation bases the authentication-international rate on the recipient's country calling code — [Meta authentication-international rates](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/authentication-international-rates)

### Inferences
- **Indicative cost at 1M MAU (list prices, before discounts):** Cognito Essentials is about (1,000,000 − 10,000) × $0.015 ≈ **$14.9k/month**. Cognito Plus is about 1,000,000 × $0.02 ≈ **$20k/month**; Plus adds compromised-credential detection and adaptive auth. Clerk at about $0.01–0.02/MRU would cost roughly **$10–20k/month** (unverified). Auth0 Enterprise B2C at 1M MAU is quote-only. Expect it to be the most expensive of the three. The size of that premium was not sourced here, so treat it as a gap.
- MAU vs DAU: at 1M+ DAU, MAU will be several million. Negotiate committed-volume pricing early, since per-MAU cost dominates at that scale.
- **Phone OTP in Africa:** at about $0.004 per WhatsApp authentication message for Rest of Africa, WhatsApp is likely much cheaper than international A2P SMS to Ethiopia or Nigeria (SMS rates were not retrieved, see Gaps). It also avoids SIM-swap-exposed SMS for most users. Keep SMS as a fallback for users without WhatsApp, and register local sender IDs. Treat phone OTP as one factor and add passkeys as the phishing-resistant path. **[BP]**
- Recommended auth baseline **[BP, aligned to OWASP ASVS 5.0 V6/V7, prior knowledge]**:
  - Passkeys/WebAuthn as primary login for merchants and admins.
  - TOTP or passkey MFA mandatory for merchant owners and staff.
  - Phishing-resistant MFA (FIDO2 hardware keys) for internal admins.
  - Social login (Google, Apple, Facebook).
  - Bot defence at signup, login and OTP send (Cloudflare Turnstile or WAF Bot Control) to stop SMS-pumping fraud.
  - Rate limits per phone number and prefix, and an OTP geo-allowlist.
- In-house JWT should be kept only as the **API-side token validation** layer, verifying IdP-issued tokens. It should not be a home-grown password, MFA and recovery stack, which carries high ASVS L2 burden and risk. The current repo appears to use in-house auth; migration is a product/security decision to record in `project-brain/DECISIONS.md`.
- Self-hosted Keycloak or Zitadel has no per-MAU fee but needs a staffed IAM team, HA Postgres and patch cadence. Choose it only if Ethiopian law forces identity data in-country and no managed IdP has an Ethiopian region.

### Gaps
- No official 1M-MAU quote for Auth0, Clerk, Stytch, WorkOS, Firebase Identity Platform, Ory Network or Zitadel Cloud. All require sales contact. Firebase/Identity Platform per-MAU tiers were not retrieved.
- SMS OTP per-message costs to Ethiopia (Ethio Telecom/Safaricom Ethiopia), Nigeria and Kenya via Twilio, Infobip or Africa's Talking were not retrieved.
- Nigeria's own WhatsApp authentication rate was not retrieved.

## 2. Edge security: WAF, DDoS, bot management, rate limiting, API security

### Takeaway
**Winner: Cloudflare (Enterprise plan, with Bot Management and API Shield add-ons)** in front of the origin. It gives unmetered DDoS protection, a global anycast network with PoPs in Africa, Turnstile and bot scoring, and edge rate limiting under one contract. **Runner-up: AWS WAF + Shield Advanced + Bot/Fraud Control**, if the stack is AWS-native and single-vendor matters. Shield Advanced costs $3,000/month per payer org plus metered fees, with a 1-year commitment. Akamai (App & API Protector, Prolexic) is enterprise-grade but usually costs more and is less self-serve. Cloudflare Enterprise pricing is custom and quote-only.

### Cited Findings
- AWS Shield Advanced costs **$3,000/month**, billed per payer account (covering linked accounts), **plus data-transfer usage fees**. Standard AWS WAF and WAF Bot/Fraud Control fees are billed separately — [AWS Shield pricing](https://aws.amazon.com/shield/pricing); [AWS blog: estimating WAF & Shield Advanced costs](https://aws.amazon.com/blogs/aws-cloud-financial-management/how-to-estimate-your-aws-waf-and-aws-shield-advanced-costs/)
- Shield Advanced requires a 1-year subscription commitment (secondary source) — [TechTarget](https://www.techtarget.com/news/Which-should-I-choose-AWS-Shield-vs-WAF-vs-Firewall-Manager/857464/)
- Cloudflare Enterprise uses custom, volume-based pricing; third-party comparisons give no list price — [tech-insider comparison (low-quality secondary)](https://tech-insider.org/cloudflare-vs-aws-shield-vs-akamai-prolexic-ddos-2026/)

### Inferences
- PCI-related: a WAF in front of the checkout page, together with script-integrity monitoring, is one way to show SAQ A's new "not susceptible to script attacks" eligibility (§4). Cloudflare Page Shield / client-side security and AWS options both qualify as candidate techniques. Confirm with a QSA.
- API security: apply schema validation and per-token and per-IP rate limits at the edge (Cloudflare API Shield, or AWS WAF rate-based rules). Keep authorisation (BOLA/BFLA, OWASP API Top 10) in the backend, as AGENTS.md requires.
- DDoS on African traffic: anycast edge capacity near Lagos, Nairobi, Johannesburg and Addis matters more than origin region. Validate PoP presence in Addis Ababa with the vendor (not sourced here).

### Gaps
- No public Cloudflare Enterprise, Bot Management, API Shield or Akamai price was found. All need RFQs.
- AWS WAF Bot Control per-request rates were not retrieved this session.

## 3. Secrets/KMS, encryption, zero-trust admin, IAM/landing zone, supply chain, OWASP

### Takeaway
Use the cloud's native KMS (AWS KMS, with CloudHSM only if a regulator or PSP demands FIPS 140-3 L3 dedicated HSM) plus a secrets manager (AWS Secrets Manager, or Doppler/Infisical/Vault). Enforce TLS 1.2+ everywhere and envelope-encrypt PII columns. Set up a multi-account AWS Organizations / Control Tower landing zone with SCPs. Admin access should go through SSO and identity-aware access (**Teleport**, or AWS SSM Session Manager as the cheaper runner-up; Tailscale suits internal tools). For supply chain, use Renovate or Dependabot, Socket (malicious-package detection) and Snyk or Trivy (container/IaC scanning), produce SBOMs (CycloneDX), keep SLSA L2–L3 provenance, and sign with Sigstore/cosign. Target **ASVS 5.0 L2 overall, L3 for payment, auth and admin paths**, and map controls to **OWASP Top 10:2025**.

### Cited Findings
- OWASP Top 10:2025 was presented at Global AppSec USA (Nov 2025), the first new edition since 2021. Broken Access Control stays #1, and SSRF was merged into it. **Software Supply Chain Failures** is new at A03, broadening 2021's "Vulnerable and Outdated Components". **Mishandling of Exceptional Conditions** is new at A10 — [The Register](https://www.theregister.com/2025/11/11/new_owasp_top_ten_broken/); [Socket](https://socket.dev/blog/owasp-2025-top-10-adds-software-supply-chain-failures); [Qualys](https://blog.qualys.com/qualys-insights/2026/06/15/what-changed-in-owasp-top-10-2025-and-recommendations-for-each-category)
- Supply chain has the highest average incidence rate (5.19%) but only 11 CVEs mapped — [Socket](https://socket.dev/blog/owasp-2025-top-10-adds-software-supply-chain-failures)

### Inferences
- **[prior knowledge, unverified here]** OWASP Top 10:2025 order: A01 Broken Access Control, A02 Security Misconfiguration, A03 Software Supply Chain Failures, A04 Cryptographic Failures, A05 Injection, A06 Insecure Design, A07 Authentication Failures, A08 Software or Data Integrity Failures, A09 Logging & Alerting Failures, A10 Mishandling of Exceptional Conditions. One source ranks supply chain 4th, so confirm the order at owasp.org/Top10/2025.
- **[prior knowledge, unverified here]** OWASP ASVS 5.0.0 was released in May 2025 and restructured into 17 chapters with renumbered requirements. Existing repo skills already target "ASVS 5.0 L2 / L3 for payment paths".
- Landing zone **[BP]**:
  - Organisation structure: management account, plus Security/Log-archive, Shared-services, Prod-EU, Prod-AF (af-south-1 Cape Town) and Non-prod accounts.
  - SCPs: deny regions outside the approved list, deny disabling CloudTrail/GuardDuty, and require IMDSv2.
  - Access: IAM Identity Center with short-lived roles and no long-lived IAM user keys.
  - Keys: a separate KMS key per data class and per region, so residency can be shown through the key.
- Encryption **[LAW in effect]**: GDPR Art. 32, NDPA, POPIA s.19, Kenya DPA s.41 and Ethiopia's proclamation all require "appropriate technical measures". Encryption at rest and in transit is the de facto expectation. Annual automatic KMS key rotation and 90-day secret rotation are **[BP]**.
- CI: GitHub OIDC to cloud (no static keys), branch protection, required reviews, `npm ci` with lockfile, `npm audit signatures`/provenance, and pinned action SHAs.

### Gaps
- No pricing was retrieved for Teleport, Tailscale, Snyk, Socket, Doppler or HashiCorp Vault/HCP; all need vendor pages.
- The ASVS 5.0 release was not confirmed by search this session.

## 4. Payment security: PCI DSS v4.0.1 scope minimisation and 3DS

### Takeaway
**[CONTRACT]** Stay on **SAQ A**. Use PSP-hosted payment pages or fully PSP-hosted iframes/hosted fields (Stripe Checkout/Elements, Adyen Drop-in, Flutterwave/Paystack/Chapa hosted checkout) so card data never touches Nodbusiness servers. Since 31 Mar 2025, SAQ A requires the merchant to confirm the site is **not susceptible to attacks from scripts** that could affect its e-commerce systems. In practice that means CSP and SRI, a script inventory, and tamper detection on the page that embeds the iframe. Storing raw PAN, CVV or track data is forbidden. Use network tokens / PSP vault tokens only. **3DS2/SCA** is legally required for EU/UK card payments (PSD2 SCA) and is best practice elsewhere.

### Cited Findings
- SAQ A r1 (Jan 2025) removed Requirements 6.4.3, 11.6.1 and 12.3.1 and added an eligibility criterion: the merchant confirms its site is not susceptible to attacks from scripts that could affect its e-commerce systems. It takes effect on 31 Mar 2025 — [PCI SSC blog](https://blog.pcisecuritystandards.org/important-updates-announced-for-merchants-validating-to-self-assessment-questionnaire-a); [PCI SSC FAQ](https://pcisecuritystandards.org/faq/articles/Frequently_Asked_Question/how-does-an-e-commerce-merchant-meet-the-saq-a-eligibility-criteria-for-scripts)
- The PCI SSC FAQ says the criterion can be met with techniques such as those in 6.4.3 and 11.6.1, deployed by the merchant or a third party — [PCI SSC FAQ blog](https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants)
- QSAs interpret this differently. TrustedSec says alternatives such as WAFs or pen tests may suffice and only the iframe-hosting page is in scope. Compass IT argues 6.4.3/11.6.1 are "effectively still in SAQ A" — [TrustedSec](https://trustedsec.com/blog/the-hidden-trap-in-the-pci-dss-saq-a-changes); [Compass IT](https://www.compassitc.com/blog/saq-a-requirements-6.4.3-11.6.1-what-the-eligibility-change-means)
- 6.4.3 and 11.6.1 remain fully applicable to SAQ D merchants, to on-site-assessed entities and to PSPs — [Adyen docs](https://docs.adyen.com/development-resources/pci-dss-compliance-guide/saq-a-eligibility); [Akamai](https://www.akamai.com/blog/security/pci-dss-v4-0-1-changes-qualify-saq-a)

### Inferences
- **Marketplace caveat:** if Nodbusiness holds funds for merchants or acts as a payment facilitator, it may become a **service provider** under PCI. It would then lose SAQ A simplicity, and in Ethiopia and Nigeria it may need a payment licence. Prefer a model where each merchant's PSP, or a PSP marketplace product (Stripe Connect, Adyen for Platforms, Flutterwave subaccounts), is the merchant of record for funds flow. This is a product/legal decision to escalate.
- **[prior knowledge]** PCI DSS Requirement 3.3.1 prohibits storing sensitive authentication data (CVV, full track, PIN) after authorisation. Storing raw PAN without rendering it unreadable is also prohibited (Req. 3.5).
- Webhooks from PSPs: verify signatures, use idempotency keys and replay windows, and alert on amount mismatches (ASVS L3 for payment paths).

### Gaps
- No check was made of PSD2/PSR updates (the EU Payment Services Regulation's status as of late 2026), or of local African 3DS mandates.

## 5. Compliance and data residency: obligations per law and impact on region choice

### Takeaway
**Ethiopia is the binding constraint.** Proclamation No. 1321/2024 (in force since 24 Jul 2024) is summarised by several sources as requiring that personal data collected in Ethiopia be stored on servers in Ethiopia, with cross-border transfer allowed only to adequate jurisdictions or with Authority permission (prior authorisation for sensitive data). Sources conflict on how strict this is. **Egypt** requires a prior PDPC licence for any cross-border transfer; its executive regulations started a one-year grace period from Nov 2025, so compliance is due around Nov 2026, i.e. now. **Nigeria** (NDPA + GAID 2025) requires DCPMI registration and fees, and NDPC approval for SCC/BCR-based transfers. **Kenya** requires ODPC registration, and localisation only for "strategic interest" datasets, which do not cover a commercial marketplace. **EU/UK GDPR** requires transfer tools (SCCs/IDTA, DPF for US) but no localisation. **US**: COPPA amended rule fully effective 22 Apr 2026. **EU AI Act Art. 50** chatbot transparency has applied since 2 Aug 2026.

**Region architecture implication:**
- **EU users:** AWS eu-central-1 or eu-west-1 (or an equivalent cloud).
- **African users (non-Ethiopia):** af-south-1 (Cape Town), or EU with SCC-equivalent mechanisms.
- **Ethiopian users:** plan for an **in-country data store**: an Ethiopian colocation or local cloud, e.g. Ethio Telecom/Safaricom/Wingu data centres (not sourced here), holding Ethiopian personal data, with only minimised or pseudonymised data replicated abroad under Authority approval.
- **Platform design:** build a data-residency-aware architecture (cell per jurisdiction, routed by user's home country) from day one.

### Cited Findings
**Ethiopia**
- Proclamation 1321/2024 was adopted 4 Apr 2024 and entered into force 24 Jul 2024. It applies to controllers and processors established in Ethiopia regardless of where processing happens — [CIPIT Strathmore](https://cipit.strathmore.edu/?p=4868); [Mondaq business compliance guide](https://webiis08.mondaq.com/privacy-protection/1766200/ethiopian-personal-data-protection-law-proclamation-13212024-business-compliance-guide); [DLA Piper: Ethiopia](https://www.dlapiperdataprotection.com/?c=ET&t=law)
- Secondary summaries say controllers and processors must store locally collected personal data on servers in Ethiopia. Transfers abroad need an adequate destination or special Authority permission, and sensitive data needs prior Authority authorisation. Another summary emphasises that cross-border transfer *is* permitted under conditions, so **sources conflict on strictness** — [Digital Policy Alert: localisation](https://digitalpolicyalert.org/change/12100-data-localisation-requirements-in-personal-data-protection-proclamation-proclamation-no-13212024); [Digital Policy Alert: transfer](https://digitalpolicyalert.org/change/12098-data-transfer-regulation-in-personal-data-protection-proclamation-proclamation-no-13212024); [TechHive Advisory review](https://www.techhiveadvisory.africa/insights/review-of-ethiopias-data-protection-act); [ALN Mesfin Tafesse](https://aln.africa/wp-content/uploads/2024/04/Ethiopias-New-Data-Protection-Law-Enhancing-Privacy-and-Security-in-the-Digital-Age-ALN-Mesfin-Tafesse-and-Associates.pdf)
- Some sources cite the law as Proclamation No. 1324/2024 instead of 1321/2024; confirm against the Negarit Gazeta — [search result summaries above](https://www.michalsons.com/blog/the-ethiopian-data-protection-law/75488)

**Ethiopia: National Bank of Ethiopia (payments)**
- Directive ONPS/10/2025 (payment instrument issuers) caps any single person at 60% of a licensed PII's capital, caps other entities (except government, telecoms or banks) at 40%, and mandates interoperability via the national switch or a licensed switch — [Addis Insight](https://addisinsight.net/2025/05/27/national-bank-of-ethiopia-issues-new-directive-to-strengthen-digital-payment-ecosystem/); [StockMarket.et](https://www.stockmarket.et/ethiopia-tightens-the-rules-for-digital-payment-providers/)
- Banking Directive SBB/94/2025 Art. 9 requires core banking data (customer information, accounts, backups) to be stored and processed in Ethiopia. Non-customer data may leave the country only with prior NBE approval — [Afriwise](https://www.afriwise.com/blog/legal-pathways-for-foreign-banks-in-ethiopia-understanding-nbe-directive-no-sbb-94-2025); [NBE directive PDF](https://nbe.gov.et/wp-content/uploads/2025/06/REQUIREMENTS-FOR-LICENSING-AND-RENEWAL-OF-BANKING-BUSINESS-AND-REPRESENTATIVE-OFFICE-DIRECTIVE-NO.-SBB942025.pdf)
- NBE published a draft National Payment System Directive in Dec 2025 (not read) — [NBE draft NDPS](https://nbe.gov.et/wp-content/uploads/2025/12/Ethiopia_NDPS_Draft_F.pdf)

**Nigeria**
- NDPA 2023 + GAID 2025 (effective 19 Sep 2025; repeals NDPR 2019 and its 2020 framework):
  - DCPMI registration is required, with tiered fees based on classification and number of data subjects. One unverified secondary source gives ₦500k–₦1M for the top tier.
  - Transfers relying on SCCs or BCRs need NDPC approval (Art. 45 / Schedule 5).
  - Sources: [DLA Piper Privacy Matters](https://privacymatters.dlapiper.com/2025/06/nigeria-ndpc-issues-gaid-key-compliance-insights/); [NDPC GAID PDF](https://ndpc.gov.ng/wp-content/uploads/2025/07/NDP-ACT-GAID-2025-MARCH-20TH.pdf); [Afriwise](https://www.afriwise.com/blog/key-updates-from-the-nigeria-data-protection-act---general-application-and-implementation-directive-2025); [KPMG review](https://assets.kpmg.com/content/dam/kpmg/ng/pdf/2025/05/Review%20of%20the%20NDPA%20General%20Application%20and%20Implementation%20Directive%20GAID%202025.pdf)

**Kenya**
- Under DPA 2019 s.50 and Data Protection (General) Regulations 2021 regs 25–26, processing for "strategic interest of the state" must go through a server or data centre in Kenya, or keep at least one serving copy there. This covers civil registration, elections, revenue, protected computer systems, education and health. ODPC issued a Cross-border Transfer Guidance Note in Apr 2026. Registration with ODPC is required under the Registration Regulations 2021 (in force 14 Jul 2022); thresholds were not retrieved — [ODPC General Regulations PDF](https://www.odpc.go.ke/wp-content/uploads/2024/03/THE-DATA-PROTECTION-GENERAL-REGULATIONS-2021-1.pdf); [ODPC Cross-border Guidance Note 2026](https://www.odpc.go.ke/wp-content/uploads/2026/04/Guidance-Note-on-Cross-border-Data-Transfers.pdf); [ODPC Registration Regulations](https://www.odpc.go.ke/wp-content/uploads/2024/03/THE-DATA-PROTECTION-REGISTRATION-OF-DATA-CONTROLLERS-AND-DATA-PROCESSORS-REGULATIONS-2021.pdf); [Chambers Cloud Computing 2026 Kenya](https://chambers.com/practice-guides/guides/cloud-computing-2026/kenya/trends-and-developments)

**Egypt**
- The PDPL Executive Regulations were adopted 1 Nov 2025 and entered into force 2 Nov, with **one-year grace period**; they were published 25 Dec 2025. The decree number is cited as 816 or 81 of 2025.
- Any transfer outside Egypt (permanent or temporary) needs a **prior PDPC licence/permit**. The transfer licence fee is 50% of the controller/processor licence fee. The application must give destination country, storage locations, security measures and data categories/volumes. Consent is generally required, with contract-necessity and legal-obligation exceptions.
- Sources: [CMS](https://cms.law/en/are/legal-updates/egypt-s-pdpl-executive-regulations-issued-one-year-compliance-countdown-begins); [Clyde & Co](https://www.clydeco.com/en/insights/2026/01/egypt-regulatory-update-on-data-privacy); [Kennedys](https://www.kennedyslaw.com/en/thought-leadership/article/2026/egypt-s-personal-data-protection-law-the-compliance-countdown-has-begun); [Legal500](https://www.legal500.com/guides/hot-topic/strategic-challenges-and-opportunities-in-cross-border-data-transfers-under-egypts-personal-data-protection-regime)

**EU AI Act**
- Article 50 transparency obligations, including telling users they are interacting with an AI chatbot, have applied and been enforceable since **2 Aug 2026**. The Digital Omnibus did not delay them.
- The Art. 50(2) machine-readable marking duty has a grace period to **2 Dec 2026**, but only for generative systems already on the market before 2 Aug 2026.
- High-risk obligations moved to 2 Dec 2027. The Omnibus is reported as Reg. (EU) 2026/1744, in force 27 Jul 2026.
- Fines reach up to €15M or 3% of worldwide turnover.
- Sources: [Goodwin](https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force); [Morgan Lewis](https://www.morganlewis.com/blogs/sourcingatmorganlewis/2026/08/eu-ai-acts-transparency-rules-what-went-into-effect-on-2-august); [Jones Walker](https://www.joneswalker.com/en/insights/blogs/ai-law-blog/yes-august-2-still-matters-the-eu-approved-a-high-risk-ai-delay-but-most-trans.html); [Ropes & Gray](https://www.ropesgray.com/en/insights/viewpoints/2026/08/102nfqm/you-talkin-to-me-operationalising-the-eu-ai-acts-transparency-obligations); [Cooley](https://cdp.cooley.com/digital-ai-omnibus-delays-key-deadlines-introduces-new-rules/)

**US: COPPA**
- The amended COPPA Rule took effect 23 Jun 2025, with **compliance required by 22 Apr 2026**. It requires separate verifiable parental consent to disclose children's data to third parties for targeted advertising, and adds new consent methods — [Federal Register](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule); [Davis Polk](https://www.davispolk.com/insights/client-update/ftc-prioritizes-coppa-enforcement-new-compliance-obligations-take-effect); [Hunton](https://www.hunton.com/privacy-and-cybersecurity-law-blog/coppa-rule-amendment-compliance-deadline-approaches)

### Inferences
Per-regime infrastructure obligations below are partly **[prior knowledge, unverified here]**; legal counsel should confirm them.

**Localisation and transfer obligations**

| Regime | Localisation? | Transfer mechanism | Registration / infrastructure obligations |
|---|---|---|---|
| **GDPR / UK GDPR** [LAW] | No | EU SCCs (2021/914); UK IDTA or Addendum; EU-US DPF for certified US vendors; TIAs | Art. 27 EU and UK representatives if no establishment; Art. 28 DPAs with every processor; ROPA; DPIA for large-scale profiling/AI; 72-h breach notice; DSAR tooling (export/delete); consent/cookie CMP (ePrivacy) |
| **Ethiopia 1321/2024** [LAW] | Yes, per several summaries (strictness disputed) | Adequacy or Authority permission; prior authorisation for sensitive data | Registration with the Ethiopian Communications Authority is reported in some summaries but not confirmed here. Design an in-country primary store for Ethiopian data. |
| **Nigeria NDPA/GAID** [LAW] | No general localisation | Adequacy or NDPC-approved SCCs/BCRs | DCPMI registration and annual fees; DPO; annual Compliance Audit Return via a licensed DPCO (**[prior knowledge]**) |
| **Kenya DPA** [LAW] | Only for strategic-interest data (N/A to a marketplace) | Proof of safeguards to ODPC | ODPC registration (fee tier by size) |
| **South Africa POPIA** [LAW, prior knowledge] | No | s.72 adequate law, binding agreement, or consent | Information Officer registration with the Information Regulator; prior authorisation in specific cases |
| **Egypt PDPL** [LAW] | Effectively a licence gate on any export | Prior PDPC licence + consent | Controller/processor licence; DPO; transfer licence. Compliance is due ~Nov 2026. Consider an Egyptian processing node or a licensed transfer before onboarding Egyptian users at scale. |
| **CCPA/CPRA and ~20 US state laws** [LAW, prior knowledge] | No | — | "Do Not Sell/Share" link; honour Global Privacy Control signals; service-provider contracts; risk assessments and cybersecurity audit regulations (CPPA rules finalised 2025, phased from 2026–2028) |
| **COPPA** [LAW] | No | — | Age gate or "not directed to children" posture; if under-13s are possible, VPC flows and separate consent for ad disclosure. Simplest posture: 13+/16+ (EU) or 18+ for merchants, plus neutral age screening. |

**Other EU obligations**
- **EU DSA** [LAW, prior knowledge] — for online marketplaces:
  - Art. 30 trader traceability: collect and verify name, address, phone, email, ID document, payment account, trade register number and a self-certification before a trader can list. Retain this for 6 months after the relationship ends.
  - Art. 31 compliance by design: product/trader info fields on listings.
  - Art. 32 notify consumers of illegal products.
  - Art. 16 notice-and-action.
  - Art. 17 statements of reasons, submitted to the Commission's DSA Transparency Database.
  - Art. 20 internal complaint handling.
  - Art. 25 dark-pattern ban.
  - Art. 24 publish average monthly active EU recipients every 6 months. The VLOP threshold is 45M; Nodbusiness is far below it.
  - Infrastructure implication: KYB/trader-verification service, a moderation queue, and an audit log of decisions.
- **EU Accessibility Act** [LAW, prior knowledge]: applies from 28 Jun 2025 to e-commerce services offered to EU consumers. Microenterprises (<10 staff and ≤€2M turnover) are exempt for services. The de facto standard is EN 301 549 / WCAG 2.1 AA. The repo's a11y-audit skill already targets WCAG 2.2 AA and EN 301 549.
- **AI Act Art. 50**: disclose that the assistant is AI at first interaction; label AI-generated product images/text where they are deepfake-like or published to inform the public; keep logs. The AI assistant is not high-risk unless used for credit scoring or employment.

**Forbidden or high-risk practices**
- Storing CVV/track data, or storing PAN unencrypted.
- Exporting Egyptian data without a licence, or Ethiopian data without a legal basis.
- Pre-ticked consent boxes and cookie walls without a real choice (GDPR/ePrivacy).
- DSA Art. 25 dark patterns, and US FTC "negative option"/click-to-cancel style traps. The FTC's 2024 rule was vacated by the 8th Circuit in Jul 2025 [prior knowledge], but state auto-renewal laws still apply.
- Fake reviews (FTC Consumer Reviews Rule 2024 [prior knowledge]; EU Omnibus Directive).
- Selling or sharing children's data.
- Using personal data to train the AI without a lawful basis or notice.
- Unverified traders on EU listings.

### Gaps
- The full text of Ethiopia 1321/2024 was not read. Not confirmed: whether localisation is absolute or "copy-in-country"; registration and fees; the Authority (reportedly the Ethiopian Communications Authority); the breach-notice timeline. **Escalate to Ethiopian counsel. This is a blocking product/infrastructure decision.**
- Not checked: an Ethiopian hyperscaler presence (no AWS/Azure/GCP region in Ethiopia is known), or local data-centre options.
- DSA Art. 30, the European Accessibility Act, POPIA and CCPA details were not re-verified by search this session; the table relies on prior knowledge.
- Nigeria fee schedule figures are unverified.

## 6. Certifications, GRC tooling, pen-testing and bug bounty

### Takeaway
Run **SOC 2 Type II and ISO 27001:2022 together** on one control set. Use **Vanta** (winner: broadest integrations and ISO + SOC 2 + GDPR frameworks) or **Drata** (runner-up; similar, slightly cheaper in Vendr data); **Secureframe** is the budget option. Realistic timeline: about 3–4 months to SOC 2 Type I or ISO stage 1, then a 3–12-month Type II observation window, so Type II arrives about 9–15 months after kickoff **[prior knowledge]**. Budget roughly $20–45k/yr for GRC tooling (Vendr data, mid-size company). Auditor fees, an annual third-party pen-test, and a managed bug bounty come on top.

### Cited Findings
- Drata for a 50–200-employee company pursuing SOC 2 Type II costs about **$20k–$45k/yr** (Vendr transaction data) — [Vendr: Drata](https://www.vendr.com/marketplace/Drata); [soc2auditors.org](https://soc2auditors.org/insights/drata-pricing/)
- Vanta is quote-based and priced by employee count. Aggregator ranges are wide ($10k–$250k, not vendor-confirmed) — [soc2auditors.org: Vanta](https://soc2auditors.org/insights/vanta-pricing/); [Vendr: Vanta](https://www.vendr.com/marketplace/vanta)
- Secureframe is cited as starting at about $7,500/yr — [soc2auditors comparison](https://soc2auditors.org/insights/soc-2-software-pricing-comparison/)
- A SOC 2 report still needs an independent CPA audit, and most buyers also need a pen-test — [soc2auditors.org](https://soc2auditors.org/insights/vanta-pricing/)

### Inferences
- **[prior knowledge, unverified here]** Typical cost ranges:
  - SOC 2 Type II audit for a startup: about $15k–$50k.
  - ISO 27001 certification body: about $15k–$40k per 3-year cycle start, plus surveillance audits.
  - Web/API pen-test: about $15k–$40k per engagement.
  - HackerOne/Bugcrowd/Intigriti managed bounty: platform subscription in the tens of thousands of dollars per year plus bounty pool. Start with a private VDP, then a public program after the first pen-test.
- Certification also helps meet the "appropriate security measures" evidence asked for by NDPC, ODPC and EU enterprise merchants. PCI SAQ A is separate, annual and self-assessed.

### Gaps
- No sourced 2026 figures for SOC 2 audit fees, ISO certification fees, pen-tests, or HackerOne/Bugcrowd/Intigriti pricing. All were missing from search results; obtain quotes.

## 7. Patent / prior-art risk flags (for counsel only, not legal advice)

### Takeaway
No searches were run this session, so the items below are flags only.

### Cited Findings
- None retrieved in this session.

### Inferences
- **[prior knowledge, unverified here]** Well-known cases to raise with counsel:
  - Amazon's "1-Click" patent (US 5,960,411) expired in Sept 2017, so one-click checkout as such is low risk now.
  - Ongoing NPE (non-practising entity) litigation against e-commerce sites over shopping-cart, product-recommendation, push-notification and storefront-builder features. Examples: historical Soverain Software cart patents (largely invalidated), and *Alice v. CLS Bank* (2014) limiting abstract software claims.
  - Mitigation: freedom-to-operate review for novel features (AI assistant commerce actions, chat-to-checkout), patent indemnities in vendor contracts, and an LOT Network membership.

### Gaps
- No sourced patent search. Commission a freedom-to-operate opinion from patent counsel before launch in the US.
