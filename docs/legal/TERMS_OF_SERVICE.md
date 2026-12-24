# Nodbusiness — Terms of Service

> **Classification:** Confidential — Internal Use Only (Public when published)
> **Version:** 1.0
> **Effective Date:** October 2026
> **Last Updated:** 2026-12-23 (§4.1: section types decide the plan, item limits, AI on every plan); 2026-12-22 (§4.1–4.2: Free publishes one small website; Normal no longer sold; external API data planned for Enterprise only). 2026-12-21 (audit NB-125: promises the product does not keep were removed from §3.2, §4.3, §7.1, §7.3, §8.2, §9, §10.3, §13; the list is at the end of this file. Earlier wording: `git show bee82d9f:docs/legal/TERMS_OF_SERVICE.md`). 2026-12-09 (§8.3 enforcement and appeals — in-app and `/appeal` route, 180 days, NB-012 — §9.3 retention and §14 governing law aligned with the published in-app Terms and the code: audit NB-124, NB-025; §13.4 wallet line corrected. Earlier wording: `git show 0a49d138:docs/legal/TERMS_OF_SERVICE.md`.) Sections 2 and 4.1–4.2 were aligned on 2026-12-05. The in-app Terms (`frontend-next/views/ServiceAgreement.tsx`) are what users see. A lawyer should review this before the production clone launches.

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| API | Application Programming Interface |
| DPA | Data Processing Agreement |
| GDPR | General Data Protection Regulation |
| IP | Intellectual Property |
| SLA | Service Level Agreement |
| SMB | Small and Medium Business |
| ToS | Terms of Service |

---

## 1. Agreement Overview

These Terms of Service ("ToS") govern your access to and use of the Nodbusiness platform ("Platform"), including all websites, applications, APIs, and services operated by Nodbusiness ("Nodbusiness," "we," "us," or "our").

By creating an account, accessing the Platform, or using any services, you agree to be bound by these ToS. If you do not agree, do not use the Platform.

**Entity:** Nodbusiness, Addis Ababa, Ethiopia (business registration pending)
**Contact:** nodbusinesses@gmail.com

---

## 2. Definitions

| Term | Definition |
|------|------------|
| **"Account"** | Your registered user profile on the Platform |
| **"Business"** | The entity you represent or operate through the Platform |
| **"Customer"** | End users who discover, browse, or purchase from your Business |
| **"Content"** | Text, images, data, code, templates, widgets, integrations you submit |
| **"Services"** | All features: business profiles, showroom builder, product listings and orders, messaging, social features |
| **"Subscription"** | Paid plan for a Business profile (Premium, Pro, or Enterprise on custom terms); see Section 4.1 |
| **"Wallet"** | A retired balance feature: legacy balances can be withdrawn; it no longer receives or holds new funds (Section 6.3) |

---

## 3. Account & Eligibility

### 3.1 Requirements
- You must be **18+ years old** (or age of majority in your jurisdiction). We ask for your date of birth at signup and check it; under 18, no account is created
- You must provide **accurate, complete, current** registration information
- You are responsible for **all activity** under your Account
- One person may not maintain **multiple free Accounts** to circumvent limits

### 3.2 Business Accounts
- You must have **authority to bind** the Business entity
- You must provide **valid business registration** documents on request
- A Business profile is run by **one account**, its owner. Team members with roles do not exist yet

### 3.3 Account Security
- Keep credentials **confidential**
- Enable **2FA** where available
- Notify us **immediately** of unauthorized access
- We may **suspend** Accounts suspected of compromise

---

## 4. Subscriptions & Billing

### 4.1 Plans

Canonical prices are the ones the product charges (`backend/lib/subscriptionPlans.ts`;
owner decision 2026-12-23, `project-brain/DECISIONS.md`).
If this table and the product ever differ, the price shown at checkout applies, and this
table must be corrected. Each subscription covers one Business profile.

| Plan | Monthly (ETB) | Monthly (USD, businesses outside Ethiopia only) | Key Limits |
|------|---------------|---------------|------------|
| **Free** | Free | Free | One published website with the basic section types, 50 products and bookable services together, main sales numbers. One Free business per account. An unpublished draft is deleted after 3 days |
| **Premium** | ETB 700 | $9 | One published website, the Premium section types, 10,000 products and services, inventory catalog, appointment booking, coupons, choosing the sections shown in the feed, bulk CSV import, charts and saves |
| **Pro** | ETB 1,500 | $19 | One published website, all section types, 20,000 products and services, everything in Premium, booking of rooms, tours, rentals and classes, staff booking, booking deposits, partner commission sales, downloadable sales report, parcel tracking, live GPS location tracking. Outbound webhooks, business API keys, custom domain and a white-label option are planned ("coming soon") and are **not** included in any plan yet |
| **Enterprise** | Custom terms | Custom terms | Contact sales. Everything in Pro with no limit on products and services. External API data sources are planned for Enterprise ("coming soon") and are **not** included yet |

