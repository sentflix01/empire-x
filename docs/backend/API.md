# Nodbusiness — API Documentation

Last reviewed: 2026-12-09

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
**Response 201:**
```json
{ "message": "Registration successful. Check your email for the verification code.", "userId": "uuid" }
```
**Response 200** (email already registered but never verified):
```json
{ "message": "Your account is awaiting verification. A new verification code has been sent.", "pendingVerification": true }
```
Re-registering an unverified email replaces its password and name with the new request's,
so only the person who can read the inbox ends up controlling the account.

**Errors:** 422 (missing fields, password rules, date of birth, Terms, `AGE_REQUIREMENT`), 403 (account suspended), 409 (verified account with this email exists), 503 (`OTP_DELIVERY_FAILED`)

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

### DELETE /api/auth/me
"Delete my account". Requires auth. Body `{ confirm: "DELETE", password? }`;
`password` is required when the account has one. Anonymizes the account and
keeps financial records (see `docs/decisions/account-deletion-decisions.md`).
Errors: 422 without the confirmation or with a wrong password, 403 demo account,
409 `WALLET_BALANCE` / `OPEN_ORDERS` / last admin.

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
- `feed=true` — smart feed (recent + popular + random)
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
Get comments for a post. Public.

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
Optional: `buyer_id`, `seller_id`, `status`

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

### PUT /api/orders/:id
Update order status. Requires auth (buyer, seller, or admin).

**Request:** `{ "status": "completed" }`
**Status values:** `pending | awaiting_payment | payment_reported | paid | confirmed | processing | shipped | delivered | completed | cancelled | expired`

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

### POST /api/direct-orders/requests
Public (optional auth), same rate limit as orders. **Request to order** a website item that is
not a catalogue product (a service, package or best seller typed into a website section).
```json
{ "showroom_id | business_id | seller_id": "uuid", "item_title": "Delivery", "quantity": 1,
  "buyer_name": "Abebe", "buyer_phone": "+251911000000", "buyer_email": "buyer@example.com",
  "delivery_address": "optional", "notes": "optional" }
```
The item must appear (by name, case-insensitive) in that seller's published site, Business
profile or profile business sections; otherwise **404**. **201:** `{ order, access_token,
order_url, business, payment_accounts }` with `status: "requested"`, no price, and
`listed_price_text` (the price shown on the website). The private link is emailed. A request
without an answer expires after 7 days. **422:** invalid contact details, or requesting from
your own business.

