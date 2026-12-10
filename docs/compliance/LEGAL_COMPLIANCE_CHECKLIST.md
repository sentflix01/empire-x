# Nodbusiness — Regulatory Compliance Guide

> This document maps the platform's legal obligations by jurisdiction and feature area.
> **Last updated:** August 2026

---

## Ethiopia (Primary Jurisdiction)

### Applicable Laws

| Law | Relevance to Nodbusiness |
|---|---|
| **Computer Crime Proclamation No. 958/2016** | Governs online fraud, hacking, cyberstalking, unauthorized access |
| **Mass Media and Freedom of Information Proclamation No. 590/2008** | User-generated content standards, platform liability |
| **Anti-Terrorism Proclamation No. 652/2009** | Prohibited content; platform must remove terrorist content |
| **Electronic Signature & E-Commerce Proclamation No. 1067/2018** | Validity of digital contracts, e-commerce obligations |
| **National Bank of Ethiopia (NBE) Directives** | Payment processing, wallet operations, KYC requirements |
| **Ethiopian Investment Commission** | Business registration for operating in Ethiopia |
| **Ethiopian Revenue and Customs Authority (ERCA)** | VAT on digital services, income tax on platform revenue |
| **Ministry of Labor and Social Affairs** | Employment terms if hiring staff |

### Seller content rules ("Before you publish", 30 Nov 2026)

Sellers confirm, before their website goes live, the topics it touches: advertising claims, health, weight and
cosmetic treatments, alcohol, tobacco and shisha, cosmetics, client and team photos, bookings, deposits, gift cards,
offers, newsletters, food labels, property, pharmacy and payments. Each topic links to a guide page at `/guide`
(Proclamations 1112/2019, 759/2012, 1321/2024, Ministry of Health Directive 1134/2026, EFDA advertising guideline).
Confirmations are stored per business, topic and guide version (`publish_acknowledgements`).
**Status: guide pages drafted, awaiting legal review.** Decision: `project-brain/DECISIONS.md` 2026-11-30.

**Tourism (4 Dec 2026):** the topic "Hotels, tours and travel" (`/guide/tourism`) covers tourism licences, star
grading (owners are warned when they type star wording such as "5-star") and the NBE rule that prices are shown and
charged in birr. **Status: draft, awaiting legal review; the NBE and Ministry of Tourism links still need checking.**
Decision: `project-brain/DECISIONS.md` 2026-12-04.