The type of each website section decides the plan; the plan page lists the types of each plan. The AI
assistant and AI writing are part of every plan, with the same hourly limits for everyone. **Changes of 2026-12-23:** a website that already had a section type that moved to a higher plan keeps it. Tools that
moved to a higher plan stay open to businesses that existed on that date for 30 days, or until their paid time ends if that
is later; coupons, staff, deposits and partners already set up keep working after that. *(A lawyer should review this
section before the production launch.)*

**Twelve months cost the price of ten:** Premium ETB 7,000 or USD $90, Pro ETB 15,000 or USD $190.

**Earlier prices.** The ETB prices rose on 2026-12-23 (Premium was ETB 500, Pro ETB 1,000). A business that had already
paid for a plan in ETB at the earlier price can buy, renew or upgrade at the earlier prices until 2027-12-23. A USD
subscription that was already running keeps its price until it is cancelled.

**Normal (ETB 100 or USD $1) is no longer sold since 2026-12-22,** because Free includes the same. Time already paid for
runs to its end; the website then moves to Free.

### 4.2 Billing Terms
- **Billing currency:** ETB. USD prices apply only to businesses billed outside Ethiopia
- **ETB plans** are prepaid through Chapa for the number of months you choose; **USD plans** are billed monthly or yearly in advance, as you choose, through Stripe and auto-renew unless cancelled
- **Taxes** added where applicable (VAT, withholding)
- **After a subscription expires:** a website that fits Free (Section 4.1) moves to Free and stays online. A bigger site stays public for 24 hours, is then hidden from everyone but the owner, and is permanently deleted on day 10 unless renewed (the owner is warned on days 3, 7 and 9)
- **Refunds** per the [Refund Policy](REFUND_POLICY.md)

### 4.3 Upgrades/Downgrades
- **Upgrades, ETB plans:** immediate. You pay the price difference for the days left in the paid period (30-day month), plus any months you add (`backend/lib/subscriptionBilling.ts`)
- **Upgrades, USD plans:** not possible during a paid period; cancel, then choose the new plan when the period ends (`backend/routes/subscriptions.ts`)
- **Lower plan:** you can move to one when the paid period ends

---

## 5. Marketplace (Templates, Widgets, Integrations) — not offered

> Updated 2026-12-05. Nodbusiness does **not** offer a marketplace for templates,
> widgets or integrations, a developer revenue share, a quality score or paid
> featured placement. The earlier text described a planned feature that was never
> built (and whose payouts relied on the retired wallet). If such a marketplace
> launches, its terms will be added here after counsel review.

### 5.1 Platform rights over Content
- **Moderation:** We may remove content violating policies
- **Analytics:** Aggregated usage data used for platform improvement

---

## 6. Payments

> Rewritten 2026-12-05 for the platform model of 2026-10-16. Draft — counsel must approve before publication.

### 6.1 Orders: buyers pay sellers directly
- Buyers pay the seller directly, using the payment details the seller lists
  (for example bank transfer or mobile money) or cash, as agreed with the seller.
- **Nodbusiness does not receive, hold, transfer or refund order payments**,
  and is not a party to the sale. The seller confirms receipt in the app.
- Nodbusiness charges **no commission** on orders.
- Returns and refunds are agreed and paid between buyer and seller (see the
  Refund Policy).

### 6.2 Business subscriptions
- Business plans are paid to Nodbusiness through **Chapa** (ETB) or
  **Stripe** (USD, for businesses outside Ethiopia). Card and account details
  are handled by those providers; Nodbusiness does not store card numbers.
- Plans, prices and expiry rules: Section 4.1.

### 6.3 Legacy wallet balances
- The wallet no longer accepts top-ups or credits (since 2026-10-16).
- Existing balances can be withdrawn to a bank or mobile-money account;
  withdrawals may require identity checks.
- The wallet is not a bank account and earns no interest.

---

## 7. Intellectual Property