### POST /api/direct-orders/:id/set-price `{ "unit_price": 150 }`
Seller or admin only. Confirms a `requested` order at that unit price (total = price ×
quantity), moves it to `awaiting_payment` with a new 7-day payment window, and tells the buyer.
**409 `NO_PAYMENT_ACCOUNTS`:** add a payment account first. **409:** not a request.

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
  "partnership_code": "optional"
}
```
**201:** `{ order, access_token, order_url, business, payment_accounts }`. The order starts as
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
**409:** the order is no longer open. **503 `RECEIPTS_UNAVAILABLE`:** a receipt was sent but no
private bucket is configured.

### POST /api/direct-orders/:id/confirm-payment
Seller or admin only. Moves an open order to `paid`. Anyone else gets `404`.

### POST /api/direct-orders/:id/reject-payment
Seller or admin only. Moves `payment_reported` back to `awaiting_payment` and tells the buyer.

### GET /api/direct-orders/link/:token/receipt, GET /api/direct-orders/:id/receipt
Returns a short-lived signed URL, `{ "url": "..." }`, for the buyer (by link) or the seller/admin.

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

A business is `public` (default) or `private`, set with `visibility` on
`POST /api/businesses` and `PUT /api/businesses/:id` (any other value returns
`422`). See [platform model decisions](../decisions/platform-model-decisions.md) §7.5.

**Private businesses.** For a signed-out request:
- Direct reads return `401 { code: "SIGN_IN_REQUIRED" }`: site by slug or id, business, product, checkout-info and `POST /api/direct-orders`.
- Lists and other surfaces leave them out: showrooms, businesses, products, reviews, variants, search, maps, live location, trending and the sitemap.
- Link previews return `404`.

Signed-in users, owners and admins see private businesses as usual.

**Personal content needs sign-in.** For a signed-out request:
- `/api/posts` (feed, post, comments) and hashtag posts return only announcement posts of live, public business sites. Any other post returns `401 SIGN_IN_REQUIRED`.
- Profiles return only business profiles whose owner has a public business. Personal profiles return `401`, and lists leave them out.
- Search, maps and trending return no people or personal posts.
- Stories, poll results and `/api/profile-partnerships/profile/:userId` return `401`.

For everyone, an announcement post is hidden once its site is unpublished, expired or hidden by a lapsed subscription.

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
- `sort=nearest` needs `lat` and `lon` (`400` otherwise): businesses with a map pin by distance, then those without a pin, newest first. `sort=recent` (default): newest first.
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
- **Unpublish:** `PUT { status: 'archived' }`; visitors get 404, the owner still sees it, nothing expires. **Publish again:** `PUT { status: 'published' }`, with the same plan check.

### GET /api/showrooms/slug/:slug
Published, unexpired sites only. Counts a view for visitors, not for the owner.

### DELETE /api/showrooms/:id
Owner or admin; permanent.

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
- Guests get no people or posts, and no private businesses.

## Scheduled jobs (internal)

### POST /api/internal/jobs/:name
Runs one scheduled job now. `.github/workflows/scheduled-jobs.yml` calls them because the
backend host sleeps when idle:

| Cadence | Jobs |
|---|---|
| Every 15 minutes | `subscription-lifecycle`, `direct-order-expiry`, `stories-cleanup`, `auth-state-cleanup`, `business-deletions`, `alert-checks` (evaluate alert thresholds; page every admin about SEV1 hourly and about a stale or missing backup daily) |
| Daily, 01:23 UTC | `database-backup` (skips when the last successful backup is under 23 h old), `showroom-digests`, `moderation-purge` (deletes moderator-removed content 180 days after the decision or a closed appeal, unless an evidence hold keeps it) |
| By hand | `feed-ticker-backfill`, `demo-spotlight-carousel`, `demo-spotlight-refresh` |

Returns `404` unless `JOBS_SECRET` (32+ characters) is set; needs
`Authorization: Bearer <JOBS_SECRET>` (otherwise `401`). A run holds a lease row in
`job_leases` (migrate98) that expires on its own; while it is held, another call answers
`409 { status: "already_running", running_for_s }`. `500` without details on failure.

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
A privately stored photo comes back with `content` set to a link signed at read time and `media_expires_at`: valid 1 hour for members, 60 seconds for a site admin who is not in the chat (moderator view). If a link cannot be made, the message has `content: null` and `media_unavailable: true`. The `private:` reference never leaves the server. Photos sent before private chat photos may still be public `https` links until `npm run migrate:chat-photos` moves them.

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
- **Connecting:** use an access token (`auth.token`). A demo session's socket uses the demo database. A ban closes the connection, and a recovered connection is checked again.
- **Joining:** `join_conversation` (members only).
- **Typing:** `typing { conversationId, isTyping }` reaches only the chat and respects blocks. Repeats are sent at most once every 3 s.
- **Server events, to the chat room:** `new_message`, `message_edited`, `message_deleted`, `typing_updated`.
- **Server events, to each person's own room (all their devices):** `conversation_updated` (the new list summary), `unread_changed`, `conversation_read`, `conversation_delivered`, `message_hidden`, `presence_updated`, `new_notification`.

---

## Reviews

### GET /api/reviews
List reviews. Optional: `product_id`, `reviewer_id`, `sort`, `limit`

### GET /api/reviews/product/:productId
Get all reviews for a product.

### POST /api/reviews
Create or update a review. Requires auth (one review per user per product).
Verified purchase only: the reviewer needs an order for the product in status
`paid`, `confirmed`, `processing`, `shipped`, `delivered` or `completed`,
otherwise `403 REVIEW_REQUIRES_PURCHASE`. The order's id is stored with the
review. See [DECISIONS.md](../../project-brain/DECISIONS.md) (2026-11-23).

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

### GET /api/verification/status
Returns `{ is_verified, verification_type, verified_at, request }`, where
`request` is the caller's latest request (`id, status, verification_type,
admin_note, created_at, reviewed_at`) or `null`.

Identity documents are private (audit F-013): they are stored outside public
media and are never returned as URLs in lists. Only the owner and admins can
view them, through links that expire after 5 minutes.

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

### GET /api/verification/:id/documents
For the request's owner or an admin (everyone else gets 404). Answers
`{ selfie, id_document }`, each `{ url, expires_in: 300 }` (or
`{ url, legacy: true }` for a public URL not yet moved by
`npm run migrate:verification-docs`), with `Cache-Control: private, no-store`.

### GET /api/private-files/*
Local development only: serves a private file for a signed, unexpired link
issued by the endpoint above. With a private Supabase bucket configured the
links point at Supabase and this route answers 404.

---

## Feature Flags

### GET /api/flags
Get all flags with effective values for current user. Requires auth.

### GET /api/flags/:name
Check a single flag for current user. Requires auth.

**Response:** `{ "flag": "personalized_feed", "enabled": false }`

### PUT /api/flags/:name
Update a flag in Redis. **Requires admin.**

**Request:** `{ "enabled": true, "rollout": 10 }`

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
Public status check (kept for uptime monitors and tools). `ai`, `email` and
`storage` are included only for a signed-in admin (Bearer access token);
other callers get `status`, `timestamp`, `version`, `database` and `redis`.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-07-04T12:00:00Z",
  "version": "1.0.0",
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
`smtp` | `misconfigured` | `console`; `storage` `supabase` | `r2` | `local`.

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
