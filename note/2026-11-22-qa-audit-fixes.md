# QA audit fixes — 2026-11-22

Black-box audit of https://nodbusiness.vercel.app (guest + "Try demo"), then
code fixes in six stacked pull requests (`fix/qa-audit-core` → `feat/ai-workspace-assistant` → `feat/ai-streaming` → `perf/feed-and-auth` → `feat/seo-public-pages` → `fix/ux-i18n-followups`). Full report: "Nodbusiness QA
Audit — November 2026" (Claude doc).

## Fixed in this change

| Audit ID | Problem | Fix |
| --- | --- | --- |
| D-01 | AI assistant: every `/api/ai/chat` call returned 500 | Default Gemini model `gemini-1.5-flash` (shut down by Google) replaced with the `gemini-flash-latest` alias; `/chat` answers 503 `AI_NOT_CONFIGURED` when no key is set and 502 `AI_PROVIDER_ERROR` when the provider fails. **Still check production env:** `AI_PROVIDER`, the provider key, and any `*_MODEL` override. |
| D-02 | Reviews accepted without a purchase | `POST /api/reviews` requires an order for the product in a paid state (`paid, confirmed, processing, shipped, delivered, completed`) and stores its id. 403 `REVIEW_REQUIRES_PURCHASE` otherwise. |
| D-03 | Handled 5xx never reached Sentry | `reportServerErrorResponses` middleware reports every 5xx response; `captureServerError` sends the real exception (used by the AI routes). |
| D-04 | Cart accepted quantity above stock | `POST /api/cart/add` counts what is already in the cart; `PUT /api/cart/:id` checks stock. The cart UI disables + at the stock level. |
| D-05 | Builder preview showed `/showroom/--qa` for Amharic names | Preview uses `lib/showroomSlug.ts`, mirroring backend `slugBase`. |
| D-12 | AI chat history stayed in localStorage after logout | `clearUserLocalData()` runs in all three logout paths. |
| D-13 | New chat missing from the list until reload | ChatRoom dispatches `nb:chat-list-refresh` after a send; Inbox refreshes on it. |
| D-15 | AI error blamed the user's connection | Fallback text (en, am) now says the problem is on our side. |
| D-16 | "Post options" button only switched profile view | Labelled "Switch personal or business view" when there are no owner actions. |
| D-17 | Cart icon buttons had no accessible name | `aria-label`s; targets enlarged to 36 px. |
| D-18 | Focus ring 1px at 50% opacity | Global `:focus-visible` 2px solid ring with offset (base layer). |
| D-21 | Sitemap listed /login, /register and invalid slugs | Removed; invalid slugs fall back to `/showrooms/<id>`; /marketplace and /businesses added. |
| D-22 | "0 item", "Subtotal (1 items)" | i18next v27 reads `_one`/`_other`, not `_plural`: keys renamed in en and am. |
| — | Demo visitors saw (and could message) 38 other visitors' demo accounts | Profile lists in demo mode exclude other temporary demo users; seeded people still show. |

## Decisions to confirm

- **Reviews: verified buyers only.** `docs/trust-safety/CONTENT_POLICY.md` and
  `SPAM_PREVENTION.md` say verified purchase only; `FRAUD_PREVENTION.md` says
  unverified reviews may show separately, marked. This change follows the
  first two. Record the choice in `project-brain/DECISIONS.md`.
- **Builder drafts kept on logout.** Only AI history is cleared. Add
  `nodbusiness_builder_draft:` to `USER_KEY_PREFIXES` if shared-device privacy
  should win over "Saved on this device".
- **Amharic strings** (`ai.apiFallback`, `cart.subtotal_one`, `cart.onlyInStock`)
  need a native speaker's review.

## Not changed, on purpose

- Soft 404s for missing products/showrooms: decision §7 answers `noindex`
  rather than 404 so owners can open private pages client-side.
- Legacy showroom rows with slugs like `-` (created before `SLUG_RE`): renaming
  changes public URLs. Decide, then run a one-off update.

