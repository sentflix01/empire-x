# Nodbusiness — Legal Compliance Checklist (compliance status register)

> This document maps the platform's legal obligations by jurisdiction and feature area.
> **Last updated:** 2026-12-22 (law numbers and storage in Ethiopia, NB-030); 2026-12-21 (accessibility, data requests, regulator registration: NB-131, NB-132) — 2026-12-09: placeholder contact replaced (NB-118)
>
> **This checklist is the single compliance status register.** Other
> compliance documents (`GDPR_AUDIT.md`, `ETHIOPIA_DATA_PROTECTION.md`,
> `SOC2_ROADMAP.md`, `PCI_SAQ_A_EVIDENCE.md`) describe requirements and
> evidence, and must link here for status. When they disagree, this page and
> the evidence it links win. "Not evidenced" means no record is in the repo.
> [REGULATORY_MAP.md](REGULATORY_MAP.md) lists which laws apply where; this page tracks status against them.

---

## Ethiopia (Primary Jurisdiction)

### Applicable Laws

| Law | Relevance to Nodbusiness |
|---|---|
| **Personal Data Protection Proclamation No. 1321/2024** (Federal Negarit Gazette No. 35, 24 July 2024, in force the same day; gazette text read 2026-12-22 in a hosted copy — counsel to confirm) | Primary data protection law; cited in the in-app Privacy Policy |
| **Computer Crime Proclamation No. 958/2016** (the 1247/2021 citation in ETHIOPIA_DATA_PROTECTION.md was unsourced and was replaced on 2026-12-09) | Governs online fraud, hacking, cyberstalking, unauthorized access |
| **Electronic Transactions Proclamation No. 1205/2020** (added 2026-12-09) | E-commerce consumer information and electronic contracts |
| **Trade Competition and Consumers Protection Proclamation No. 813/2013** (added 2026-12-09) | Consumer protection: accurate listings, refunds (Refund Policy) |
| **Hate Speech and Disinformation Prevention and Suppression Proclamation No. 1185/2020** (added 2026-12-09) | Social media duties; Community Guidelines |
| **Media Proclamation No. 1238/2021** (replaces the mass-media part of 590/2008; amended by 1374/2025) and **Access to Information Proclamation No. 1427/2026** (repeals Part Three of 590/2008) | Media and public information; counsel to confirm what, if anything, applies to a platform with user posts |
| ~~**Mass Media and Freedom of Information Proclamation No. 590/2008**~~ | ~~User-generated content standards, platform liability~~ |
| **Prevention and Suppression of Terrorism Crimes Proclamation No. 1176/2020** (Art. 48 repeals 652/2009) | Prohibited content |
| ~~**Anti-Terrorism Proclamation No. 652/2009**~~ | ~~Prohibited content; platform must remove terrorist content~~ |
| **Electronic Signature Proclamation No. 1072/2018** (amended by 1358/2024). Contracts and e-commerce are in 1205/2020, above. The number 1067/2018 belongs to the Ethiopian Red Cross charter (one index) | Validity of electronic signatures |
| ~~**Electronic Signature & E-Commerce Proclamation No. 1067/2018**~~ | ~~Validity of digital contracts, e-commerce obligations~~ |
| **National Bank of Ethiopia (NBE) Directives** | Relevant only if the platform held or moved customer funds; since 2026-10-16 it does not (direct orders; legacy wallet withdrawals only). Counsel to confirm |
| **Ethiopian Investment Commission** | Business registration for operating in Ethiopia |
| **Value Added Tax Proclamation No. 1341/2024** (replaces 285/2002) and the **Ministry of Revenues** (took over from ERCA in 2018, Proclamation 1097/2018) | VAT, including remote services and electronic platforms; income tax |
| ~~**Ethiopian Revenue and Customs Authority (ERCA)**~~ | ~~VAT on digital services, income tax on platform revenue~~ |
| **Ministry of Labor and Skills** (name to confirm after Proclamation 1440/2026, which reorganises the ministries) | Employment terms if hiring staff |
| ~~**Ministry of Labor and Social Affairs**~~ | ~~Employment terms if hiring staff~~ |

> **Law numbers checked 2026-12-22 (audit NB-030).** Struck-out rows were superseded or carried a wrong number. The
> gazette text was read (hosted copies) for 1321/2024, 1176/2020, 1238/2021, 1427/2026, 1185/2020 and 1097/2018; the
> other numbers come from legal indexes and law firms. No repeal was found for 813/2013, 958/2016 or 1185/2020, but
> no official list of laws in force exists online. **Counsel confirms every row before the production clone launches.**
> Sources: `project-brain/DECISIONS.md`, 2026-12-22, batch 32.

**Storage in Ethiopia (Art. 22 of 1321/2024):** 🔴 **Not met.** The gazette text says personal data "collected or obtained
locally" is to be stored "on a server or data center located in Ethiopia". All data is stored in the EU today.
**Owner/counsel: decide before the production clone launches** whether an exception applies (Arts. 18–21 allow some
transfers), or local hosting is needed. See [ETHIOPIA_DATA_PROTECTION.md](ETHIOPIA_DATA_PROTECTION.md) §6.

