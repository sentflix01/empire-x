# Nodbusiness — Privacy Policy

> **Published in the app:** Service Agreement → Privacy Policy
> (`frontend-next/views/ServiceAgreement.tsx`). That text is what users see; this
> page carries the same facts with the detail the team and counsel need. Change
> both together.
> **Last updated:** 2026-12-23 (§9 what account deletion hides and deletes); 2026-12-22 (§4 what the AI provider receives, NB-585; when admins can open a chat, NB-314); 2026-12-22 (§4 business webhooks do not exist, §5 photos are not sent to the classifier; audit batch 32). 2026-12-21 (§9: a reported story is kept longer than 24 h, audit batch 29; §2, §9, §11: trip and job details, other people and children named in
> orders, newsletter sign-ups; audit batch 28). 2026-12-18 (§9 identity documents: deleted 30 days after the review
> decision, audit NB-472, decision 2026-12-18). Rebuilt from the code on 2026-12-09
> (audit NB-024, NB-025, NB-030, NB-031; decision 2026-12-09 "Legal texts and community
> guidelines aligned with the code"). A lawyer should review it before the production
> clone launches.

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
| Account | Email, name, password hash (bcrypt), Google account ID if "Sign in with Google", two-step sign-in settings | `backend/routes/auth.ts`, `backend/routes/mfa.ts` |
| Profile and business | Photo, cover, bio, city or address you add, business name, contact phone and email, the bank or mobile-money accounts a seller chooses to show buyers | `user_profiles`, `businesses`, payment accounts |
| Content | Posts, comments, stories, reviews, listings, photos, polls, messages. Messages are stored in the database as plain text (provider disk encryption only), not end-to-end encrypted | `posts`, `comments`, `stories`, `messages` … |
| Orders | Buyer name, phone, email, delivery address, notes; payment reference; receipt photo (private bucket, signed links to buyer and seller only) | `backend/routes/directOrders.ts`, `backend/lib/privateReceipts.ts` |
| Trip and job details in orders | What the form of that kind of business asks: pick-up and drop-off places, flight, passengers; area, landmark, kind of work | `orders.transport_details`, `orders.job_details` |
| Other people named in an order | Gift recipient's name; learner's name. For a child: first name and age or date of birth, given by a parent or guardian who confirms they may share it (`guardian_consent_at`). No medical notes are asked | `backend/routes/directOrders.ts` (classes, lessons, `/school-application`, gift cards) |
| Newsletter sign-ups | Email address left on a business's website; that business can read and export it | `backend/lib/newsletterSignups.ts` |
| Identity verification (optional) | Photo of an ID document and a selfie, reviewed by an admin by eye; no face recognition | `backend/routes/verification.ts` (private bucket, 5-minute signed links) |
| Location | Device position when the person allows it, sent with a nearby search and not saved to the account. Enterprise businesses can share a live position, which is public to viewers of that business | `backend/routes/maps.ts`, `backend/routes/locations.ts` |
| Plan payments | Plan, amount, currency, provider reference, status. Card data goes to Stripe or Chapa only | `backend/lib/subscriptionPayments.ts` |
| Telegram (optional) | Telegram chat ID, notification on/off | `users.telegram_chat_id`, `backend/routes/telegram.ts` |
| Technical and safety | IP address, browser, pages requested (server logs); error reports; sign-in and admin events with IP and user agent (`audit_logs`); internal events (`telemetry_events`); reports sent and received | `backend/lib/auditLogger.ts`, `backend/lib/moderation.ts` |
| On the device | Language, theme, guides seen, AI-assistant chat history, drafts, offline message queue (see the Cookie Policy) | browser storage only |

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
- **Sellers a buyer orders from:** name, phone, email, delivery address. Order
  details are not sent to a seller's own systems: outgoing business webhooks are not built
  (`business_integrations` is off, NB-003). ~~Earlier text said they were.~~ Change this
  line and the published policy before that is switched on.
- **Our team (admins):** support, reports, verification requests, abuse investigations.
  Admins read a message only when it is reported or must be investigated. The server enforces it: an admin can open a
  chat only while a message in it is reported, held, removed or under appeal, only to read it, and each time is logged (NB-314).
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
| Cloudflare Workers AI | Spam and abuse classifier for post and message text | The text only. Photos are **not** sent: the optional photo check (`IMAGE_CHECK`, `backend/lib/imageCheck.ts`) is off, and this policy must name it before it is switched on (NB-093) | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_TOKEN`, `backend/lib/clef.ts` | Global |
| Chapa | ETB plan payments | Payer name, phone or email, amount | `CHAPA_*`, `backend/routes/subscriptionsEtb.ts` | Ethiopia |
| Stripe (behind a feature flag) | USD plan payments | Payer details, card data (directly), amount | `STRIPE_*`, `backend/routes/subscriptions.ts` | US/EU |
| Resend, or Google Gmail SMTP | Sign-in codes, receipts, order emails | Email address, message | `RESEND_API_KEY` or `SMTP_*`, `backend/index.ts` | US — owner to confirm which is live |
| Google Sign-In | "Sign in with Google" | Google account ID, email, name | `GOOGLE_CLIENT_ID` | Global |
| OpenAI, Google Gemini or Anthropic (one at a time) | AI assistant, AI-written descriptions | What the person types. In the assistant also the product or business page they are on and matching public listings and, **only when they ask about their own shop, orders or sales and have not switched it off**, a short summary of that data: product names, prices, stock, amounts, statuses and dates. No buyer or seller names or contact details (NB-585) | `AI_PROVIDER` (code default `openai`), `backend/lib/ai.ts` | US — owner to confirm the live provider |
| Browser push services (Google, Apple, Mozilla) | Push notifications | Encrypted notification payload, push endpoint | `backend/lib/webPush.ts` | Global |
| Telegram | Notifications, if the person connects it | Chat ID, notification text | `TELEGRAM_BOT_TOKEN`, `backend/routes/telegram.ts` | Global |
| Sentry | Error monitoring (server and browser) | Error details, user ID; IP and cookies off (`sendDefaultPii: false`) | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | Owner to confirm |
| OpenStreetMap tile servers | Map images | IP, map area viewed | `frontend-next` map components | EU |
| YouTube (youtube-nocookie.com) | Videos businesses embed | IP when a video is played | `frontend-next/components/showroom/SectionRenderer.tsx` | Global |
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
Reply within 30 days; how we do it: [../operations/DATA_REQUESTS.md](../operations/DATA_REQUESTS.md). Complaints: the Ethiopian Communications Authority, which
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
| Account and profile | Until the account is deleted; then deleted or anonymised at once | `anonymizeAccount` in `backend/lib/accountData.ts` runs immediately on `DELETE /api/auth/me`. The business page is hidden, and bank details, keys, connections and newsletter sign-ups are deleted | **Gap:** the words and photos of the website, business and products stay (hidden) until part 3 of DECISIONS 2026-12-23 |
| Posts, comments, stories, reactions, follows, saves, notifications, push subscriptions | Until deleted by the person or the account is deleted. Stories: deleted, with their photo or video, about 24 h after posting. Content a moderator removes: see the next row | Deleted in `DELETE_TABLES`; files removed after commit. Expired stories are deleted within an hour of expiry, with their photo or video (`backend/db/cleanupStories.ts`, audit NB-305), unless the story has an open report or an open appeal, was removed, was the reason for a warning or suspension in the last 180 days, or is under an evidence hold (`storyKeptSql`, audit NB-116). A kept story is not shown to anyone but the reviewing admins | — |
| Content that is reported or that a moderator removes | Reported: kept at least until the decision. Removed: hidden at once; deleted 180 days after the decision (`REMOVED_CONTENT_RETENTION_DAYS`), or when an appeal closes if later. Kept for that time even after account deletion (audit NB-316) | Daily `moderation-purge` job (`backend/lib/moderationRetention.ts`); `anonymizeAccount` skips kept rows and clears the author's name copies | — |
| Evidence for a child-safety report or a legal request | 1 year (`EVIDENCE_HOLD_DAYS`), longer only while a hold is extended; kept after account deletion | `evidence_holds` with a snapshot and file references; purge and deletion skip held items until the hold ends | — |
| Messages | Until deleted or the account is deleted; others' messages stay in their account | `messages` by `sender_id` deleted on account deletion | — |
| ID document and selfie | Until the review decision, then 30 days (owner decision 2026-12-18, audit NB-472). Deleted at once when the person withdraws (Profile → Withdraw request / Delete my ID photos now). Uploads never submitted: 24 hours. Kept longer only while an evidence hold covers the account. A text record of the request (type, status, dates, reviewer) stays until the account is deleted | Daily `verification-cleanup` job (`backend/lib/verificationRetention.ts`; period `VERIFICATION_DOC_RETENTION_DAYS`). Account deletion removes the request row and every file in the person's verification folder after commit | — (backup copies hold only references, never the images) |
| Orders and payment receipts | 10 years; buyer contact details, trip and job details, and the names and ages of other people in the order removed at once on account deletion | Those fields nulled on deletion (learner and gift-recipient fields since 2026-12-21, audit batch 28); orders and receipt files kept with no end date | **Gap:** no 10-year purge |
| Plan payment records | 10 years | `subscription_payments` kept with no end date | **Gap:** no 10-year purge |
| Newsletter sign-ups | Until the website is deleted, or on request | `showroom_newsletter_signups`, deleted with the showroom; on request see [the data request procedure](../operations/DATA_REQUESTS.md) | No unsubscribe link: Nodbusiness sends no newsletters itself |
| Earlier versions of a published website | The last 10 per website, until the owner deletes them; deleted with the website or the account | `showroom_versions`, trimmed on each update (`backend/lib/showroomHistory.ts`); only the owner can open them | — |
| Live location | Latest position only; deleted with the account | One row per business, overwritten (`backend/routes/locations.ts`) | — |
| Reports and moderation decisions | 2 years after the decision | `reports` kept with no end date | **Gap:** no purge |
| Security and admin audit logs, internal events | 1 year | Daily `data-retention` job (`backend/lib/dataRetention.ts`, audit NB-089) deletes `audit_logs` (with IP and user agent) and `telemetry_events` older than 365 days, except rows about an account under an evidence hold. Account deletion removes the person's email from audit logs at once; the account id and network data stay until the row expires | — |
| Server logs | Up to 30 days | Render log retention (shorter on the free tier) | — |
| Error reports | Up to 90 days | Sentry plan retention; the app's own `error_events` are deleted 90 days after an error was last seen (`data-retention` job) | — |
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
restricted to downloading or deleting its data. A parent or guardian may give a child's
first name and age or date of birth when booking a class or applying for a school place (§2).
Accounts found to belong to a child are
deleted.

## 12. Changes

Important changes are announced in the app before they take effect. Earlier drafts
of this file (with consent banners, analytics cookies, 30-day backups and a Cloudflare
proxy) described things the product never did and were replaced on 2026-12-09. The
earlier wording is in git: `git show 0a49d138:docs/legal/PRIVACY_POLICY.md`.

Factual corrections on this page (processors, categories, cookies) follow the code.
The retention periods in §9 and the law citation in §1 are **Proposed (owner to
confirm)**; see the decision entry.
