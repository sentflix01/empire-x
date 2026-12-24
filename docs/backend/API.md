# Nodbusiness — API Documentation

Last updated: 2026-12-22 (live events; admin access to chats, product limits; sales summary; payment alerts); last reviewed: 2026-12-23

> **Scope:** this guide explains the main flows with examples. It does not
> list every endpoint. The complete, generated list is
> [API_REFERENCE.md](API_REFERENCE.md) (with `docs/backend/openapi.json`, regenerated
> with `cd backend && npm run docs:api`). When the two differ, the code and
> the generated reference are right.
>
> Base URL: `http://localhost:3001` (dev) · `https://nodbusiness-backend-9psf.onrender.com` (production, Render)
> Frontend: `https://nodbusiness.vercel.app` (production, Vercel). No custom domain is live yet.
> All endpoints return JSON. All protected endpoints require `Authorization: Bearer <token>`.
> Errors follow `{ "error": "message", "code": "CODE" }` (see [Error Responses](#error-responses)); `code` may be missing on older routes.
> An ID in the path that is not a UUID answers `404` (the route is skipped; see `backend/lib/uuidParams.ts`). A request body in a format the API does not read (for example `text/plain`) is treated as empty, so validation answers `400`/`422`, not `500`.
> **Text limits** (audit F-058, `backend/lib/textLimits.ts`): JSON bodies are at most 2 MB, and every text field has a maximum length — product `title` 200, `description` 5,000, post/comment `content` 5,000, `business_name` 100, website `sections` 200,000, any other text 10,000 characters. Longer text answers `422 { "code": "TEXT_TOO_LONG", "field", "max", "error" }` before the route runs; a larger body answers `413`.

---

## Authentication

### POST /api/auth/register
Register a new account. Sends OTP to email.

**Request:**
```json
{ "email": "user@example.com", "password": "violet-harbour-tram-91", "full_name": "Abebe Kebede",
  "date_of_birth": "1990-05-17", "accepted_terms_version": "2026-12-09" }
```
**Minimum age 18** (decision 2026-12-09 "App batch", part 1; NB-011): `date_of_birth` (ISO `YYYY-MM-DD`)
and `accepted_terms_version` (must equal `TERMS_VERSION` in `backend/lib/legalVersions.ts`) are required.
The age is counted on today's date in Ethiopia (UTC+3). Under 18 answers
`422 { "code": "AGE_REQUIREMENT", "error": "Sorry, you need to be 18 or older to use Nodbusiness." }` and
creates nothing. A retry with a corrected date works at once (owner, 9 Dec 2026). An optional
hold can be turned on with `AGE_REFUSAL_HOLD_SECONDS` (e.g. `86400`): the same answer is then given
for that email for that long (a hashed key in `auth_security_state`), so an instant retry with
another date does not work. A missing or impossible
date answers `422 VALIDATION_ERROR` with `fields: [{ field: "date_of_birth" }]`; a missing or old Terms
version answers `422 TERMS_NOT_ACCEPTED` / `TERMS_VERSION_OUTDATED` with `current_terms_version`. Only
`users.birth_year`, `age_confirmed_at`, `terms_version_accepted` and `terms_accepted_at` are stored; the
full date is never stored or logged.
**Password rules** (also for `reset-password` and `change-password`; `backend/lib/passwordPolicy.ts`, audit F-017): 8–128 characters, not one of 17,950 common passwords (`backend/data/common-passwords.txt`, case-insensitive), not the email address or its local part. A failing password answers `422 VALIDATION_ERROR` with a message to show.
**Response 201** (every valid request, whether or not the address has an account; audit NB-078):
```json
{ "message": "Check your email. If the address can be used, we sent a 6-digit verification code. If it already has an account, we sent a note on how to sign in." }
```
A new address gets a code. A never-verified one gets a new code, and its password and name are
replaced with the new request's, so only the person who can read the inbox ends up controlling the
account. A verified or suspended account is not changed; its owner is emailed a note (at most once an hour).

**Errors:** 422 (missing fields, password rules, date of birth, Terms, `AGE_REQUIREMENT`), 503 (`OTP_DELIVERY_FAILED`). Older servers answered 403 (suspended) and 409 (verified account exists); the app still handles a 409.

---

### POST /api/auth/verify-otp
Verify OTP and receive access token.

**Request:**
```json
{ "email": "user@example.com", "otpCode": "123456" }
```
**Response 200:**
```json
{ "access_token": "eyJhbG..." }
```
**Errors:** 400 (invalid/expired OTP), 404 (user not found)

---

### POST /api/auth/login
Login with email + password.

**Request:**
```json
{ "email": "user@example.com", "password": "secret123" }
```
**Response 200:**
```json
{ "access_token": "eyJhbG..." }
```
**Response 200 with two-factor sign-in on** (also from `/google` and `/verify-otp`): no session yet.
```json
{ "mfa_required": true, "mfa_token": "eyJhbG...", "methods": ["totp", "recovery_code"] }
```
**Errors:** 401 (wrong credentials), 403 (email not verified, code: `email_not_verified`)

---

### POST /api/auth/login-code · POST /api/auth/login-code/verify
Sign in without a password, with a 6-digit code sent by email (new-user audit NU-18, 2026-11-15).

- `POST /login-code` `{ "email" }` → always `200 { "sent": true }`, so the answer never says whether an account exists. Only verified, active Real accounts get a code. 422 for a malformed email.
- `POST /login-code/verify` `{ "email", "code" }` → the same answer as `/login`: `{ access_token }`, or `{ mfa_required, mfa_token }` when two-factor sign-in is on.
  - **401 `INVALID_LOGIN_CODE`:** the code is wrong or expired, the account is unknown or unverified.
  - **429:** the address is locked (answered the same whether or not it has an account).
  - **422:** the code is not 6 digits.
- **Code rules:** a code lasts 10 minutes and works once. 5 wrong tries cancel it. The account lockout still applies.
- **Across codes (audit NB-042):** wrong codes are also counted per address for an hour, whichever code they were for; asking for a new code does not reset that count. The 10th wrong code in an hour locks the address for 15 minutes (the same lockout as failed passwords, so password sign-in is locked too, and a lockout alert is emailed to the account), cancels the current code, and each further wrong code in that hour locks it again. A successful code sign-in clears the count. At most 5 codes are emailed per address per hour; further requests still answer `200 { "sent": true }` but send nothing.
- **Rate limit:** 10 requests per window per address (`rl:login-code:`).

---

### Two-factor sign-in (audit F-017)

Authenticator-app codes (TOTP, RFC 6238: 6 digits, 30 s) with 10 one-time recovery codes. Secrets are stored encrypted (AES-256-GCM, key from `MFA_ENCRYPTION_KEY` or `JWT_SECRET`); recovery codes as HMAC hashes.

| Endpoint | Auth | Body | Answer |
|---|---|---|---|
| `POST /api/auth/mfa/verify` | none (the challenge) | `{ mfa_token, code }` | Same as a successful login, plus `used_recovery_code`. The challenge lasts 5 minutes and works once; a code works once; 5 wrong codes lock the person for 15 minutes (429 `MFA_LOCKED`). 401 `MFA_CODE_INVALID` / `MFA_CHALLENGE_EXPIRED`. |
| `GET /api/auth/mfa/status` | yes | — | `{ enabled, pending, recovery_codes_left, setup_allowed, required, has_password }` |
| `POST /api/auth/mfa/setup` | yes | `{ password }` (when the account has one) | `{ secret, otpauth_url }`; not on until confirmed. 409 `MFA_ALREADY_ON`. |
| `POST /api/auth/mfa/enable` | yes | `{ code }` | `{ enabled: true, recovery_codes }` (shown once) |
| `POST /api/auth/mfa/disable` | yes | `{ code, password }` (code or recovery code) | `{ enabled: false }`; 403 `MFA_REQUIRED_FOR_ADMINS` while admins must use it |
| `POST /api/auth/mfa/recovery-codes` | yes | `{ code }` | `{ recovery_codes }` (old ones stop working) |

**Admins:** while `ADMIN_MFA_REQUIRED` is on (default in production), admin-only routes answer `403 { code: "MFA_SETUP_REQUIRED" }` until the admin turns it on in Settings. Not available in Demo.
The same rule applies where an admin acts on someone else's business (`PUT`/`DELETE /api/businesses/:id`, deletion requests, payment accounts): an admin without two-factor sign-in gets `403 Forbidden`, as any non-owner does (audit NB-574). Admin edits of a business are written to `audit_logs` (`business.admin_update`, the changed field names only).

---

### POST /api/auth/google
Login or register with Google ID token.

**Request:**
```json
{ "id_token": "google-id-token" }
```
**Response 200:**
```json
{ "access_token": "eyJhbG...", "onboarding_mode": null, "is_demo": false }
```
**Errors:** 401 (invalid token, no email, or `email_verified` is not `true`), 403 (account suspended), 503 (not configured or Google unreachable)

Linking by email: a verified local account keeps its password and gains Google sign-in. An
unverified local account is marked verified, and its password and pending OTP are cleared,
because whoever created it never proved they own the inbox. Its age and Terms answers are
cleared too, so the owner confirms their own (`AGE_CONFIRMATION_REQUIRED` below).

**Response 200 for a Google account with no Nodbusiness account** (decision 2026-12-09): nothing is created yet.
```json
{ "signup_required": true, "signup_token": "eyJhbG...", "email": "new@example.com", "name": "New Person", "terms_version": "2026-12-09" }
```
The signup token is a JWT (audience `nodbusiness-google-signup`, 15 minutes) holding the Google
account id, email and name. Finish with `POST /api/auth/google/complete`.

### POST /api/auth/google/complete
Body `{ signup_token, date_of_birth, accepted_terms_version }`. Same age and Terms rules as
`/register` (the optional refusal hold, when `AGE_REFUSAL_HOLD_SECONDS` is set, is keyed to the Google account). Adult: creates the
account with the birth year and Terms version and answers `201 { access_token, onboarding_mode: null, is_demo: false }`.
Errors: 401 `SIGNUP_TOKEN_EXPIRED` (expired, forged or other-purpose token), 409 `ACCOUNT_EXISTS`
(an account for that email or Google account exists by now; continue with Google to sign in),
422 as for `/register`, 404 in Demo or admin-only mode. Rate-limited with `/google`.

### POST /api/auth/confirm-age
Requires auth. For accounts made before the age check. Body `{ date_of_birth, accepted_terms_version }`.
18 or older: stores the birth year, time and Terms version, `200 { confirmed: true }`. Under 18:
the account is restricted (`is_banned = TRUE`, `ban_reason = 'under_minimum_age'`) and the answer is
`403 AGE_RESTRICTED`; no second try is possible. Demo personas get `200` and nothing changes.

### Minimum-age gate (all routes using `requireAuth`)
- A real account with `age_confirmed_at IS NULL` (demo and seed personas excepted) gets
  `403 { "code": "AGE_CONFIRMATION_REQUIRED" }` on every route except `GET /api/auth/me`,
  `POST /api/auth/confirm-age`, `GET /api/auth/me/export`, `DELETE /api/auth/me` and
  `POST /api/auth/logout-all` (`/refresh` and `/logout` do not use `requireAuth`). Routes with
  optional sign-in treat it as a guest, and the Socket.IO handshake is refused.
- An account restricted as under 18 gets `403 { "code": "AGE_RESTRICTED" }` except on `GET /me`,
  `GET /me/export`, `DELETE /me` and `POST /logout-all`. Unlike other bans it can still sign in
  (password, code, Google, refresh), only to reach those.
- `GET /api/auth/me` returns `needs_age_confirmation` and `age_restricted`; the web app shows the
  matching screen (`frontend-next/components/auth/AgeGate.tsx`).

---

### GET /api/auth/me
Get current user. Requires auth.

**Response 200:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "full_name": "Abebe Kebede",
  "role": "user",
  "is_verified": true,
  "created_at": "2026-01-01T00:00:00Z",
  "has_wallet_balance": false
}
```

`has_wallet_balance` is `true` while the person still has an old wallet balance to
withdraw; the app shows Wallet in its menus only then (audit F-047). The wallet no
longer accepts money.

---

### GET /api/auth/me/export
"Download my data". Requires auth. Returns a JSON attachment with the account
(without password hash, OTP or tokens), profile, content, orders, reviews,
messages sent, seller data, partnerships and wallet ledger.

Which tables are exported and what deletion does with each one is listed, with
reasons, in `backend/lib/userDataMap.ts` (audit NB-037); a database test fails
when a table that refers to an account is not listed. Since 2026-12-20 the
export also has business reviews, job applications and listings (jobs, events,
courses, tasks and bids), tickets and enrolments, savings group records, plan
payments, commissions and payouts, the person's own reports (without staff
notes) and appeals, blocks, mutes and restricts, hidden posts and messages,
reactions and saved messages, live location, and whether two-step sign-in was
on (never the key or recovery codes). Each list holds at most 10,000 rows; a
list that was cut is named in `export_notes.truncated`.

### DELETE /api/auth/me
"Delete my account". Requires auth. Body `{ confirm: "DELETE", password? }`;
`password` is required when the account has one. Anonymizes the account and
keeps financial records (see `docs/decisions/account-deletion-decisions.md`).
Also deletes two-step sign-in, mutes, restricts, hidden items, reactions, saved
messages, job applications (and their CV file), pending bids and business
reviews (unless reported, held or decided on; ratings are recalculated), and
stops offering the person's courses, events, jobs and open tasks (NB-037).
Errors: 422 without the confirmation or with a wrong password, 403 demo account,
409 `WALLET_BALANCE` / `OPEN_ORDERS` / last admin.
The person's files are deleted after the change is saved: only files they
uploaded (`uploaded_files`) and that no other person's content uses. A photo
they only linked to is kept.

### DELETE /api/admin/users/:id
Admin "delete user": anonymizes the account like `DELETE /api/auth/me`. Body
`{ reason?, override? }`. A 409 `OPEN_ORDERS` / `WALLET_BALANCE` also returns
`overridable` and `open_orders: [{ id, status, role, unpaid }]`. When
`overridable` is true (wallet empty, every open order unpaid), resending with
`override: true` and a `reason` of at least 20 characters cancels the unpaid
orders (stock released), deletes the account and answers
`{ success: true, cancelled_order_ids }`; a shorter reason gives 400
`OVERRIDE_REASON_REQUIRED`. Audit: `user.delete` or `user.delete.override`.
See `docs/decisions/account-deletion-decisions.md`.

### POST /api/auth/forgot-password
Request password reset email. Always returns success (prevents user enumeration).

**Request:** `{ "email": "user@example.com" }`
**Response 200:** `{ "message": "If an account exists, a reset link has been sent." }`

---

### POST /api/auth/reset-password
Reset password with token from email link.

**Request:** `{ "token": "uuid-reset-token", "password": "newpassword" }`
**Response 200:** `{ "message": "Password updated successfully" }`

---

### PUT /api/auth/change-password
Change password while logged in. Requires auth.

**Request:** `{ "current_password": "old", "new_password": "new" }`
**Response 200:** `{ "message": "Password changed successfully" }`

### POST /api/auth/refresh
Silently refresh the access token using the HttpOnly `refresh_token` cookie. Called automatically by the axios interceptor in `frontend-next/lib/api/client.ts` on any 401 — no manual call needed from application code.

**Response 200:** `{ "access_token": "eyJhbG..." }`
**Errors:** 401 (no cookie, invalid, or expired refresh token)

> Note: the axios 401 interceptor waits for this call to complete before marking `authChecked=true` in `AuthContext`. This prevents the logout loop that occurs when `AppLayout` redirects to `/login` before the refresh round-trip finishes.

---

### POST /api/auth/logout
Revoke refresh token and clear the HttpOnly cookie.

**Response 200:** `{ "success": true }`

---

### POST /api/auth/logout-all
Revoke all sessions for the current user. Requires auth.

**Response 200:** `{ "success": true }`

---

### GET /api/profiles/me
Get current user's profile. Requires auth.

### GET /api/profiles/by-user/:userId
Get profile by user ID. Public.

### GET /api/profiles/:id
Get profile by profile ID. Public.

### GET /api/profiles?user_ids=a,b,c
Batched lookup used by the feed: up to 50 comma-separated user UUIDs in one
request (invalid ids and duplicates are dropped; none valid returns `[]`). The
same filter exists on `GET /api/businesses?owner_ids=a,b,c`. Both use the list
endpoint's usual visibility, redaction and guest rules, so a feed page makes one
request per kind instead of one per card. `user_id` / `owner_id` win when both are sent.

### PUT /api/profiles/me/upsert
Create or update current user's profile. Requires auth.

**Request:** `{ "display_name": "Abebe", "bio": "Seller in Addis", "avatar_url": "https://..." }`

### PATCH /api/profiles/me/ticker
Update ticker display bar only.

**Request:** `{ "ticker_text": "Free delivery this week!", "ticker_type": "promo" }`
**ticker_type values:** `none | contact | promo | news | location | custom | auto`

### POST /api/profiles/follow/:targetUserId
Follow or unfollow a user. Requires auth.

**Response:** `{ "following": true }` or `{ "following": false }`

---

## Posts

### GET /api/posts
List posts. Optional query params:
- `feed=true` — ranked home feed. It scores only the newest 500 visible posts from the 7 days before a
  snapshot time (recency, likes and comments, +30 for people the viewer follows), then continues with every
  older post, newest first (audit NB-013; DECISIONS 2026-12-18, Proposed). `next_cursor` is opaque: pass it
  back as `cursor`. It is `"<snapshot ISO>|<offset>"` while ranked posts last and `"k|<µs>|<post id>"` after
  them; a short ranked page is filled with older posts. A malformed cursor gives `400`.
- `author_id=uuid` — filter by author
- `post_type=text|image|product|task|event|poll`
- `sort=-created_at` · `limit=30`

### POST /api/posts
Create post. Requires auth.

**Request:**
```json
{
  "content": "Check out my new product!",
  "image_url": "https://...",
  "post_type": "text",
  "poll_options": ["Option A", "Option B"],
  "poll_ends_at": "2026-12-31T00:00:00Z"
}
```

### PUT /api/posts/:id
Edit a post. Only the author or an admin; others get `403`.
Accepts `content`, `image_url` (string or `null` to remove the photo) and `post_type`. A post with a photo may have an empty caption; a post must keep text or a photo (`422` otherwise).
Changing `content` or `image_url` sets `edited_at`, which the feed shows as "Edited", and re-syncs the post's hashtags.

Per-person limits (audit NB-092, `backend/lib/perUserLimit.ts`): per signed-in account and hour, 30 new posts
(`POST /api/posts`), 60 comments (`POST /api/posts/:id/comments`), 300 likes and reactions together (`POST
/api/posts/:id/like`, `PUT /api/posts/:id/reaction`, `PUT /api/posts/:postId/comments/:commentId/reaction`) and 60
follows or unfollows (`POST /api/profiles/follow/:targetUserId`). Over the limit: `429 { error: 'rate_limited',
message }` with `RateLimit-*` headers. Counts are shared through Redis when it is configured.

Like notifications (audit NB-514): a like or reaction notifies the post's author once per person and post. Liking
again after unliking, or reacting again, does not notify again (`notifications.actor_id`, migrate124).

Hashtags (audit NB-512): a post links at most 10 different hashtags of up to
64 characters; further tags stay in the text but are not linked or counted.
`GET /api/hashtags/trending` returns up to 30 `{ name, post_count, people }`,
counting only posts of the last 7 days that are not removed, ranked by the
number of different authors (`people`), then by posts. One account posting a
tag many times cannot push it to the top. Proposed rule: see DECISIONS.md
(2026-12-20).

### DELETE /api/posts/:id
Delete a post. Only the author or an admin. This is a hard delete. Comments, hashtag links and poll votes cascade. Likes and saves (bookmarks) of the post are removed, and hashtag post counts are decremented.
**Response:** `{ "success": true }`

### POST /api/posts/:id/like
Like or unlike a post. Requires auth.
**Response:** `{ "liked": true }` or `{ "liked": false }`

### Reactions on posts and comments
- **`PUT /api/posts/:id/reaction`** and **`PUT /api/posts/:postId/comments/:commentId/reaction`** take `{ "reaction" }`: any single emoji, including skin tones, flags and family emojis (up to 32 characters). One reaction per person; a new one replaces the old.
- Words, two emojis or an empty value get `422 { "error": "invalid_reaction", "message": "React with a single emoji." }`.
- **`DELETE`** on the same paths removes yours. **`GET /api/posts/:id/reactions`** lists counts and the people who reacted, except people who hide their reactions.

### GET /api/posts/:id/comments
Get comments for a post. Public (guests only for posts guests may see).

Paged since 21 Dec 2026 (NB-510): one page of root comments, oldest first, each followed by up to 50 of its
replies (`reply_count` is the full number). ~~Every comment of the post in one response.~~

| Query | Meaning |
|---|---|
| `limit` | Root comments per page, 1–50, default 20. |
| `cursor` | The `next_cursor` of the previous page (a comment id). Anything else is `422 VALIDATION_ERROR`. |
| `format=page` | Answer `{ "comments": [...], "next_cursor": "<id>" \| null }`. Without it, the bare array (older clients). |

Each comment carries `reply_count`, `reaction_count`, `top_reactions` (up to 3) and `my_reaction` (null for guests).

### POST /api/posts/:id/comments
Add a comment. Requires auth.
**Request:** `{ "content": "Great post!" }`

---

## Products

### GET /api/products
List products. Optional: `seller_id`, `business_id`, `showroom_id`, `status`, `sort`, `limit`

### GET /api/products/:id
Get single product. Each request counts a view, except with
`count_view=false` (used by the server-side render of the product page, which
search engines and link previews also fetch).

### POST /api/products
Create product. Requires auth.

**Request:**
```json
{
  "title": "Habesha Dress",
  "description": "Traditional handwoven dress",
  "price": 1500,
  "currency": "ETB",
  "stock": 10,
  "images": "[\"https://...\"]",
  "category": "Fashion",
  "barcode": "5449000000996",
  "manufacturer": "Coca-Cola",
  "unit": "330 ml"
}
```

`barcode` is optional (EAN-8, EAN-13, UPC-A or EAN-14, checksum checked, stored
as 13 digits where possible). The same seller can't use one barcode on two
products: `409 { error: "barcode_exists", existing_product_id }`.

**Selling business.** `business_id` and `showroom_id` are optional and must belong
to the caller (`403` otherwise). With neither, the product is attached to the
seller's business when they own exactly one. A product must end up with a
business, or no one but its seller could see it (audit F-033): otherwise the API
answers `422 { code: "BUSINESS_REQUIRED", reason }` and creates nothing, with
`reason` `no_business` (create a business first) or `choose_business` (several
businesses: send `business_id`). Admins follow the same rule. `POST
/api/products/scan-batch` applies it to new items too.

**201** returns the product plus:

| Field | Meaning |
|---|---|
| `selling_business_id` | The business buyers pay (own business, then the showroom's, then the seller's only business). |
| `payment_ready` | `true` when buyers can order it now. |
| `checkout_blocker` | Why not, when `payment_ready` is `false`: `no_plan` (the business has no active paid plan, so its products are hidden from buyers) or `no_payment_method` (no active payment account). |

### PUT /api/products/:id
Update product. Requires auth (must be seller or admin). Same barcode rules as create.

### GET /api/products/lookup/:code
Scan to add. Requires auth; 60 lookups per minute. `code` is a barcode number or
the text of a QR code (a GS1 Digital Link `…/01/<GTIN>` counts as a barcode).

Looks in this order and stops at the first answer:
1. **Your own products** → `source: "mine"`, `existing_product { id, title, stock, price, currency }`.
2. **Other sellers' active, public products** with that barcode → `source: "nodbusiness"`. Only name,
   description, category, brand, size and first photo are shared, never price, stock, cost or supplier.
   Products of private businesses are never shared.
3. **Open Food / Beauty / Products Facts** (asked together, 6 s limit, cached 30 days in
   `barcode_lookups`; "not found" is cached 3 days and only when every database answered).
4. Otherwise `source: "not_found"`.

```json
{ "kind": "gtin", "gtin": "5449000000996", "source": "open_food_facts",
  "credit": "Open Food Facts (CC BY-SA)", "existing_product": null,
  "suggestion": { "title": "Coca-Cola", "description": "…", "category": "Sodas",
                  "brand": "…", "image_url": "https://images.openfoodfacts.org/…", "unit": "330 ml" } }
```

A QR code that isn't a product returns `{ "kind": "text", "text": "…", "message": "…" }`.
An invalid barcode returns 422.

### POST /api/products/import-image
`{ "url": "https://images.openfoodfacts.org/…" }` → `{ "url": "<our storage>" }`. Copies a
suggested photo into our storage so products never depend on another site. Only the
open-database image hosts, https, no redirects, JPEG/PNG/WebP up to 5 MB, bytes checked.
Any other link: 422.

### POST /api/products/scan-batch

A business on the Free level holds 50 products and bookable services together, drafts included. Going over answers `403 product_limit`, here and on
`POST /api/products`.
Quick scan mode's "Save all". `{ "items": [...], "business_id"? }`, up to 200 items, each either
`{ "product_id", "add_stock" }` (one of yours) or a new product (`title`, `price`, `stock`, `barcode`,
optional `description`, `category`, `manufacturer`, `unit`, `images`). All or nothing in one
transaction → `201 { created: [ids], updated: [ids] }`. A bad item → `422 { index, message }`;
a barcode you already use → `409 { index, existing_product_id }`.

### DELETE /api/products/:id
Delete product. Requires auth (must be seller or admin).

---

## Orders

### GET /api/orders
List orders (buyer or seller's orders). Requires auth.
Optional: `buyer_id`, `seller_id`, `status`, and for the seller's own list `todo` (`payments` · `requests` ·
`to_complete` · `bookings`: what waits for the seller, as counted by `GET /api/businesses/mine/overview`) and
`business_id` (an order without one belongs to its product's business). **422:** unknown `todo` or malformed `business_id`.
Returns `{ orders, next_cursor }`. Each order has its columns plus `product_images` and, for a booking with a chosen
person, `staff_name` (the display name clients see), for a gift order `gift_kind` (`gift_card` or `package`), and `business_name` (the seller's business, for the buyer's card).

### POST /api/orders
Create a cash-on-delivery order. Requires auth. The seller, title and prices come from the
product on the server; client values for them are ignored.

**Request:**
```json
{
  "product_id": "uuid",
  "quantity": 2,
  "buyer_name": "optional",
  "buyer_phone": "optional",
  "delivery_address": "optional",
  "notes": "optional",
  "partnership_code": "optional"
}
```
**201:** the order (`pending`). The order row and its stock reservation are written in one
transaction: either both exist or neither does.
**409:** the stock changed while ordering. **422:** invalid quantity, your own product, not in stock.

**Optional header `Idempotency-Key`** (audit NB-047): 8–128 characters of `A-Z a-z 0-9 . _ : -`,
for example a UUID; a malformed key answers `422`. The client generates one key per checkout
attempt and resends it with any retry of the same order. Keys are scoped to the signed-in buyer
(unique per `(buyer_id, idempotency_key)`, migrate98). A repeat with a known key creates nothing:
it answers the same status (`201`) with the order the first request made and the header
`Idempotent-Replayed: true`. Concurrent duplicates are resolved by the unique index, so exactly
one order and one stock reservation exist. Reusing a key for a different product, quantity or
kind of order answers `422`.

### GET /api/businesses/mine/overview
Requires auth; never cached. The signed-in owner's businesses (up to 50) and what waits for them, for My business.
**Response 200:** `generated_at`; `businesses`: `id`, `name`, `logo_url`, `theme_color`, `category`, `main_category`, `type`,
`visibility`, `website` (`{ id, slug, section_types }` or `null`), `website_state` (`no_website` · `draft` · `live` ·
`members_only` · `hidden`: neither a running plan, its day of grace, nor the Free level covers it), `plan` (`{ tier, active, ends_at }`), `todo`
(`{ payments, requests, to_complete, bookings }`) and `out_of_stock`; `other_orders`: the same four counts for orders
that belong to no business. Each count equals `GET /api/orders?seller_id=…&todo=…&business_id=…`, and `out_of_stock`
equals `GET /api/products/mine?stock=out&business_id=…`.

`GET /api/products/mine` takes `business_id` and `stock=out` (active products with 0 left); both are optional.
`GET /api/auth/me` answers `has_business`: whether the account owns a business.

### GET /api/orders/sales-summary
Requires auth. The figures of Business Analytics, counted over **all** the signed-in seller's orders.
**Query:** `business_id` (optional) narrows to one of the seller's businesses. An order without a
`business_id` belongs to its product's business.
**Response 200:** `generated_at`, `time_zone`, `total_orders`, `revenue` (`[{ currency, amount }]`: paid,
processing, shipped, delivered and completed orders; currencies are never added together),
`by_status`, `last_7_days` (Addis Ababa days, oldest first: `date`, `orders`, `saves`, `revenue`), `product_count`,
`product_views`, `product_saves`, `paid_product_orders`, `products` (the 100 most viewed), `by_business`
(products and views of every business), `recent_orders` (10) and `full`. On a plan without the full analytics
`full` is `false` and `by_status`, `last_7_days` and `products` are empty.
**422:** malformed `business_id`. **404:** not a business of this account.

### PUT /api/orders/:id
Update order status. Requires auth (buyer, seller, or admin).

**Request:** `{ "status": "completed" }`
**Status values:** `pending | awaiting_payment | payment_reported | paid | confirmed | processing | shipped | delivered | completed | cancelled | expired`

The seller moves goods `paid`/`confirmed` → `processing` → `shipped` → `delivered`. For service orders (`product_type` `room`, `rental`, `tour`, `event`, `catering`, `quote`) the seller may also set a `paid` or `confirmed` order straight to `completed`; the buyer cannot. Other changes return `403`.

Order responses never include the private-link token hash or the receipt storage key; they include `has_receipt` instead.

### POST /api/orders/checkout/session, POST /api/orders/checkout/chapa
**Retired: `410 PLATFORM_COLLECTION_RETIRED`.** Nodbusiness never collects buyer money
([platform model decisions](../decisions/platform-model-decisions.md)). Buyers pay the seller
directly; see Direct orders.

---

## Direct orders (pay the seller directly)

The buyer pays the seller using the seller's own payment accounts, reports the payment, and only
the seller confirms it. No account is needed to buy. Unpaid orders expire after 7 days and their
stock is released.

### GET /api/direct-orders/checkout-info?product_id=uuid | showroom_id=uuid | business_id=uuid | seller_id=uuid
Public. The seller's business name, the contact fields the owner chose to show, and active payment
accounts. Never includes the pickup address. The response adds `payment_window_days`.
`seller_id` resolves the seller's business when they have exactly one. A product with no
business of its own (or through its showroom) uses the seller's business the same way;
`POST /api/direct-orders` resolves the business with the same rule.
Since the Business & Commerce audit (2026-11-27) it also returns what checkout can offer:
`features` (`coupons`, `variants`, `delivery`, `multi_item`, from the flags of the same names),
`delivery` (`{ pickup, zones: [{ id, name, fee, free_over, eta_text }] }`, or `null` when the
business set no zones) and, for a product, `options` (`[{ id, name, value, price, in_stock }]`).

### POST /api/direct-orders/quote
Public (optional auth), 120 per 15 minutes. The full price before ordering, nothing stored.
Same body as `POST /api/direct-orders` or `POST /api/direct-orders/cart` (without buyer details).
**200:** `{ currency, items: [{ product_id, variant_id, title, variant_label, quantity, unit_price,
line_total }], subtotal, coupon_code, discount, delivery_method, delivery_zone, delivery_fee, total }`.
Prices always come from the database (`backend/lib/checkoutPricing.ts`); a price in the body is
ignored. Total = subtotal − discount + delivery fee; the delivery fee is 0 when subtotal − discount
reaches the zone's `free_over`. **422** with `code`: `COUPON_INVALID`, `COUPON_MINIMUM`,
`OPTION_REQUIRED`, `OUT_OF_STOCK`, `MIXED_SHOPS` (items from two shops), `TOTAL_TOO_HIGH`,
`VALIDATION_ERROR`. **503 `FEATURE_OFF`:** a coupon, option or cart while its flag is off.
Placing an order (`POST /api/direct-orders` or `/cart`) at a shop with active delivery areas also needs
`delivery_method` (`pickup` or `delivery` with a zone): otherwise **422 `DELIVERY_REQUIRED`**, so an address can never
skip the fee (review 2026-11-29). A quote may come before that choice.

### POST /api/direct-orders/cart
Public (optional auth), same rate limit as orders; flag `multi_item_checkout`. One order for
several products from one shop (audit F-003):
```json
{ "items": [{ "product_id": "uuid", "variant_id": "optional uuid", "quantity": 2 }],
  "coupon_code": "optional", "delivery_method": "pickup | delivery", "delivery_zone_id": "uuid when delivery",
  "buyer_name": "Abebe", "buyer_phone": "+251911000000", "buyer_email": "buyer@example.com",
  "delivery_address": "required for delivery", "notes": "optional" }
```
Up to 50 different items. **201:** as `POST /api/direct-orders`, with `order.items` and `pricing`.
The order's `product_title` reads "First item + N more", `item_count` is the number of lines and
`unit_price` is null; each line is in `order_items` with its own stock hold.

### GET /api/direct-orders/:id/items
Buyer, seller or admin. `{ items: [...] }` (empty for orders placed before line items existed).
The private link view (`GET /link/:token`) includes `order.items` too.

### POST /api/direct-orders/requests
Public (optional auth), same rate limit as orders. **Request to order** a website item that is
not a catalogue product (a service, package or best seller typed into a website section).
```json
{ "showroom_id | business_id | seller_id": "uuid", "item_title": "Delivery", "quantity": 1,
  "buyer_name": "Abebe", "buyer_phone": "+251911000000", "buyer_email": "buyer@example.com",
  "delivery_address": "optional", "notes": "optional" }
```
The item must appear (by name, case-insensitive) in that seller's published site, Business
profile or profile business sections; otherwise **404**. Cars, flats and animals for sale
(`vehicles_for_sale`, `properties`, `animals` sections) are enquiry-only and never match (seventh review,
2026-12-10). **201:** `{ order, access_token,
order_url, business, payment_accounts }` with `status: "requested"`, no price, and
`listed_price_text` (the price shown on the website). The private link is emailed. A request
without an answer expires after 7 days. **422:** invalid contact details, or requesting from
your own business.

### POST /api/direct-orders/:id/set-price `{ "unit_price": 150 }`
Seller or admin only. Confirms a `requested` order at that unit price (total = price ×
quantity), moves it to `awaiting_payment` with a new 7-day payment window, and tells the buyer.
**409 `NO_PAYMENT_ACCOUNTS`:** add a payment account first. **409:** not a request. **422:** the total
(price × amount × nights × deliveries) would pass 9,999,999,999.99 ETB.

### POST /api/direct-orders/:id/decline-request
Seller or admin only. Moves a `requested` order to `cancelled` and tells the buyer.

### POST /api/direct-orders
Public (optional auth). Rate limited to 10 per 15 minutes per IP.

**Request:**
```json
{
  "product_id": "uuid",
  "quantity": 1,
  "buyer_name": "Abebe",
  "buyer_phone": "+251911000000",
  "buyer_email": "buyer@example.com",
  "delivery_address": "optional",
  "notes": "optional",
  "partnership_code": "optional",
  "variant_id": "optional: the chosen option (size, colour…)",
  "coupon_code": "optional: the seller's code",
  "delivery_method": "optional: pickup | delivery",
  "delivery_zone_id": "uuid, required for delivery"
}
```
Priced by the same rules as `/quote`. A product with options needs `variant_id`. The order keeps
`subtotal`, `discount_amount`, `coupon_code`, `delivery_method`, `delivery_zone_name`, `delivery_fee`,
`variant_label` and `item_count`.
**201:** `{ order, pricing, access_token, order_url, business, payment_accounts }`. The order starts as
`awaiting_payment` and its stock is reserved. The private link `/order/<access_token>` is also
emailed; only a SHA-256 hash of the token is stored.
**409 `NO_PAYMENT_ACCOUNTS`:** the seller has no active payment account.
**422:** invalid contact details, or a seller buying their own product.

**Optional header `Idempotency-Key`** (audit NB-047): 8–128 characters of `A-Z a-z 0-9 . _ : -`,
for example a UUID; a malformed key answers `422`. The client generates one key per checkout
attempt and resends it with any retry of the same order. Keys are scoped to the signed-in buyer
(unique per `(buyer_id, idempotency_key)`, migrate98). A repeat with a known key creates nothing:
it answers the same status (`201`) with the order the first request made and the header
`Idempotent-Replayed: true`. Concurrent duplicates are resolved by the unique index, so exactly
one order and one stock reservation exist. Reusing a key for a different product, quantity or
kind of order answers `422`.
**Guests** (DECISIONS 2026-12-09 App batch, decision 9) may send a key too, of at least
**32 characters** (shorter answers `422`); it is scoped to guest orders (one guest order per key,
`uq_orders_guest_idempotency_key`, migrate103) and honoured for **24 hours** from the order's
`created_at`. A guest replay must repeat the same `buyer_email` (any letter case), product and
quantity, or it answers `422`. After 24 hours the old order's key is cleared and the request
makes a new order.
**Order link on replay.** With a key, the link token is derived as
`HMAC(server secret, "order-link-v1" + key + order id)` (base64url; the secret is a purpose-bound
key derived from `JWT_SECRET`), and only its SHA-256 hash is stored, as for random links. A replay
recomputes it and answers with the same `access_token` and `order_url`. A replay of an order made
before this change (its stored hash is of a random token) still answers `access_token: null` and
`order_url: null`; existing links keep working.

### GET /api/direct-orders/link/:token
Public, by private link. Returns the order, the seller's contact details (including the pickup
address), payment accounts, and `receipt_uploads` (whether a receipt can be attached).
**404:** unknown link.

### POST /api/direct-orders/link/:token/report-payment, POST /api/direct-orders/:id/report-payment
The buyer reports a payment, by link or signed in. Multipart fields: `payment_reference` (optional)
and `receipt` (optional JPEG, PNG, WebP or PDF, up to 5 MB, stored in the private
`RECEIPTS_SUPABASE_BUCKET`). Moves `awaiting_payment` to `payment_reported`.
The seller gets an in-app notice, a push notification and an email with the closing time; reporting again only
repeats the in-app notice. An unanswered report brings one reminder in the last 24 hours before
`payment_expires_at`, and a push and email if the order closes. None of these confirms the payment.
**409:** the order is no longer open. **503 `RECEIPTS_UNAVAILABLE`:** a receipt was sent but no
private bucket is configured.

### POST /api/direct-orders/:id/confirm-payment
Seller or admin only. Moves an open order to `paid`. Anyone else gets `404`. A coupon used on the
order counts as used once, here (never on order creation).

### POST /api/direct-orders/:id/reject-payment
Seller or admin only. Moves `payment_reported` back to `awaiting_payment` and tells the buyer.

### GET /api/direct-orders/link/:token/receipt, GET /api/direct-orders/:id/receipt
Returns a short-lived signed URL, `{ "url": "..." }`, for the buyer (by link) or the seller/admin.

### Appointments (Health & Medical audit 2026-11-28, flag `appointment_booking`)
Bookable services and hours live under `/api/businesses/:businessId` (`backend/routes/businessAppointments.ts`):
- `GET /services`: public, active services (`id, name, description, duration_minutes, buffer_minutes, price` (null = price
  on request), `currency, capacity, active`) and `enabled` (the flag for the caller). The owner also sees hidden ones.
- `POST /services`, `PUT /services/:serviceId`, `DELETE /services/:serviceId`: owner or admin. Name up to 120,
  duration 5–480 minutes, break after 0–120, price above 0 or empty, places per time (capacity) 1–100, up to 50 services.
  A service with bookings is hidden instead of deleted.
- `GET /services/:serviceId/slots?date=YYYY-MM-DD&party=1`: public, free start times only
  (`{ date, slots: [{ starts_at, ends_at }] }`), never how full the business is. Times are Addis Ababa local
  (UTC+3); dates from today up to 90 days ahead; slots start at least 30 minutes from now.
- `GET /availability`, `PUT /availability` `{ parallel, rules: [{ weekday (0 = Sunday), from: "HH:MM", to: "HH:MM", open? }] }`:
  owner; `parallel` is how many bookings can run at once (1–50). `POST /availability/blocks` `{ starts_at, ends_at, note? }`
  and `DELETE /availability/blocks/:blockId` close and reopen times.
- `GET /appointments?from&to`: owner calendar (service, time, party, name, phone, note, status). No health fields exist.

Booking is on the direct-order flow (`backend/routes/directOrders.ts`):
- `POST /api/direct-orders/appointments` `{ service_id, starts_at, party_size?, buyer_name, buyer_phone, buyer_email, notes? }`:
  guests welcome, same rate limit as orders. The business row is locked while the slot is re-checked: a taken time answers
  **409 `SLOT_TAKEN`**. Priced services start `awaiting_payment` (pay to the business's accounts or at the visit);
  price-on-request services start `requested`. The booking is held until a day after its time. **201:**
  `{ order, access_token, order_url, business, payment_accounts }`; the private link is emailed.
- `POST /api/direct-orders/link/:token/cancel` (guest) and `POST /api/direct-orders/:id/cancel-booking` (signed-in buyer):
  cancel before the time while unpaid.
- `POST /api/direct-orders/:id/set-price` on a price-on-request booking keeps the booking rules: with
  `appointment_deposits` on it becomes `confirmed` (paid at the visit); otherwise `awaiting_payment`. Either way it is
  held until a day after the visit (not 7 days), and no payment account is needed (review 2026-11-29).
- `POST /api/direct-orders/:id/attended` (seller, from an hour before the start): `completed`, so the customer can review.
  `POST /api/direct-orders/:id/no-show` (seller, after the start): `cancelled` with `no_show: true`.
- Reminders (flag `appointment_reminders`): about 24 hours before, by email and in-app/Telegram for signed-in customers;
  `POST /api/internal/jobs/appointment-reminders` runs it on demand.

**Staff and deposits** (Beauty & Personal Care audit 2026-11-28, migrate106; builder A):
- Services also take `deposit_amount` (above 0 and not above the price, or empty = pay at the visit) and
  `deposit_hold_hours` (1–24, default 3). With flag `appointment_deposits` off, public lists show `deposit_amount: null`.
- Flag `appointment_staff`: `GET /services` adds `staff_enabled`, `deposits_enabled` and per service `staff: [{ id, display_name }]`
  (display names only). `GET /services/:serviceId/slots?staff_id=<id>|any` gives one person's free times
  (404 when that person does not do the service). A person with their own hours works only those; otherwise the business's.
- Owner: `GET /staff`; `POST /staff` `{ display_name (1–60), service_ids?, rules? }` (up to 30 people);
  `PUT /staff/:staffId` `{ display_name?, active?, service_ids?, rules? }` (only this business's services are linked);
  `DELETE /staff/:staffId` (hidden instead when it has bookings). The owner calendar adds `staff_name` and `deposit_amount`.
- `POST /api/direct-orders/appointments` also takes `staff_id` (an id or `any`). "Anyone" picks the free person with
  the fewest bookings that day, inside the same lock. With `appointment_deposits` on: a deposit starts `awaiting_payment`
  for the deposit (stored as `deposit_amount`; `total_price` stays the full price) and is held `deposit_hold_hours`
  (never past an hour before the visit, at least 15 minutes), then released by the expiry job; no deposit starts
  `confirmed` (paid at the visit; the guest can still cancel). Orders show `staff_name` and `deposit_amount`.

### Menu orders, catering requests and tables (Food & Beverage audit 2026-11-29)
On the direct-order flow (`backend/routes/directOrders.ts`, `backend/lib/menuOrders.ts`, migrate107); builder A:
- `GET /api/direct-orders/menu/times?showroom_id=` (flag `order_times`): ready times every 15 minutes inside the published
  site's `hours` section (Addis Ababa time), today and tomorrow, after the business's `order_prep_minutes` (default 30).
  `{ times: [iso…] | null, prep_minutes }`; `null` means no hours section ("as soon as possible").
- `POST /api/direct-orders/menu/quote` and `POST /api/direct-orders/menu` (flag `menu_ordering`)
  `{ showroom_id, items: [{ dish, group?, quantity }], delivery_method?, delivery_zone_id?, ready_at?, coupon_code?,
  buyer_name, buyer_phone, buyer_email, delivery_address?, notes? }`. Prices come from the published menu: only plain
  prices ("180 ETB") can be ordered (**422 `PRICE_ON_REQUEST`** for "From …" or "Get Quote"); a dish linked to a product
  uses the product's price and holds its stock, and is **422 `OUT_OF_STOCK`** when that product is sold out or removed
  (never sold at the price typed on the menu); a dish no longer on the menu is **422 `NOT_ON_MENU`**. The quote and the
  times share the product quote's limit (120 per 15 minutes). Coupon and delivery fee are priced as
  for products. With `order_times` on and an hours section: **422 `READY_TIME_REQUIRED`**, **`READY_TIME_INVALID`** or
  **`CLOSED`**. At a shop with delivery areas a choice is required (**`DELIVERY_REQUIRED`**). The order is
  `product_type: 'menu'`, `awaiting_payment` (paid to the business by transfer, on collection or on delivery), with
  `order_items` lines, `ready_at` and `showroom_id`, and is held until 6 hours after `ready_at`. No payment account is
  required.
- `POST /api/direct-orders/catering` (flag `catering_requests`) `{ showroom_id, event_date (today to 2 years), guest_count,
  details, buyer_* }`: only for a published site with a `catering` section; a `requested` order with `event_date` and
  `guest_count`, priced by the owner with `set-price`.
- Table reservations: `POST /api/businesses/:businessId/services` takes `is_free` (no price, no deposit). A free booking is
  `confirmed` with `total_price` 0. Services with more than one place per time start every 30 minutes; places are counted
  across overlapping bookings (seats for tables).
- `GET/PUT /api/businesses/:businessId/delivery` also carry `order_prep_minutes` (0–1440).

### Tours, date requests, rentals and fixed start times (Hospitality & Tourism audit 2026-12-04)
Builder A; `backend/routes/businessTours.ts`, `backend/lib/tours.ts`, `backend/routes/directOrders.ts`, migrate109:
- `GET /api/businesses/:businessId/tours` (flag `tour_departures`): active tours (`name, description, itinerary, included,
  not_included, photo_url, days` 1–60, `price_per_person, currency`) with active departures from tomorrow on
  `{ id, start_date, seats_left }`; the owner also sees hidden tours, closed and past dates, and seats and booked counts.
- `POST /tours`, `PUT /tours/:tourId`, `DELETE /tours/:tourId`: owner or admin; a tour with bookings is hidden instead
  of deleted. `POST /tours/:tourId/departures { start_date (tomorrow to 365 days ahead), seats 1–500 }` (one per date), `PUT …/departures/:id`
  (`seats` never below those booked, **422**; `active`), `DELETE …/departures/:id` (closed instead when it has bookings).
- `POST /api/direct-orders/tour-bookings { departure_id, people 1–50, buyer_*, notes? }`: a `requested` order,
  `product_type: 'tour'`, `tour_departure_id`, `event_date` = the departure date, `guest_count` = people,
  `total_price` = price per person × people, held 48 hours like rooms. Seats are counted under a row lock:
  **409 `SEATS_UNAVAILABLE`** with `seats_left`; a closed departure is **404**, one already left is **422**.
- `POST /api/direct-orders/event-request` (flag `date_requests`) `{ showroom_id, event_date, guest_count, event_type
  (Wedding · Engagement · Birthday · Meeting or conference · Holiday party · Other), details?, buyer_* }`: only for a
  published site with an `event_request` section; a `requested` order, `product_type: 'event'`, priced by the owner.
- Rooms take `kind` (`room` · `vehicle`, set on create only): `GET /api/businesses/:businessId/rooms?kind=vehicle`;
  creating a vehicle needs the flag `rentals_by_day`. `POST /api/direct-orders/bookings` on a vehicle is a
  `product_type: 'rental'` order priced per day (pick-up to return), with the same 48-hour hold and no double-booking.
- Services take `start_times` (up to 12 `HH:MM`, sorted, no repeats; `null` or `[]` clears them). With the flag
  `fixed_start_times` on, slots start only at those times inside the hours.

### Quote requests, job applications and meeting modes (Professional Services audit 2026-12-05)
Builder A; `backend/routes/directOrders.ts`, `backend/routes/businessAppointments.ts`, migrate110:
- `POST /api/direct-orders/quote-request` (flag `quote_requests`, guest) `{ showroom_id, service ≤120, details ≤2000,
  budget? (Under 10,000 ETB · 10,000 – 50,000 ETB · 50,000 – 200,000 ETB · Over 200,000 ETB · Not sure yet),
  needed_by? (YYYY-MM-DD, today to 2 years), buyer_name, buyer_phone, buyer_email }`: only for a published site;
  a `requested` order, `product_type: 'quote'`, title `Quote: <service>`, priced by the owner with `set-price`.
  **422** for missing details or an unknown budget.
- `POST /api/direct-orders/job-application` (flag `job_applications`, guest) `{ showroom_id, job_title, note? ≤1000,
  link? (https only), buyer_* }`: the title must match a job in the site's `job_openings` section (case-insensitive),
  otherwise **404**. A `requested` order, `product_type: 'application'`, notes = the note and `Link: <url>`; no file
  upload. `set-price` returns **409**; `decline-request` closes it ("not taken forward"); unanswered it expires after
  30 days and the owner is told.
- Services take `meeting_modes` (`in_person` · `phone` · `video`, kept in that order; `null` or `[]` clears them,
  anything else **422**). With modes set, `POST /api/direct-orders/appointments` needs `meeting_mode` from them
  (**422** "Choose how you would like to meet").
- Orders carry `meeting_mode`, `budget_text` and `needed_by` (YYYY-MM-DD).
- `GET /api/showrooms/slug/:slug` includes the business's `business_type` (public, as in link previews).

### Classes, enrolments, school applications and weekly lessons (Education audit 2026-12-09)
Builder A; `backend/routes/businessClasses.ts`, `backend/lib/classes.ts`, `backend/routes/directOrders.ts`,
`backend/routes/businessAppointments.ts`, migrate111:
- `GET /api/businesses/:businessId/classes` (flag `class_enrolment`): upcoming active classes with `seats_left`; the
  owner also gets `capacity`, `seats_held` and `waiting`. Visitors get places left but not the class size, so they
  cannot work out how many enrolled or wait.
- `POST|PUT|DELETE /api/businesses/:businessId/classes[/:classId]` (owner) `{ name ≤120, description? ≤1000,
  starts_on (YYYY-MM-DD, today onwards; an unchanged date of a class that has started is accepted on PUT), schedule_text? ≤200, weeks? 1–104, capacity 1–500, price > 0 or
  is_free: true, for_children?, active? }`; up to 100 upcoming classes (**409** beyond). Deleting a class
  that has enrolments hides it instead (`hidden: true`). A new start date or name on PUT moves the open enrolments
  with it (title, `event_date`, and the waiting-list and unconfirmed holds); the size is checked under the class lock.
- `POST /api/direct-orders/enrolments` (flag `class_enrolment`, guest) `{ class_id }` or `{ showroom_id, item_title, item_date? }`
  (a row of the site's schedule, matched by title, and by date when two rows share a title: **404** "Choose the course
  date" without it; only on Education sites, by the site's or the business's category, not supply shops, otherwise
  **404**; a row priced "Free" is a sign-up, an empty price is "Price on request"), with `buyer_name`, `buyer_phone`, `buyer_email` and the learner
  (`for_child`, `learner_name ≤60`, `learner_age? ≤20`, `guardian_consent: true` for a child; a class marked for
  children requires a child). A `product_type: 'enrolment'` order at the listed price, held 7 days for the owner to
  confirm; free = confirmed at once. A full class stores it with `waitlisted: true` (no seat held).
- `POST /api/direct-orders/:id/offer-place` (owner): takes a waiting-list enrolment off the list. **409**
  `CLASS_FULL` while the class is still full; **409** `CLASS_CLOSED` once the class has started, is hidden or the
  waiting-list place lapsed; **409** for anything not on a waiting list. `set-price` on a class enrolment whose 7-day
  hold lapsed returns **409** `HOLD_LAPSED` (its seat may be taken).
- `POST /api/direct-orders/link/:token/cancel` and `POST /api/direct-orders/:id/cancel-booking` (buyer) also cancel an
  enrolment or leave a waiting list, while it is requested, awaiting payment or confirmed and before the class starts.
- `POST /api/direct-orders/school-application` (flag `school_applications`, guest) `{ showroom_id, program,
  child_first_name ≤60, child_birth_date (a real YYYY-MM-DD date, under 19; **422** otherwise), start_term, note? ≤500, guardian_consent: true,
  buyer_* }`: only for a site with a `school_application` section; program and start must match its lists when set.
  A `product_type: 'admission'` order with no price: `set-price` returns **409**, `decline-request` answers "No place
  available", unanswered it closes after 60 days.
- `POST /api/direct-orders/appointments` takes the learner fields above (flag `learner_details`) and `weeks` 2 to the
  service's `weekly_max_weeks` (flag `weekly_lessons`): every week must be free (**409** `SLOT_TAKEN` names the taken week); one
  order per week, linked by `series_id`; not with deposits or free services (**422**); the last week must be within the
  90 days bookings open (**422** names how many weeks fit).
- Services take `weekly_max_weeks` (2–12, `null` clears; the column allows up to 16). Orders carry `class_id`, `waitlisted`, `learner_name`,
  `learner_age`, `learner_birth_date`, `start_term`, `guardian_consent_at` and `series_id`.
- `GET /api/share-preview/showroom/:slug` adds `courses` (up to 20 upcoming classes, no seat counts) when the site has a Classes
  section.

### Trips, vehicles, shipments, rentals, vehicle enquiries and parcel tracking (Transport audit 2026-12-09)
Builder A; `backend/lib/transport.ts`, `backend/routes/directOrders.ts`, `backend/routes/businessRooms.ts`,
`backend/routes/businessDeliveries.ts`, `backend/routes/tracking.ts`, `backend/lib/slotAvailability.ts`, migrate112:
- `POST /api/direct-orders/appointments` (flag `transport_details`): at a ride business (Taxi Service, Bajaj Service,
  School Bus, Airport Shuttle, Tour Charter) it requires `pickup` and `dropoff` (≤200 each) and `passengers` 1–60,
  with optional `bags` 0–60 and `flight` (e.g. `ET 302`). At a car-service business (Car Wash, Auto Body Repair, Tire
  Shop, Auto Glass, Car Battery, Motorcycle Parts, Roadside Help, Vehicle Tracking) it takes optional
  `vehicle_type` (Car, SUV or pick-up, Minibus or van, Truck, Motorcycle, Bajaj) and `plate` ≤15. **422** with a
  plain message when a field is wrong. Stored in `orders.transport_details` (JSON, ≤4,000 bytes) and shown in Orders.
- Rides share a time across the business's vehicles: for a ride service with capacity 1 at a ride business, a time is
  free while fewer than the business's "Vehicles at the same time" (`appointment_parallel`) are booked.
- `POST /api/direct-orders/quote-request` (flag `transport_details`): at a parcel business (Courier Service, Courier
  Franchise, Air Cargo, Boat Transport, Fuel, Livestock and Refrigerated Transport, Port Handling) it requires
  `from_place` and `to_place` (≤200) and takes `weight_kg` (>0, ≤100,000) and `size` ≤80; at Moving Service it
  requires `from_place`, `to_place` and `home_size` (from a fixed list) and takes `floor_from`, `floor_to` 0–60,
  `lift_from`, `lift_to`. Stored in `transport_details`.
- Vehicles (`room_types` with `kind: 'vehicle'`) take `self_drive`, `driver_price_per_day` (>0 or `null`),
  `deposit_amount` (>0 or `null`) and `licence_required` (flag `rental_options`; **422** on other kinds).
  `POST /api/direct-orders/bookings` on such a vehicle takes `with_driver` and, for self-drive with a licence rule,
  `licence_confirmed: true` (**422** without it). The driver price is added per day; the deposit is shown, not
  charged. **No licence number is accepted or stored.**
- `POST /api/direct-orders/vehicle-enquiry` (flag `vehicle_enquiries`, guest) `{ showroom_id, vehicle, kind:
  'question'|'viewing', message? ≤1000 (required for a question), preferred_date (viewing: today to 60 days ahead),
  buyer_* }`: only for a vehicle listed in the site's `vehicles_for_sale` section. A `product_type: 'enquiry'` order
  with no price; nothing is paid or reserved; it closes after 14 days.
- `GET|POST /api/businesses/:businessId/deliveries`, `PUT|DELETE /api/businesses/:businessId/deliveries/:deliveryId`
  (owner or admin, flag `parcel_tracking`): `{ label? ≤120, order_id? }` creates a delivery with a 10-character
  reference number (no 0, O, 1 or I) at status `booked`; `{ status: booked|picked_up|on_the_way|delivered, label? }`
  moves it on and records the time. **409** `ALREADY_TRACKED` for an order that has a number, also for two taps at
  once (unique index, migrate115); up to 2,000 open
  deliveries per business.
- `GET /api/track/:ref` (public, 60 lookups per 15 minutes): the status, its label, the times of each step, the
  business name and phone (the phone only when the owner made it public; no name or phone for a hidden or private
  business). Never the owner's label, the order, the sender or the receiver; no location. **404** for
  an unknown number; **503** `FEATURE_OFF` when the flag is off. Pages `/track` and `/track/:ref` are `noindex`.
- Account deletion clears `transport_details` on the person's orders.

### Job details, project quotes, equipment hire and property enquiries (Construction audit 2026-12-10)
Builder A; `backend/lib/construction.ts`, `backend/routes/directOrders.ts`, `backend/routes/businessRooms.ts`,
`backend/lib/roomTypes.ts`, migrate113:
- `POST /api/direct-orders/appointments` (flag `job_details`): at a trade that comes to the customer (16 types, e.g.
  Plumbing & Electrical, Cleaning Services, Landscaping) it requires `area` ≤120 and `job` ≤500 and takes `landmark`
  ≤200 and `urgent`; Cleaning Services also requires `place_kind` (Home, Office, Shop, Other) and `rooms` 1–50.
  **422** with a plain message when a field is wrong. Stored in `orders.job_details` (JSON, ≤4,000 bytes) and shown in
  Orders.
- `POST /api/direct-orders/quote-request` (flag `job_details`): at a building or site business (19 types) it requires
  `site_area` ≤120, `size_m2` 1–1,000,000, `floors` 0–100, `plans` (No drawings yet, Drawings ready, Drawings and
  building permit) and takes `site_visit_date` (today to 60 days ahead); budgets may use the project bands up to "Over
  10,000,000 ETB" (refused at other types). Solar Energy requires `site_area`, `loads` (from a fixed list, at least
  one), `monthly_bill`, `backup_hours` 1–24 and `roof`. Security Services requires `site_area`, `site_kind`, `guards`
  1–200 and `shifts` (Day, Night, Day and night (24 h)).
- Machines (`room_types` with `kind: 'equipment'`, flag `equipment_hire` with `rentals_by_day`) take the rental options
  of vehicles (`driver_price_per_day` is the operator price per day, `self_drive` means hire without an operator) and
  `min_days` 1–90 and `delivery_offered`; **422** on other kinds. `GET /api/businesses/:businessId/rooms?kind=equipment` lists
  them. `POST /api/direct-orders/bookings` on a machine takes `with_operator` (alias of `with_driver`),
  `deliver_to_site` and `site_location` ≤200 (required when delivering; refused when not offered); **422** below the
  shortest hire. The operator price is added per day; the deposit is shown, not charged.
- `POST /api/direct-orders/unit-enquiry` (flag `unit_enquiries`, guest) `{ showroom_id, unit, kind:
  'question'|'visit', message? ≤1000 (required for a question), preferred_date (visit: today to 60 days ahead),
  buyer_* }`: only for a unit listed in the site's `properties` section. A `product_type: 'enquiry'` order with no
  price; nothing is paid or reserved; it closes after 14 days; `set-price` answers **409**.
- Account deletion clears `job_details` on the person's orders.

### Item choices (reference-sites review 2026-12-10)
Builder A; `backend/lib/itemChoices.ts`, `backend/routes/directOrders.ts`. Flag `item_choices`.
- A website item may list `optionsLabel`/`options` and `options2Label`/`options2` (comma-separated, up to 30 values
  each). `POST /api/direct-orders/requests` then needs `choices: { "<label>": "<value>" }` (for example `{ "Size": "M", "Colour": "Navy" }`) with one value from each list;
  **422** "Choose the size" when one is missing and "XXL is not a size this item comes in" for a value not listed.
  The server reads the lists from the published item, so a client cannot invent one. The stored `product_title`
  carries the picks, for example "Linen shirt (Size: M · Colour: Navy)" (up to 200 characters).
- Values that differ only in case count once ("s, S" is one value). A second list with the same label as the first
  is named "<label> 2" ("Size" and "Size 2"), so both picks are kept. When two published items share a name, the
  request is checked against the one the buyer saw: with `choices`, the one whose lists accept them; without, the
  one that has no lists. A website item linked to a catalogue product is bought with the product's own options.
- **Price per size (owner decision 2026-12-11):** an item may also hold `optionPrices: { "<first-list value>": "<price>" }`
  (for example `{ "4 L": "1,100 ETB", "20 L": "4,800 ETB" }`, up to 60 characters each). Only the first list takes
  prices; keys match its values ignoring case, and keys it does not list are dropped. The stored `listed_price_text`
  is the price for the picked value, read from the published item (a `listed_price` the client sends is ignored);
  a value with no price falls back to the item's own `price`. Nothing is charged: the seller still confirms the price.

### Farm units, repeat orders, export lots, animals and farm visits (Agriculture audit 2026-12-10)
Builder A; `backend/lib/agriculture.ts`, `backend/routes/directOrders.ts`, migrate114 (`orders.amount NUMERIC(12,2)`,
`orders.unit`, `orders.deliveries`). The server reads each item's rules from the published sections, so a client
cannot skip them:
- `POST /api/direct-orders/requests` on a website item the owner sells by a unit (flag `farm_units`; `unit` one of kg,
  quintal, tonne, litre, tray, dozen, piece, head, bag, box, bunch, crate, stem, metre) takes `amount` (kg, quintal, tonne,
  litre and metre up to 2 decimals; other units whole numbers; up to 100,000) instead of `quantity`; **422** `BELOW_MINIMUM` under
  the item's `minOrder`. It takes `order_day` (today to 60 days ahead; a pre-order from its `availableFrom` date to
  365 days ahead) and `order_method` (`pickup` | `delivery`). **409** `SOLD_OUT`, `ASK_FIRST` (the item is "Ask before
  buying") or `EXPORT_LOT` (flag `export_lots`). Stored: `amount`, `unit`, `quantity` (the amount rounded up) and the
  details in `orders.job_details`.
- `repeat: { every: 'day'|'week', weeks: 1–12 }` (flag `repeat_orders`) on an item marked repeatable needs `order_day`
  (the first day); `deliveries` is weeks × 7 or weeks. **422** on other items.
- `POST /api/direct-orders/:id/set-price` on such a request prices one unit; the total is price × (amount or quantity) ×
  nights × deliveries, rounded to 2 decimals.
- `POST /api/direct-orders/lot-request` (flag `export_lots`, guest) `{ showroom_id, lot, kind: 'sample'|'offer', amount
  0.01–1,000,000, unit (kg, bag (60 kg), tonne, container, box, stem), destination_country ≤80, port? ≤80, incoterm?
  (EXW, FCA, FOB, CFR, CIF, DAP), message? ≤1000, buyer_* }`: only for an item marked as an export lot. A
  `product_type: 'quote'` order titled "Sample: …" or "Offer: …" that the owner prices or declines.
- `POST /api/direct-orders/animal-enquiry` (flag `animal_enquiries`, guest) `{ showroom_id, animal, kind:
  'question'|'viewing', message? (required for a question), preferred_date (viewing: today to 60 days ahead), buyer_* }`:
  only for an animal in the site's `animals` section. `POST /api/direct-orders/item-enquiry` (flag `farm_units`) `{
  showroom_id, item, message, buyer_* }`: only for an "Ask before buying" item. Both are `product_type: 'enquiry'`
  orders with no price; they close after 14 days; `set-price` answers **409**.
- `POST /api/direct-orders/appointments` (flag `farm_details`): Veterinary Services require `animal` (Cattle, Sheep or
  goats, Poultry, Camels, Horses or donkeys, Bees, Fish, Dogs or cats, Other), `animals_count` 1–100,000, `problem`
  ≤500 and `area` ≤120, and take `landmark` ≤200 and `urgent`; Soil Testing, Extension Services and Irrigation require
  `crop` ≤80 and take `hectares` (0.01–100,000, 2 decimals) and `area`.
- `POST /api/direct-orders/quote-request`: Coffee Farm, Flower Export, Spice Farm, Oilseed Farming and Cooperative
  (flag `export_lots`) require `amount`, `unit` and `destination_country` and take `lot`, `port` and `incoterm`; Farm
  Machinery and Irrigation (flag `farm_details`) require `hectares` and `area` and take `crop`.
- Orders and `GET /api/direct-orders/link/:token` return `amount`, `unit` and `deliveries`.

### Gift cards and packages (Beauty & Personal Care audit 2026-11-28, flag `gift_cards`)
Offers and codes live under `/api/businesses/:businessId` (`backend/routes/giftCards.ts`):
- `GET /gift-offers`: public, active offers (`kind` `gift_card` with `value`, or `package` with `visits` and an optional
  `service_id`/`service_name`; `price`, `valid_days`) and `enabled`. The owner also sees hidden ones.
- `POST /gift-offers`, `PUT /gift-offers/:offerId`, `DELETE /gift-offers/:offerId`: owner. Price above 0; a card's value
  defaults to its price; 1–100 visits; valid 30–1095 days (default 365); up to 20 offers; sold offers are hidden, not deleted.
- `GET /gift-codes`: owner list (last 4 characters, balance or visits left, buyer and recipient name; never the code).
- `POST /gift-codes/lookup` `{ code }` and `POST /gift-codes/redeem` `{ code, amount | visits, note? }`: owner, 20 tries a
  minute. A use never takes more than is left (409 with what is left), even when two run at once; expired codes answer 409.

Buying is on the direct-order flow:
- `POST /api/direct-orders/gifts` `{ offer_id, buyer_name, buyer_phone, buyer_email, recipient_name?, notes? }`: guests
  welcome; an order with `product_type: 'gift'`, `awaiting_payment`, paid to the business directly.
- `POST /api/direct-orders/:id/confirm-payment` on a gift order issues one code (answer adds `gift_code_issued`) and
  emails it to the buyer. Only the code's SHA-256 hash and last 4 characters are stored.
- `GET /api/direct-orders/link/:token` adds `gift: { kind, code_last4, balance, visits_left, expires_at, expired }`.
- `POST /api/direct-orders/:id/resend-gift-code` (seller): a new code replaces the old one and is emailed.

### Business delivery options (`/api/businesses/:businessId/delivery`)
Owner or admin only; flag `checkout_delivery` for changes.
- `GET`: `{ pickup_enabled, zones: [{ id, name, fee, free_over, eta_text }] }`.
- `PUT` `{ pickup_enabled: boolean, zones: [{ name, fee, free_over?, eta_text? }] }` replaces the list
  (up to 30 areas, unique names, fee 0–1,000,000, `free_over` empty or above 0, time up to 60 characters).
  Pickup or at least one area is required. Older areas stay stored (inactive) so past orders keep
  their name. **403** for anyone else.

### Product options (`/api/variants`)
Flag `product_variants` for changes. `POST /api/variants/product/:productId` and `PUT /api/variants/:id`
take `name` (up to 40, e.g. "Size"), `value` (up to 60, e.g. "XL"), `price` (empty = the product price,
else above 0), `stock` (whole number from 0) and `sku` (up to 60); up to 100 options per product.
Only the product's seller or an admin may change them.

### Business payment accounts
- `GET /api/businesses/:id/payment-accounts`: owner only.
- `POST /api/businesses/:id/payment-accounts`: owner only, at most 10 per business. Fields:
  `method` (`bank | mobile_money | other`), `provider_name`, `account_name`, `account_number`,
  `instructions`, `is_active`, `sort_order`.
- `PUT /api/businesses/:id/payment-accounts/:accountId` and `DELETE /api/businesses/:id/payment-accounts/:accountId`: owner only.
- `GET /api/businesses/:id/checkout-info`: public seller details and active accounts, as above.

Businesses and profiles expose only the contact fields listed in `public_contact_fields`.
`businesses.pickup_address` is shown to a buyer only after they place an order.

### POST /api/businesses · PUT /api/businesses/:id — writable fields
Only these fields are written (audit NB-038): `business_name`,
`business_category`, `business_main_category`, `business_subcategory`,
`business_type`, `business_template`, `business_description`,
`business_logo_url`, `business_cover_url`, `business_sections`,
`business_theme_color`, `business_contact_email`, `business_contact_phone`,
`business_address`, `business_hours`, `pickup_address`,
`public_contact_fields`, `visibility`, `latitude`, `longitude`.
`id`, `owner_id`, `created_at` and `updated_at` are ignored (the owner is
always the caller). Any other key, including the server-managed
`average_rating`, `review_count` and `legacy_migrated_at`, answers
`422 VALIDATION_ERROR` with one `fields` entry per rejected key, and nothing
is saved.

---

## Business visibility and guest access

A business whose owner deleted their account is hidden from everyone but admins, whatever its plan says: direct reads,
bookings, order requests and new chats answer `404`, and lists, search, the map, link previews, the sitemap and the AI
assistant leave it out. A buyer's earlier orders still show the business name.

A business is `public` (default) or `private`, set with `visibility` on
`POST /api/businesses` and `PUT /api/businesses/:id` (any other value returns
`422`). See [platform model decisions](../decisions/platform-model-decisions.md) §7.5.

**Private businesses.** For a signed-out request:
- Direct reads return `401 { code: "SIGN_IN_REQUIRED" }`: site by slug or id, business, product, checkout-info and `POST /api/direct-orders`.
- Lists and other surfaces leave them out: showrooms, businesses, products, reviews, variants, search, maps, live location, trending and the sitemap.
- Link previews return `404`.

Signed-in users, owners and admins see private businesses as usual.

**Personal content needs sign-in.** For a signed-out request:
- `/api/posts` (feed, post, comments) and hashtag posts (`/api/hashtags/:name` and `/api/hashtags/:name/posts`) return only announcement posts of live, public business sites. Any other post returns `401 SIGN_IN_REQUIRED`.
- Profiles return only business profiles whose owner has a public business. Personal profiles return `401`, and lists leave them out.
- Search, maps and trending return no people or personal posts.
- Stories, poll results and `/api/profile-partnerships/profile/:userId` return `401`.

For everyone, an announcement post is hidden once its site is unpublished, expired or hidden by a lapsed subscription.

Hashtag posts and post search follow the feed's rules for signed-in users too: the author's "who sees my posts", blocks either way, the viewer's mutes and hidden posts, and a like count the author hid (`like_count: null` for everyone but the author) (audit NB-502, NB-503). `GET /api/showrooms` lists only published sites unless a signed-in user asks for their own (`owner_id` = their id); a guest asking for `status=draft` or `archived` gets `404` (audit NB-524). People suggestions (`GET /api/suggestions/people`) never show an email address: a member with no name shows as "Member" (audit NB-525).

## Maps

### GET /api/maps/nearby?lat=9.0&lon=38.75&type=all|products|businesses|people&radius=10&limit=50

`lat` and `lon` are required (`400` otherwise). `radius` is in km (default 10
when missing or not a positive number), rounded to a 0.5 km step, at least
1 km (smaller values are raised to 1 km) and at most 100 km;
`limit` is per type (default 50, at most 200). The response has one array per
requested type: `products`, `businesses`, `people`. Products and businesses
carry `latitude`, `longitude` and `distance_km`, protected as described in
Business location (map pin) below.

**People** are returned to signed-in users only (guests get no `people` key)
and never with coordinates:

```json
{ "people": [{ "user_id": "uuid", "display_name": "Abebe", "avatar_url": null,
  "headline": "Designer", "is_verified": false,
  "distance_km": 0.5, "distance_approx": true }] }
```

- `distance_km` is rounded **up** to the next 0.5 km, so it means "within this
  distance". The smallest value is `0.5`, shown as "< 0.5 km". Results are
  sorted nearest first (ties by user id) and filtered by `radius` on the
  server, both on the distance between grid cells (see Location grid below).
- Left out: the viewer, people who turned off "appear in search"
  (`user_profiles.searchable = false`), and anyone the viewer blocked or who
  blocked the viewer — the same rules as people in `/api/search`.

See [DECISIONS.md](../../project-brain/DECISIONS.md) (2026-11-12).

### GET /api/maps/nearby/product-search?q=coffee&lat=9.0&lon=38.75&radius_km=10&category=

Active products matching `q` (2–120 characters) within `radius_km`, plus the
businesses that sell them: `{ businesses, geo_products, products_matched, total_matches }`.
`radius_km` must be greater than 0 and at most 100 (`400` otherwise); it is
rounded to a 0.5 km step and raised to at least 1 km.

A product's place is its own coordinates or, when it has none (the product
forms do not ask for them), its business's map pin (the product's
`business_id`, or its showroom's business). This also applies to the product
pins of `/api/maps/nearby`. Product pins are always rounded to about 1 km
(Location grid below), so they reveal no more than the business's own pin.
Fixed 14 Dec 2026: before, no product of a real shop was ever found on the map.

### Location grid (trilateration protection)

Every distance used for a radius filter or a nearest-first order of **people,
products and businesses whose street address is private** is computed between
grid cells: both the viewer's point and the target's pin are snapped to a
0.01° grid (about 1.1 km) before the distance is calculated, on `/api/maps/*`,
`/api/search` and `/api/feed/businesses`. Repeating a query from chosen points
therefore cannot place anyone more precisely than their cell, and two viewer
points in the same cell get identical answers. There is no random jitter.
Radii are at least 1 km, in 0.5 km steps. A business that made its street
address public keeps the exact distance (it already shows the exact pin).
Shown distances are still rounded up to 0.5 km. See
`backend/lib/locationPrivacy.ts` and
[DECISIONS.md](../../project-brain/DECISIONS.md) (2026-12-09, decision 4).

## Business location (map pin)

Owners set the pin with `latitude` and `longitude` on `POST /api/businesses`
and `PUT /api/businesses/:id`. Send both together (or both `null` to remove
the pin); latitude must be -90..90 and longitude -180..180, otherwise `422`.

**Who sees the exact pin.** Only the owner and admins, or everyone when the
owner made the address public (`public_contact_fields` includes
`business_address`). Everyone else gets:
- `latitude`/`longitude` rounded to 2 decimal places (about 1 km) on
  `GET /api/businesses`, `GET /api/businesses/:id` and `/api/maps/*`;
- `distance_km` rounded to 0.5 km steps, never below 0.5, on `/api/maps/*`.

Product coordinates are always rounded the same way for non-owners, because a
product's pin can reveal the shop. See `backend/lib/locationPrivacy.ts` and
`project-brain/DECISIONS.md` ("Business location: exact pin only when the
address is public").

## Business feed

### GET /api/feed/businesses?sort=nearest|recent&lat=&lon=&radius_km=&limit=20&offset=0
The Business feed, merged and ordered on the server. Optional auth.
- Same visibility as `/api/showrooms` and `/api/businesses`: real/demo, paid plan, unexpired sites, guests see public businesses only. A business with its own published site appears once, as the site: linked by `business_id`, or with the same name. (A second card would show the business profile's template sample sections instead of the site the owner keeps up to date.)
- `sort=nearest` needs `lat` and `lon` (`400` otherwise): businesses with a map pin by distance, then those without a pin, newest first. The database picks the nearest 300 sites and 300 business profiles with the same privacy distance (and radius), so a near business is found however many newer ones exist (audit NB-014). `sort=recent` (default): newest first, from the newest 300 of each kind.
- `radius_km` (with `sort=nearest`, 1–100, chosen by the viewer): only businesses whose pin is within that distance; businesses without a pin drop out. Values outside 0 < x ≤ 100 give `400`; others are rounded to a 0.5 km step and raised to at least 1 km. Without it, nearest first has no distance limit. A business with a private street address is measured between grid cells (see Location grid); ties keep the newest first.
- `limit` 1–30 (default 20). `next_offset` is `null` on the last page.

Response:
```json
{
  "items": [
    { "type": "showroom" | "business", "record": { ... }, "distance_km": 1.5, "relationship": "friend", "rating_avg": 4.5, "rating_count": 12 }
  ],
  "owners": { "<owner_id>": { "display_name": "Dawit", "avatar_url": null, "is_verified": false, "is_seed": false, "ticker_text": null, "ticker_type": null } },
  "next_offset": 20
}
```
- `distance_km` is rounded to 0.5 km (never below 0.5) and `null` without a pin. Exact pins never leave the server (see Business location).
- `relationship`: `"friend"` when the viewer and the owner follow each other, `"following"` when only the viewer follows, otherwise `null` (always `null` for guests).

## Websites (showrooms): create, update, unpublish, delete

Audit 2026-11-14 (`note/2026-11-14-showroom-audit/README.md`).

### POST /api/showrooms · PUT /api/showrooms/:id
Owner (or admin for PUT). Only these fields are written: `title` (≤ 120), `description` (≤ 1000), `category`, `template`, `sections`, `status` (`draft` · `published` · `archived`), `business_id`, `theme_color` (hex), `cover_image` and `logo_url` (`https://` or `/uploads/…`), `slug` (`^[a-z0-9-]{3,80}$`), and the Feed Spotlight choice `spotlight_mode` / `spotlight_section_ids` (same rules as `PATCH /api/showrooms/:id/spotlight`; a bad value is a `400 invalid_spotlight`). Studio sends the choice with each draft and publish, so a choice made before the site was first saved is kept. Anything else in the body (`view_count`, `spotlight_carousel_count`, `expires_at`, `owner_id`, …) is ignored.

- `sections`: a JSON array of objects, at most 40, each ≤ 64 KB, the whole ≤ 512 KB, each text ≤ 5000 characters. No string may be a `javascript:`, `vbscript:`, `data:`, `file:` or `blob:` URL. Retired types (`testimonials`) are dropped.
- Errors: `400 { error, message, field }` with `error` one of `invalid_field`, `field_too_long`, `invalid_status`, `invalid_slug`, `invalid_showroom_sections`; `field` names the place, e.g. `sections[2].facebook`.
- The address (`slug`) is made from the title on create (non-Latin titles: `site…`) and never changes on update unless a different free `slug` is sent; a taken one is `409 { error: 'slug_taken', field: 'slug' }`.
- Publishing needs a Business profile (`409 business_profile_required` / `business_selection_required`) and a plan covering the sections (`402 subscription_required`).
- **Before you publish** (flag `publish_acknowledgements`): publishing also needs the owner's confirmation of every topic the site touches. Otherwise `409 { error: 'acknowledgement_required', businessId, draftId, topics: [{ id, title, slug, version, summary, acknowledged }], missing: [topicId], message }`. A first publish is kept as a draft (`draftId`); an edit to a live site is not saved. Confirm with `POST /api/businesses/:businessId/acknowledgements`, then publish again (`PUT` the draft).
- **Sample photos** (owner decision 10 Dec 2026, every account, demo included): template photos carry the marker `nb-sample=1` in their address and are examples only. Publishing a site that still holds one returns `409 { error: 'sample_photos', draftId, photos: ['Products: Linen shirt', 'Photo gallery', ...], message }`, checked before the topic confirmations. A first publish or a draft keeps its edits as a draft; an edit to a live site is not saved. Replace or remove each photo, then publish again (`backend/lib/samplePhotos.ts`).
  Ninth review (11 Dec 2026): the marker counts only as its own address parameter (any case; `nb-sample=10` is not
  it); the site's `cover_image` (share picture) and `logo_url` are checked too ("Share picture (from the top photo,
  About or the gallery)", "Logo"); places are named as in Studio ("Things you sell: Linen shirt", "Photos"). A POST that also
  needs a plan answers `402` first; paying for that plan (`draft_id` on checkout) publishes the draft only when no
  sample photo is left and its "Before you publish" topics are confirmed, otherwise it stays a draft.
  Cover picture (14 Dec 2026, Proposed): Studio sends as `cover_image` the top-of-page photo when the page shows the
  top section, else the About photo, else the first gallery photo, else `null` (`frontend-next/lib/showroomCover.ts`).
  The business feed card, share previews and the "now live" post show it.
  `GET /api/subscriptions/payments/:ref/status` returns `draft_status` (`published` or `draft`) so the return page
  can say which.

### POST /api/businesses/:businessId/publish-check
Owner or admin. Body `{ sections }` (the site's sections). Returns `{ topics, missing, phrases: [{ phrase, topic, reason }], required }`: the topics the site touches (from the business type, the sections, a deposit on a booked service and risky wording), whether each is confirmed at its current version, and the risky wording found. `required` is false when the flag is off (then `missing` is empty). 403 for anyone else, 404 for an unknown business.

### POST /api/businesses/:businessId/acknowledgements
Owner only: an admin cannot confirm on the owner's behalf (403), and an admin's own edit of someone else's site is never asked to confirm. Body `{ topics: [topicId] }` (at most 40). Records each known topic at its current guide version for this business and user; repeats are ignored. `201 { acknowledged }`; `400` when no topic is given; 403 / 404 as above. Topics and guide pages: `frontend-next/lib/contentRules.ts`, `/guide`.
- **Unpublish:** `PUT { status: 'archived' }`; visitors get 404, the owner still sees it, nothing expires. **Publish again:** `PUT { status: 'published' }`, with the same plan check.

### GET /api/showrooms/slug/:slug
Published, unexpired sites only. Counts a view for visitors, not for the owner.
A site taken down by moderation answers `410 { error: 'site_unavailable', message }`; for its signed-in owner the
body also has `is_owner: true`, `removal_reason` and `removed_at` (DECISIONS 2026-12-18). The page shows "This
website is unavailable".

### GET /api/showrooms
Published sites, unless a signed-in owner asks for their own list (`owner_id` = their id), which has every status.
Before 18 Dec 2026 a signed-out request without `owner_id` listed every status.

### DELETE /api/showrooms/:id
Owner or admin; permanent. Its website history goes with it.

### Website history: GET /api/showrooms/:id/versions · GET /api/showrooms/:id/versions/:versionId
Flag `website_history` (DECISIONS 2026-12-22, "Website history"). When a `PUT` changes the content of a published site, or
unpublishes it, the version it replaces is kept: the last 10 per site. An update that changes no content, a refused
update and draft edits keep nothing.
- **List:** `{ versions: [{ id, title, replaced_at }] }`, newest first. `replaced_at` is when that version stopped being live.
- **One version:** `{ id, replaced_at, title, description, category, template, sections, theme_color, cover_image, logo_url }`.
  `sections` is a JSON string without section types retired since, otherwise as it was; `PUT` checks it against today's rules. A version no longer kept: `404` with code `NOT_FOUND`.
- The site's owner only: `404` for everyone else, admins included, and when the flag is off. `401` signed out; `423 site_taken_down`
  while the site is taken down. Answers are never cached.
- **Delete one:** `DELETE /api/showrooms/:id/versions/:versionId` → `{ success: true }`, for good; `404` when it is gone. Same access rules.
- There is no restore route. To bring a version back, send its content with `PUT /api/showrooms/:id`; every publishing check applies.

### Taken-down websites
While a site is taken down, `PUT` and `DELETE /api/showrooms/:id` answer `423 { error: 'site_taken_down', message }`
for everyone, the owner and admins included; a moderator restores it instead.

### POST /api/moderation/report with `target_type: "showroom"`
Reports a website (its id). Admin → Reports shows it as **Website** with a link to its address; **Take down website**
is the `remove_content` action. A child-safety reason holds the evidence and alerts admins but does not hide the site
by itself.

### POST /api/moderation/report with `target_type: "story"`
Reports a story (its id), since 2026-12-21. Admin → Reports shows it as **Story** with its caption and a link to the photo
or video. A child-safety reason hides it at once; `remove_content` hides it and keeps it as evidence. All target types:
`user`, `post`, `product`, `comment`, `message`, `business_review`, `showroom`, `story`.

### GET /api/admin/showrooms?q=&filter=all|published|taken_down&limit=50&cursor=
Admin only. Websites newest first, searched by title, address or owner email: `{ showrooms: [{ id, title, slug,
category, status, created_at, view_count, removed_at, removal_reason, status_before_removal, owner_id, owner_email,
owner_name, open_reports }], next_cursor }`.

### GET /api/admin/enterprise?q= · PUT /api/admin/enterprise/:id `{ "last_day": "2027-12-31", "note" }` · DELETE /api/admin/enterprise/:id

Admin only. Enterprise agreements: the running ones, or any business when searching by name or owner email. `PUT` starts or
changes one (`422 NOTE_REQUIRED`, `422 INVALID_DATE`, `409 CARD_SUBSCRIPTION`, `409 PAID_LONGER`); `DELETE` ends it and the
business keeps Pro until the agreed day. Audit-logged as `enterprise.set` and `enterprise.end`. See `SUBSCRIPTIONS.md`.

### POST /api/admin/showrooms/:id/takedown `{ "reason", "report_id"? }` · POST /api/admin/showrooms/:id/restore `{ "reason" }`
Admin only. Takedown hides the site everywhere and keeps it (`422 REASON_REQUIRED` without a reason; `404` unknown
site; `400 SELF_ACTION` on your own site). It writes a `moderation_decisions` row (the owner can appeal), closes the
open reports on the site, notifies the owner and the reporters, and is audit-logged as `showroom.takedown`. Repeating it
answers `already_down: true`. Restore brings back the status the site had (`{ status }`), tells the owner, and is
audit-logged as `showroom.restore`; `404` when the site is not taken down. A reversed appeal restores it the same way.

### PATCH /api/showrooms/:id/spotlight
Owner or admin. Body: `spotlight_mode` (`single` · `carousel` · `off` · `null` for Automatic), `spotlight_section_ids` (section types, **in the owner's tab order**), `spotlight_carousel_count`. The ids are de-duplicated, retired types (`testimonials`) are dropped, unknown types and more than 20 ids are refused with `422`. On the card, every chosen section that has content becomes a tab, in this order (decision "Feed Spotlight: the owner's sections, in the owner's order", 2026-11-14).

## Business reviews (verified customers)

Mounted at `/api/businesses/:businessId/reviews`. Decision "Business reviews: verified customers only". Since 2026-11-14 every published website and business profile shows these reviews in a block owners cannot remove (decision "Reviews are platform-owned and mandatory on every website").

### GET /api/businesses/:businessId/reviews?limit=20&offset=0
Visible reviews, newest first. Optional auth; same visibility as the business (guests: public businesses only).
```json
{ "reviews": [{ "id": "uuid", "rating": 5, "comment": "Clean rooms", "reviewer_name": "Hana", "reviewer_avatar": null, "created_at": "..." }],
  "average_rating": 4.5, "review_count": 12, "next_offset": 20 }
```

### GET /api/businesses/:businessId/reviews/mine
Requires auth. `{ "can_review": true, "reason": null | "owner" | "no_completed_order", "review": { ... } | null }`.

### POST /api/businesses/:businessId/reviews
Requires auth; 10 per hour per user. Body `{ "rating": 1-5 (whole number), "comment": "≤ 1000 chars, optional" }`.
- `403 OWN_BUSINESS` for the owner; `403 NO_COMPLETED_ORDER` unless the viewer has an order from this business with status `completed`.
- One review per person per business: the first send returns `201`, later sends edit it and return `200`.
- Response: `{ "review": { ... }, "average_rating": 4.5, "review_count": 12 }` (recalculated from visible reviews in the same transaction).

### DELETE /api/businesses/:businessId/reviews/:reviewId
The reviewer or an admin. Returns the new `average_rating` and `review_count`.

### PUT /api/businesses/:businessId/reviews/:reviewId/status
Admin only. `{ "status": "visible" | "hidden" }`; hidden reviews leave the list and the average. Anyone can report a review with `POST /api/moderation/report` and `target_type: "business_review"`.

The Business feed items carry `rating_avg` (null without reviews) and `rating_count`; search business results and business records carry `average_rating` and `review_count`.

## Rooms and bookings

Decision "Room bookings: availability calendar and 48-hour hold". Dates are calendar days `YYYY-MM-DD` (Ethiopia's time zone for "today").

### GET /api/businesses/:businessId/rooms
Optional auth, with the same visibility as the business. Visitors get active room types; the owner gets all of them.
`{ "rooms": [{ "id", "name", "description", "photo_url", "price_per_night": 1500, "currency": "ETB", "max_guests": 2, "units": 8, "active": true }] }`

### POST /api/businesses/:businessId/rooms · PUT /api/businesses/:businessId/rooms/:roomId · DELETE …/:roomId
Owner or admin only.
- **Fields:** `name` (≤ 120), `price_per_night` (> 0), `max_guests` (1–20), `units` (1–500), optional `description` (≤ 1000), `photo_url` and `active`. PUT accepts any subset.
- **Limit:** up to 50 room types per business.
- **DELETE:** a room type with bookings is hidden (`{ "deleted": false, "hidden": true }`) rather than deleted.

### GET /api/businesses/:businessId/rooms/bookings?from=&to=
Owner or admin only. Lists open bookings overlapping `[from, to)`, at most 120 days (default: today plus 60 days): `id, room_type_id, check_in, check_out, nights, guests, rooms, status, buyer_name, total_price, currency`.

### GET /api/rooms/:roomId/availability?from=&to=
Optional auth. One row per night from `from` up to (not including) `to`, at most 120 days.
- **Visitors:** `{ "night", "free" }`.
- **Owner:** also `booked` and `blocked` (closed).
- A hidden room type, or a business guests may not see, returns 404.

### PUT /api/rooms/:roomId/blocks/:night
Owner or admin only. Body `{ "units": 0-units, "note": "optional" }`: closes that many rooms for the night; `0` opens it again. Returns that night's availability.

### POST /api/direct-orders/bookings
Guest or member; uses the same rate limit as other direct orders. The owner cannot book their own business.

Body:
```json
{ "room_type_id": "uuid", "check_in": "2026-12-01", "check_out": "2026-12-03", "guests": 2, "rooms": 1,
  "buyer_name": "...", "buyer_phone": "...", "buyer_email": "...", "notes": "optional" }
```

Rules:
- Check-in is today or later and at most 365 days ahead.
- A stay is 1–30 nights.
- `rooms` is at most the room type's `units`.
- `guests` is at most `max_guests` × `rooms`.

The request runs in one transaction: it locks the room type and re-checks every night.
- If a night is short: `409 { "code": "ROOMS_UNAVAILABLE", "nights": ["2026-12-02"] }`.
- Otherwise: `201`, with the order (`status: "requested"`, `product_type: "room"`, `unit_price` = price per night, `quantity` = rooms, `total_price` = price × nights × rooms, the stay fields, and `payment_expires_at` 48 hours ahead), plus `access_token` and `order_url`, as for other requests.

The hotel answers with `POST /api/direct-orders/:id/set-price` (`unit_price` per night; the total is multiplied by nights and rooms) or `/decline-request`.

**Which bookings hold rooms:** every status except cancelled, expired, refunded and payment_failed, unless the booking is unpaid and past `payment_expires_at`.

## Search

### GET /api/search?q=&type=&sort=&lat=&lon=&radius_km=&limit=20
Optional auth. `q` needs at least 2 characters.
- `type`: `all` (default), `users`, `products`, `showrooms`, `businesses`, `posts`. Unknown values mean `all`.
- `sort`: `relevance` (default), `recent`, `distance`, `price_asc`, `price_desc`. Unknown values mean `relevance`.
- With `lat`/`lon`, `sort=distance` puts the nearest first (ties by id) and `radius_km` (greater than 0 and at most 200; anything else is ignored; rounded to a 0.5 km step and raised to at least 1 km) keeps results within that distance. Businesses and sites use the business's map pin; products and people their own location.
- `businesses` finds businesses on a paid plan by name, category or description (guests: public businesses only), returning `id, owner_id, business_name, business_category, business_description, business_logo_url, created_at, distance_km`.
- Every `distance_km` is rounded **up** to the next 0.5 km (never below 0.5) or `null`; no coordinates are returned. `radius_km` and `sort=distance` use the distance between grid cells (see Location grid under Maps), exact only for a business or site whose street address is public.
- `lat` (−90 to 90) and `lon` (−180 to 180) may be negative or 0; values out of range are ignored. They and `radius_km` are bound as query parameters.
- **People** (`users`) also get `distance_approx: true` when they have a distance. Left out: people who turned off "appear in search" (the viewer still finds their own profile) and anyone the viewer blocked or who blocked the viewer. See [DECISIONS.md](../../project-brain/DECISIONS.md) (2026-11-12).
- **Posts** follow the feed's rules for the signed-in viewer (see "Personal content needs sign-in" above); a hidden like count is `null`.
- Guests get no people or posts, and no private businesses.

## Scheduled jobs (internal)

### POST /api/internal/jobs/:name
Runs one scheduled job now. `.github/workflows/scheduled-jobs.yml` calls them because the
backend host sleeps when idle:

| Cadence | Jobs |
|---|---|
| Every 15 minutes | `subscription-lifecycle`, `direct-order-expiry`, `stories-cleanup`, `auth-state-cleanup`, `business-deletions`, `alert-checks` (evaluate alert thresholds; page every admin about SEV1 hourly and about a stale or missing backup daily) |
| Daily, 01:23 UTC | `database-backup` (skips when the last successful backup is under 23 h old; answers `500` when a run made no durable backup, audit NB-296), `showroom-digests`, `moderation-purge` (deletes moderator-removed content 180 days after the decision or a closed appeal, unless an evidence hold keeps it), `verification-cleanup` (deletes identity-verification images `VERIFICATION_DOC_RETENTION_DAYS` (30) days after approval or rejection and uploads never submitted after 24 hours, unless an evidence hold covers the user; audit NB-472), `data-retention` (deletes audit logs and internal telemetry after 365 days, except rows about an account under an evidence hold, and error events and payment webhook ids after 90 days, at most 100,000 rows per table per run; audit NB-089) |
| By hand | `feed-ticker-backfill`, `demo-spotlight-carousel`, `demo-spotlight-refresh` |
| Before migrations (deploy.yml) | `pre-migration-backup`: the same backup with a 1-hour freshness window, called by `scripts/pre-migration-backup.sh` only when migrations are pending (audit NB-344) |

Returns `404` unless `JOBS_SECRET` (32+ characters) is set; needs
`Authorization: Bearer <JOBS_SECRET>` (otherwise `401`). A run holds a lease row in
`job_leases` (migrate98) that expires on its own; while it is held, another call answers
`409 { status: "already_running", running_for_s }`. ~~`500` without details on failure.~~
On failure: `500 { job, status: "failed", reason }` (audit NB-351). `reason` is a short code only, never an
error message: the backup's own reason (`auth_failure`, `network_failure`, `no_backup_bucket`,
`neon_compute_quota`, …), else the error code (`ECONNREFUSED`) or class (`TypeError`), else `unknown`.

## Share previews

### GET /api/share-preview/showroom/:slug, GET /api/share-preview/product/:id
Public fields used for link-preview metadata (title, description, image). Hidden or unpublished
items return `404`. These reads do not count as views.
The product preview also returns `in_stock`, `category`, `brand` (the business name) and
`rating` (`{ average, count }` or `null`), used for the Product JSON-LD; the showroom
preview adds `business_name` and `rating`.

### GET /api/share-preview/business/:ownerId
Public business card for a profile page: `title`, `description`, `image` (cover, else
logo), `category`, `business_name` and `rating`. `404` for a malformed id, or when the owner has no business that is public
and visible (those profiles are personal and get a `noindex` page). Used for the
LocalBusiness JSON-LD.

## AI assistant

### POST /api/ai/chat
Requires auth. Body `{ "messages": [{ "role": "user", "content": "..." }] }`: 1–20 messages,
each 1–4,000 characters, the last from the user (otherwise `400`).
The server adds read-only workspace data the question needs (your products,
business, showrooms, orders) and returns
`{ "reply", "text", "suggestions": string[], "sources": [{ "label", "href", "kind" }] }`;
`sources` lists only what the reply links to (at most 6, in the order cited).
`503 AI_NOT_CONFIGURED` when no provider key is set, `503 AI_DISABLED` when the
flag is off; `502 AI_PROVIDER_ERROR`
when the provider fails (reported to Sentry, no provider detail returned).
With Gemini, a busy model (429/5xx "high demand") is retried once and then
`GEMINI_FALLBACK_MODEL` (default `gemini-flash-lite-latest`) is tried before
the request fails. A reply that takes longer than `AI_REQUEST_TIMEOUT_MS`
(default 45 s) is cancelled and answered as `AI_PROVIDER_ERROR`.
With `AI_FALLBACK_PROVIDER` set, a busy, unreachable or slow main provider
hands the question to the backup within the same time limit (for a stream,
only before any text was sent).

### POST /api/ai/chat/stream
Same body and checks, answered as Server-Sent Events: `delta` events
(`{ "text" }`) while the answer is written, then one `done` event (`{ "reply", "suggestions", "sources" }`,
the final text), or one `error` event (`{ "error", "code" }`). The `FOLLOW_UPS` line the model
writes is never streamed. The provider call is
cancelled when the client disconnects. The web app falls back to
`POST /api/ai/chat` if streaming is unavailable.

### Per-user AI quota
`/api/ai/generate-description` (default 30 per hour) and `/api/ai/chat` plus
`/api/ai/chat/stream` (default 50 per hour together) are limited per user.
Over the limit the answer is `429` with `code: "AI_RATE_LIMITED"`,
`retry_after` (seconds) and a `Retry-After` header. Counts are shared through
Redis; without Redis, or while it fails, each instance counts in memory, so the
limit never switches off.

The former `POST /api/ai/generate` (free-form prompt with caller-chosen
`max_tokens`) was removed; it now answers `404`. Product descriptions use
`POST /api/ai/generate-description`, which builds the prompt on the server.

---

## Wallet

### GET /api/wallet/me
Get wallet balance and last 50 transactions. Requires auth.

**Response:**
```json
{
  "id": "uuid",
  "user_id": "uuid",
  "balance": "5000.00",
  "currency": "ETB",
  "transactions": [
    { "type": "credit", "amount": "5000.00", "description": "Wallet top-up", "created_at": "..." }
  ]
}
```

### POST /api/wallet/topup (and /topup/chapa, /topup/stripe)
**Retired: `410 PLATFORM_COLLECTION_RETIRED`.** The wallet is withdraw-only for existing balances.

### POST /api/wallet/withdraw
Request withdrawal. Requires auth.

**Request:** `{ "amount": 500, "bank_name": "CBE", "account_number": "1000123456" }`

### POST /api/wallet/debit
**Retired: `410 PLATFORM_COLLECTION_RETIRED`.** No commission is collected.

### POST /api/wallet/refund
**Retired: `410 PLATFORM_COLLECTION_RETIRED`.** Refunds are settled between buyer and seller.

---

## Messages

All routes require auth. The rules live in `backend/lib/messaging.ts` and `backend/lib/socialGraph.ts`.

**Error shape:**
- Refusals return `403 { error: "messages_not_allowed", code, message }`. Show `message` to the person.
- Validation returns `422 { error, code: "VALIDATION_ERROR" }`.
- IDs that aren't UUIDs return 404.

**Limits (per person, per minute):** 30 messages or forwards, and 20 new chats, groups or inquiries.

### GET /api/messages/conversations
Your chats, newest activity first (up to 100). `?box=` is `chats`, `requests` or `archived`; without it you get chats and requests, which older app versions expect.

**Each chat includes:**
- **About the chat:** `my_role`, `unread_count`, `is_request`, `muted`, `muted_until`, `archived_at`.
- **The last message you can see:** `last_message`, `last_message_id`, `last_message_sender_id`, `last_message_at`.
- **One-to-one chats only:** `other_user_id`, `other_name`, `other_avatar`, `other_last_delivered_at`, and `other_last_read_at`. The last one is `null` unless both people allow read receipts.

**Requests:** a first message from someone you don't follow waits in Requests until you accept or reply.

**Archived chats** come back when a new message arrives, unless they're muted.

### GET /api/messages/unread-count
`{ chats, messages, requests }` for the Messages badge. Muted and archived chats don't count.

### GET /api/messages/conversations/:id
The chat plus `members: [{ user_id, role, display_name, avatar_url, last_delivered_at, last_read_at }]`. Other people's `last_read_at` is `null` unless both of you allow read receipts.

### POST /api/messages/conversations/:id/read · POST /api/messages/delivered
- **Read:** marks the chat read up to now, along with its message notifications. It emits `conversation_read`, only to members who share read receipts with you, and `conversation_delivered`.
- **Delivered:** `{ conversation_ids? }`. The app calls it whenever it receives messages, which gives the sender ✓✓.

### Mute, archive, requests, delete for me
- **`PUT /conversations/:id/mute`** `{ duration: "8h" | "1w" | "always" | "off" }`: no notifications, and the chat leaves the badge.
- **`PUT /conversations/:id/archive`** `{ archived }`.
- **`POST /conversations/:id/accept`** accepts a request.
- **`DELETE /conversations/:id/for-me`** (also `/history`): hides the chat and its older messages for you only, until someone writes again. It also declines a request.
- **`DELETE /api/messages/:id/for-me`**: hides one message for you only.

### POST /api/messages/conversations/find-or-create
`{ "target_user_id": "uuid" }`. Opens the one-to-one chat with someone, creating it the first time (201), or returns the existing one (200).

**New chats follow the other person's "who can message me"** (everyone / followers / nobody) and blocks in both directions. An existing chat always reopens, but sending into it stops while either person blocks the other.

### POST /api/messages/conversations/business
Opens the **business chat** between a customer and a business: one per customer and business, separate from any personal chat with the owner. It reopens if it already exists.

`{ "business_id": "uuid", "context"?: { "kind": "product" | "order" | "showroom", "id": "uuid" }, "customer_id"?: "uuid" }`
- **As a customer:** `business_id` is enough. The owner's personal "who can message me" setting doesn't apply; blocks still do.
- **As the owner:** pass `customer_id` and an `order` context. Owners can only start chats from one of the customer's orders.
- **Context:** the item must belong to that business, otherwise 422 "That item isn't from this business". It adds a `context` card (a title and photo snapshot linking to the live page, never a price) to the chat.
- **Who sees whom:** the customer sees the business (name and logo, no personal "last seen"); the owner sees the customer, under their **Business** tab. Rows carry `business_id`, `business_name`, `business_logo` and `is_business_side`.

### GET /api/messages/quick-replies?business_id= · PUT /api/messages/quick-replies
The owner's saved answers, tapped to fill the message box in business chats. PUT replaces the list: `{ "business_id": "uuid", "replies": ["…"] }`, with up to 20 replies of 1–500 characters each. Owner only (403 otherwise).

### POST /api/messages/conversations
Creates a group or channel: `{ "type": "group" | "channel", "name", "participant_ids": ["uuid"], "description"?, "avatar_url"? }`.
- The creator becomes the admin.
- A name is required.
- Up to 256 members.
- Every person must exist and be someone you could message.
- `type: "dm"` is refused; one-to-one chats only come from find-or-create.

### PUT /api/messages/conversations/:id
Changes a group's `name`, `description` or `avatar_url` (admins only). One-to-one chats can't be renamed.

### GET /api/messages/conversations/:id/messages
Members only. `limit` (1–500, default 100) and `before` (an ISO date) page back through older messages. Messages come oldest-first.
A privately stored photo comes back with `content` set to a link signed at read time and `media_expires_at`: valid 1 hour for members, 60 seconds for a site admin who is not in the chat (moderator view, only while a message in the chat is reported, held, removed or under appeal; read-only and logged, otherwise **403**). If a link cannot be made, the message has `content: null` and `media_unavailable: true`. The `private:` reference never leaves the server. Photos sent before private chat photos may still be public `https` links until `npm run migrate:chat-photos` moves them.

### POST /api/messages/conversations/:id/attachments
Multipart, one photo in the field `file` (JPEG, PNG, WebP or HEIC, at most 10 MB; the bytes must match the type). Members who may post in the chat only. Stored in private storage under `messages/<chat>/<sender>/`. Answers **201** `{ "ref": "private:messages/…", "url": "<1-hour link>", "expires_at": "…" }`; send `ref` as the `content` of an `image` message. **503** `PRIVATE_STORAGE_UNAVAILABLE` when production has no private bucket (`PRIVATE_SUPABASE_BUCKET`); the server log names the missing setting. See [DECISIONS.md](../../project-brain/DECISIONS.md) (2026-12-09, decision 5).

### GET /api/messages/:id/media
A fresh link for one photo message whose link expired: `{ "url", "expires_at" }` (1 hour for members, 60 seconds for an admin outside the chat). **404** for people outside the chat, a message the member deleted for themselves or cleared, or a message with no stored photo.

### POST /api/messages/conversations/:id/messages
`{ "content": "Hello!", "type": "text" | "image" | "file", "reply_to_id"? }`
- **Cards are made by the server:** `product`, `order_update` and `context` messages get **422** here. Share a product with `POST /api/messages/share-product` (`{ conversation_id, product_id }`), which builds the card from the real product.
- **Content:** 1–4,000 characters, trimmed. A photo (`image`) must be a `ref` the sender uploaded to this chat with `POST …/attachments` (**422** for any URL or another chat's or person's reference). Files (`file`) must be `https` links. The response and the `new_message` event carry the photo as a 1-hour signed link.
- **Replies:** `reply_to_id` must be a message in the same chat.
- **Who can post:** in a channel, only admins post. A one-to-one chat stops while either person blocks the other.
- **On send:** updates the chat list summary, emits `new_message` to the chat, and creates a `message` notification (plus web push) for every other member.

### PUT /api/messages/:id · DELETE /api/messages/:id · POST /api/messages/:id/forward
The older `/api/messages/messages/:id…` paths still work.
- **Edit:** your own text messages, within 15 minutes. The message is marked `edited`.
- **Delete for everyone:** your own messages, within 24 hours (site admins: any). The chat list summary is refreshed.
- **Forward:** `{ "target_conversation_id" }`. You must be in both chats and allowed to post in the target. Otherwise you get 404 for the source and 403 for the target.

### Reactions and pins
- **`POST /api/messages/messages/:id/reactions`** `{ "emoji" }`: any single emoji (as for posts); anything else gets `422`. A person can add several different emojis to one message. **`DELETE`** with the same body removes yours. Both return `{ reactions }`, where each emoji maps to `{ count, users }`, and send `reaction_added` / `reaction_removed` to the chat.
- **`POST` / `DELETE /api/messages/messages/:id/pin`**: any member pins or unpins a message, sending `message_pinned` / `message_unpinned`. **`GET /conversations/:id/pins`** lists up to 50 pins, newest first, with each message's `content` and `type`. The chat shows the newest pin in a bar at the top.

### Groups
- **`POST /conversations/:id/members`** `{ "user_id" }`: admins add people they could message.
- **`DELETE /conversations/:id/members/:userId`**: admins remove people. Removed people stop receiving live messages at once.
- **`POST /conversations/:id/leave`**: when the last admin leaves, the longest-standing member becomes admin.
- **`PUT /conversations/:id/members/:userId`** `{ "role": "admin" | "member" }`: admins make someone admin or take it back. A group always keeps at least one admin (`422` otherwise). Admins leave with Leave, not by removing themselves.
- **`PUT /conversations/:id`** `{ name?, description?, avatar_url? }`: admins rename the group or channel.
- **`DELETE /conversations/:id`**: admins delete the group. One-to-one chats can't be left or deleted for both people.
- **Limits and rules:** up to 256 members. In a channel only admins post. You can add only people you could message.
- **Live:** every member change, role change and rename sends `members_changed` and `conversation_updated` (`{ conversation_id }`) to each affected person's own room, including someone who was just removed.

### POST /api/messages/inquiry
"Get a quote": `{ "receiver_id", "subject"?, "body" }`. It opens (or reuses) the one-to-one chat with the business owner, under the same rules as any first message. The request shows in the owner's chat list and notifications. The buyer's email is never included.

### Block
- **`POST` / `DELETE /api/messages/block/:userId`** behave like `/api/social/block`: blocking also ends follows both ways.
- **`GET /api/messages/block/:userId`** returns `{ blocked, blocked_me }`.

### Live events (Socket.IO)
Every event with its contents and rooms: [SOCKET_EVENTS.md](SOCKET_EVENTS.md). In short:
- **Connecting:** use an access token (`auth.token`). A demo session's socket uses the demo database. A ban closes the connection, and a recovered connection is checked again.
- **Joining:** `join_conversation` (members only).
- **Typing:** `typing { conversationId, isTyping }` reaches only the chat and respects blocks. Repeats are sent at most once every 3 s.
- **Event budget (audit NB-303):** each connection may send 30 events at once, refilled at 3 per second. Events over the budget are dropped; after 100 dropped events the server closes the connection (`io server disconnect`). Conversation and business ids must be UUIDs, otherwise the event is ignored without a database query.
- **Server events, to the chat room:** `new_message`, `message_edited`, `message_deleted`, `typing_updated`.
- **Server events, to each person's own room (all their devices):** `conversation_updated` (the new list summary), `unread_changed`, `conversation_read`, `conversation_delivered`, `message_hidden`, `presence_updated`, `new_notification`.

---

## Reviews

### GET /api/reviews
List reviews. Optional: `product_id`, `reviewer_id`, `sort`, `limit`

- `sort`: `created_at`, `updated_at` or `rating`, with `-` in front for descending (default `-created_at`). Any other
  value sorts by `created_at`. `GET /api/businesses` and `GET /api/showrooms` take `created_at` and `updated_at` only.
- Here, in `GET /api/posts` and in `GET /api/admin/users`, a parameter sent twice (`?sort=a&sort=b`) counts as not sent.

### GET /api/reviews/product/:productId
Reviews of a product, newest first, a page at a time (audit NB-478).

- Without query parameters: a plain array of the first 20 reviews (the older
  answer, kept for existing clients).
- With `paged=1`, `cursor` or `limit`: `{ reviews, next_cursor }`. `limit` is
  1–100 (default 20). Pass `next_cursor` back as `cursor` for the next page;
  it is `null` on the last page. An invalid cursor returns `400`.

### GET /api/reviews/product/:productId/mine
Requires auth. The caller's own review of the product, or `null`. The product
page uses it because the person's review may not be on the first page.

### POST /api/reviews
Create or update a review. Requires auth (one review per user per product).
Verified purchase only: the reviewer needs an order for the product in status
`paid`, `confirmed`, `processing`, `shipped`, `delivered` or `completed`,
otherwise `403 REVIEW_REQUIRES_PURCHASE`. The product may be the order's own
product or any line of a cart order (`order_items`, audit NB-477). The order's
id is stored with the review. See [DECISIONS.md](../../project-brain/DECISIONS.md) (2026-11-23).

**Request:**
```json
{ "product_id": "uuid", "order_id": "uuid", "rating": 5, "comment": "Excellent quality!" }
```

---

## Referral

### GET /api/referral/my-code
Returns `{ code, referral_link, referrals, total_referred, earned }`. `referrals`
and `total_referred` are the same count (users whose `referred_by` is the caller);
`earned` sums the caller's `point_transactions.points` with a `referral:` reference.

### POST /api/referral/apply
Body `{ code }` (alias `/use`). Records `referred_by` once per user and, in one
transaction, awards 50 points to the referrer and 20 to the caller
(`point_transactions` rows plus `user_profiles.points`). 404 for an unknown or own
code, 409 when a code was already applied.

---

## Verification

### GET /api/verification
Admin only (two-factor sign-in): the review queue (NB-471), shown in Admin → Verification. Query `status`
(`pending` default, `approved`, `rejected`, `withdrawn`; anything else `422 VALIDATION_ERROR`), `limit` 1–100
(default 50), `offset`. Waiting requests come oldest first; decided ones newest first. Each row has the request
(`id, user_id, status, verification_type, reason, supporting_docs, admin_note, created_at, reviewed_at`,
`documents_deleted_at`), the person (`email, display_name, avatar_url`), `reviewed_by_email`, `has_selfie`,
`has_id_document` and `pending_total` (all waiting requests). Never the document references: open them with
`GET /api/verification/:id/documents`.

### GET /api/verification/status
Returns `{ is_verified, verification_type, verified_at, request }`, where
`request` is the caller's latest request (`id, status, verification_type,
admin_note, created_at, reviewed_at`) or `null`.

Identity documents are private (audit F-013): they are stored outside public
media and are never returned as URLs in lists. Only the owner and admins can
view them, through links that expire after 5 minutes.

Retention (audit NB-472, owner decision 2026-12-18): the daily
`verification-cleanup` job deletes a request's images
`VERIFICATION_DOC_RETENTION_DAYS` (30) days after approval or rejection,
unless an evidence hold covers the user, and deletes uploads no request points
at once they are 24 hours old. The row stays with `selfie_url` and
`id_document_url` set to `null` and `documents_deleted_at` set; the documents
endpoint then answers `{ selfie: null, id_document: null }`. Account deletion
removes the row and every file under `verification/<user id>/`.

### POST /api/verification/documents
Stores one document privately. Requires auth. `multipart/form-data` with
`kind` (`selfie` or `id`) and `file` (JPEG, PNG, WebP, HEIC/HEIF or PDF, up to
10 MB; content-signature checked). Answers `201 { ref, kind }` where `ref` is
`private:verification/<your user id>/<file>`. `503` when private storage is not configured.

### POST /api/verification/request
Body `{ verification_type, selfie_ref, id_document_ref, supporting_docs?, reason? }`.
Both references are required and must be the caller's own, from
`POST /api/verification/documents`; public URLs are refused (400). 409 while a
request is pending. After a request is approved or rejected, a new request
re-opens the same row (`verification_requests` has `UNIQUE(user_id)`), resetting
it to `pending`, and the replaced documents are deleted. Responses include
`has_selfie` / `has_id_document` instead of the references.

### POST /api/verification/withdraw
Requires auth; no body. The caller withdraws consent (owner decision
2026-12-18). A `pending` request becomes `withdrawn` (admins can no longer
approve or reject it: `409`); for an `approved` or `rejected` request the
status and badge stay. Either way the selfie, ID document and every other file
under `verification/<user id>/` are deleted at once and a
`verification.withdraw` audit row is written. Answers
`200 { success, outcome: 'withdrawn' | 'documents_deleted', documents_deleted }`;
`documents_deleted` is `false` only while an evidence hold covers the account,
and the daily job deletes the files as soon as it is released. `409` when there
is no pending request and no stored image. `GET /api/verification/status`
returns `request.has_documents` so the app knows when to offer this.

### GET /api/verification/:id/documents
For the request's owner or an admin (everyone else gets 404). Answers
`{ selfie, id_document }`, each `{ url, expires_in: 300 }` (or
`{ url, legacy: true }` for a public URL not yet moved by
`npm run migrate:verification-docs`), with `Cache-Control: private, no-store`.
Each `null` once the documents were deleted. When an admin (not the owner)
opens them, a `verification.documents_view` audit row records who, when and
whose documents, without file references.

### PUT /api/verification/:id/approve, PUT /api/verification/:id/reject
Admin only. Body `{ note? }`. Sets the status, `admin_note`, `resolved_at`,
`reviewed_at` and `reviewed_by` (the admin), and writes a `verification.approve`
or `verification.reject` audit row, all in one transaction (NB-474). Approve
works only on a `pending` request; reject on a `pending` or `approved` one, and
rejecting an approved request removes the badge (`badge_revoked: true` in the
answer and the audit row). Anything else answers `409` with the current
`status`. The badge is `user_profiles.is_verified`; `users.is_verified` is the
email check used by sign-in and password reset and is never changed by a badge
decision (before 18 Dec 2026, revoking a badge cleared it). `resolved_at` starts
the 30-day document retention. Granting a badge from the
admin screen (`POST /api/admin/verifications/:userId`) also approves that user's
pending request the same way.

### GET /api/private-files/*
Local development only: serves a private file for a signed, unexpired link
issued by the endpoint above. With a private Supabase bucket configured the
links point at Supabase and this route answers 404.

---

## Access rules for saved messages, cart, wishlist, push and the Chapa callback

Audit 2026-12-18, Medium batch 1:

- **Saved messages** (`POST /api/messages/saved/:id`, `GET /api/messages/saved`,
  NB-548): only a member of the message's chat who can still see it (not
  deleted or cleared for them) may save it; the list leaves out messages from
  chats the person left and messages they hid. Others get `404`.
- **Cart, wishlist, price alerts** (`POST /api/cart/add`, `POST /api/wishlists`,
  `POST /api/wishlists/price-alerts` and their `GET` lists, NB-476): only
  products a buyer may see — `active` or `sold_out` and not removed by a
  moderator, or the caller's own — can be added (`404` otherwise, also for a
  malformed id). Items whose product later goes private are left out of the
  lists and come back if it is published again.
- **Push** (NB-527, NB-528): `POST /api/push/subscribe` stores one row per
  browser endpoint and gives it to whoever subscribed last on that browser.
  `DELETE /api/push/unsubscribe` (body `{ endpoint }`) turns push off;
  `DELETE /api/push/subscribe` is kept as an alias for app versions already
  deployed. Signing out drops the browser's subscription. Until `migrate119`
  every subscribe answered `500` (the table had no unique endpoint).
- **Chapa callback** `GET /api/orders/chapa/verify/:tx_ref` (public, NB-553):
  answers `{ success: true, tx_ref }` only; order details come from the
  authenticated order routes.

## Who sees what: message search, pins, mutual friends, trending, polls, profile browse

Audit 2026-12-18, Medium batch 2:

- **Message search and pins** (`GET /api/messages/search`,
  `GET /api/messages/conversations/:convId/pins`, NB-549): follow the same rule
  as the chat itself. Messages deleted for the caller, from before they cleared
  the chat, or from chats they left are not found and not listed as pinned.
  The `total` count matches.
- **Mutual friends** (`GET /api/friends/mutual`, NB-481): people who blocked
  the caller, or whom the caller blocked, are left out of both lists. The
  suggestion list (`combined`) also leaves out people who turned off "appear in
  search" (`user_profiles.searchable = false`). Suggestions are bounded (NB-482):
  only the caller's 200 newest follows, and the 500 newest followers of each of
  those accounts, are read (migrate126 indexes), so they favour recent
  connections. At most 50 people are returned.
- **Trending** (`GET /api/trending`, NB-504): the shared, cached list holds only
  posts by authors whose posts are public. Each signed-in viewer then loses
  posts by people blocked either way, posts they hid and authors they muted.
  Suggested people leave out people out of search, blocked people and the
  viewer. At most 10 posts and 8 people.
- **Polls** (`POST /api/polls/:postId/vote`, `GET /api/polls/:postId/results`,
  NB-504): only someone who may see the poll post may vote or read results:
  the author's "who sees my posts" setting and blocks apply. Others get `404`.
- **Browsing profiles** (`GET /api/profiles` without `user_id` / `user_ids`,
  NB-508): leaves out people who turned off "appear in search" and people
  blocked either way, and returns at most 60 rows whatever `limit` asks for.
  A lookup by `user_id` or `user_ids` is unchanged.

## Abuse limits: uploads, stories, push, polls, verification documents

Audit 2026-12-18, Medium batch 3:

- **Who uploaded a file** (NB-576): `POST /api/upload` and `/api/upload/multiple`
  record each public file's uploader (`uploaded_files`, `migrate120`). If that
  record cannot be written, the upload fails with `500` and the file is removed.
  Deleting an account (`DELETE /api/auth/me`, `DELETE /api/admin/users/:id`)
  and the removed-content purge delete only files that the person (or the
  removed content's author) uploaded. A URL they only referenced, such as
  someone else's photo in a post, is kept.
- **Stories** (`POST /api/stories`, NB-532): `media_url` must be a file the
  caller uploaded with `POST /api/upload`. Otherwise `400`
  `STORY_MEDIA_NOT_UPLOADED`. `media_type`, if sent, must be `image` or `video`.
  The stored type comes from the checked upload. `caption` must be text.
  `POST /api/stories/:id/reactions` takes one emoji (`400` otherwise; default ❤️).
- **Push** (`POST /api/push/subscribe`, NB-529): the endpoint must be an `https`
  URL on a browser push service: `fcm.googleapis.com`,
  `updates.push.services.mozilla.com`, `*.push.apple.com` or
  `*.notify.windows.com` (more with `PUSH_EXTRA_HOSTS`). Otherwise `400`
  `PUSH_ENDPOINT_NOT_ALLOWED`. Keys must have the browser's shape (`400`
  `PUSH_KEYS_INVALID`). Each account keeps at most 10 browsers; the oldest go.
  Sending waits at most 10 s per browser, and rows stored before the check are
  dropped instead of being sent to.
- **Polls** (`POST /api/polls/:postId/vote`, NB-509): one transaction that locks
  the poll. Counts come from the votes themselves, so votes cast at the same
  moment all count. A second vote is `409` (it was sometimes `500`).
  `GET /api/polls/:postId/results` counts from the votes in every mode, so
  `poll_options` adds up to `total_votes`.
- **Verification documents** (`POST /api/verification/documents`, NB-473): at
  most 10 uploads an hour per account (`429` `DOCUMENT_UPLOAD_LIMIT`), and at most
  4 uploaded files that no request uses yet (`429`
  `TOO_MANY_UNSUBMITTED_DOCUMENTS`). Unsent files are deleted after 24 hours,
  which frees the allowance.

## Moderation cannot be bypassed: admin overrides, edits, deletes

Audit 2026-12-18, Medium batch 4:

- **Admin overrides** (NB-505): wherever an admin may act on someone else's
  post, comment, profile, notification, product, variant, coupon, showroom,
  order, delivery, return, review, story, gift offer or business data, the
  admin needs two-factor sign-in where `requireAdmin` needs it
  (`lib/adminMfa.ts`, on by default in production). Without it, the route
  answers as for any other member (`403` or `404`). Each such action writes an
  `admin.override` audit entry with the route, method and owners
  (`lib/adminOverride.ts`).
- **Content under review** (NB-506, NB-550): a post, comment or chat message
  that is reported and not yet decided, under an evidence hold or under appeal
  cannot be edited or deleted by its author. The answer is `409`
  `{ code: 'UNDER_REVIEW' }`. A removed comment answers `404` to edits. Deleting
  a chat (`DELETE /api/messages/conversations/:id`) is refused (`409`) while a
  message in it is kept. "Delete for me" still works.
- **Deleting a post or comment with a kept comment under it** (NB-506): the
  post or comment is hidden and emptied (`removed_at`,
  `removal_reason = 'author_deleted'`, text and photo cleared) instead of being
  deleted with the kept comment. Other replies go as before. The purge deletes
  it once nothing under it is kept.
- **Content check** (NB-507): post edits, new comments, comment edits and chat
  message edits get the same Clef check as new posts. Blocked text is `400`;
  flagged text is saved and an automated report is queued. If Clef is
  unavailable, the write goes through, as before.

---

## Search speed and scheduled jobs

Audit 2026-12-18, Medium batch 9 (no request or response changes):

- **Search** (NB-084): `GET /api/search` showroom and business results are
  served by indexes (migrate122) instead of reading whole tables.
- **Scheduled jobs** (NB-081): `POST /internal/jobs/:name` and the in-process
  timers share one lease per job, so a job runs on one instance at a time;
  a run already going answers `409 already_running` as before.

---

## Sessions, sign-up and outbound requests

Audit 2026-12-18, Medium batch 8:

- **Refresh rotation** (NB-079): `POST /api/auth/refresh` accepts each refresh
  token once, atomically. A token used again within 60 s answers `401`; used
  again later, it also revokes every token of that sign-in (logged as
  `auth.refresh_token_reused`). A sign-in lasts at most 30 days, then `401 {
  code: 'SESSION_EXPIRED' }`; the new cookie never outlives that limit.
- **Sign-up** (NB-078): `POST /api/auth/register` answers `201` with one
  message for every valid request (see the endpoint above).
- **Outbound requests** (NB-080): showroom data sources and business webhooks
  connect only to the address that passed the SSRF check (no DNS rebinding),
  never follow redirects, stop after 10 s and read at most 1 MiB (webhooks read
  only the status).
- **Redis** (NB-083): every command fails after 2 s instead of waiting.

---

## Billing, error reports, stories and email

Audit 2026-12-18, Medium batch 7:

- **Stripe plans** (NB-570): `customer.subscription.updated` moves the paid
  period on only for `active` or `trialing`. A failed renewal (`past_due`,
  `unpaid`) and any status the server does not know (`paused`, `incomplete`)
  keep the period that was paid for and read as `past_due`.
  `customer.subscription.deleted` ends the period at Stripe's `ended_at`.
- **Duplicate checkout** (NB-571): `POST /api/subscriptions/create` reuses the
  business's stored Stripe customer. A second subscription that completes while
  the business already pays is cancelled and refunded (reason `duplicate`) and
  audit-logged as `subscription.duplicate_cancelled`; the first is kept.
- **Error reports** (NB-340): `POST /api/devops/errors/report` scrubs emails,
  9+ digit numbers, JWTs, `Bearer`/`Basic` tokens and URL secrets from
  `message`, `name`, `stack`, `path` and `context` before storing. The browser
  reports uncaught errors and rejections only (not `console.error`), at most
  10 a page, already scrubbed.
- **Stories** (NB-305): an expired story's photo or video is deleted with it.
  A story that is reported, removed, under appeal or on hold, or that led to a
  warning or suspension in the last 180 days, is kept but no longer listed
  (NB-116). While it is kept, `DELETE /api/stories/:id` by its owner answers
  `409` `UNDER_REVIEW`; a removed story answers `404` to everyone.
- **Email** (NB-312): a Resend call is aborted after 10 s; SMTP uses one pooled
  transport with 10 s connect and 20 s socket timeouts.

---

## Money safety: confirm it is you, admin order changes, cash on delivery

Audit 2026-12-18, Medium batch 6:

- **Confirm it is you** (NB-315, NB-575): `GET /api/auth/step-up` → `{ method:
  'totp' | 'password' | 'email_code' }`; `POST /api/auth/step-up/email-code`
  (email-code accounts); `POST /api/auth/step-up { password } | { code }` →
  `{ step_up_token, expires_in: 600 }`. Five wrong answers: `429
  STEP_UP_LOCKED` for 15 minutes. Send the token as `X-Step-Up-Token`.
- **Withdrawals** (NB-315): `POST /api/wallet/withdraw` needs the token
  (`403 STEP_UP_REQUIRED`), `bank_name` (2–80 letters or digits) and
  `account_number` (6–30 digits); at most 5 a day. The person is emailed.
- **Payment accounts** (NB-575): `POST`/`PUT`/`DELETE
  /api/businesses/:id/payment-accounts…` need the token; at most 20 changes an
  hour; audit-logged; the owner is emailed the masked number.
- **Admin order changes** (NB-552): an admin who is not a party sends
  `reason` (5–500 characters) and may only set `disputed`, `cancelled`
  (offline-paid, not shipped) or `completed` (from delivered or disputed).
  Logged as `order.admin_override`.
- **Cash on delivery** (NB-551): `POST /api/orders` quantity 1–1000; at most
  10 pending per buyer and 3 per product (`429 TOO_MANY_PENDING_ORDERS`); 20 an
  hour. Pending orders not confirmed in 7 days expire and give the stock back.

---

## Sign-in and integration safety

Audit 2026-12-18, Medium batch 5:

- **Account enumeration** (NB-375): `POST /api/auth/verify-otp` answers an
  unknown address exactly like a wrong or expired code (`400`). `POST
  /api/auth/login` counts and locks unknown addresses like real ones, and says
  an account is suspended (`403`) only after the right password.
- **Lockout** (NB-375): five wrong passwords lock the address for that network
  for 15 minutes (`429`); the owner can still sign in from another network.
  Twenty wrong passwords from anywhere lock it everywhere for 15 minutes and
  email the owner. Demo and seed accounts are not locked.
- **Google sign-in nonce** (NB-330): the app first calls `POST
  /api/auth/google/nonce` → `{ nonce, expires_in: 600 }` and passes the nonce to
  Google. `POST /api/auth/google` takes `{ id_token, nonce }`; the token must
  carry the same nonce, issued by this server and not used before, else `401
  { code: 'GOOGLE_NONCE_INVALID' }`. Env `GOOGLE_NONCE_REQUIRED` (default on).
- **Telegram linking** (NB-530): `POST /api/telegram/link` → `{ url,
  expires_in: 900 }`, a one-time `t.me` link. Telegram calls `POST
  /api/telegram/webhook` (header `X-Telegram-Bot-Api-Secret-Token`, else
  `401`); only private chats are linked. `POST /api/telegram/connect` with a
  typed chat id answers `410 { code: 'TELEGRAM_LINK_REQUIRED' }`. `GET
  /api/telegram/status` adds `linking_available`, `bot_username` and
  `needs_relink`.
- **Live location** (NB-531): `POST /api/locations/update` takes `business_id`;
  an owner of several businesses must send it (`400 BUSINESS_ID_REQUIRED`), it
  must be theirs (`404`) and its own plan is checked. Other tier-gated routes
  accept the same optional `business_id`.

---

## Feature Flags

### GET /api/flags
Get all flags with effective values for current user. Requires auth.

### GET /api/flags/:name
Check a single flag for current user. Requires auth.

**Response:** `{ "flag": "personalized_feed", "enabled": false }`

### PUT /api/flags/:name
Set an admin override. **Requires admin.** Stored in the database (`app_settings` key `ff:<name>`) and kept until it is
changed or cleared; it applies on the instance that saved it at once and on every other instance within a minute
(audit NB-310; it used to live in Redis for one hour). An `FF_<NAME>` env var still wins. Audit-logged
(`feature_flag.set`).

**Request:** `{ "enabled": true, "rollout": 10 }` (`rollout` optional, a whole number 0–100).
**Errors:** `400` bad body; `404` unknown flag name (nothing is stored).

### DELETE /api/flags/:name
Clear the admin override, so the flag follows its default again. **Requires admin.** `404` for an unknown flag.
Audit-logged (`feature_flag.cleared`).

`GET /api/flags` returns, per flag, `env_override`, `admin_override` (`{enabled, rollout, updated_at}` or `null`) and
`effective`.

---

## Appeals against moderation decisions (NB-012)

Code: `backend/routes/appeals.ts`, rules in `backend/lib/appeals.ts`, tables in `backend/db/migrate101.js`.
The person a moderation decision was about (content removed, warned or suspended) can appeal it **once**,
within **180 days** of the decision. A dismissed report cannot be appealed. The generated reference marks
`/mine` and `POST /` as public because they take either kind of token below; neither works without one.

### GET /api/appeals/mine · POST /api/appeals `{ "decision_id", "statement" }`
Auth: a normal access token, **or** an appeal token from the signed-out flow (suspended accounts use this).
`/mine` returns `{ decisions: [{ id, target_type, action, reason, decided_at, appeal_deadline, target_preview, can_appeal, appeal }] }`.
`POST` answers `201 { appeal }`; `404 NOT_FOUND` (no such decision, or it is about someone else), `409 APPEAL_EXISTS`,
`422 APPEAL_WINDOW_CLOSED`, `422 NOT_APPEALABLE`, `422 STATEMENT_INVALID` (10–2,000 characters).

### POST /api/appeals/start `{ "email" }` · POST /api/appeals/verify `{ "email", "code" }`
Signed out. `start` always answers `200 { "sent": true }`; a 6-digit code (10 minutes) is emailed only when the
address has an account with an appealable decision, at most 5 an hour per address (and 10 requests per 15 minutes per IP).
`verify` answers `200 { appeal_token, expires_in: 1800 }` or `401 INVALID_CODE`; 5 wrong tries cancel a code, and
10 wrong codes in an hour answer `429 TOO_MANY_ATTEMPTS`. The appeal token is accepted only by the two routes above;
every other route refuses it (`401 INVALID_TOKEN`).

### GET /api/appeals/queue?status=pending|upheld|reversed|all · POST /api/appeals/:id/decide `{ "outcome": "upheld" | "reversed", "note" }`
Admin only. Each queue row has `can_review` and `review_blocked_reason`. The admin who made the decision cannot
review its appeal (`403 DIFFERENT_ADMIN_REQUIRED`) unless no other admin exists; that exception is stored as
`same_reviewer: true` and in the audit log, and never applies to a `child_safety` decision. A note is required
(`422 NOTE_REQUIRED`) and is sent to the person. `reversed` restores removed content (a listing comes back as a draft)
or lifts the suspension (unless another suspension still stands) or withdraws the warning. The decision gets
`appeal_pending = false`, `appeal_closed_at`, and `purge_after` = the later of 180 days after the decision and now
(none after a reversal). Audit actions: `appeal.submit`, `appeal.upheld`, `appeal.reversed`.

## Notifications

### GET /api/notifications
Your notifications, newest first: `{ notifications: [...], next_cursor }`.
- **`days=1..90`:** everything from the last N days, up to 500 (the Notifications page asks for 7).
- **`cursor=<created_at>`:** older than that; `next_cursor` is null when there's nothing more.
- **Also:** `limit` (default 20, max 200), `is_read`, `sort=unread_first`.

Notifications are kept; nothing deletes them except you (`DELETE /api/notifications/:id`) or deleting your account.

### PUT /api/notifications/read-all
Mark all notifications as read. Requires auth.

### PUT /api/notifications/:id/read
Mark one notification as read. Requires auth.

---

## Upload

### POST /api/upload
Upload a file (image). Requires auth.

**Request:** `multipart/form-data` with `file` field
**Response:** `{ "url": "https://<storage-host>/<bucket>/<key>.jpg" }` — the host depends on the active storage provider (Supabase Storage in production; R2 or `/uploads/...` locally). A file whose bytes do not match its type gets `415 { error, code: "MAGIC_BYTE_MISMATCH" }`
**Limits:** `MAX_FILE_SIZE_MB` (default 10MB); images, videos, PDFs only
**Uploader:** this route, `/multiple` and `POST /api/products/import-image` record who uploaded each file
(`uploaded_files`). If that fails, the upload fails with `500` and the file is removed.

### POST /api/upload/multiple
Upload several photos in one request (product galleries). Requires auth.

**Request:** `multipart/form-data` with up to 10 files in the `files` field
**Response:** `{ "files": [{ "url", "filename", "mimetype", "size" }] }` in the order sent
**Checks:** each file gets the same content-signature check as `POST /api/upload`; if any file fails,
nothing is stored and the answer is `415 { code: "MAGIC_BYTE_MISMATCH", index }`.
**Errors:** `400` no files or more than 10 · `413` a file over `MAX_FILE_SIZE_MB`

---

## Health

### GET /livez
Liveness: `200 {"status":"ok"}` while the process serves HTTP. No database or
Redis call. Render's health check (`render.yaml`).

### GET /readyz
Readiness: `200 {"status":"ok","checks":{"database":"connected","redis":"connected"|"not configured"}}`
when the database answers (3 s limit) and, if `REDIS_URL` is set, Redis is
connected; otherwise `503` with `"status":"unavailable"` and the same `checks`.

### GET /health
Public status check (kept for uptime monitors and tools). `ai`, `email`,
`storage`, `client_ip_forwarding` and `rate_limit_counts` are included only for
a signed-in admin (Bearer access token);
other callers get `status`, `timestamp`, `version`, `commit`, `database` and `redis`.

`commit` is the Git commit SHA this instance was built from: Render's
`RENDER_GIT_COMMIT`, or `GIT_COMMIT` baked into the Docker image as a
fallback; `null` when neither is a hex SHA (for example a local run). The
deploy workflow reads it to confirm Render switched to the commit it deployed
([CI_CD_PIPELINE.md § deploy-backend](../infrastructure/CI_CD_PIPELINE.md#4-deploy-backend)).

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-07-04T12:00:00Z",
  "version": "1.0.0",
  "commit": "b964da4439a459f02499f55e67e6017c3d59ea63",
  "services": {
    "database": "connected",
    "redis": "connected",
    "ai": "gemini",
    "email": "smtp",
    "storage": "supabase"
  }
}
```

Possible values (`backend/lib/health.ts`): `database` `connected` | `error`;
`redis` `connected` | `not configured` | the client status; `ai` the provider
name (`gemini`, `openai`, `anthropic`) or `not configured`; `email` `resend` |
`smtp` | `misconfigured` | `console`; `storage` `supabase` | `r2` | `local`;
`client_ip_forwarding` `configured` | `not configured` (whether `API_PROXY_SECRET`
is set, so rate limits see each visitor and not Vercel's address, audit NB-039);
`rate_limit_counts` `shared (Redis)` | `per instance` (with more than one
instance, `per instance` multiplies every limit by the number of instances,
NB-085).

When the database query fails the endpoint answers **503** with
`"status": "degraded"` and `"database": "error"`, so uptime monitors alert.

---

## Error Responses

Errors built with the shared helper (`backend/lib/apiError.ts`) have this shape:
```json
{ "error": "Human-readable error message", "code": "MACHINE_READABLE_CODE", "request_id": "…" }
```
`code` is stable and safe to branch on (for example `VALIDATION_ERROR`,
`NOT_FOUND`, `UNAUTHORIZED`, `FORBIDDEN`, `PLATFORM_COLLECTION_RETIRED`,
`MAGIC_BYTE_MISMATCH`, `OTP_DELIVERY_FAILED`); `request_id` appears when the
request has one (the caller's `X-Request-ID` when it matches `^[\w-]{8,64}$`,
otherwise one the server generated; also sent back in the `X-Request-ID`
response header); 422 validation errors add `fields: [{ field, message }]`.
Some older routes still answer with `{ "error" }` only, so treat `code` as
optional when reading.

| Status | Meaning |
|---|---|
| 400 | Bad request — missing or invalid fields |
| 401 | Unauthenticated — a problem with the token or account: `UNAUTHORIZED` (no token), `INVALID_TOKEN`, `TOKEN_EXPIRED`, `TOKEN_REVOKED`, `USER_NOT_FOUND`. The web app refreshes the session once on a 401. |
| 403 | Forbidden — authenticated but not authorized |
| 404 | Not found |
| 409 | Conflict — duplicate (e.g., email already registered) |
| 410 | Gone — retired route (`PLATFORM_COLLECTION_RETIRED`: wallet top-up, platform checkout) |
| 415 | Unsupported media — file content does not match its type |
| 422 | Validation error — `fields` lists each problem |
| 413 | File too large |
| 429 | Rate limited |
| 500 | Server error — check Sentry |
| 503 | Service unavailable — an optional provider (for example AI or plan billing) is not configured, or `AUTH_UNAVAILABLE`: the server could not check the token's account (for example the database is unreachable). The session is still valid; retry later and do not sign the person out. Sent by `requireAuth` and by `optionalAuth` when a token was sent. |

---

## Removed: Mewacho group collections

The Mewacho group-contribution API (groups, contributions, withdrawals, a
Stripe webhook) was removed from the code; `backend/index.ts` mounts no
`/api/mewacho` route. Collecting money on a group's behalf would contradict
the 2026-10-16 platform model, under which Nodbusiness never holds funds
(`docs/decisions/platform-model-decisions.md`). The `mewacho_*` tables are
still created by `migrate26.js` but are unused (see `docs/architecture/ERD.md`).