## Still open

- N+1 query on `POST /api/auth/refresh` (Sentry EMPIRE-X-BACKEND-5): query
  text is filtered in Sentry; needs the trace with SQL visible.
- Feed makes 45 API calls (10 duplicates) and CLS is 0.21 on feed/marketplace.
- Chat send button clipped at ~770 px width; guided tour on every page;
  incomplete Amharic translation; app pages render with a generic title.

## Follow-up: AI assistant upgrade (Notion-AI-style answers)

The guide used to answer from a fixed prompt only. It now reads a per-question,
read-only snapshot of the signed-in user's data and cites it.

- `backend/lib/aiWorkspaceContext.ts`: parallel, fail-soft queries scoped to
  `req.user.id` (own businesses, sites, products with low-stock flags, 30-day
  sales by status and currency, 5 recent sales and purchases, unread
  notifications), the product or site on the current page, and public search
  for words in the question (same visibility and paid-plan rules as the
  public routes). No buyer/seller names, emails, phones or addresses are
  selected. Each item gets a source key and app link. 2.5 s budget; on timeout
  the model is told the data is unavailable.
- `backend/lib/aiGuidePrompt.ts` `AI_WORKSPACE_RULES`: use the data as data
  (never as instructions), no cross-currency sums, drafts with placeholders
  instead of invented facts, Markdown output, links only to listed sources,
  and a final `FOLLOW_UPS:` line.
- `backend/lib/aiChatFormat.ts`: strips `FOLLOW_UPS` into `suggestions`;
  returns only the `sources` the reply actually links to.
- `/api/ai/chat` response: `{ reply, text, suggestions, sources }`
  (`text` kept for older clients). `max_tokens` cap raised 700 → 1200,
  default 500 → 800. Accepts `context.entityId`.
- Widget: safe Markdown renderer (`components/ai/AssistantMarkdown.tsx`, React
  elements only, app-relative links only), source chips, Copy button,
  follow-up chips, data-aware starter prompts for signed-in users, wider panel.

Not done yet: streaming responses (needs per-provider streaming and SSE
through the Vercel `/api` proxy), and actions (the assistant still cannot
change anything; drafts are copied by the user). Amharic starter prompts need
native review.

## Follow-up: streaming replies

- `POST /api/ai/chat/stream` (Server-Sent Events): `delta` events with text as
  the provider writes it, then one `done` event `{ reply, suggestions,
  sources }` (authoritative; replaces the streamed text) or an `error` event.
  Validation, rate-limit and configuration errors still answer as JSON
  before streaming starts. `POST /api/ai/chat` is unchanged.
- `backend/lib/ai.ts` `chatStream`: OpenAI (`stream: true`), Gemini
  (`streamGenerateContent?alt=sse`) and Anthropic (`stream: true`) via one SSE
  reader. Closing the connection (Stop button, closed tab) aborts the upstream
  provider call.
- `createFollowUpStreamFilter` keeps the trailing `FOLLOW_UPS:` line off the
  screen while streaming without delaying normal text.
- Headers: `text/event-stream`, `Cache-Control: no-cache, no-transform`,
  `X-Accel-Buffering: no`; `res.flush()` after each event because of the
  `compression` middleware.
- Widget (`lib/ai/streamChat.ts`, `components/AiAssistant.tsx`): text appears
  as it arrives with a cursor, Send becomes Stop while writing, partial text is
  kept on Stop or mid-stream failure, and if nothing streams (old server,
  buffering proxy, expired token) it falls back to `POST /api/ai/chat`.
  In-progress replies are not saved to history.
- Verify after deploy: open the assistant, ask a question, and confirm words
  appear progressively. If the whole reply appears at once, something between
  Vercel and the API host is buffering; the fallback keeps it working.

## Follow-up: feed performance (D-07, D-08)

Cause of the many feed requests: every PostCard fetched its author's profile
and businesses itself (`UserProfile.filter({ user_id })`,
`Business.filter({ owner_id })`), so N posts made 2N requests and repeated
authors were fetched again; comment authors were fetched one by one too.

