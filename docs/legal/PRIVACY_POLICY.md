# Nodbusiness — Privacy Policy

> **Published in the app:** Service Agreement → Privacy Policy
> (`frontend-next/views/ServiceAgreement.tsx`). That text is what users see; this
> page carries the same facts with the detail the team and counsel need. Change
> both together.
> **Last updated:** 2027-01-02 (customer and review counts of a business, §2; 2027-01-01: certificates and awards, §2 and §4; phone sign-in with Telegram or WhatsApp, §2, §4.1 and §9; the language of order emails, kept with the order and with a seller's account, §2; 2026-12-31: personal location sharing with friends, §2, §4 and the retention table; 2026-12-30: YouTube videos in the feed banner play by themselves, §4; 2026-12-28: follow requests added to §9; 2026-12-27: YouTube videos in the feed banner; 2026-12-24: waiting lists, loyalty cards and memberships added; rebuilt from the code: audit NB-024, NB-025, NB-030,
> NB-031; decision 2026-12-09 "Legal texts and community guidelines aligned with the
> code"). A lawyer should review it before the production clone launches.

---

## 1. Who we are

**Controller:** Nodbusiness, Addis Ababa, Ethiopia (business registration pending).
**Contact for privacy requests:** nodbusinesses@gmail.com. No data protection
officer is appointed yet.

**Law:** Ethiopia's Personal Data Protection Proclamation No. 1321/2024 and, for
people in the European Union, the GDPR (used as the benchmark for the content of
this notice, GDPR Art. 13 and 14).

## 2. What we collect

| Category | What | Where it comes from (code) |
|---|---|---|
| Account | Email, name, password hash (bcrypt), Google account ID if "Sign in with Google", two-step sign-in settings, the language your emails are written in (English or Amharic) | `backend/routes/auth.ts`, `backend/routes/mfa.ts` |
| Profile and business | Photo, cover, bio, city or address you add, business name, contact phone and email, the bank or mobile-money accounts a seller chooses to show buyers. Optional business details: contact links, legal name, manager's name, registration and license details (the owner chooses whether customers see the license and the manager's name) and a tax number, which only the owner and our team can see. Optional certificates and awards of a person: name, issuer, year, last day, number, link. A business's number of customers and reviews, counted daily: everyone sees only the reward reached, the owner and our team see the numbers, never who the customers are | `user_profiles`, `businesses`, `business_details`, `owner_credentials`, `business_rewards`, payment accounts |
| Content | Posts, comments, stories, reviews, listings, photos, polls, messages. Messages are stored in the database as plain text (provider disk encryption only), not end-to-end encrypted | `posts`, `comments`, `stories`, `messages` … |
| Orders | Buyer name, phone, email, delivery address, notes; the language its emails are written in (English or Amharic); payment reference; receipt photo (private bucket, signed links to buyer and seller only) | `backend/routes/directOrders.ts`, `backend/lib/privateReceipts.ts` |
| Identity verification (optional) | Photo of an ID document and a selfie, reviewed by an admin by eye; no face recognition | `backend/routes/verification.ts` (private bucket, 5-minute signed links) |
| Location | Device position when the person allows it, sent with a nearby search and not saved. Only if the person turns on location sharing (off by default): the latest position, rounded to about 1 km, and the friends chosen to see it. Enterprise businesses can share a live position, which is public to viewers of that business | `backend/routes/maps.ts`, `backend/lib/locationSharing.ts`, `backend/routes/locations.ts` |
| Plan payments | Plan, amount, currency, provider reference, status. Card data goes to Stripe or Chapa only | `backend/lib/subscriptionPayments.ts` |
| Telegram (optional) | Telegram chat ID, notification on/off | `users.telegram_chat_id`, `backend/routes/telegram.ts` |
| Phone sign-in (optional, off until its flags are on) | The verified phone number (private, not the public contact phone), which app verified it, the Telegram user ID, the name in Telegram | `user_phones`, `backend/routes/phoneAuth.ts` |
| Technical and safety | IP address, browser, pages requested (server logs); error reports; sign-in and admin events with IP and user agent (`audit_logs`); internal events (`telemetry_events`); reports sent and received | `backend/lib/auditLogger.ts`, `backend/lib/moderation.ts` |
| On the device | Language, theme, guides seen, whether the feed banner is paused, AI-assistant chat history, drafts, offline message queue (see the Cookie Policy) | browser storage only |

## 3. Why we use it (legal basis)