### 7.1 Your Content
- You **retain ownership** of all Content you submit
- You grant Nodbusiness a **worldwide, non-exclusive, royalty-free, sublicensable** license to:
  - Host, store, display, distribute your Content
  - Modify for technical purposes (resize, transcode, optimize)
- The license only covers running the Platform: showing and sharing your Content inside Nodbusiness. It ends when you delete the Content or your Account, except for copies others already shared and short-lived backups. We do **not** use your Content in our marketing without asking you first

### 7.2 Our IP
- Platform code, design, algorithms, patents, trademarks = **Nodbusiness property**
- **No license** granted except as expressly stated in these ToS
- **Reverse engineering, scraping, copying** prohibited

### 7.3 Marketplace Listings
Not applicable: there is no marketplace for templates, widgets or integrations (Section 5).

---

## 8. Acceptable Use

### 8.1 Prohibited Activities
- **Illegal:** Fraud, money laundering, sanctions evasion, counterfeit goods
- **Harmful:** Hate speech, harassment, violence, self-harm promotion
- **Deceptive:** Fake reviews, impersonation, misleading claims, bait-and-switch
- **Technical:** Scraping (except API), brute force, DoS, vulnerability exploitation
- **Spam:** Unsolicited messages, bulk invites, misleading promotions
- **IP Infringement:** Unauthorized use of copyrights, trademarks, patents

### 8.2 Business-Specific
- **Accurate representations:** Products, prices, delivery times, capabilities
- **Order fulfillment:** Ship/deliver within stated timeframes
- **Customer communication:** Confirm orders within 24 hours and answer buyer messages within 48 hours (as in the Seller Agreement)
- **Data handling:** Comply with privacy laws, delete on request

### 8.3 Enforcement
The rules in detail are the [Community Guidelines](../trust-safety/COMMUNITY_STANDARDS.md),
published in the app at `/community-guidelines`.
- **Automatic check** of post and message text when sent; clear spam can be blocked, doubtful content goes to a person
- **Actions** (decided by a person, `backend/lib/moderation.ts`): remove content, warn, suspend the account (no sign-in until lifted). Each comes with a notification giving the reason
- **Appeals:** once per decision, within 180 days, in the app under Privacy & Security → Account standing (`/account/standing`), or, while suspended, on the signed-out `/appeal` page after confirming the account email with a one-time code. Reviewed by a different admin from the one who decided where another exists (always for child safety); outcome upheld or reversed (reversal restores the content or lifts the suspension), with a note sent to the person; reply target 14 days. Email nodbusinesses@gmail.com (subject "Appeal") only if the appeal page cannot be used. Accepted 2026-12-09 (DECISIONS.md "App batch", decision 3; `backend/lib/appeals.ts`)
- **Refunds after termination:** see the Refund Policy (a breach of these Terms is not refunded; a closure without a breach is refunded pro rata)

---

## 9. Data & Privacy

### 9.1 Data Processing
- We process data as the **Privacy Policy** says. For accounts, posts, messages, orders and safety, **we decide** how data is used, so we are a **controller**
- A Business decides what it does with the customer details it receives from orders, so it is a controller for that use
- Whether we are also a **processor** for a Business in some cases (for example a customer list it imports) is **for counsel to decide**. No DPA is part of these Terms today; [DPA_TEMPLATE.md](DPA_TEMPLATE.md) is an unsigned template

### 9.2 Data Rights
- **Access/Export:** Anytime in the app (Privacy & Security), or by email
- **Rectification:** Edit in the app or request by email
- **Erasure:** Anonymization (financial/audit logs retained per law)
- **Portability:** Machine-readable JSON export
- **Restriction/Objection:** By email; we answer within 30 days ([procedure](../operations/DATA_REQUESTS.md))

### 9.3 Data Retention
One schedule only: [Privacy Policy §9](PRIVACY_POLICY.md#9-retention-schedule-the-one-schedule),
shown in the app's Privacy Policy tab. (The table that stood here — account + 90 days,
7 years, 2 years, 30-day backups — contradicted the code and was removed on 2026-12-09.)

---

## 10. Service Levels & Availability

### 10.1 Availability
The Services are provided on a **best-effort basis**. We do not offer an
uptime guarantee or service credits on any plan. (The platform currently runs
on a single hosted instance without redundancy; an SLA may be offered later in
a separate written agreement, for example for Enterprise customers.)

| Plan | Support |
|------|---------|
| All plans | Email support, best effort |
| Enterprise | As agreed in the Enterprise contract |

