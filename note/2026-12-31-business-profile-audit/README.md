# Business profile audit: what is missing, and what to add

> Last reviewed: 2026-12-31 · Status: research and recommendation. **No app code was changed. Every choice below is Proposed (owner to confirm).**

The owner asked, before license fields are built, for a review of what the business profile leaves out, compared with
professional practice worldwide and with this project.

**How it was done:** the database columns, API, forms and pages were read in the code; the two Ethiopian proclamations were
read in their English text; platform help pages were read directly where marked, otherwise through search summaries.
**Not covered:** production data, how many owners fill each field, and a lawyer's opinion.

**Update, 31 Dec 2026:** the owner approved the first group ("Now"). It is built; see `project-brain/DECISIONS.md`, entry 2026-12-31 "Business details".
The tables below describe the state before that.

## 1. What a business can say today

| Area | On the business profile (its own record) | Where else it exists |
|---|---|---|
| Name, logo, cover, description, type | Yes | |
| Phone, email, address, map pin, public or private | Yes | |
| Opening hours | **Stored and shown, but no form can set it** (`business_hours`: in the API, not in `views/BusinessCreate.tsx`) | A website section; appointment settings |
| WhatsApp, Telegram | No | WhatsApp on the website's Contact section |
| Social links, website address, founded year, team size | No | Older copy on the person (`user_profiles`), form hidden from owners with a business record |
| Service areas, languages, services, certifications, awards | No | Same older copy; some as website sections |
| Registration number | No | Same older copy |
| License number, issuer, valid until | No | Website section "Licences & certificates", typed by the owner |
| Legal name, tax number (TIN), manager's name | No | Nowhere |
| Return and refund policy | No | Nowhere |
| Delivery time | No | Preparation time in the delivery settings (`order_prep_minutes`) |
| Reviews and rating | Yes | |
| Verified badge | **Shows the person's badge** (`views/Profile.tsx`, `profile.is_verified`) | `verification_requests`: selfie and ID, per person |

## 2. Findings

| # | Severity | Finding | Basis |
|---|---|---|---|
| BP-1 | High | A business cannot give its legal name, registration number, license number or manager's name, and customers cannot see them. | Proclamation 1205/2020 Art. 28(1)(a), (d) |
| BP-2 | High | Nodbusiness does not ask sellers for their license or keep a checked record of it. | Proclamation 1205/2020 Art. 41(2) |
| BP-3 | High | A business has no return, exchange and refund policy. Under Art. 28(3) a customer may cancel within 14 days if the required information was not given. | Art. 28(1)(l), 28(3) |
| BP-4 | High | The badge beside a business name means the **person** was checked, and it shows on every business they own, with or without a license. Customers can read it as "this business is verified". | Nielsen heuristic 2; honest trust signals |
| BP-5 | Medium | Opening hours cannot be entered for a business without a website. | Google and WhatsApp profiles both have them |
| BP-6 | Medium | Details typed in the older form (founded year, registration number, social links, service areas) are stored but cannot be seen or changed by an owner with a business record. | 2026-12-28 decision, "Limits" |
| BP-7 | Medium | No WhatsApp or Telegram on the profile, only on a website. | Google playbook: chat links |
| BP-8 | Low | No service area for businesses that go to the customer. | Google: up to 20 areas |
| BP-9 | Low | Nothing shows an owner how complete the profile is. | Google playbook checklist |

## 3. What the law and other platforms ask for

### Ethiopia (home market)