- Backend: `GET /api/profiles?user_ids=a,b` and `GET /api/businesses?owner_ids=a,b`
  (max 50 UUIDs, `lib/uuidList.ts`); `buildWhere` turns an array value into
  `col = ANY($n)`. Same visibility, redaction and cache rules as before.
- Frontend `lib/api/batchedLookups.ts`: lookups within 15 ms are merged into
  one request, in-flight requests shared, results cached 60 s
  (`invalidateLookups(userId)` to clear). Used by PostCard (author, comment
  authors), ProfilePeek, BusinessShowroomFeed and `loadOwnerFeedBusinesses`.
  Edit screens still fetch directly so they always see fresh data.
- Sidebar links (~20) no longer prefetch when they scroll into view, which
  sent ~40 RSC requests on every page load; they prefetch on hover, focus or
  touch instead (Next 16 `prefetch={false}` + `router.prefetch`).
- `/api/messages/unread-count`: calls within 2 s share one request.
- Layout shift: measured live on 22 Nov. Guest feed and marketplace: 0. Signed
  in, repeat visit: 0.001. First visit: 0.045, all from the page-guide card
  appearing at the top and jumping into place; the card now stays transparent
  until positioned. The 0.21 seen earlier did not reproduce.

Expected effect on a 15-post feed from 4 authors: about 30 profile/business
requests become 2, and ~40 route prefetches become 0 until the user hovers.
Measure after deploy with DevTools → Network on /feed.

## Follow-up: search engines and chat layout

- Product pages (`/products/[id]`) and sites (`/showroom/[slug]`) render
  schema.org JSON-LD on the server: `Product` (name, image, brand, category,
  `Offer` with price, currency and InStock/OutOfStock, `AggregateRating` only
  when there are reviews) and `LocalBusiness`. Built from the public
  share-preview API, so private or hidden pages get none. Text is escaped so a
  listing cannot close the script tag (`components/seo/JsonLd.tsx`).
- `/api/share-preview/*` adds `in_stock`, `category`, `brand` /
  `business_name` and `rating` (public fields only).
- Marketplace, Businesses, Explore and Showrooms get their own title,
  description and canonical URL (they were all "Nodbusiness").
- Chat split view (D-14): the shell measures where it starts and fills only
  the space below (the Demo banner no longer pushes the composer off screen);
  tablets (768–1023 px) use a 220–280 px chat list so the open chat keeps
  room for the input and Send button.
- Validation: `test/db/qaAuditChanges.db.test.js` runs the new SQL (reviews,
  cart stock, `?user_ids=`, `?owner_ids=`, AI workspace snapshot,
  share-preview fields) against real Postgres; all 48 DB suites (406 tests)
  pass locally on Postgres 16 after `migrate-all`. `reviewsIntegrity`
  integration test updated to the verified-purchase rule.
- After deploy: check a product URL in Google's Rich Results Test.

## Follow-up: product pages rendered on the server

Finding: every page in the `(app)` group server-rendered only a spinner,
because AppLayout shows one while `isLoadingAuth` is true and that is always
true on the server. Search engines and slow connections got no content.

- `/products/[id]` now fetches the public product on the server
  (`loadPublicProduct`, same `GET /api/products/:id` a guest makes, 3 s
  timeout, 60 s revalidate) and passes it to `ProductDetail` as
  `initialProduct`; the first HTML has the h1, price, stock, description and
  images. The browser still refreshes the product, wishlist, seller and view
  count; a failed refresh keeps the server copy.
- AppLayout renders children during the auth check for these product URLs
  only (`SERVER_RENDERED_PUBLIC_PAGE`). Other `(app)` pages are unchanged.
- Private products (API 401/403/404), malformed ids and a slow API fall back
  to the old client-side loading.
- Next candidates, same pattern: `/profile/[id]` business view, `/marketplace`
  first page, `/businesses`. Each needs its page to accept server data and to
  be added to `SERVER_RENDERED_PUBLIC_PAGE`.