| Purpose | Basis |
|---|---|
| Account, posts, messages, orders, plan | Contract |
| Spam, fraud and abuse prevention; enforcing the Community Guidelines; security logs | Legitimate interest |
| Tax and accounting records; answering lawful requests | Legal obligation |
| Optional features: location, push and Telegram notifications, identity verification | Consent (withdrawable) |

No marketing emails are sent, and no personal data is sold. If marketing emails
are ever added, they need opt-in consent first.

## 4. Who can see personal data

- **Everyone:** public profile, posts, reviews, listings, business pages, a shared live location.
- **People with an account:** the certificates and awards a person adds (`owner_credentials`), unless either blocked the other.
- **Friends the person chooses** (all friends, or only picked ones): their area, about 1 km wide, while location sharing
  is on. Off by default; never everyone (decision 2026-12-31).
- **Sellers a buyer orders from:** name, phone, email, delivery address. If the seller
  connected their own system (business webhooks, `backend/routes/businessWebhooks.ts`),
  order details are sent there too.
- **Our team (admins):** support, reports, verification requests, abuse investigations.
  Admins read a message only when it is reported or must be investigated.
- **Authorities:** only when the law requires it.
- **Service providers:** the table below.

### 4.1 Service providers (the one sub-processor list)

This is the single list. The in-app notice, [DPA_TEMPLATE.md](DPA_TEMPLATE.md) and
[../compliance/GDPR_AUDIT.md](../compliance/GDPR_AUDIT.md) follow it. Built from the
code and environment variables on 2026-12-09; "Owner to confirm" means the live
setting or the signed data processing terms are not recorded in the repository.