| Source | What it says |
|---|---|
| Electronic Transactions Proclamation 1205/2020, **Art. 28** | A supplier shows consumers its full name, physical address, phone and email; for a commercial legal entity also its registration numbers, place of registration and managers' names; full price, payment, delivery time, return and refund policy, privacy policy |
| Same, **Art. 41(2)** | A platform operator requests sellers' identity, address, contact information and **administrative licenses**, verifies and registers them, keeps an archive and updates it regularly |
| Same, **Art. 42(1)** | A platform operator has a dispute settlement mechanism |
| Commercial Registration and Business Licensing Proclamation 980/2016 | A license holder displays the license in the business premises. A license becomes invalid if not renewed within six months after the budget year in which it was issued or renewed. Renewal window: Hamle 1 to Tahsas 30 (2merkato) |
| Ministry of Revenues Directive 1142/2026 (one law firm's summary only) | Each seller on a marketplace must be able to invoice under its own TIN, name and address |
| eTrade portal | Third-party guides describe a free check of a license by TIN. **Not confirmed:** the official page showed no content without JavaScript |

**A lawyer must confirm:** whether Nodbusiness is a "platform operator" when buyers pay sellers directly, how Art. 28 applies
to people selling without a license, and the current state of the e-commerce regulation and of Directive 1142/2026.

### Worldwide

| Source | Asks the seller for | Shows customers |
|---|---|---|
| EU Digital Services Act, Art. 30 | Name, address, phone, email, ID, payment account, trade register number, a statement that goods are lawful | Name and contact, register number, the statement; **not** the ID or bank account |
| US INFORM Consumers Act (high-volume sellers) | Bank account, tax ID, contact, checked and confirmed every year | Name, address, contact above $20,000 a year. Someone selling from home may show only country and state |
| Etsy | Tax ID, ID, bank account, contact | Business address in some cases. "Your tax ID will never be shared publicly" |
| Jumia (varies by country) | Registration certificate, tax number, owner's ID, bank proof | Not found |
| TikTok | License matching the region, legal name and license ID as on the document | Not found |
| Alibaba | License and contact person checked by a third party | Business type, year, staff, verified mark |
| Google Business Profile | | Category, description, hours and holiday hours, service area, attributes, opening date, social and chat links |
| WhatsApp Business | | Name, category, description, address, hours, email, website |
| Yelp Verified License | License number and issuer, checked by hand | A shield that opens the license details |

**The common pattern:** (1) ask for more than is shown; (2) never show tax numbers, ID or bank papers on the profile;
(3) a badge says exactly what was checked; (4) check again when the paper expires.

## 4. Recommendation

Every new field is optional at first and belongs to the **business record**, not the person or the website.

### Group A: add now, with the profile-only Edit form

| Field | Shown to customers | Why |
|---|---|---|
| Opening hours, with "closed today" and a note for holidays | Yes | BP-5; the column and the hours picker already exist |
| WhatsApp and Telegram | Owner chooses | BP-7 |
| Website and social links | Yes | BP-6 |
| Legal name, if different from the business name | Yes, when filled | BP-1 |
| Kind of seller: registered business, or a person selling | Yes | Art. 28(1)(d) is only for legal entities; EU and Etsy make the same distinction |
| Registration number; license number; issued by; valid until | Owner chooses, shown as **"Provided by the owner"**; "Expired" after the date | BP-1 |
| Tax number (TIN) | **Never**; owner and admins only | Etsy and INFORM; a sole trader's TIN is personal data |
| Manager's or owner's name | Owner chooses, with a note on the law | Art. 28(1)(d); personal data |
| Return and refund policy | Yes, also at checkout | BP-3 |

Also in Group A: **the badge beside a business name says "Owner verified"** (BP-4).

### Group B: add next

Service areas; founded year; languages spoken; facilities (parking, step-free entrance, delivery); usual delivery time; a
"Profile 70% complete" list for the owner. Details in the older form are offered as suggestions the owner accepts, never copied silently.

### Group C: a separate decision, after legal advice

"Verified business": the owner uploads the license, an admin checks it, the badge names what was checked and ends when the
license expires, with a reminder 60 days before. It can reuse the private storage and admin review of `backend/routes/verification.ts`.
To decide first: who reviews, how long papers are kept, and whether selling without a license is limited (a licensed-only
rule would shut out informal sellers; no rule leaves BP-2 open).

### Not recommended

| Idea | Why not |
|---|---|
| Team size, awards | Rarely help a buyer; awards cannot be checked. Existing data stays stored |
| ID number, bank papers, license photo on the public profile | Fraud and copying; no platform reviewed shows them |
| Making the license required today | Blocks existing owners before the legal question is answered |
| Ethnicity, religion, or the owner's home address | Sensitive or unsafe, and not needed to buy |

## 5. Proposed Edit form order

1. **About:** logo, cover, name, type, description
2. **Contact:** phone, email, WhatsApp, Telegram, website, social links
3. **Place and hours:** address, map, pickup address, opening hours
4. **License and registration**
5. **Policies:** returns and refunds
6. **Privacy:** who can see the business, which details are public
7. **Look:** theme color

Not on this form: website template, payment accounts, delivery, appointments, gifts and deleting the business. They stay in My business.

## 6. Risks to design for

| Situation | Answer |
|---|---|
| Someone types another company's license number | "Provided by the owner" wording, the Report button, admin removal, audit log |
| A license expires | It shows "Expired"; the owner is reminded |
| A person sells from home | Address stays private unless chosen, as today |
| One owner, several businesses | Every field is per business; nothing is shared |
| Account or business deletion | New fields are added to `backend/lib/shopErasure.ts`, the data download and the privacy policy |

## 7. Questions for the owner

1. Build Group A? Recommended: yes.
2. Show license details only when the owner chooses, until a lawyer has answered? Recommended: yes.
3. Change the badge on businesses to "Owner verified"? Recommended: yes.

## Sources

Read directly: [Proclamation 1205/2020](https://chilot.wordpress.com/wp-content/uploads/2023/02/90d5d-electronic-transaction-proclamation-no.-1205-2020.pdf) ·
[Proclamation 980/2016](https://www.2merkato.com/images/downloads/proclamation_980_2016_commercial_registration_and_licensing.pdf) ·
[2merkato on licensing](https://www.2merkato.com/articles/import-and-export/articles/starting-a-business/articles/starting-a-business/139-business-registration-and-licensing-procedures-in-ethiopia) (2023) ·
[Kiya Law on Directive 1142/2026](https://kiyalaw.com/insights/ethiopia-e-invoicing-directive-1142-2026/) ·
[DSA Art. 30](https://streamlex.eu/articles/dsa-en-art-30/) · [FTC INFORM Act](https://www.ftc.gov/INFORMAct) ·
[Etsy seller information](https://help.etsy.com/hc/articles/14553858116759) ·
[Google playbook 2026](https://services.google.com/fh/files/helpcenter/official_gbp_best_practices_playbook_2026.pdf)

Through search summaries: [WhatsApp business profile](https://faq.whatsapp.com/577829787429875/) ·
[Google opening date](https://support.google.com/business/answer/3039617) ·
[Yelp Verified Licenses](https://www.yelp-press.com/press-releases/press-release-details/2019/Yelp-Announces-Verified-Licenses-For-Service-Providers/default.aspx) ·
[Jumia Uganda KYC](https://vendorhub.jumia.ug/kyc-documents-mandatory) · [TikTok business verification](https://developers.tiktok.com/doc/verify-your-business) ·
[Alibaba supplier checks](https://activities.alibaba.com/alibaba/about_assessed_supplier.php) ·
[eTrade license check guide](https://registernavigator.com/en/countries/et/)