### 10.3 Maintenance
- **Scheduled:** no fixed window; we announce planned work in the app where we can
- **Emergency:** As needed, best effort notice

---

## 11. Warranties & Disclaimers

### 11.1 Our Warranties
- Platform will **materially conform** to documentation
- We use **commercially reasonable efforts** for security, uptime
- Payments processed per **provider terms** (Stripe, Chapa, etc.)

### 11.2 Disclaimers
- **No warranty** of uninterrupted, error-free service
- **No warranty** of specific business results (sales, traffic, revenue)
- **Third-party services** (Stripe, Chapa, M-Pesa) governed by their terms
- **User Content** not endorsed, verified, or guaranteed by us

### 11.3 Limitation of Liability
- **Max liability:** Fees paid in 12 months preceding claim
- **No liability** for: indirect, consequential, punitive damages; lost profits/data
- **Exceptions:** Fraud, gross negligence, IP infringement, data protection violations

---

## 12. Indemnification

You **indemnify and hold harmless** Nodbusiness from claims arising from:
- Your Content, Business operations, products sold
- Your violation of these ToS or applicable law
- Your violation of third-party rights (IP, privacy, contract)
- Payment disputes, chargebacks, fraud under your Account

---

## 13. Term & Termination

### 13.1 Term
- **ETB plans** are prepaid for the months you choose and do **not** renew by themselves; **USD plans** renew monthly until cancelled
- **Without a plan** your Account continues; an unpublished draft site is deleted after 3 days (Section 4.1)

### 13.2 Termination by You
- **USD plan:** cancel at any time on the Business subscription page (`/business/subscription`); it ends with the paid period
- **ETB plan:** nothing to cancel; it ends unless you renew it
- **Account:** delete it at any time in Privacy & Security. **Download your data first:** deletion is immediate and there is no export afterwards

### 13.3 Termination by Us
- **Serious or repeated breach** of these Terms (Section 8.3; you can appeal)
- **Non-payment:** the plan ends and the site is hidden, then deleted, as Section 4.2 says; the Account stays
- **Legal/regulatory requirement**
- **Platform discontinuation** (90 days notice)

### 13.4 Effect of Termination
- **Cancelled plan:** features stay until the paid period ends
- **Suspended account:** no sign-in until the suspension is lifted; ask for a copy of your data by email
- **Legacy wallet balances** can still be withdrawn (the wallet takes no new funds since 2026-10-16)
- **Surviving clauses:** IP, indemnification, liability limits, confidentiality, governing law

---

## 14. Governing Law & Disputes

> **Proposed (owner to confirm), 2026-12-09:** this section now matches the published
> in-app Terms. The earlier draft (Ethiopia / Kenya / Nigeria / England & Wales by user
> location, then ICC mediation and ICC arbitration) is in git history
> (`git show 0a49d138:docs/legal/TERMS_OF_SERVICE.md`) and is listed as a rejected option
> in the decision entry.

### 14.1 Governing Law
These Terms are governed by the laws of Ethiopia. If you are a consumer, you keep the
protection of the mandatory consumer laws of the country where you live.

### 14.2 Dispute Resolution
1. **Contact us first:** nodbusinesses@gmail.com; we try to resolve it within 30 days
2. **Courts:** disputes go to the courts of Addis Ababa, Ethiopia, without prejudice to a
   consumer's right to sue in the courts of their own country where the law gives it

---

## 15. General Provisions

| Provision | Detail |
|-----------|--------|
| **Entire Agreement** | These ToS + Privacy Policy + Policies = entire agreement (a DPA only if signed separately) |
| **Amendments** | 30 days notice in the app; continued use = acceptance |
| **Severability** | Invalid provision severed; remainder enforced |
| **Waiver** | No waiver unless written; no course of dealing waiver |
| **Assignment** | We may assign (affiliate, acquisition); you may not without consent |
| **Force Majeure** | Excused for events beyond reasonable control |
| **Notices** | In-app notification or email to the registered address |

---

## 16. Contact

**Nodbusiness**  
Addis Ababa, Ethiopia  
**Email:** nodbusinesses@gmail.com  
**Support:** nodbusinesses@gmail.com  

---

## Not in the product (do not promise)

Removed on 2026-12-21 (audit NB-125). Put a line back only when the feature exists: team members with roles;
use of user content in marketing; a developer marketplace; data export through an API; opt-out switches for
restriction or objection; a weekly maintenance window; 30 days of data export after an account ends.

---

*Confidential. For Nodbusiness Technologies internal use only.*