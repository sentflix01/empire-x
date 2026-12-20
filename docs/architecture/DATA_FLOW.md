# Nodbusiness — Data Flow Diagrams

> How data moves through the system for key user journeys.
> Last updated: 2026-12-09 (network path note); 2026-12-05 (auth, order and search flows); other sections August 2026

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| API | Application Programming Interface |
| JWT | JSON Web Token |
| DB | Database |
| OTP | One-Time Password |
| PII | Personally Identifiable Information |
| CDN | Content Delivery Network |
| WS | WebSocket |
| GPS | Global Positioning System |
| UUID | Universally Unique Identifier |
| TTL | Time to Live |
| HMAC | Hash-based Message Authentication Code |

---

## 1. Authentication Flow

> **Network path (all flows, added 2026-12-09, audit NB-100):** the browser
> sends every REST call, `/api/auth/*` included, to its own origin; Vercel
> rewrites `/api/*` to the Render backend (`frontend-next/next.config.ts`),
> so the refresh cookie is first-party. Socket.IO (section 3) connects
> directly to the Render URL. A `demo_session` cookie routes the request to
> the Demo database. Diagram and reasons:
> [C4.md, Level 2](C4.md#level-2--containers-and-request-paths-mermaid) and ADR-019.

```text
User enters email/password
         │
         ▼
POST /api/auth/login
         │
         ├─ bcrypt.compare() against the stored hash
         │
         ├─ Check is_banned = false (and MFA: if enabled, return a short-lived
         │   mfa token and finish at the MFA verify step)
         │
         ├─ Sign access token: JWT HS256 with JWT_SECRET, 15 min expiry
         │   payload: { sub: userId, email, role, ... }, jti = uuid
         │
         ├─ Sign refresh token: JWT HS256, type 'refresh',
         │   JWT_REFRESH_EXPIRES_IN (default 7d), set as the HttpOnly
         │   `refresh_token` cookie (Secure; SameSite lax or none).
         │   Carries fam (sign-in session) and auth_time; each one
         │   works once, reuse revokes the session, 30-day maximum
         │
         └─ Return { access_token, user }
                  │
                  ▼
         Frontend (lib/api/client.ts):
         → access token held in memory only (never localStorage)
         → sets the non-secret `nb_auth=1` hint cookie for the middleware
                  │
                  ▼
         On 401 the client calls POST /api/auth/refresh once
         (the browser sends the refresh cookie) and retries the request.
         Revoked tokens are checked by jti (Redis when configured,
         otherwise Postgres) in middleware/auth.ts.
                  │
                  ▼
         AuthContext provides { user, isAuthenticated };
         the Zustand store keeps the session in sessionStorage.
```

Sources: `backend/routes/auth.ts` (token signing ~L135-170, `/refresh`),
`backend/middleware/auth.ts`, `frontend-next/lib/api/client.ts`.

---

## 2. Order Flow: Pay the Seller Directly

Nodbusiness never holds customer funds and takes no commission (decision
2026-10-16, [platform-model-decisions.md §1–2](../decisions/platform-model-decisions.md)).
Code: `backend/routes/directOrders.ts` (`/api/direct-orders`).

```text
Buyer (guest or signed in) clicks "Buy"
         │
GET /api/direct-orders/checkout-info?product_id=…
         └─ Returns the business details and the seller's own payment
            accounts (business_payment_accounts); no platform account
         │
POST /api/direct-orders            (rate-limited per IP for guests)
         ├─ Load product from DB (prices NEVER from client)
         ├─ INSERT order: status = 'awaiting_payment', payment_provider = 'direct',
         │  payment_expires_at = now + 7 days
         ├─ reserveOrderInventory() in the same transaction
         └─ Return { order, access_token, order_url }
            (guest link token; only its SHA-256 hash is stored)
                  │
                  ▼
         Buyer pays the seller outside Nodbusiness
         (bank transfer, mobile money, cash)
                  │
                  ▼
POST /api/direct-orders/link/:token/report-payment   (guest)
POST /api/direct-orders/:id/report-payment           (signed in)
         ├─ Optional reference + receipt (stored privately)
         ├─ UPDATE orders SET status = 'payment_reported'
         └─ In-app notification + socket event to the seller
                  │
                  ▼
Seller: POST /api/direct-orders/:id/confirm-payment → status = 'paid'
        POST /api/direct-orders/:id/reject-payment  → back to 'awaiting_payment'
         │
Unconfirmed orders expire after 7 days ('expired'); reserved stock is released.
```

> **Retired:** the Stripe/Chapa order checkout (`POST /api/orders/checkout/session`,
> `/checkout/chapa`) and its webhook-driven `collectCommission()` step return
> **410 Gone** through `backend/middleware/platformCollectionRetired.ts`.
> Stripe and Chapa remain only for business subscriptions.

---

## 3. Real-Time Message Flow

```text
User A types message in ChatRoom.tsx
         │
         ▼
handleSend() → optimistic UI update
         │
POST /api/messages/conversations/:convId/messages
         │
         ├─ Verify participant
         ├─ Check block status
         ├─ INSERT message to DB
         ├─ UPDATE conversations SET last_message
         ├─ emitNewMessage(convId, message)
         │         │
         │         ▼
         │   socket.to(`conv:${convId}`).emit('new_message', msg)
         │         │
         │         ▼
         │   User B's ChatRoom receives 'new_message'
         │   → setMessages(prev => [...prev, msg])
         │   → bottomRef.current.scrollIntoView()
         │
         ├─ For each recipient:
         │   INSERT notification (type: 'message')
         │   emitNotification(recipientId, notif)
         │   sendPushToUser(recipientId, ...)
         │
         └─ Return 201 { message }
                  │
                  ▼
         Temp message replaced with server message
         (tempId swapped for real UUID)
```

---

## 4. Feed Loading Flow

Source: `backend/routes/posts.ts` (`GET /api/posts?feed=true`).

```text
User opens Home page
         │
GET /api/posts?feed=true&limit=15            (no cursor on the first page)
         │
         ├─ Snapshot time = now; only posts created before it are scored
         ├─ Score each post:
         │     social_boost      30 if the author is someone you follow
         │   + recency_score     168 − hours since posting (floor 0)
         │   + engagement_score  like_count × 0.4 + comment_count × 0.3
         ├─ Hide blocked/muted authors and "not interested" posts
         └─ ORDER BY score DESC, created_at DESC, id DESC  LIMIT 15
                  │
                  ▼
         { posts: [...], next_cursor: "<snapshot ISO>|15" }  (null on the last page)
                  │
         (user scrolls to sentinel) → IntersectionObserver → loadMore()
                  │
GET /api/posts?feed=true&limit=15&cursor=<snapshot ISO>|15
         │
         └─ Same snapshot, next 15 → append (dedup by id)
```

Other lists (`feed` not set, e.g. a profile's posts) use a time-ordered keyset
cursor (`cursor` = the last `created_at`). `GET /api/feed/businesses` is a
separate business-discovery feed in `backend/routes/feed.ts`.

**Text description:** the home feed ranks posts by follow boost + recency +
engagement against a fixed snapshot time, and pages with a `snapshot|offset`
cursor so posts are not skipped or repeated.

---

## 5. Notification Delivery Flow

```text
Any server-side event (message, like, comment, order)
         │
         ├─ INSERT INTO notifications
         │
         ├─ emitNotification(userId, notif)
         │       │
         │       ▼
         │   socket.to(`user:${userId}`).emit('new_notification', notif)
         │       │
         │       ▼
         │   AppLayout's socket listener:
         │   if (notif.type === 'message') setUnreadMessages(c => c+1)
         │   else setUnreadCount(c => c+1)
         │   toast(notif.title, ...)
         │
         └─ sendPushToUser(userId, title, body, link)
                 │
                 ▼
         Push subscription fetched from DB
         webpush.sendNotification(subscription, payload)
                 │
                 ▼
         Service worker receives push
         → showNotification() in sw.js
         → User sees notification on their device
           (even when app is closed)
```

---

## 6. File Upload Flow

Source: `backend/middleware/upload.ts`, `backend/routes/upload.ts`.

```text
User selects a file in an upload component
         │
         ▼
POST /api/upload (multipart/form-data)
         │
         ├─ Multer: extension + MIME allowlist (JPEG, PNG, GIF, WebP, AVIF, HEIC,
         │  PDF, MP4, WebM, MOV; no SVG); size limit MAX_FILE_SIZE_MB (default 10)
         ├─ Magic-byte check of the first bytes → 415 MAGIC_BYTE_MISMATCH if the
         │  content does not match the declared type
         │
         ├─ 1. Supabase Storage configured (SUPABASE_URL, SUPABASE_STORAGE_KEY,
         │     SUPABASE_BUCKET)?  → upload, return its public URL   ← production
         ├─ 2. else Cloudflare R2 configured (R2_*)?  → upload to R2
         └─ 3. else local disk /uploads/ (development only; not durable on Render)
                  │
                  ▼
         Response: { url } — Cache-Control: public, max-age=31536000
         Frontend stores the URL; it is saved to the DB on form submit
```

Demo sessions upload to a separate private bucket (`DEMO_SUPABASE_BUCKET`).
Direct-order payment receipts are private files served through short-lived
signed links, not through this public flow.

**Text description:** uploads are type- and content-checked, then stored in the
first configured provider in the order Supabase Storage, Cloudflare R2, local
disk.

---

## 7. Search Flow

```text
User types in search box (debounced)
         │
         ▼
GET /api/search?q=coffee&type=all&sort=relevance
   type ∈ all | users | products | showrooms | businesses | posts
   sort ∈ relevance | recent | distance | price_asc | price_desc
         │
         ├─ Validate: q.trim().length >= 2 (else 400)
         │
         ├─ Parse lat/lon/radius (optional), price_min/price_max
         │
         ├─ Per requested type:
         │   ├─ q ≥ 3 chars → Postgres full-text search
         │   │   (search_vector @@ to_tsquery, ranked by ts_rank; GIN
         │   │   indexes from migrate32)
         │   └─ otherwise, or if FTS fails → ILIKE fallback
         │   Users, products, showrooms (published, not expired),
         │   businesses, posts; seed filters apply. Signed-out
         │   guests get public businesses only (no people or posts)
         │
         ├─ Attach distance when coordinates are given
         │
         └─ Return { users, products, showrooms, businesses, posts }
                  │
                  ▼
         The search page renders results by active tab
```

Source: `backend/routes/search.ts`. There are no task, job or event
results; those features do not exist in the code.

---

## 8. Socket.IO Room Architecture

```text
Connection established:
├─ JWT verified in socket middleware
├─ socket.join(`user:${userId}`)    ← personal room (notifications)
└─ socket.user = { id, email, role }

On 'join_conversation' event:
├─ Verify user is participant
└─ socket.join(`conv:${conversationId}`)   ← conversation room

Room usage:
├─ `user:${userId}`:
│   ← emitNotification() — personal notifications
│   ← order/payment events
│   ← direct messages
│
└─ `conv:${conversationId}`:
    ← emitNewMessage() — chat messages
    ← emitMessageEdited() — edit events
    ← emitMessageDeleted() — delete events
    ← typing indicators
```