**Licensed professions (5 Dec 2026):** the topic "Licensed professional services" (`/guide/professions`) covers
advocates (Proclamation 1249/2021), accountants and auditors (AABE), insurance agents and brokers (NBE), investment
advisers (ECMA) and misleading advertising (Proclamation 759/2012). Owners are warned on outcome promises ("we win
every case", "100% success rate"). Legal and financial forms ask clients not to send confidential details yet; job
applications take no CV. **Status: draft, awaiting legal review; the AABE, NBE and ECMA links still need checking;
retention of application and quote details in Orders (PDPP 1321/2024) to be decided.** Decision:
`project-brain/DECISIONS.md` 2026-12-05.

**Schools, courses and children (9 Dec 2026):** the topic "Schools, courses and children" (`/guide/education`) covers
licensing and accreditation (Education and Training Authority, the Addis Ababa education regulator, the transport
authority for driving schools), children's data (a child under 16 is a minor under PDPP 1321/2024: a parent or guardian
consents before a child's details are taken), photos of children, fees and refunds, and misleading advertising
(Proclamation 759/2012). Owners are warned on pass, licence and recognition promises ("licence in one week", "no test",
"recognised everywhere"). School applications ask only for the child's first name and date of birth, with the parent's
consent; there are no medical or allergy notes. **Status: draft, awaiting legal review; the authority references still
need checking; retention of enrolments and applications with a child's details in Orders to be decided.** Decision:
`project-brain/DECISIONS.md` 2026-12-09.

**Transport and logistics (10 Dec 2026):** the topic "Transport and logistics" (`/guide/transport`) covers transport
licences (Road Transport Proclamation 1274/2022), code-01 taxi plates in Addis Ababa and city limits on Bajaj, vehicle
import duty and the 2024 restriction on importing petrol and diesel private cars, price display and misleading
advertising (Proclamations 813/2013 and 759/2012), and pick-up places, addresses and flight numbers as personal data
(PDPP 1321/2024). Owners are warned on "duty-free", "cheapest", "guaranteed delivery in one hour", "100% safe" and a
licence "without a test". Car rental asks only "I have a valid driving licence"; **no licence number is stored**; the
card is checked at pick-up. Public tracking pages show the status and times only (no names, addresses or location).
**Status: draft, awaiting legal review; the proclamation numbers, plate rules and import rules still need checking;
retention of trip details (pick-up, drop-off, flight) in Orders to be decided.** Decision: `project-brain/DECISIONS.md`
2026-12-10.

**Building, trades and property services (10 Dec 2026):** the topic "Building, trades and property services"
(`/guide/construction`) covers contractor registration by the Ethiopian Construction Authority in a category and grade
renewed every year (and the CRIS system), Energy Authority competence certificates for electrical and solar work
(Proclamation 810/2013), building permits (Building Proclamations 624/2009 and 1356/2024), safety at work (Labour
Proclamation 1156/2019), waste collection permits (Proclamation 513/2007), price display and misleading advertising
(Proclamations 813/2013 and 759/2012), and clients' addresses and home photos as personal data (PDPP 1321/2024). The
real-estate topic is version 2 with off-plan sales and escrow (Proclamation 1357/2024). Owners are warned on "lifetime
warranty", "100% waterproof", "never pay electricity bills", "permit in N days", "guaranteed permit", "title deed
guaranteed" and "guaranteed returns". A lapsed licence is shown as "Expired". Property enquiries are stored with no
price; nothing is paid or reserved. **Status: draft, awaiting legal review; the authority references, grade rules and
escrow rule still need checking; retention of job details with addresses in Orders to be decided.** Decision:
`project-brain/DECISIONS.md` 2026-12-10 (Construction).

**Farm produce, animals and farm inputs (10 Dec 2026):** the topic "Farm produce, animals and farm inputs"
(`/guide/agriculture`), asked of all 30 Agriculture & Farming types and of any site with an "Animals for sale"
section, covers pesticide registration and labels (Proclamation 674/2010), veterinary medicines, feed and feed
additives handled by licensed professionals (Proclamation 728/2011), seed (Proclamation 1288/2023), coffee export
licences and minimum prices (Ethiopian Coffee and Tea Authority), plot geolocation for coffee sold into the EU from
30 December 2026 (EU Deforestation Regulation), and price display and misleading advertising (Proclamations 813/2013
and 759/2012). Owners are warned on "100% organic", "no chemicals", "certified organic", "doubles your yield",
"guaranteed harvest", "lays every day", "kills all pests", "safe for everyone", "no side effects" and "cures all
diseases". Items can show a registration number, and "Ask before buying" items, export lots and animals are never paid
through Buy: they are stored as enquiries or sample and offer requests the owner answers. Vet and field visits store
the area and an optional landmark, never a full address. **Status: draft, awaiting legal review; the proclamation
numbers, the EUDR date and the ECTA rules still need checking; retention of farm visit details in Orders to be
decided.** Decision: `project-brain/DECISIONS.md` 2026-12-10 (Agriculture).

### Payment Compliance (NBE)
- Wallet operations may require NBE Payment Instrument Issuer license for balances above ETB 5,000
- KYC (Know Your Customer) required for wallet top-ups above NBE thresholds
- Anti-Money Laundering (AML) monitoring required for large transactions
- **Action required:** Consult with a financial services lawyer before wallet goes live with real users

### Tax Obligations (ERCA)
- Value Added Tax (VAT): 15% on digital services to Ethiopian users
- Withholding tax on commission income
- **Action required:** Register with ERCA, implement tax calculation in checkout

---

## European Union (GDPR)

Applies when serving users in EU member states.

| Requirement | Nodbusiness Status | Action |
|---|---|---|
| Privacy Policy | ✅ Draft exists | Finalize + publish |
| Lawful basis for processing | ✅ Documented in Privacy Policy | Review with DPO |
| Right to access data | ⚠️ Process defined, not automated | Build data export endpoint |
| Right to deletion | ⚠️ Account delete removes data | Verify cascade deletes all PII |
| Data breach notification (72h) | ❌ No process defined | Add to incident runbooks |
| Cookie consent | ⚠️ Not implemented | Add consent banner for EU users |
| Data Protection Officer (DPO) | ❌ Not appointed | Required if processing at scale |

---

## United States

### COPPA (Children's Online Privacy Protection Act)
- Nodbusiness prohibits users under 18
- Must not knowingly collect data from minors
- **Required:** Age gate on registration, parental consent mechanism

### CCPA (California Consumer Privacy Act)
- Applies when serving California residents
- Rights: know, delete, opt-out of sale (we don't sell data — document this)
- **Required:** "Do Not Sell My Personal Information" link (even though we don't sell)

### DMCA (Digital Millennium Copyright Act)
- Register a DMCA agent with the US Copyright Office
- Implement take-down and counter-notice process
- Safe harbor only applies if we respond promptly to valid notices
- **Contact:** dmca@nodbusiness.app

---

## Payment Card Industry (PCI-DSS)

We use Stripe and Chapa — we do NOT store card data. This reduces our PCI scope to **SAQ A** (self-assessment questionnaire).

| Requirement | Status |
|---|---|
| No card data stored | ✅ Stripe/Chapa handle all card data |
| HTTPS on all pages | ✅ TLS enforced |
| Stripe webhook signature verification | ✅ Implemented |
| Annual SAQ A completion | ❌ Not yet done |

---

## Accessibility (ADA / WCAG 2.1)

| Standard | Status |
|---|---|
| WCAG 2.1 Level AA | ⚠️ Partial — not formally audited |
| Screen reader compatibility | ⚠️ Some ARIA labels missing |
| Color contrast ratio (4.5:1 minimum) | ⚠️ Not audited |
| Keyboard navigation | ⚠️ Not fully tested |

**Action:** Schedule quarterly accessibility audit with axe DevTools + manual testing.

---

## Financial Compliance Checklist

Before accepting real money from users:

- [ ] NBE payment processor approval or partnership
- [ ] KYC flow for wallet top-ups above threshold
- [ ] AML transaction monitoring
- [ ] ERCA VAT registration
- [ ] PCI-DSS SAQ A completion
- [ ] Terms of Service reviewed by Ethiopian lawyer
- [ ] Privacy Policy reviewed by data protection specialist
- [ ] Escrow or trust account for held funds

---

## Platform Safety Obligations

Under Ethiopian law and international best practices:

- [ ] CSAM (child sexual abuse material) reporting pipeline to NCMEC + Ethiopian authorities
- [ ] Terrorist content removal within 1 hour of notice (EU DSA standard, good practice globally)
- [ ] Transparency report published annually (user reports, takedowns, law enforcement requests)
- [ ] Government data request policy published