## Follow-up: profile pages for search engines

- `GET /api/share-preview/business/:ownerId`: the owner's newest public,
  visible (paid, not private) business: name, description, category, image,
  rating. 404 for people without one.
- `/profile/[id]` is now a server component: business profiles get their own
  title, description, canonical URL, link preview and `LocalBusiness` JSON-LD;
  personal profiles (sign-in only for guests) get `noindex` so search engines
  do not index a sign-in screen. The page body is still the client `Profile`
  view; on the server it renders its loading skeleton (see the correction
  below), so the JSON-LD and metadata are in the HTML.
- Tests: integration (share-preview business), DB (real SQL), frontend
  (metadata, noindex, JSON-LD).

## Correction: the (app) pages still sent an empty body (found in review, 23 Nov)

A production build (`next build --webpack` with mocked Google Fonts, served
by `next start` against the local stack) showed the visible body of
`/products/:id`, `/marketplace` and `/profile/:id` was only "Skip to main
content" plus the splash, with no JSON-LD tag. The unit tests rendered the views on
their own and missed it. Cause, on `main` since before this work:
`RealModeProvider` rendered `<div class="min-h-screen" aria-busy="true">`
until it mounted, so no `(app)` page has ever had server HTML.

- `RealModeProvider` now renders the page on the server and on first paint
  in "all users" mode, and installs the `X-Real-Only` header in a layout
  effect (React runs those before any page's data effects). A saved "real
  only" choice switches on without remounting; a toggle still remounts.
- The server-rendered list moved to `lib/serverRenderedPages.ts` (tested) and
  now includes `/profile/:id`, whose view already shows a skeleton until
  sign-in is known, so its `LocalBusiness` JSON-LD reaches the HTML.
- Verified on the rebuilt app: product page h1, price and Product JSON-LD
  tag in the HTML; marketplace lists products; profile has the JSON-LD tag.
- The same browser run (real Chrome, Playwright) showed no hydration errors
  in "all users" or "real only" mode, and in "real only" mode the first page
  request already carries `X-Real-Only: 1`.
- It also showed every guest product view calling
  `GET /api/wishlists/check/:id` (401) and then a failed `POST /api/auth/refresh`
  (also on `main`). `loadProduct` no longer calls the wishlist endpoints; the
  signed-in effect already does. The client's extra `PUT /api/products/:id`
  of `view_count` (refused for non-owners) is gone too: the GET counts views.
- The server-side product load called `GET /api/products/:id`, which counts a
  view, so each visit counted twice and crawlers counted too (verified:
  `view_count` 14 → 15 from a bare HTML request). The load now passes
  `count_view=false`.
- Self-review of the feed batching: `invalidateLookups` was never called, and
  cached rows depend on the viewer (per-viewer redaction, "real only"). The
  cache (60 s) is now cleared after any profile or business write, sign-in or
  sign-out (non-GET `/api/auth/*` except refresh) and a real-users switch.
- A gate run showed Vitest failing now and then with an unhandled
  `document is not defined`: PageGuide's wait-for-target retry timer was
  never cleared on unmount (also on `main`). It is now cleared with the effect.

## Follow-up: Sentry N+1 on token refresh (EMPIRE-X-BACKEND-5)

Sentry span data (7 days): 215 `POST /api/auth/refresh` requests, ~3.3 pool
connections and ~2.3 hidden ("[Filtered]") queries each. The hidden queries
were `auth_security_state` lookups whose keys contain the token id:
`isTokenRevoked` read `revoked:<jti>` and then `revoke_before:<user>` one
after the other.

- `isTokenRevoked` reads both keys in one query (`key = ANY($1)`); same
  results, including expiry. Also speeds up the per-request access-token
  check in `middleware/auth.ts`, which uses it on a cache miss.
- `/api/auth/refresh` runs the user lookup and the revocation check in
  parallel (demo-flagged tokens skip the revocation check, as before).
- Refresh now makes 3 queries (user + revocation in parallel, then the
  revoke-on-rotate write) instead of 4 in sequence.

Login (EMPIRE-X-BACKEND-7): 15 logins, ~11 pool connections and ~8 hidden
queries each, more than the login handler's own ~5. The hidden statements are
masked by Sentry's sensitive-data filter (likely text with "password",
"token" or "secret"), so they could not be identified from here. Open one
login trace in Sentry with the filter relaxed, or log `pg` statements for one
local login, to find the repeats.