**Registration with the Ethiopian Communications Authority as a data controller:** ⬜ Not evidenced. The gazette text says controllers and processors "shall be registered with the Authority" (Art. 33; read 2026-12-22 in a hosted copy). No open registration channel or directive was found as of July 2026. Earlier note: a law-firm guide (5A Law Firm, 30 March 2026, legal500.com) says every controller must register before processing starts. **Owner/counsel: confirm, and register before the production clone launches.**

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
- Since 2026-10-16 Nodbusiness does not hold buyer funds: orders are paid to
  sellers directly, wallet top-ups are retired (410) and only withdrawals of
  legacy balances remain. Commission is 0%.
- Remaining money flows: business subscription payments (Chapa, Stripe) and
  legacy wallet withdrawals.
- **Action required:** counsel to confirm which NBE, KYC and AML obligations
  still apply to this non-custodial model (see `AML_KYC_POLICY.md`).

### Tax Obligations (Ministry of Revenues; earlier ERCA)
- Value Added Tax (VAT): 15% on digital services to Ethiopian users
- Tax on subscription revenue (no commission income: rate is 0%)
- **Action required:** Register with the Ministry of Revenues; confirm VAT on subscription invoices with a tax adviser

---

## European Union (GDPR)

Applies when serving users in EU member states.

| Requirement | Nodbusiness Status | Action |
|---|---|---|
| Privacy Policy | ✅ Draft exists | Finalize + publish |
| Lawful basis for processing | ✅ Documented in Privacy Policy | Review with DPO |
| Right to access data | ✅ Self-service export `GET /api/auth/me/export` | — |
| Right to deletion | ✅ `DELETE /api/auth/me` anonymises the account (`backend/lib/accountData.ts`) | Verify every table holding PII is covered |
| Data breach notification (72h) | ⚠️ Partial: process written (`ETHIOPIA_DATA_PROTECTION.md` §9, `operations/RUNBOOKS.md`), never exercised | Run a tabletop drill |
| Cookie consent | ✅ Not required today: only essential cookies are set (`legal/COOKIE_POLICY.md`) | Add a banner before any analytics or advertising cookie |
| Answering data requests by email | 🟡 Procedure and templates written ([DATA_REQUESTS.md](../operations/DATA_REQUESTS.md), 2026-12-21) | Owner: create the private request log |
| Data Protection Officer (DPO) | ⬜ Not evidenced (no appointment recorded) | Owner/counsel: decide whether one is required and record it |

---

## United States

### COPPA (Children's Online Privacy Protection Act)
- Nodbusiness prohibits users under 18
- Must not knowingly collect data from minors
- **Required:** Age gate on registration — **not built** (registration asks for no age or birth date; status checked 2026-12-05). With an 18+ policy no parental-consent flow is needed

### CCPA (California Consumer Privacy Act)
- Applies when serving California residents
- Rights: know, delete, opt-out of sale (we don't sell data — document this)
- **Required:** "Do Not Sell My Personal Information" link (even though we don't sell)

### DMCA (Digital Millennium Copyright Act)
- Register a DMCA agent with the US Copyright Office
- Implement take-down and counter-notice process
- Safe harbor only applies if we respond promptly to valid notices
- **Contact:** nodbusinesses@gmail.com

---

## Payment Card Industry (PCI-DSS)

We use Stripe and Chapa for **business subscription payments only** — we do NOT store card data. Order card checkout was retired on 2026-10-16. Expected scope: **SAQ A** for the subscription checkout (to be confirmed).

| Requirement | Status |
|---|---|
| No card data stored | ✅ Stripe/Chapa handle all card data |
| HTTPS on all pages | ✅ TLS enforced |
| Subscription webhook verification (Stripe signature, Chapa HMAC) | ✅ Implemented |
| Annual SAQ A completion | ❌ Not yet done |

---

## Accessibility (WCAG 2.2 AA)

The public statement is the **Accessibility** tab in the app; how it is kept:
[ACCESSIBILITY_STATEMENT.md](ACCESSIBILITY_STATEMENT.md).

| Item | Status |
|---|---|
| WCAG 2.2 Level AA | 🟡 Partially conformant (own audit, November 2026: 30 page states with axe-core 4.10.3 and by hand; not an external audit) |
| Color contrast, keyboard, 320 px reflow, reduced motion | 🟡 Tested on those pages; other pages not all checked |
| Screen readers | ⬜ Not tested with real screen readers, in English or Amharic |

**Action:** repeat the scan at least once a year and when many pages change, and update the statement.

---

## Financial Compliance Checklist

Before charging businesses for subscriptions:

- [ ] Counsel confirms NBE/KYC/AML position for the non-custodial model
- [ ] VAT registration with the Ministry of Revenues and invoice requirements
- [ ] PCI-DSS SAQ A completion for the subscription checkout
- [ ] Terms of Service reviewed by an Ethiopian lawyer
- [ ] Privacy Policy reviewed by a data protection specialist
- [ ] Plan for settling legacy wallet balances (no new funds are held)

---

## Platform Safety Obligations

Under Ethiopian law and international best practices:

- [ ] CSAM (child sexual abuse material) reporting pipeline to NCMEC + Ethiopian authorities
- [ ] Terrorist content removal within 1 hour of notice (EU DSA standard, good practice globally)
- [ ] Transparency report published annually (user reports, takedowns, law enforcement requests)
- [ ] Government data request policy published
