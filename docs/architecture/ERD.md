# Nodbusiness — Entity Relationship Diagram (ERD)

> Last updated: 2027-01-02
> Database conventions and useful queries live in `docs/backend/DATABASE.md`.
> The diagram shows the main relationships; the **complete table inventory**
> below lists all 97 tables created by `backend/db/migrate*.js` (through
> `migrate92.js`). When a migration adds a table, add it to the inventory.

---

## Core Relationships

Text version: the diagram below is ASCII art. The same relationships are listed in plain text under [Key Cardinalities](#key-cardinalities), and every table under [Complete Table Inventory](#complete-table-inventory).

```text
users (1)
  │
  │ 1:1  user_profiles          display_name, bio, avatar, location
  │ 1:1  user_mfa               TOTP secret + recovery codes (when enabled)
  │
  │ 1:N  businesses             owner_id → businesses
  │        │ 1:N  business_payment_accounts   bank / mobile-money details shown to buyers
  │        │ 1:N  business_subscriptions      plan, status, expiry (Stripe or Chapa)
  │        │ 1:N  subscription_payments       Chapa ETB plan payments
  │        │ 1:N  showrooms                   business_id → showrooms
  │        │ 1:N  products                    business_id → products
  │        │ 1:N  room_types → room_blocks    bookable units and blocked dates
  │        │ 1:N  business_reviews            order-linked reviews
  │        │ 1:N  business_api_keys, business_webhooks, business_quick_replies
  │        │ 1:N  live_locations              (Pro plan)
  │
  │ 1:N  showrooms              owner_id → showrooms (expires_at, draft notices)
  │        │ 1:N  products      showroom_id → products
  │
  │ 1:N  products               seller_id → products
  │        │ 1:N  product_variants     size, colour, stock per variant
  │        │ 1:N  reviews              reviewer_id, rating, comment
  │        │ M:N  price_alerts         user_id, target_price
  │        │ M:N  cart_items           user_id, quantity
  │        │ M:N  wishlists            user_id
  │
  │ 1:N  orders                 buyer_id (nullable for guest orders) / seller_id
  │        │ 1:N  order_inventory_reservations  stock held while awaiting payment
  │        │ 1:N  delivery_updates     status, location, timestamp
  │        │ 1:N  return_requests      reason, agreed refund_amount (seller pays directly)
  │
  │ 1:N  profile_partnerships   business ↔ profile owner promotion deals
  │        │ 1:N  profile_partnership_products, profile_owner_commissions
  │        │      → profile_owner_payouts → profile_owner_payout_items
  │
  │ 1:N  posts                  author_id → posts
  │        │ 1:N  comments → comment_reactions
  │        │ M:N  likes                user_id, target_type
  │        │ M:N  hashtags             via post_hashtags
  │        │ 1:N  poll_votes           user_id, option_id
  │
  │ M:N  follows                follower_id ↔ followed_id (self-referential)
  │ M:N  follow_requests        requester_id → owner_id, waiting for an answer
  │ M:N  blocks, user_mutes, user_restricts
  │
  │ M:N  conversations          via conversation_participants (per-member
  │        │                    read / delivered / accepted state); the
  │        │                    participant_ids array on conversations is a
  │        │                    denormalised copy used for listing
  │        │ 1:N  messages → message_reactions, message_hidden,
  │        │                 pinned_messages, saved_messages
  │
  │ 1:N  notifications          type, title, body, link, is_read
  │ 1:N  saves                  target_id, target_type (bookmarks)
  │ 1:N  stories                media_url, expires_at (24 h)
  │        │ 1:N  story_views, story_reactions, story_comments
  │
  │ 1:N  push_subscriptions, point_transactions, reports, verification_requests
```

Not shown: legacy tables that the schema still creates but no current
feature uses (wallets and commissions from the retired platform-collection
model, and tasks, events, jobs, courses and Mewacho tables with no API
routes). See the inventory.

---

## Key Cardinalities

| Relationship | Type | Notes |
|---|---|---|
| user → user_profile | 1:1 | One profile per account |
| user → businesses | 1:N | One user can own multiple businesses |
| business → products | 1:N | A business can list many products |
| business → business_subscriptions | 1:N | Plan history; one active plan at a time |
| product → variants | 1:N | Size XL Red = one variant row |
| user → orders (as buyer) | 1:N | All purchases; guest orders have no buyer user |
| user → orders (as seller) | 1:N | All sales |
| user → follows (as follower) | 1:N | Users you follow |
| user → follows (as followed) | 1:N | Your followers |
| user → conversations | M:N | `conversation_participants` |
| conversation → messages | 1:N | Ordered by `created_at` |

---

## Polymorphic Tables

These tables store references to different entity types:

| Table | `target_type` values | Used for |
|---|---|---|
| `likes` | `post`, `product`, `showroom` | Unified like system |
| `saves` | `post`, `product`, `showroom` (`backend/routes/saves.ts`) | Bookmarks |
| `reports` | `user`, `post`, `product`, `comment`, `message` | Content moderation |

---

## Complete Table Inventory

Built from a `CREATE TABLE` scan of `backend/db/migrate*.js` on 2026-12-05.
"References" lists foreign keys declared in the creating migration or added
later with `ALTER TABLE … ADD COLUMN … REFERENCES`.

### Identity and accounts

| Table | Created in | References |
|---|---|---|
| `users` | `migrate.js` | — (and itself) |
| `user_profiles` | `migrate.js` | `users` |
| `owner_credentials` | `migrate152.js` | `users` |
| `user_phones` | `migrate150.js` | `users` |
| `phone_auth_attempts` | `migrate150.js` | — |
| `user_mfa` | `migrate86.js` | `users` |
| `auth_security_state` | `migrate60.js` | — |
| `verification_requests` | `migrate13.js` | `users` |
| `push_subscriptions` | `migrate2.js` | `users` |
| `dismissed_suggestions` | `migrate12.js` | `users` |
| `demo_sessions` | `migrate40.js` | — |
| `demo_session_ai_usage` | `migrate40.js` | — |

### Businesses, showrooms and billing

| Table | Created in | References |
|---|---|---|
| `businesses` | `migrate.js` | `users` |
| `business_payment_accounts` | `migrate56.js` | `businesses` |
| `business_details` | `migrate147.js` | `businesses` |
| `business_notices` | `migrate149.js` | `businesses` |
| `business_rewards` | `migrate154.js` | `businesses` |
| `business_subscriptions` | `migrate37.js` | `businesses` |
| `subscription_payments` | `migrate63.js` | `businesses`, `showrooms`, `users` |
| `business_subscription_notices` | `migrate49.js` | — |
| `business_creation_blocks` | `migrate49.js` | `users` |
| `business_api_keys` | `migrate37.js` | `businesses` |
| `business_webhooks` | `migrate37.js` | `businesses` |
| `business_quick_replies` | `migrate81.js` | `businesses` |
| `business_reviews` | `migrate89.js` | `businesses`, `orders`, `users` |
| `showrooms` | `migrate.js` | `businesses`, `users` |
| `showroom_draft_notices` | `migrate50.js` | `showrooms` |
| `showroom_newsletter_signups` | `migrate66.js` | `showrooms` |
| `live_locations` | `migrate37.js` | `businesses`, `users` |
| `external_data_sources` | `migrate10.js` | `showrooms` |
| `external_health_records` | `migrate10.js` | `external_data_sources`, `showrooms` |
| `field_mappings` | `migrate10.js` | `external_data_sources` |

### Catalogue and commerce

| Table | Created in | References |
|---|---|---|
| `products` | `migrate.js` | `businesses`, `showrooms`, `users` (and itself) |
| `product_variants` | `migrate5.js` | `products` |
| `reviews` | `migrate2.js` | `orders`, `products`, `users` |
| `price_alerts` | `migrate5.js` | `products`, `users` |
| `cart_items` | `migrate4.js` | `product_variants`, `products`, `users` |
| `wishlists` | `migrate4.js` | `products`, `users` |
| `coupons` | `migrate3.js` | `users` |
| `barcode_lookups` | `migrate68.js` | — |
| `orders` | `migrate.js` | `businesses`, `products`, `profile_partnerships`, `room_types`, `users` |
| `order_inventory_reservations` | `migrate42.js` | `orders`, `products` |
| `delivery_updates` | `migrate5.js` | `orders`, `users` |
| `return_requests` | `migrate5.js` | `orders`, `users` |
| `room_types` | `migrate90.js` | `businesses` |
| `room_blocks` | `migrate90.js` | `room_types` |

### Profile partnerships

| Table | Created in | References |
|---|---|---|
| `profile_partnerships` | `migrate45.js` | `businesses`, `users` |
| `profile_partnership_products` | `migrate45.js` | `products`, `profile_partnerships` |
| `profile_owner_commissions` | `migrate45.js` | `orders`, `profile_partnerships`, `users` |
| `profile_owner_commission_adjustments` | `migrate47.js` | `orders`, `profile_owner_commissions` |
| `profile_owner_payouts` | `migrate47.js` | `profile_partnerships`, `users` |
| `profile_owner_payout_items` | `migrate47.js` | `profile_owner_commissions`, `profile_owner_payouts` |

### Social

| Table | Created in | References |
|---|---|---|
| `posts` | `migrate.js` | `showrooms`, `users` |
| `comments` | `migrate.js` | `posts`, `users` (and itself) |
| `comment_reactions` | `migrate67.js` | `comments`, `users` |
| `likes` | `migrate.js` | `users` |
| `saves` | `migrate2.js` | `users` |
| `hashtags` | `migrate3.js` | — |
| `post_hashtags` | `migrate3.js` | `hashtags`, `posts` |
| `poll_votes` | `migrate3.js` | `posts`, `users` |
| `post_hidden` | `migrate67.js` | `posts`, `users` |
| `follows` | `migrate.js` | `users` |
| `blocks` | `migrate2.js` | `users` |
| `user_mutes` | `migrate67.js` | `users` |
| `user_restricts` | `migrate67.js` | `users` |
| `follow_requests` | `migrate145.js` | `users` |
| `stories` | `migrate2.js` | `users` |
| `story_views` | `migrate2.js` | `stories`, `users` |
| `story_reactions` | `migrate38.js` | `stories`, `users` |
| `story_comments` | `migrate38.js` | `stories`, `users` |
| `notifications` | `migrate.js` | `users` |
| `point_transactions` | `migrate2.js` | `users` |

### Messaging

| Table | Created in | References |
|---|---|---|
| `conversations` | `migrate.js` | `businesses`, `users` |
| `conversation_participants` | `migrate31.js` | `conversations`, `users` |
| `messages` | `migrate.js` | `conversations`, `users` (and itself) |
| `message_reactions` | `migrate70.js` | `messages`, `users` |
| `message_hidden` | `migrate69.js` | `messages`, `users` |
| `pinned_messages` | `migrate72.js` | `conversations`, `messages`, `users` |
| `saved_messages` | `migrate72.js` | `messages`, `users` |

### Moderation, audit and operations

| Table | Created in | References |
|---|---|---|
| `reports` | `migrate2.js` | `users` |
| `audit_logs` | `migrate36.js` | — |
| `webhook_events` | `migrate20.js` | — |
| `telemetry_events` | `migrate34.js` | — |
| `error_events` | `migrate30.js` | `devops_items` |
| `devops_items` | `migrate21.js` | `users` |
| `app_settings` | `migrate29.js` | — |
| `migration_ledger` | `migrate-all.js` | — |

### Legacy money tables (platform collection retired)

| Table | Created in | References |
|---|---|---|
| `wallets` | `migrate2.js` | `users` |
| `wallet_transactions` | `migrate2.js` | `wallets` |
| `commissions` | `migrate3.js` | `orders`, `users` |

### Legacy feature tables (schema only, no API routes)

| Table | Created in | References |
|---|---|---|
| `tasks` | `migrate.js` | `users` |
| `task_bids` | `migrate.js` | `tasks`, `users` |
| `events` | `migrate2.js` | `users` |
| `event_tickets` | `migrate2.js` | `events`, `orders`, `users` |
| `jobs` | `migrate2.js` | `businesses`, `users` |
| `job_applications` | `migrate2.js` | `jobs`, `users` |
| `courses` | `migrate2.js` | `businesses`, `users` |
| `course_lessons` | `migrate2.js` | `courses` |
| `course_enrollments` | `migrate2.js` | `courses`, `orders`, `users` |
| `mewacho_groups` | `migrate26.js` | `users` |
| `mewacho_members` | `migrate26.js` | `mewacho_groups`, `users` |
| `mewacho_contributions` | `migrate26.js` | `mewacho_groups`, `users` |
| `mewacho_withdrawals` | `migrate26.js` | `mewacho_groups`, `users` |
| `mewacho_activity` | `migrate26.js` | `mewacho_groups`, `users` |
| `uploaded_files` | `migrate120.js` | — |
| `account_erasures` | `migrate134.js` | `users` |
| `account_erasure_files` | `migrate134.js` | `users` |

---

## Database Conventions

| Convention | Rule |
|---|---|
| Primary key | UUID, `gen_random_uuid()` |
| Timestamps | `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` on all tables |
| Mutable tables | Also have `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` |
| Foreign keys | `ON DELETE CASCADE` for required child records |
| Optional FKs | `ON DELETE SET NULL` (e.g., `product_id` on orders) |
| Unique constraints | Enforce business rules (e.g., `UNIQUE(user_id, product_id)` on wishlists) |
| Denormalized counters | `like_count`, `follower_count`, `review_count` updated in-place for read performance |
| Geo columns | `latitude NUMERIC(10,7)`, `longitude NUMERIC(10,7)` — no PostGIS dependency yet |
| Deletes | Most records are hard-deleted. **Exception — users:** account deletion anonymises the row and sets `users.deleted_at` (`migrate54.js`, `backend/lib/accountData.ts`); queries filter `deleted_at IS NULL`. The `reports` table handles abuse tracking |