| Provider | What it does | Data it receives | Evidence in code | Region |
|---|---|---|---|---|
| Supabase | Postgres database; file storage (public media, private receipts and ID documents) | All app data | `DATABASE_URL`, `SUPABASE_*`, `backend/middleware/upload.ts` | EU (AWS eu-west-1) per the documented host — owner to confirm |
| Render | Hosts the API | All API traffic, server logs with IP | deployment (`docs/operations/DEPLOYMENT.md`) | Owner to confirm |
| Vercel | Hosts the website | Page requests, IP | `frontend-next` deployment | Global edge |
| Upstash | Redis: cache, rate limits (keyed by IP or account), job queues, token revocation | Short-lived keys and job payloads | `REDIS_URL`, `backend/lib/redis.ts` | Owner to confirm |
| Cloudflare R2 | File storage when configured; private database backups | Uploaded files; full database dumps | `R2_*`, `BACKUP_R2_*`, `backend/scripts/backup-database.js` | Owner to confirm |
| Cloudflare Workers AI | Spam and abuse classifier for post and message text | The text only | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_TOKEN`, `backend/lib/clef.ts` | Global |
| Chapa | ETB plan payments | Payer name, phone or email, amount | `CHAPA_*`, `backend/routes/subscriptionsEtb.ts` | Ethiopia |
| Stripe (behind a feature flag) | USD plan payments | Payer details, card data (directly), amount | `STRIPE_*`, `backend/routes/subscriptions.ts` | US/EU |
| Google Gmail (API or SMTP), or Resend | Sign-in codes, receipts, order emails | Email address, message | `GMAIL_*`, `RESEND_API_KEY` or `SMTP_*`, `backend/utils/mailer.ts` | US — owner to confirm which is live |
| Google Sign-In | "Sign in with Google" | Google account ID, email, name | `GOOGLE_CLIENT_ID` | Global |
| OpenAI, Google Gemini or Anthropic (one at a time) | AI assistant, AI-written descriptions | What the person types | `AI_PROVIDER` (code default `openai`), `backend/lib/ai.ts` | US — owner to confirm the live provider |
| Browser push services (Google, Apple, Mozilla) | Push notifications | Encrypted notification payload, push endpoint | `backend/lib/webPush.ts` | Global |
| Telegram | Notifications, if the person connects it | Chat ID, notification text | `TELEGRAM_BOT_TOKEN`, `backend/routes/telegram.ts` | Global |
| Telegram (phone sign-in, off by default) | Confirms the person's phone number | That the person signs in to Nodbusiness; it gives us the number, user ID and name | `TELEGRAM_LOGIN_*`, `backend/lib/telegramLogin.ts` | Global |
| Meta (WhatsApp, off by default) | Confirms the person's phone number | Phone number and the sign-in messages | `WHATSAPP_*`, `backend/lib/whatsappLogin.ts` | Global |
| Sentry | Error monitoring (server and browser) | Error details, user ID; IP and cookies off (`sendDefaultPii: false`) | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | Owner to confirm |
| OpenStreetMap tile servers | Map images | IP, map area viewed | `frontend-next` map components | EU |
| YouTube (youtube-nocookie.com) | Videos businesses embed, and YouTube videos in the feed banner (added 2026-12-27; since 2026-12-30 they play muted by themselves while their slide is shown, except with reduced motion or data saving) | IP and browser details when a video is played or a YouTube banner slide is shown | `frontend-next/components/showroom/SectionRenderer.tsx`, `frontend-next/components/feed/BannerSlider.tsx` | Global |
| Open Food Facts | Barcode lookup | The barcode only | `backend/lib/productLookup.ts` | EU |

There is **no Cloudflare proxy or CDN in front of the API** (`docs/architecture/C4.md`).

## 5. Automated checks

Post and message text is classified automatically (Cloudflare Workers AI). Clear
spam or policy hits can be blocked when sent; doubtful content is queued for a person.
Feeds are ranked automatically. Warnings and suspensions are always decided by a
person (`backend/lib/moderation.ts`), so no decision with legal or similarly
significant effect is fully automated.

## 6. International transfers

The providers above store or process data in the European Union and the United
States, so data of people in Ethiopia leaves Ethiopia. Proclamation No. 1321/2024
restricts cross-border transfers; the legal basis for these transfers has **not** been
assessed by counsel (see [../compliance/ETHIOPIA_DATA_PROTECTION.md](../compliance/ETHIOPIA_DATA_PROTECTION.md) §6).
The in-app notice states the transfer plainly and does not claim a mechanism.

## 7. Your rights

Access, correction, export (Privacy & Security → Export, `GET /api/auth/me/export`),
deletion (Privacy & Security → Delete account, `DELETE /api/auth/me`), restriction,
objection and withdrawal of consent, by email for anything the app does not do.
Reply within 30 days. Complaints: the Ethiopian Communications Authority, which
supervises personal data protection under Proclamation No. 1321/2024, or the
authority where the person lives.

## 8. Security

bcrypt password hashes; HTTPS; provider encryption at rest; AES-256-GCM for stored
API credentials and two-step secrets; private buckets with short-lived signed links
for ID documents and receipts; two-step sign-in, required for admins in production
(`backend/lib/adminMfa.ts`); audit log of admin actions; daily backups kept 14 days.
No security certification is held.

## 9. Retention schedule (the one schedule)

The in-app notice shows the same periods. "Gap" means the code keeps the data longer
than the schedule because no deletion job exists yet; these are listed in the
decision entry and must be built before launch.

| Data | Period | What the code does | Gap |
|---|---|---|---|
| Account and profile | Until the account is deleted; then deleted or anonymised at once | `anonymizeAccount` in `backend/lib/accountData.ts` runs immediately on `DELETE /api/auth/me`. The business page is hidden, and bank details, keys, connections and newsletter sign-ups are deleted | The website, products and uploaded photos are erased; what a past order or an open case needs stays, emptied or hidden (`backend/lib/shopErasure.ts`). Accounts deleted before this: **Gap**, a separate clean-up |
| Sign-in phone number | Until the account is deleted. WhatsApp sign-ins in progress: about an hour after they end | `user_phones` in `DELETE_TABLES`; `phone_auth_attempts` cleaned by `auth-state-cleanup` | — |
| Posts, comments, stories, reactions, follows, saves, notifications, push subscriptions | Until deleted by the person or the account is deleted. Stories shown 24 h. Moderator-removed content hidden at once and kept 180 days after the decision or a closed appeal (1 year for child safety), also after account deletion; reported content until its case ends (corrected 2026-12-24: the text said until account deletion) | Deleted in `DELETE_TABLES`; files removed after commit | Expired stories stay in the database until account deletion (described, not a gap) |
| Follow requests | Waiting ones until the person answers or you cancel; declined or cancelled ones 30 days, so asking again soon sends no second notice. Deleted with either account | `follow_requests`; daily job `waiting-list-cleanup` (`backend/lib/follows.ts`); only the person asked sees who asked | — |
| Messages | Until deleted or the account is deleted; others' messages stay in their account | `messages` by `sender_id` deleted on account deletion | — |
| ID document and selfie | Until the account is deleted (owner decision 2026-11-06) | `verification_requests` and files deleted on account deletion | — (recommendation: delete files after the review decision) |
| Business page, website, products and uploaded photos | Until deleted by the person or the account is deleted; then erased at once. Items in past orders and reviewed products are emptied and hidden. Files that fail are tried again | `backend/lib/shopErasure.ts`, `backend/lib/accountErasure.ts` | Accounts deleted before 2026-12-24: **Gap**, a separate clean-up |
| Bank details for getting paid, connections, newsletter sign-ups on the person's website | Until removed or the account is deleted | `BUSINESS_CONNECTIONS` in `backend/lib/accountData.ts` | — |
| Gift cards and packages sold | With their orders, also after account deletion, as proof for the customer | `gift_codes` kept | **Gap:** no 10-year purge |
| Orders and payment receipts | 10 years; the buyer and the team still see the seller's business name; buyer contact details removed at once on account deletion | Contact fields nulled on deletion; orders and receipt files kept with no end date | **Gap:** no 10-year purge |
| Plan payment records | 10 years | `subscription_payments` kept with no end date | **Gap:** no 10-year purge |
| Earlier versions of a published website | The last 10 per website, until the owner deletes them; deleted with the website or the account | `showroom_versions`, trimmed on each update (`backend/lib/showroomHistory.ts`); only the owner can open them | — |
| Waiting lists on a business website (name, phone or email) | Until 30 days after the business tells the person, or 12 months after joining; sooner if they leave the list. Deleted with the website, or with the account of a person who joined signed in | `waiting_list_entries`; daily job `waiting-list-cleanup` (`backend/lib/waitingList.ts`); only the website's owner can read it | — |
| Memberships at a business | Kept with the order until the customer deletes the account (a paid membership does not prevent that); also deleted with the business or the seller's account | `memberships` (`backend/lib/memberships.ts`); the business sees the name, the plan and the dates | — |
| Loyalty cards at a business | Until the customer gives the card back or deletes the account; also deleted with the business or the seller's account | `loyalty_cards`, `loyalty_rewards`, `loyalty_used_orders` (`backend/lib/loyalty.ts`); the business sees the name and the number of stamps | — |
| Location shared with friends | Latest position only (about 1 km); hidden after 24 hours without an update, then erased; erased at once when sharing is turned off; deleted with the account | `location_sharing`, `location_sharing_friends`; daily job `waiting-list-cleanup` (`backend/lib/locationSharing.ts`) | — |
| Live location | Latest position only; deleted with the account | One row per business, overwritten (`backend/routes/locations.ts`) | — |
| Reports and moderation decisions | 2 years after the decision | `reports` kept with no end date | **Gap:** no purge |
| Security and admin audit logs, internal events | 1 year | `audit_logs` (with IP, user agent and actor email) and `telemetry_events` kept with no end date, also after account deletion | **Gap:** no purge; actor email stays after account deletion |
| Server logs | Up to 30 days | Render log retention (shorter on the free tier) | — |
| Error reports | Up to 90 days | Sentry plan retention | — |
| Backups | 14 days | `BACKUP_RETENTION_DAYS` default 14, newest 3 always kept (`backend/scripts/backup-database.js`) | — |
| Sign-in cookie | 7 days | `refresh_token` | — |

Why these periods: see the decision entry 2026-12-09 in `project-brain/DECISIONS.md`
(tax records: Federal Tax Administration Proclamation No. 983/2016 requires records
for at least five years from the tax declaration, or longer if the Commercial Code
requires; 10 years covers both until counsel confirms).

## 10. Cookies

Only strictly necessary cookies; see [COOKIE_POLICY.md](COOKIE_POLICY.md).

## 11. Children

18 and over only. Signup asks for a date of birth to check this. We keep only the year
of birth, when the age was confirmed and the Terms version accepted, never the full date.
Under 18, no account is created; an existing account whose date shows under 18 is
restricted to downloading or deleting its data. Accounts found to belong to a child are
deleted.

## 12. Changes

Important changes are announced in the app before they take effect. Earlier drafts
of this file (with consent banners, analytics cookies, 30-day backups and a Cloudflare
proxy) described things the product never did and were replaced on 2026-12-09. The
earlier wording is in git: `git show 0a49d138:docs/legal/PRIVACY_POLICY.md`.

Factual corrections on this page (processors, categories, cookies) follow the code.
The retention periods in §9 and the law citation in §1 are **Proposed (owner to
confirm)**; see the decision entry.