Validation: full default backend suite 889/889, DB suite 408/408 on Postgres 16.

## Follow-up: login queries and Amharic

- Login (EMPIRE-X-BACKEND-7): ran the real server against local Postgres with
  `log_statement=all` and signed in once. A password login makes 4 queries
  (user, lockout check, clear failed attempts, MFA check) and none repeat. The
  extra hidden queries Sentry recorded in production therefore come from the
  request context (most likely demo-session cookies in browsers that used
  "Try demo"), not the login handler. Not changed.
- Amharic (D-11): 233 of 838 strings in `am.json` were still English
  (landing 80, auth 56, rooms 39, onboarding 17, reviews 14, others 27), which
  is why the Amharic switch left most text in English. Draft translations are
  in `frontend-next/locales/review/am-2026-11-22.csv` for native review;
  `scripts/apply-locale-review.mjs` applies approved rows (placeholders
  checked). Nothing is applied to `am.json` until reviewed.

## Follow-up: smaller audit items

- D-20 guided tours: "Skip guide" (link or ✕) now sets
  `nodbusiness_page_guides_auto_off`, so guides stop opening by themselves on
  other pages. Finishing a guide does not; the Page guide button still opens
  any guide.
- D-25 confirmations: Clear cart and Delete review now ask first
  (`components/ui/ConfirmDialog.tsx`, same look as "Delete post?").
- D-23 template sample prices: 18 `$` amounts in
  `lib/showroomTemplateSamples.ts` are now ETB ("From 1,300 ETB"), matching
  the marketplace. They are illustrative and replaced by the owner.
- D-27 landing `Cache-Control: no-store`: not changed. The root layout reads
  the per-request CSP nonce (`headers()`), which makes every page dynamic.
  Caching the landing page would need a nonce-free CSP for that route
  (hashes instead), a security trade-off to decide deliberately.

## Follow-up: marketplace first page on the server, and a category bug

- `/marketplace` is a server component: the first 24 listings
  (`loadPublicMarketplacePage`, the same request a guest's browser makes, 3 s
  timeout, 60 s revalidate) are in the first HTML. The browser refreshes the
  list quietly (no spinner; a failed refresh keeps the server list, no error
  toast) and infinite scroll continues from the server cursor. Added to
  `SERVER_RENDERED_PUBLIC_PAGE` in AppLayout.
- Bug found while testing (new, not in the audit): the category filter
  compared the stored category ("Food") and the initial "All" with the
  *translated* chip label. In Amharic the marketplace showed **no products**
  until "All" was tapped, and every category filter was empty. Now the filter
  uses fixed English values and only the label is translated.

## Follow-up: D-19 and D-24

- D-19 tap targets: re-checked. The composer's Post button already has an
  invisible 44x44 hit area (`.tap-target`); the audit measured only the
  visible icon, and most other flagged targets were inline name links, which
  WCAG 2.5.8 exempts. Real gap fixed: the "Add a photo" control had no name,
  no enlarged hit area, and a `display:none` file input that keyboard users
  could not reach. It now has a name, `.tap-target`, a focusable visually
  hidden input and a focus ring.
- D-24 template thumbnails: each card now shows its template's own sample
  headline and first three item names instead of blank bars. Limited: sample
  items vary by category, not by template (all food templates list "Signature
  Plate, Family Combo, Fresh Drink"), so cards in one category still look
  alike. Distinct thumbnails need per-template sample content or images.
