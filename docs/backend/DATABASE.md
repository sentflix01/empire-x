# Nodbusiness — Database Reference

> Full ERD: `docs/architecture/ERD.md`
> Migration files: `backend/db/migrate*.js`
> Current migrations: **96** numbered files (`migrate.js`, then `migrate2.js` to `migrate97.js`; there is no `migrate52.js`). `migrate-all.js` runs them in numeric order; `migrate-demo.js` prepares the demo database
> Last updated: 2027-01-02

---

## Running Migrations

```bash
# Run all migrations in order (fresh database)
cd backend && npm run migrate

# Run a specific migration
node db/migrate7.js

# Check migration status (no built-in tracker — each migration uses IF NOT EXISTS)
psql $DATABASE_URL -c "\dt"  # list all tables
```

---

## Migration Files

| File | Contents |
|---|---|
| `migrate.js` | Core tables: users, user_profiles, posts, businesses, showrooms, products, orders, tasks, conversations, messages, notifications, follows, likes, comments |
| `migrate2.js` | Stories, reviews, saves, reports, blocks, wallets, events, jobs, courses, loyalty points, push subscriptions, referrals, FTS indexes |
| `migrate3.js` | Hashtags, polls, coupons, Telegram columns, location (lat/lng), commission table |
| `migrate4.js` | Cart items, wishlists |
| `migrate5.js` | Product variants, return requests, delivery updates, price alerts, cart variant support |
| `migrate6.js` | Adds `poll` to posts post_type constraint |
| `migrate7.js` | Adds `ticker_type` column, sets default to `none`, backfills existing profiles |
| `migrate8.js` | 30+ performance indexes for queries, geo, FTS, notifications |
| `migrate9.js` | Chapa `tx_ref` column on orders |
| `migrate10.js` | External API integration tables: `external_data_sources`, `field_mappings`, `external_health_records` |
| `migrate11.js` | Composite indexes for performance |
| `migrate12.js` | `is_seed` column backfill, `dismissed_suggestions` table |
| `migrate13.js` | `verification_requests` table |
| `migrate14.js` | `edited` and `reply_to_id` columns on messages |
| `migrate15.js` | `last_seen` column on users |
| `migrate16.js` | Additional performance indexes |
| `migrate17.js` | Missing profile columns added |
| `migrate18.js` | Verification columns on user_profiles |
| `migrate19.js` | Cover position columns on user_profiles |
| `migrate20.js` | Stripe payments schema: orders/wallet_transactions CHECK extensions, Stripe columns, webhook_events table |
| `migrate21.js` | `devops_items` table + indexes |
| `migrate22.js` | Idempotent CHECK constraint repair for orders.status and wallet_transactions.type |
| `migrate23.js` | Friends / suggestions support |
| `migrate24.js` | `comment_count` recomputed on posts |
| `migrate25.js` | `full_name` backfilled for existing users |
| `migrate26.js` | **Mewacho tables (legacy — feature removed; tables kept)**: `mewacho_groups`, `mewacho_members`, `mewacho_contributions`, `mewacho_withdrawals`, `mewacho_activity` |
| `migrate27.js` | Add parent_id to comments table for threaded replies. |
| `migrate28.js` | Add is_banned + ban_reason to users table. |
| `migrate29.js` | app_settings table General-purpose key-value store for platform-wide settings. |
| `migrate30.js` | Error Events table for DevOps live error feed |
| `migrate31.js` | conversation_participants junction table |
| `migrate32.js` | Full-text search vectors + performance indexes |
| `migrate33.js` | Scalability indexes: FK columns + high-traffic query paths |
| `migrate34.js` | Telemetry events table (DevOps observability upgrade) |
| `migrate35.js` | Fix verification_requests schema drift (BUG: runtime 500s) |
| `migrate36.js` | `audit_logs` table (BIGSERIAL id; append-only audit trail) |
| `migrate37.js` | Business Subscription Tiers |
| `migrate38.js` | story_reactions and story_comments tables |
| `migrate39.js` | mark built-in demo accounts independently from generated seed content. |
| `migrate40.js` | `users.onboarding_mode` (demo/real) and the `demo_sessions` table |
| `migrate41.js` | allow the order states already used by order and return routes. |
| `migrate42.js` | durable product inventory reservations for open orders. |
| `migrate43.js` | columns used by the product inventory and bulk import routes. |
| `migrate44.js` | Demo showroom expiry timestamp and index |
| `migrate45.js` | Profile-owner partnerships, eligible product snapshots, commission ledger, and partnership attribution columns on orders |
| `migrate46.js` | Canonical account ownership link for isolated Demo workspace identities |
| `migrate47.js` | Explicit eligible subtotal on orders, profile commission adjustment ledger, and manual payout history/items |
| `migrate48.js` | Mark short-lived visitor-created Demo sessions for account cleanup. |
| `migrate49.js` | Business subscription lifecycle, showroom ownership, and expiry notices. |
| `migrate50.js` | Idempotent email ledger for the three-day unpaid website-draft lifecycle. |
| `migrate51.js` | Persist the billing currency for each business subscription. |
| `migrate53.js` | Restore the real platform admin account. |
| `migrate54.js` | Mark accounts deleted through "Delete my account". |
| `migrate55.js` | `posts.link_url` and `posts.showroom_id` (one announcement post per published showroom) |
| `migrate56.js` | `business_payment_accounts`; `public_contact_fields` on businesses and profiles; `businesses.pickup_address` |
| `migrate57.js` | Direct-payment orders: nullable `buyer_id` for guests, private-link token hash, payment report/confirm/expiry columns, receipt key, and the `awaiting_payment`, `payment_reported` and `expired` statuses |
| `migrate58.js` | `businesses.visibility` (`public` default, `private` = signed-in users only) |
| `migrate59.js` | Legacy published sites without a Business profile: one profile per real owner, sites linked, a six months (30 days before migrate62) free period at the tier their sections need, an in-app notice (`businesses.legacy_migrated_at`); the lifecycle job emails each owner once |
| `migrate60.js` | `auth_security_state`: OTP attempt counters, login lockout and refresh-token revocations with expiry, so sign-in security works without Redis |
| `migrate61.js` | `posts.edited_at`: set when the author or an admin edits a post's text or photo; drives the feed's "Edited" label |
| `migrate62.js` | Extends the legacy websites' free (`trialing`) period from 30 days to six months after their Business profile was created (owner decision 2026-10-17); end dates only move later; one in-app notice per owner |
| `migrate63.js` | `subscription_payments` (provider-neutral prepaid ETB payments: provider_ref unique, kind new/renewal/upgrade, months, amount, status pending/paid/failed/expired, period, receipt_number from `subscription_receipt_seq`, optional draft_id) and `business_subscriptions.billing_provider` |
| `migrate64.js` | Request to order: `orders.listed_price_text` and the `requested` status (a website item without a catalogue product; the seller sets the price, then it continues as a direct order) |
| `migrate65.js` | Keep the provider's checkout page for an unfinished payment. |
| `migrate66.js` | Email sign-ups from a website's Newsletter section. |
| `migrate67.js` | People-first interactions on posts and comments. |
| `migrate68.js` | Scan to add products. - barcode_lookups: 30-day cache of open product database answers (Open Food |
| `migrate69.js` | Messages: read state, requests, mute, archive, delete for me. |
| `migrate70.js` | Message Reactions (1) Adds a denormalized `reactions` JSONB cache column to messages. |
| `migrate71.js` | Message Search (full-text + trigram) |
| `migrate72.js` | Server-side pin & save for messages. |
| `migrate73.js` | `messages.metadata` JSONB (product and order-update message cards) |
| `migrate74.js` | Feed Spotlight columns for showrooms. |
| `migrate75.js` | Rebuilds the `showrooms.spotlight_mode` CHECK constraint (`single`, `carousel`, `off`) |
| `migrate76.js` | Patch spotlight_mode on existing seed showrooms |
| `migrate77.js` | Attach unlinked products to their seller's business. |
| `migrate78.js` | Repair Feed Spotlight section lists that aren't JSON arrays. |
| `migrate79.js` | Take automated-test listings off the marketplace (audit DATA-03). |
| `migrate80.js` | Fill in the author's name and picture on posts that have none. |
| `migrate81.js` | Messages: the business inbox. |
| `migrate82.js` | Reactions can be any single emoji (messaging M4). |
| `migrate83.js` | Backfill feed_ticker sections from profile ticker_text/ticker_type |
| `migrate84.js` | Set spotlight carousel mode on demo/seed showrooms. |
| `migrate85.js` | Force-refresh spotlight tabs on ALL demo/seed showrooms. |
| `migrate86.js` | two-factor sign-in (audit F-017). |
| `migrate87.js` | coupons.updated_at (audit F-051). |
| `migrate88.js` | index saves by target. Business Analytics counts how many people saved each of a seller's products |
| `migrate89.js` | `business_reviews` (business, reviewer, order, rating 1–5, comment ≤ 1000, status visible/hidden, one per reviewer per business), `businesses.average_rating` and `review_count` (recalculated from visible reviews), and `business_review` as a report target |
| `migrate90.js` | Rooms: `room_types` (business, name, price per night, max guests, number of identical rooms, active), `room_blocks` (nights an owner closed), and the `orders` stay columns `room_type_id`, `check_in`, `check_out`, `nights`, `guests`, `rooms` with `orders_stay_check` and an index for availability |
| `migrate91.js` | Removes owner-written testimonials sections and rating claims ("4.8 Customer rating") from `showrooms.sections`, `businesses.business_sections` and `user_profiles.business_sections`; idempotent, invalid JSON left as is (decision "Reviews are platform-owned and mandatory on every website") |
| `migrate92.js` | Business type picker: main category, subcategory and type. |
| `migrate93.js` | Deletes the orders and listings the checkout E2E spec left on production (`E2E Test Product <timestamp>`, `Manual E2E Cod Product`, follow-up to audit DATA-03) and makes any `E2E Seller Shop` business private. Orders with partner-commission adjustments are kept. Idempotent; not reversible. |
| `migrate94.js` | `orders.business_id` becomes `ON DELETE SET NULL`, so a business with orders can be deleted and its orders stay in history. Idempotent. |
| `migrate95.js` | Billing receipts outlive their business: adds `subscription_payments.business_name` (the name the receipt was issued to, backfilled), makes `business_id` nullable and `ON DELETE SET NULL`. Idempotent. |
| `migrate96.js` | `business_deletion_requests`: an owner's request to delete an active business, with the reason, the customer announcement, the activity at request time, review status, `closes_at` of the 30-day closing period. One open (pending or approved) request per business. Idempotent. |
| `migrate97.js` | Moderation loop (audit NB-005/NB-008/NB-010): `reports.reporter_id` nullable for automated flags (`is_automated`, check `reports_reporter_check`, one open automated flag per target `uq_reports_open_automated`); `reports.resolution_note`, `resolution_action` (`none`/`remove_content`/`warn`/`ban`), `resolved_by`; `removed_at`, `removed_by`, `removal_reason` on `posts`, `products` and `comments` (soft removal by moderators, public reads filter `removed_at IS NULL`). Idempotent. |
| `migrate98.js` | `orders.idempotency_key` (8–128 chars) with a unique index on `(buyer_id, idempotency_key)` for the order `Idempotency-Key` header (NB-047), and `job_leases` (one lease row per scheduled job: `locked_until`, holder, last run outcome) replacing session advisory locks (NB-045). Idempotent. |
| `migrate99.js` | Minimum age 18 (decision 2026-12-09 "App batch", part 1; NB-011): `users.birth_year` (SMALLINT, 1900–2100), `age_confirmed_at`, `terms_version_accepted` (≤ 32 chars) and `terms_accepted_at`. Never a full date of birth. Demo and seed personas are marked confirmed; real accounts from before stay NULL and confirm through `POST /api/auth/confirm-age`. Idempotent. |
| `migrate100.js` | Child safety and evidence (DECISIONS 2026-12-09, decisions 2 and 8): `reports_reason_check` (NOT VALID: new rows only) with `child_safety`, `underage`, `self_harm` and the existing reasons, `reports.alerted_at`; `removed_at`/`removed_by`/`removal_reason` on `messages` (hidden chat messages; `removal_reason = 'pending_child_safety_review'` with `removed_by` NULL while a child-safety report waits); `products.purged_at`; `evidence_holds` (one active hold per target, `hold_until`, snapshot, file refs); `moderation_decisions` (one row per moderator action: `purge_after`, `appeal_pending`, `appeal_closed_at`, `purged_at`). Idempotent. |
| `migrate101.js` | Appeals (DECISIONS 2026-12-09 App batch, part 3; NB-012): `moderation_decisions` (created if missing, same columns as `migrate100.js`), `appeals` (one per decision; `pending`/`upheld`/`reversed`; `same_reviewer`), `appeal_codes` (salted hashes of emailed sign-in-free appeal codes). Idempotent. |
| `migrate103.js` | Guest `Idempotency-Key` on direct orders (DECISIONS 2026-12-09 App batch, decision 9): unique index `uq_orders_guest_idempotency_key` on `orders(idempotency_key) WHERE buyer_id IS NULL`, and check `orders_guest_idempotency_key_length` (a guest key is at least 32 characters). The 24-hour window is enforced in code from `created_at`. Idempotent. |
| `migrate116.js` | Website reports and takedown (DECISIONS 2026-12-18): `removed_at`/`removed_by`/`removal_reason`/`status_before_removal` on `showrooms`; `showrooms_removed_not_published` (a taken-down site cannot be published); `'showroom'` added to the `target_type` checks of `reports`, `evidence_holds` and `moderation_decisions`. Idempotent; rollback in the file header. |
| `migrate119.js` | Push subscriptions (audit NB-528): `push_subscriptions.updated_at`, one row per browser address (older duplicates removed) and `UNIQUE (endpoint)`. Without it every subscribe failed. Added on 30 Dec 2026, after the later numbers; the ledger runs any file not yet recorded. Rollback in the file header. |
| `migrate120.js` | Upload ledger (audit NB-576): `uploaded_files` (URL, uploader, type, size), filled for earlier files that exactly one account uses in its profile, posts, stories, chat files or verification documents. The same file is on the open readiness branch |
| `migrate129.js` | Website history (DECISIONS 2026-12-22): `showroom_versions`, the content a published website had before an update replaced it, last 10 per site (`lib/showroomHistory.ts`). Removed with the website, and with the owner's account. Indexed by site and date, and by owner. Numbers 117 to 128 are taken on an open branch |
| `migrate130.js` | `orders.payment_reminder_sent_at`: the seller was told the closing time of an order with a reported payment (DECISIONS 2026-12-22, `lib/paymentReportAlerts.ts`). Nullable, no table rewrite |
| `migrate131.js` | Upload ledger, shop photos (DECISIONS 2026-12-23): also looks at websites, businesses, products, rooms, tours, events and courses. Attributes files one account uses, and withdraws a `migrate120` attribution when another account uses the file. Never changes a record made at upload |
| `migrate132.js` | Free level (DECISIONS 2026-12-22): `free_site_since` on `business_subscriptions`, set when a business is live on Free with one small website, and `paid_tier_before_free`, so a late card payment gives the plan back. Idempotent; rollback in the file header. Also marks USD card plans wrongly stored as `chapa` as `stripe`. |
| `migrate133.js` | Levels by section type (DECISIONS 2026-12-23): `showrooms.kept_sections` (section types a website from before keeps at their earlier level), `businesses.earlier_features_until` (notice period for tools that now need a plan) and `business_subscriptions.enterprise_until` (last day of an Enterprise agreement). The first two are filled only when first added. Idempotent; rollback in the file header. |
| `migrate134.js` | Account deletion, part 3 (DECISIONS 2026-12-23): `account_erasures` (one row per account deleted since, `shop_state` kept/pending/done) and `account_erasure_files` (files still to delete from storage, with attempts and next try; written in the deletion's transaction). New tables only |
| `migrate135.js` | Waiting list section (DECISIONS 2026-12-24): `waiting_list_entries`, one open wait per person and item. Goes with the website and with the visitor's account; `lib/waitingList.ts` deletes entries 30 days after the person was told, or after 12 months. New table only; rollback in the file header. |
| `migrate136.js` | Loyalty card section (DECISIONS 2026-12-24): `loyalty_cards` (one per customer and business, with the rule the customer saw), `loyalty_rewards` (rewards given) and `loyalty_used_orders` (orders a reward used). Stamps are counted from `orders`, not stored. New tables only; rollback in the file header. |
| `migrate137.js` | Memberships section (DECISIONS 2026-12-24): `memberships`, one row per paid period, made with its order and dated when the seller confirms the payment. New table only; rollback in the file header. |
| `migrate138.js` | Limits on free holds by guests (DECISIONS 2026-12-25): `orders.unconfirmed_until` (a guest's booking holds its place only until then, unless confirmed from the email) and `orders.contact_code_hash` (SHA-256 of the emailed code), plus an index on `(business_id, lower(buyer_email))` for open orders. Additive; rollback in the file header. |
| `migrate139.js` | Gift terms are saved on the order (DECISIONS 2026-12-25): `orders.gift_kind`, `gift_value`, `gift_visits` and `gift_valid_days`, written when a gift order is placed and used to issue its code, so an offer edited later does not change what the buyer paid for. Backfills open gift orders without a code from their offer. Additive; rollback in the file header. |
| `migrate140.js` | Appeal reversals undo only their own decision (DECISIONS 2026-12-25): `users.ban_decision_id`, the moderation decision that suspended the account (NULL for an admin's direct ban, the under-age restriction or a deleted account, which a reversed appeal never lifts). Backfills current bans from the newest standing ban decision made within 5 minutes of `banned_at`. Additive; rollback in the file header. |
| `migrate141.js` | QA pass 2 smaller fixes (DECISIONS 2026-12-25, D-6): `gift_redemptions.idempotency_key` with a unique index per code, so a retried redemption is taken once; `webhook_events.endpoint` (`orders`, `subscriptions`; old rows `legacy`) with the primary key `(id, endpoint)`, so the two Stripe webhooks keep separate records. Rollback in the file header. |
| `migrate142.js` | Business stories (DECISIONS 2026-12-25, "Stories on profile pictures"): `stories.business_id` (NULL is a personal story; set, the story belongs to that business and only its owner may post it; deleted with the business) and the partial index `idx_stories_business_live` on `(business_id, expires_at)`. Additive; rollback in the file header. |
| `migrate143.js` | Feed banner slides (DECISIONS 2026-12-27, "The feed banner becomes a video slider the admin manages"): `banner_slides` (`kind` file or youtube, English and Amharic titles, thumbnail, clip, video or YouTube link, `position`, `active`, `created_by`; `builtin_key` and captions for built-in slides), the partial index on `position` WHERE active, and the nine built-in rows (fixed ids, `ON CONFLICT DO NOTHING`, so an admin's order and choices are kept). New table; rollback in the file header. |
| `migrate144.js` | The first built-in banner slide gets a clip with the phone on the right (DECISIONS 2026-12-27, update): sets `clip_url` and `thumbnail_url` of the `website` row to `banner-website-960x360-v1`, only while it still has the old clip. Data only; rollback in the file header. |
| `migrate145.js` | Follow requests (DECISIONS 2026-12-28, "Follow requests"): `follow_requests` (`requester_id`, `owner_id`, `created_at`, `notified_at`, `closed_at`; one row per pair of people, deleted with either account). Waiting while `closed_at` is NULL; closed rows go after 30 days. Partial indexes for the owner's waiting list and the clean-up. New table; rollback in the file header. |
| `migrate146.js` | Personal location sharing (DECISIONS 2026-12-31, "Personal location"): `location_sharing` (one row per person: `audience` private, friends or selected; the latest place, already rounded to about 1 km, and `located_at`; a CHECK keeps a private row empty) and `location_sharing_friends` (the picked friends). Both deleted with the account. The old `user_profiles.latitude/longitude` stay but nothing reads or writes them. New tables; rollback in the file header. |
| `migrate147.js` | Business details (DECISIONS 2026-12-31): `business_details`, one optional row per business with contact links, legal details, TIN (owner and admins only) and return policy; deleted with the business. Read only through `lib/businessDetails.ts`. New table; rollback in the file header. |
| `migrate148.js` | Order emails in the buyer's language (DECISIONS 2027-01-01): `orders.buyer_language` (`en` or `am`; NULL means English), set when an order, booking or request is placed and cleared with the buyer's account. Additive; rollback in the file header. |
| `migrate149.js` | One-time messages to business owners (DECISIONS 2027-01-01): `business_notices`, one row per business and kind of message sent; the primary key keeps each message to one |
| `migrate150.js` | Phone sign-up (DECISIONS 2027-01-01): `users.email` may be NULL, only when `provider = 'phone'` (CHECK `users_email_or_phone`); `user_phones`, the private sign-in number, one per account (unique E.164 number, `verified_via` telegram or whatsapp, unique `telegram_sub`), deleted with the account; `phone_auth_attempts`, one WhatsApp sign-in in progress, deleted an hour after it ends by `auth-state-cleanup` |
| `migrate151.js` | Emails to sellers in their language (DECISIONS 2027-01-01): `users.language` (`en` or `am`; NULL means English), saved by the app and cleared when the account is deleted. Additive; rollback in the file header. |
| `migrate152.js` | Certificates and awards (DECISIONS 2027-01-01): `owner_credentials`, up to 30 rows per person, deleted with the account. Written only through `routes/credentials.ts`. The older `user_profiles.certifications` and `awards` are unchanged. New table; rollback in the file header. |
| `migrate153.js` | Notifications in two languages (DECISIONS 2027-01-01): `notifications.title_am`, `notifications.body_am`, next to the English `title` and `body`; NULL means there is only that one text. Additive; rollback in the file header. |
| `migrate154.js` | Rewards a business earns (DECISIONS 2027-01-02): `business_rewards` (daily counts and an admin's removals, for the owner and admins only), and on `businesses` what everybody sees: `reward_customers`, `reward_highly_rated`. Written only through `lib/businessRewards.ts`. Additive; rollback in the file header. |

Mewacho and the other deferred areas are not mounted in the launch app. Their historical schemas and records are retained; see `docs/product/POST_LAUNCH_FEATURES.md` before considering data cleanup or a future rebuild.

---

## Adding a New Migration

When you need to add a new column, table, or index:

1. Create `backend/db/migrateN.js` with the next free number (after `migrate142.js`; 117 to 128 are taken on an open branch; check `ls backend/db/migrate*.js`). Never reuse a number
2. Follow the existing pattern:
```js
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const pool = require('./pool');

const schema = `
  ALTER TABLE products ADD COLUMN IF NOT EXISTS sku TEXT;
`;

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('Running migration 9...');
    await client.query(schema);
    console.log('✅ Migration N complete.');
  } catch (err) {
    console.error('❌ Migration N failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}
migrate();
```
3. Nothing to register: `migrate-all.js` finds `migrate<N>.js` by number, runs it once and records it in `migration_ledger` (`npm run migrate:status` shows what is pending)
4. Always use `IF NOT EXISTS` for idempotency (safe to run twice; `--rerun` and `--all` run migrations again)
5. Write a backwards-compatible migration (don't drop columns — mark as deprecated)

---

## Database Standards

| Rule | Why |
|---|---|
| UUID primary keys (default) | Unguessable, globally unique, no sequence contention. Exceptions: append-only log tables use `BIGSERIAL` (`audit_logs` in `migrate36.js`, and tables in `migrate70.js`, `migrate72.js`) |
| `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` | All tables — audit trail |
| `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` | Mutable tables — change tracking |
| `ON DELETE CASCADE` | Child records follow parent deletion |
| `ON DELETE SET NULL` | Optional FK references become null |
| `IF NOT EXISTS` on all migrations | Idempotent — safe to re-run |
| Deletes | Hard delete by default. Users are the exception: account deletion anonymises the row and sets `users.deleted_at` (`migrate54.js`, `backend/lib/accountData.ts`); queries exclude `deleted_at IS NOT NULL` |
| Parameterized queries only | SQL injection prevention |
| ALLOWED_TABLES allowlist | `backend/utils/crud.ts` validates table names |

---

## Useful Queries

```sql
-- Check all table sizes
SELECT relname, pg_size_pretty(pg_total_relation_size(relid))
FROM pg_stat_user_tables
ORDER BY pg_total_relation_size(relid) DESC;

-- Count rows in key tables
SELECT 'users' AS t, COUNT(*) FROM users
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'posts', COUNT(*) FROM posts;

-- Find slow queries (requires pg_stat_statements extension)
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 20;

-- Check indexes on a table
SELECT indexname, indexdef FROM pg_indexes
WHERE tablename = 'products';

-- Check active connections
SELECT count(*) FROM pg_stat_activity
WHERE state = 'active';
```

---

## Connection Pooling

Supabase uses Supavisor for connection pooling. Two connection strings are available:

```bash
# Pooler URL — for the live application (Render env var DATABASE_URL)
# Transaction mode, port 6543 — efficient connection reuse
postgresql://postgres.REF:[PASS]@aws-0-REGION.pooler.supabase.com:6543/postgres?sslmode=require

# Direct URL — for migrations, pg_dump, admin queries
# Port 5432 — required for DDL (ALTER TABLE, CREATE INDEX CONCURRENTLY)
postgresql://postgres.REF:[PASS]@db.REF.supabase.co:5432/postgres?sslmode=require&channel_binding=require
```

Both are available at: **Supabase → Project Settings → Database → Connection string**

**Rule:** Use the pooler URL (port 6543) for the backend application. Use the direct URL (port 5432) for all migration scripts and `pg_dump` backups — DDL statements do not work through the pooler.

Set `DB_POOL_MAX=5` in Render environment variables (Supabase free tier connection limit is ~20 direct connections; the Supavisor pooler handles multiplexing transparently).
