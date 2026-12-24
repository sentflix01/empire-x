# Frontend page inventory — /workspace/empire-x/frontend-next (read-only, 2026-12-18)

Scope: every file under `app/` + the view each page renders (`views/*.tsx`) + `proxy.ts` + `lib/publicPaths.ts` + `components/layout/AppLayout.tsx`.
Method: static reading only. Nothing executed. Runtime behaviour = NOT VERIFIED.
Product name in UI: **Nodbusiness** (repo "Empire X"). Locales present: en, am, fr, sw (`locales/*.json`).

## 0. Global mechanics (apply to every row below)

| Concern | Where | Fact |
|---|---|---|
| Edge guard | `proxy.ts` (Next 16 "proxy", replaces middleware) | Reads hint cookie `nb_auth=1` (not the JWT). Guests on `requiresSignIn()` paths → 302 `/login?return=<path>`. Signed-in users on /login,/register,/forgot-password,/reset-password → `/feed` (unless demo cookie or `?intent=real`). `/choose-mode` → redirect to /register or /login. Guests' full page loads of public product/business URLs are API-checked and rewritten to a real 404. Sets per-request nonce CSP on every page. |
| Route policy | `lib/publicPaths.ts` | `PUBLIC_PATHS` (exact), public prefixes (`/p/ /products/ /profile/ /showroom/ /showrooms/ /businesses/ /hashtag/ /guide/ /track/ /order/`), `AUTH_ONLY_PREFIXES` (messages, notifications, settings, profile/edit, account, wallet, orders, cart, bookmarks, analytics, referral, coupons, friends, scorecard, products/create|edit|scan), builder pages `/showroom/create|templates|samples|studio`, `SIGN_IN_ROOTS` (account, admin, analytics, bookmarks, business, cart, coupons, friends, messages, notifications, orders, privacy, products, profile, referral, scorecard, search, settings, showroom, wallet). |
| Client guard | `components/layout/AppLayout.tsx:316-328` | Inside the `(app)` group: once auth resolves, a non-authenticated user on any path NOT in `isGuestBrowsablePath()` is `router.push('/login?return=…')`. Content is held (spinner) until auth resolves for non-guest paths (`:252-254`). Signed-in user with no `UserProfile` → pushed to `/onboarding` (`:353-356`). |
| Role guard | views only | Admin: `views/Admin.tsx:444` client `router.push('/')` if `role!=='admin'`; also MFA-required screen `:583-589`. DevOps: `views/DevOps.tsx:1307,1462` — NO redirect; non-admins see a "Read-only" board. No seller/business-owner route guard exists at page level (business pages rely on API responses). |
| Root layout | `app/layout.tsx` | Server component; reads `headers()` (x-nonce) ⇒ every route is dynamically rendered. Root metadata: title template `%s | Nodbusiness`, default description, OG + Twitter image `/opengraph-image`, manifest, icons, viewport (zoom allowed to 5). Skip link → `#main-content`. |
| Providers | `app/providers.tsx` | i18next, next-themes, AuthProvider, SplashScreen, NavigationProgress, CartProvider, React Query, GlobalErrorReporter, ServiceWorkerRegistrar, **AgeGate (18+) wraps every page**, deferred AiAssistant + PageGuide, two toasters (shadcn + sonner). |
| Loading | `app/(app)/loading.tsx` only | Generic feed-shaped skeleton for whole `(app)` group. No loading.tsx for `(auth)` or top-level public routes. Most `(app)` pages are `'use client'` and wrap the view in `<Suspense fallback={null}>`, so the route skeleton rarely applies; views render their own spinners. |
| Error | `app/error.tsx`, `app/(app)/error.tsx`, `app/(auth)/error.tsx`, `app/global-error.tsx` | All hard-coded English, `<h2>` "Something went wrong". Only root `error.tsx` also calls Sentry `captureError`; group boundaries only `reportClientError`. Home targets differ: `/`, `/feed`, `/login`. |
| 404 | `app/not-found.tsx` | Single not-found (i18n via `t('notFound.*')`, h1 "404"). Proxy rewrites unknown public resources to `/_nb-not-found`. |
| SEO files | `app/robots.ts`, `app/sitemap.ts`, `app/opengraph-image.tsx` | robots disallow only `/admin /api/ /settings /wallet`. Sitemap: `/`, `/landing`, `/showrooms`, `/marketplace`, `/businesses`, `/community-guidelines`, `/guide`, `/guide/*`, published showrooms (API, revalidate 3600) and business profiles (API). |
| Route handler | `app/geo/country/route.ts` | GET echoes `x-vercel-ip-country` → `{country}`; `Cache-Control: private, no-store`. Only route.ts in app. |
| Next API proxy | `proxy.ts:30-41` | `/api/*` passes through to backend rewrite with signed client-IP headers. |

Legend — Access: P = public (guest OK), G = guest-browsable inside AppLayout (write actions prompt sign-up), A = signed-in, S = signed-in seller/business tool (no extra page guard), AD = admin. Enforcement: E = edge redirect (proxy), C = client redirect (AppLayout), V = view-level check, N = none. Render: CC = `'use client'` page, SC = server component page. Meta: L = metadata in sibling layout.tsx, P = in page, G = generateMetadata, R = root default only. States: Ld/Er/Em = loading / error / empty UI found in view (grep-level; "-" = not found).

## 1. Route table (71 page.tsx, 14 layout.tsx, 1 route.ts)

### 1.1 Entry / landing / misc
| URL | app file | view/component | layout | Access / enforcement | Render | Metadata | States | Forms | i18n |
|---|---|---|---|---|---|---|---|---|---|
| `/` | app/page.tsx | — (redirect) | root | P; server redirect → `/feed` if cookie `access_token` else `/landing` | SC | R | — | — | — |
| `/landing` | app/landing/page.tsx | components/landing/LandingContent | root | P / N | SC `force-dynamic` | P: absolute title, desc, canonical `/`, OG image | — | — | yes (LandingContent) |
| `/choose-account` | app/choose-account/page.tsx | inline | root + MainContent | P / N | SC | P: title only ("Choose Account Type — Nodbusiness" → template appends "| Nodbusiness") | — | links only | no (hard-coded) |
| `/choose-mode` | app/choose-mode/page.tsx | inline redirect | root | P; proxy redirects before render | CC | R | "Loading…" text | — | no |
| `/offline` | app/offline/page.tsx | inline | root + MainContent | P / N (served by SW) | CC | R | — | — | no |
| `/geo/country` | app/geo/country/route.ts | — | — | P | route handler | — | — | — | — |
| not-found | app/not-found.tsx | inline | root + MainContent | — | CC | R | — | — | yes |

### 1.2 Auth & onboarding — group `(auth)` (layout: `(auth)/layout.tsx` = MainContent only, no nav)
| URL | app file | view | sub-layout | Access / enforcement | Render | Metadata | States (Ld/Er/Em) | Forms | i18n |
|---|---|---|---|---|---|---|---|---|---|
| `/login` | (auth)/login/page.tsx | views/Login (AuthLayout, MfaChallenge, GoogleSignupCompletion, OTP) | login/layout.tsx | P; E bounces signed-in → /feed | CC | L: title, desc, canonical (indexable) | Ld y / Er y / - | `<form>` password + emailed code + Google + MFA | yes |
| `/register` | (auth)/register/page.tsx | views/Register (DateOfBirthField, OTP verify step) | register/layout.tsx | P; E bounce | CC (Suspense no fallback) | L: title, desc, canonical | Ld y / Er y (field alerts) | `<form>` + DOB + terms + OTP | yes |
| `/forgot-password` | (auth)/forgot-password/page.tsx | views/ForgotPassword | layout.tsx | P; E bounce | CC | L: title, canonical, noindex | Ld y / Er y | `<form>` email | yes |
| `/reset-password` | (auth)/reset-password/page.tsx | views/ResetPassword | layout.tsx | P; E bounce | CC | L: title, canonical, noindex | Ld y / Er y | `<form>` password | yes |
| `/onboarding` | (auth)/onboarding/page.tsx | views/Onboarding | layout.tsx | P (in PUBLIC_PATHS); view no-ops if no user (`Onboarding.tsx` submit `if (!user) return`) | CC | L: title "Welcome", noindex | Ld y / Er y | `<form>` profile name/bio | yes |
| `/auth/google/callback` | (auth)/auth/google/callback/page.tsx | inline | — | P | CC | R | "Completing sign-in…" | — | no (inline styles, hard-coded) |

### 1.3 Discovery / marketplace — group `(app)` (layout: `(app)/layout.tsx` → RealModeProvider → ProfileViewProvider → AppLayout)
| URL | app file | view | sub-layout | Access / enforcement | Render | Metadata | States | Forms | i18n |
|---|---|---|---|---|---|---|---|---|---|
| `/feed` | (app)/feed/page.tsx | components/map/DynamicMap `HomeDynamic` → views/Home (+Stories, CreatePostForm, FeedModeTabs, BusinessShowroomFeed) | feed/layout.tsx | G / N | CC | L: title, desc, canonical (no OG) | Ld y / Er y / - ; no h1 | post composer | yes |
| `/explore` | (app)/explore/page.tsx | views/Explore | explore/layout.tsx | G / N | CC | L: title, desc, canonical, OG | Ld skeleton / Er y | — | yes |
| `/marketplace` | (app)/marketplace/page.tsx | views/Marketplace (initialPage from server) | marketplace/layout.tsx | G / N | **SC** (first 24 listings SSR via `loadPublicMarketplacePage`) | L: title, desc, canonical, OG | Ld skeleton / Em y | search input | yes |
| `/businesses` | (app)/businesses/page.tsx | views/Businesses | businesses/layout.tsx | G / N | CC | L: full | Ld skeleton / Em y / Er y | — | yes |
| `/showrooms` | (app)/showrooms/page.tsx | views/Showrooms (+ShowroomDoctorPanel) | showrooms/layout.tsx | G / N | CC | L: full | Ld skeleton | search input | yes |
| `/nearby` | (app)/nearby/page.tsx | DynamicMap `NearbyMapDynamic` → views/NearbyMap (Leaflet) | — | G / N | CC | R | Ld y / Em EmptyState | distance range | **no** |
| `/search` | (app)/search/page.tsx | views/Search | — | A / E (root `search`) + C | CC | R | Ld y / Em y | search input | yes |
| `/hashtag/[name]` | (app)/hashtag/[name]/page.tsx | views/HashtagFeed | — | **Conflict**: public prefix in proxy (`publicPaths.ts:71`) but NOT guest-browsable in AppLayout ⇒ guest gets client redirect to /login | CC | R | Ld y / Em y | — | **no** |
| `/products/[id]` | (app)/products/[id]/page.tsx (+unused client.tsx) | views/ProductDetail (ReviewsSection, PurchaseModal, ReportButton, ShareButton) | — | G / N; proxy real-404 for missing | **SC** + `generateMetadata` (productMetadata) + JSON-LD + initialProduct | G | Ld y / Er y / SignInRequired | buy (PurchaseModal), review | yes |
| `/profile/[id]` | (app)/profile/[id]/page.tsx | views/Profile (PersonalProfile/BusinessProfile) | — | G / N | SC + generateMetadata + LocalBusiness JSON-LD; view is client | G (personal profiles noindex per comment) | Ld skeleton | — | yes |
| `/p/[username]` | app/p/[username]/page.tsx (+unused client.tsx) | views/Profile | root + MainContent (NO AppLayout) | P / N | CC | R | Ld skeleton | — | yes |

### 1.4 Showroom / storefront (public sites + builder)
| URL | app file | view | layout | Access / enforcement | Render | Metadata | States | Forms | i18n |
|---|---|---|---|---|---|---|---|---|---|
| `/showroom/[slug]` | app/showroom/[slug]/page.tsx | views/ShowroomView (+QrVisitorActions, SectionRenderer, booking sheets, PurchaseModal, BusinessReviews, WhatsAppFloat, QuoteRequestForm, NewsletterSignupsPanel) | root + MainContent (no AppLayout) | P / V (published-only for non-owners), proxy real-404 | SC + generateMetadata + JSON-LD + initialShowroom | G | Ld y / Er y / SignInRequired | quote request, newsletter, booking sheets, buy | yes |
| `/showrooms/[id]` | app/showrooms/[id]/page.tsx | views/ShowroomView | root + MainContent | P / V | CC | **R (none)** — legacy id URL, still emitted by sitemap for invalid slugs | same | same | yes |
| `/showroom/create` | (app)/showroom/create/page.tsx | views/ShowroomWizard → step 3 views/ShowroomCreate (BuilderForm, BuilderPreview, PublishChecklistDialog, PublishBusinessDialog, SectionsPanel …) | AppLayout (immersive: bottom nav hidden) | A / E + C | CC | R | Ld y / Er y; ShowroomCreate has no h1 | large builder (no `<form>` element) | yes |
| `/showroom/templates` | (app)/showroom/templates/page.tsx | client redirect → `/showroom/create?step=1` | AppLayout | A / E | CC | R | null | — | — |
| `/showroom/samples` | (app)/showroom/samples/page.tsx | client redirect → `?step=2` | AppLayout | A / E | CC | R | null | — | — |
| `/guide` | app/guide/page.tsx | components/guide/GuideLayout | GuideLayout (own `<main>`) | P | SC | P: title (contains "· Nodbusiness" + template ⇒ doubled brand), desc | — | — | no |
| `/guide/[slug]` | app/guide/[slug]/page.tsx | GuideLayout + lib/sellerGuide | GuideLayout | P; `notFound()` | SC + generateStaticParams + generateMetadata | G | — | — | no |

### 1.5 Checkout / orders / wallet / money
| URL | app file | view | layout | Access / enforcement | Render | Metadata | States | Forms | i18n |
|---|---|---|---|---|---|---|---|---|---|
| `/cart` | (app)/cart/page.tsx | views/Cart (PurchaseModal per seller, ConfirmDialog) | AppLayout | A / E + C | CC | R | Em y / Er y | qty, checkout | yes |
| `/orders` | (app)/orders/page.tsx | views/Orders (buying/selling, RequestPricing, OrderNotes, RateBusinessPrompt, transport/construction/farm lines) | AppLayout | A / E + C | CC | R | Ld y / Em y / Er y | status actions (`window.confirm` `Orders.tsx:498`), notes | yes |
| `/orders/success` | (app)/orders/success/page.tsx | inline | AppLayout | A / E + C | CC | R | Ld/Er inline | — | **no**; shows "Payment Confirmed!" (`:50`) even with no `session_id`; currency fallback 'USD' (`:78,:86`). Reached from legacy Stripe `success_url` (backend/routes/orders.ts:465) | 
| `/orders/cancel` | (app)/orders/cancel/page.tsx | inline | AppLayout | A / E + C | CC | R | — | — | **no**; uses `<h3>` after h1 |
| `/order/[token]` | app/order/[token]/page.tsx | views/OrderStatus (own `<main id>`; PurchaseModal, RateBusinessPrompt, OrderBreakdown) | root (no AppLayout) | P — bearer token in URL is the key | SC shell, client view | P: title, noindex, `referrer: no-referrer` | Ld y / Er y | contact/details inputs | yes |
| `/track` | app/track/page.tsx | components/transport/TrackParcel `TrackForm` | root; `<main>` without `id` | P | SC | P: title, desc (indexable, not in sitemap) | — | tracking-number form | no |
| `/track/[ref]` | app/track/[ref]/page.tsx | TrackParcel (ref sliced to 20 chars) | root; `<main>` without id | P — ref is the key | SC | P: title, noindex, no-referrer | (in component) | — | no |
| `/wallet` | (app)/wallet/page.tsx | views/Wallet (withdraw old balances) | AppLayout | A / E + C; link only shown when `has_wallet_balance` | CC | R (robots.txt disallow) | Ld custom spinner / Er retry | withdraw form | yes |
| `/coupons` | (app)/coupons/page.tsx | views/CouponsManage | AppLayout | S / E + C | CC | R | Ld y / Em y | coupon create (inputs + select) | yes (5 t() calls only) |
| `/referral` | (app)/referral/page.tsx | views/Referral | AppLayout | A / E + C | CC | R | Ld spinner | code input | yes (3 t() calls) |
| `/business/subscription` | (app)/business/subscription/page.tsx | views/BusinessSubscription (ChapaCheckoutPanel, BillingHistory, DeletedBusinessReceipts, TestModeHelper) | AppLayout | S / E + C | CC | R | Ld y / Er y | plan choose → `window.location = checkout_url` (Chapa) | yes |
| `/business/subscription/return` | …/return/page.tsx | views/SubscriptionReturn | AppLayout | S / E + C | CC | R | Ld y / pending / paid | — | yes; 4 h1 variants |
| `/business/subscription/receipt/[id]` | …/receipt/[id]/page.tsx | views/SubscriptionReceipt (PDF download) | AppLayout | S / E + C | CC | R | Ld y; **no h1** | — | yes |

### 1.6 Social / messaging / account
| URL | app file | view | layout | Access / enforcement | Render | Metadata | States | Forms | i18n |
|---|---|---|---|---|---|---|---|---|---|
| `/messages` | (app)/messages/page.tsx | views/Messages → messaging/Inbox (h1 here) | messages/layout.tsx → MessagesShell (list beside chat on ≥tablet) | A / E + C | CC | R | (Inbox) | search | yes |
| `/messages/[id]` | (app)/messages/[id]/page.tsx | views/ChatRoom (ChatHeader, MessageList, Composer, Forward, Search, QuickReplies, PinnedBar) | MessagesShell; immersive (no bottom nav) | A / E + C; V removes user if no longer member | CC | R | Ld y / Er y; **no h1** | composer | yes |
| `/messages/[id]/members` | …/members/page.tsx | views/ChatMembers (group admin actions) | MessagesShell | A / E + C; V `my_role==='admin'` for admin actions | CC | R | Ld y / Er y | people picker | yes |
| `/notifications` | (app)/notifications/page.tsx | views/Notifications | AppLayout | A / E + C | CC | R | Ld spinner / Em y | — | yes |
| `/friends` | (app)/friends/page.tsx | views/Friends | AppLayout | A / E + C (bottom nav links guests to `/login?return=/friends`) | CC | R | Ld skeleton / Em y / Er y | — | yes |
| `/bookmarks` | (app)/bookmarks/page.tsx | views/Bookmarks (only view using `ui/ErrorState`) | AppLayout | A / E + C | CC | R | Ld spinner / Er ErrorState / Em y | — | yes |
| `/profile` | (app)/profile/page.tsx | views/Profile (own) | AppLayout | A / E + C; view also `router.push('/login')` (`Profile.tsx:137`) | CC | R | Ld skeleton | — | yes |
| `/profile/edit` | (app)/profile/edit/page.tsx | views/ProfileEdit (ImageUpload, CoverPositionEditor, WebsiteSectionsPanel, VerificationRequest) | AppLayout | A / E + C | CC | R | no loading UI found | 28 inputs, no `<form>` element | yes |
| `/account` | (app)/account/page.tsx | views/AccountSettings (TwoFactorSettings) | AppLayout | A / E + C | CC | R | Ld y; **no h1** | `<form>` + switches | yes |
| `/account/standing` | (app)/account/standing/page.tsx | views/AccountStanding (DecisionList) | AppLayout | A / E + C | CC | R | Ld y / Er y | — | **no** |
| `/privacy` | (app)/privacy/page.tsx | views/PrivacyAndSecurity (data export/deletion dialogs) | AppLayout | A / E (root `privacy`) + C | CC | R | Ld y / Em y | 7 inputs (password/confirm dialogs) | **no** |
| `/settings` | (app)/settings/page.tsx | — | AppLayout | A / E; client `redirect('/account')` | CC | R | — | — | — |
| `/scorecard` | (app)/scorecard/page.tsx | views/Scorecard | AppLayout | A / E + C | CC | R | Ld y | — | **no** |
| `/appeal` | app/appeal/page.tsx | views/AppealPage | root + MainContent | P (works while suspended) | SC shell | P: title, noindex, no-referrer | Ld y / Er y | 2 `<form>`s (lookup + appeal) | **no** |
| `/community-guidelines` | app/community-guidelines/page.tsx | views/CommunityGuidelines | root + MainContent | P | SC shell | P: title, desc | — | — | **no** |
| `/service-agreement` | app/service-agreement/page.tsx | views/ServiceAgreement | root + MainContent | P | **CC** | **R (none)** — legal page has no own title | — | — | **no** |

### 1.7 Seller / business dashboard (all: AppLayout, CC, metadata R, access S = any signed-in user, enforced E + C, no ownership/role guard at page level)
| URL | app file | view | States | Forms | i18n | Notes |
|---|---|---|---|---|---|---|
| `/business/create` | business/create/page.tsx | views/BusinessCreate (BusinessTypePicker, map, PaymentAccountsManager, DeliveryOptionsManager, AppointmentSetupManager, GiftManager, VisibilityChoice, DeleteBusinessSection) | Ld y / Em y | 7 inputs, no `<form>` | yes | same view serves `/business/edit` |
| `/business/edit` | business/edit/page.tsx | views/BusinessCreate | same | same | yes | |
| `/business/inventory` | business/inventory/page.tsx | views/BusinessInventory (TierGatedSection) | Ld y / Em y | inputs | **no** | |
| `/business/deliveries` | business/deliveries/page.tsx | views/BusinessDeliveries | Ld y; flag-off text | `<form>` | **no** | flag `parcel-tracking`; `window.confirm` `:72` |
| `/business/rooms` | business/rooms/page.tsx | views/BusinessRooms (PhotoField) | Ld y / Em y | `<form>` 12 inputs | **no** | flags rentals/equipment; `window.confirm` `:291` |
| `/business/tours` | business/tours/page.tsx | views/BusinessTours | Ld y / Em y | 2 `<form>` | **no** | flag `tour-departures`; `window.confirm` `:113,:230` |
| `/business/classes` | business/classes/page.tsx | views/BusinessClasses | Ld y / Em y | `<form>` | **no** | flag `class-enrolment`; `window.confirm` `:185` |
| `/business/subscription*` | see §1.5 | | | | | |
| `/analytics` | analytics/page.tsx | views/BusinessAnalytics (BusinessSwitcher, StatCard) | Ld spinner / Em y | — | yes (7 t()) | only view using shadcn `use-toast` instead of sonner |
| `/products/create` | products/create/page.tsx | views/ProductCreate (BarcodeScanner, ImageUpload, ProductOptionsManager) | Ld spinner | 19 inputs, no `<form>` | yes | |
| `/products/edit?id=` | products/edit/page.tsx | views/ProductCreate | | | yes | V: owner or admin else → /marketplace (`ProductCreate.tsx:138`) |
| `/products/scan` | products/scan/page.tsx | views/ProductQuickScan | Ld y / Em y | 2 inputs | yes | camera |
| `/coupons` | see §1.5 | | | | | |

### 1.8 Admin
| URL | app file | view | Access / enforcement | States | Forms | i18n |
|---|---|---|---|---|---|---|
| `/admin` | (app)/admin/page.tsx | views/Admin (1009 lines; tabs overview, users, content, orders, reports→ReportsQueue, appeals→AppealsQueue, verify, flags→FeatureFlagsPanel, platform→PlatformPanel, deletions→BusinessDeletionsPanel) | AD; E sign-in only; V `role!=='admin'` → `router.push('/')` after user loads (`Admin.tsx:444`); MFA screen (`:583`) | Ld y / Er toast | search, role toggle "Make Admin", verification modal | **no** |
| `/admin/devops` | (app)/admin/devops/page.tsx | views/DevOps (1756 lines; sections kanban, errors, strategy, health, changelog, copilot→OpsCopilot, summary) | AD intended; E sign-in only; V **no redirect** — non-admins see read-only (`DevOps.tsx:1462`) | Ld y / Em y | item editor dialog | **no** |

## 2. Counts
- page.tsx: **71**; layout.tsx: 14 (root, (app), (auth), 5 auth metadata layouts, 4 discovery metadata layouts, messages shell, + feed); route.ts: 1; error boundaries: 3 + global-error; loading.tsx: 1; not-found: 1; robots/sitemap/opengraph-image: 3.
- Pure redirect pages: 5 (`/`, `/settings`, `/choose-mode`, `/showroom/templates`, `/showroom/samples`). Distinct rendered pages ≈ 66.
- Access (rendered pages): public/no sign-in ≈ 24 (landing, choose-account, offline, 5 auth + onboarding + google callback, appeal, community-guidelines, service-agreement, guide ×2, track ×2, order/[token], p/[username], showroom/[slug], showrooms/[id], plus guest-browsable in AppLayout: feed, explore, marketplace, businesses, showrooms, nearby, products/[id], profile/[id]); signed-in ≈ 40 (incl. 15 seller tools, 2 admin). Edge+client double-enforced: all SIGN_IN_ROOTS pages; admin role only client-side.
- Server components among pages: 15 (/, landing, choose-account, marketplace, products/[id], profile/[id], showroom/[slug], guide, guide/[slug], appeal, community-guidelines, order/[token], track, track/[ref]); all others `'use client'`.
- Pages with own metadata (beyond root default): **23** (login, register, forgot, reset, onboarding, feed, explore, marketplace, businesses, showrooms, products/[id], profile/[id], showroom/[slug], landing, choose-account, guide, guide/[slug], appeal, community-guidelines, order/[token], track, track/[ref]). **Missing own title (~43)**: every other `(app)` page incl. cart, orders, wallet, messages, admin, all business/*, search, nearby, hashtag, account, privacy, plus `/service-agreement`, `/showrooms/[id]`, `/p/[username]`, `/offline`. No view sets `document.title` client-side. OG present only on landing, explore, marketplace, businesses, showrooms + dynamic product/profile/showroom. `noindex` on 8 private routes only (forgot, reset, onboarding, appeal, order/[token], track/[ref] + profile personal + guide 404).
- Loading: route-level skeleton only for `(app)`; 0 for auth/public. Views: Loader2 in 28 views, hand-rolled `border-t-primary` spinner in 10, Skeleton in 7. Views with no loading UI found: ProfileEdit, ShowroomWizard, CommunityGuidelines, ServiceAgreement, Cart (relies on context), Messages (delegates).
- Error UI: 4 boundaries; per-view error UI is ad-hoc (toast / inline text / `ErrorState` used by Bookmarks only).
- Empty states: no shared EmptyState component except NearbyMap/HomeMapTab; ~20 views have ad-hoc empty copy.
- Forms: ~33 pages take user input; only 14 views use a real `<form>` element (Login, Register, Forgot, Reset, Onboarding, AccountSettings, AppealPage ×2, BusinessClasses, BusinessDeliveries, BusinessRooms, BusinessTours ×2, + TrackForm). Large input pages without `<form>`: ProfileEdit (28 inputs), ProductCreate (19), BusinessCreate (7), CouponsManage (11), DevOps (9), PrivacyAndSecurity (7), Admin (4).
- i18n: 33/53 views call `useTranslation`. **Not translated (hard-coded English)**: Admin, DevOps, AccountStanding, AppealPage, BusinessClasses, BusinessDeliveries, BusinessInventory, BusinessRooms, BusinessTours, CommunityGuidelines, HashtagFeed, NearbyMap, PrivacyAndSecurity, Scorecard, ServiceAgreement, Stories (feed sub-view); plus inline pages orders/success, orders/cancel, choose-account, choose-mode, offline, google callback, guide ×2, track ×2, all 4 error boundaries. Some "translated" views are thin (CouponsManage 5 t(), Referral 3 t(), Analytics 7 t()).

## 3. Navigation / layout structure
- **AppLayout** (`components/layout/AppLayout.tsx`, 1332 lines) for all `(app)` routes:
  - Sticky top header (h-14): sidebar toggle (md+), logo → /feed, desktop search (expanding overlay form), language picker (flag `language-picker`), notifications bell with count, cart, avatar/guest chip.
  - Left sidebar `<nav aria-label=main>` (md+, auto-collapses <1024px): profile cover card; main items (nav v2: Home, Profile, Messages; v1: 7 items); "Discover" (Showrooms, Friends, Businesses, Marketplace); "Account" (Orders, Cart, Wallet*, Referral, Coupons, Privacy); settings popover incl. Admin Panel link if `role==='admin'` (`:886`).
  - Right `<aside>` (xl+): RightPanel — quick links, "Sponsored/Ad" Nodbusiness Pro promo, Showroom Studio promo, real trending hashtags, footer text with hard-coded year 2026 (`:186`).
  - Phone: bottom `<nav>` (md-) More(drawer) / Businesses / Friends / Marketplace / Settings (PhoneSettingsMenu) under flag `navigation-v2` (default on); full-screen drawer with cover/avatar; PushPermissionBanner; LanguagePickerDialog.
  - Immersive routes (no bottom nav/drawer): `/showroom/create`, `/messages/*`.
  - Flags change nav shape: `navigation-v2`, `language-picker`.
- **MessagesShell** (`(app)/messages/layout.tsx`): two-pane list + chat on tablet/desktop inside AppLayout.
- **No app chrome** (root layout only, sometimes `MainContent` <main>): `(auth)` group, `/landing` (own header/footer in LandingContent), `/choose-account` (dark inverse theme), `/p/[username]`, `/showroom/[slug]`, `/showrooms/[id]`, `/order/[token]`, `/track*`, `/guide*` (GuideLayout), `/appeal`, `/community-guidelines`, `/service-agreement`, `/offline`, `/auth/google/callback` (inline styles, no theme).
- **Deviations**: public profile `/p/[username]` renders the same Profile view without AppLayout, while `/profile/[id]` renders it inside AppLayout. Legal pages (`/service-agreement`, `/community-guidelines`) are outside AppLayout but `/privacy` (privacy & security settings) is inside and sign-in only. `/track` pages render `<main>` without `id="main-content"` (skip-link target missing; `components/transport/TrackParcel.tsx:67`, `app/track/page.tsx:13`). No site-wide footer on app pages (only right-panel footer text on xl and the landing footer).

## 4. User workflows (pages in order)
1. **Sign-up / onboarding**: `/landing` → (`/choose-account` → `/register?type=personal|business`) or `/register` → email OTP verify (`/register?verify=`; Login also routes unverified users there `Login.tsx:158`) → [Google: popup `/auth/google/callback` → GoogleSignupCompletion] → `/onboarding` (forced by AppLayout if no UserProfile) → `/feed`. Age gate (18+) overlays any step. Legal links: `/service-agreement`, `/community-guidelines`.
2. **Sign-in / recovery**: `/login` (password | emailed code | Google | MFA challenge; `?return=`) → return path or `/feed`; `/forgot-password` → email → `/reset-password?token` → `/login`. Admins without MFA → `/admin` shows "turn on 2FA" → `/account`.
3. **Buy (direct order, current)**: `/marketplace` | `/showrooms` | `/businesses` | `/search` | `/feed` → `/products/[id]` (or showroom product section) → PurchaseModal (guest checkout allowed) → `/order/[token]` (guest) or `/orders` → RateBusinessPrompt when completed. Message seller → `/messages/[id]`.
4. **Buy via cart**: `/cart` (grouped per seller/business) → PurchaseModal per group → `/order/[token]`/`/orders`. Legacy Stripe: checkout → `/orders/success?session_id` or `/orders/cancel` → `/cart`.
5. **Delivery tracking**: seller `/business/deliveries` creates ref → customer `/track` → `/track/[ref]`.
6. **Seller: business → site → publish**: `/business/create` → (payment accounts, delivery, appointments, gifts) → `/showroom/create` step 1 templates → step 2 samples → step 3 customize (ShowroomCreate) → PublishChecklistDialog (links `/guide/[slug]`) → PublishBusinessDialog → if plan needed `/business/subscription` → Chapa → `/business/subscription/return` → `/business/subscription/receipt/[id]` → `/showrooms/[id]` / public `/showroom/[slug]` (QR target). Then `/products/create` | `/products/scan` → `/marketplace`; `/business/inventory`, `/coupons`, `/analytics`, `/orders` (selling tab), `/business/edit`.
7. **Bookings**: seller sets up `/business/rooms`, `/business/tours`, `/business/classes`, appointments (in `/business/create`) → customer on `/showroom/[slug]` opens BookingSheet / TourBookingSheet / AppointmentSheet / QuoteRequestForm → `/orders` / `/messages`.
8. **Social**: `/feed` (Social | Business tabs, stories, composer) → `/profile/[id]` → follow → `/friends`; `/explore` → `/hashtag/[name]`; `/nearby` map; `/bookmarks`; `/notifications`.
9. **Messaging**: `/messages` → `/messages/[id]` → `/messages/[id]/members` (group/channel admin) → back/leave → `/messages`.
10. **Moderation**: user ReportButton (product, showroom, post) → admin `/admin` tabs reports/appeals/verify/content/users → affected user `/account/standing` → `/appeal` (works signed-out/suspended) → admin AppealsQueue. Rules: `/community-guidelines`.
11. **Privacy / account**: `/account` (2FA) → `/privacy` (export / delete) → `/account/standing`; `/wallet` only for legacy balances; `/referral`.
12. **Admin ops**: `/admin` (flags, platform, deletions, revenue) ↔ `/admin/devops` (kanban, live errors, health, copilot).

## 5. Page-level inconsistencies observed (facts, file:line)
1. Auth hint cookie mismatch: `app/page.tsx:11` keys on `access_token` cookie, while proxy and the rest use `nb_auth` (`proxy.ts:46`) and the JWT is never stored client-side (`lib/api/client.ts:40` removes `access_token`). `/` therefore likely always goes to `/landing` (NOT VERIFIED at runtime).
2. `/hashtag/*` public in proxy (`lib/publicPaths.ts:71`) but not in `isGuestBrowsablePath` (`:99-108`) → AppLayout client-redirects guests (`AppLayout.tsx:319-327`).
3. Admin guard style differs: `/admin` client redirect to `/` (`views/Admin.tsx:444`); `/admin/devops` no redirect, read-only (`views/DevOps.tsx:1462`). No server-side role check for either page.
4. Metadata coverage uneven: discovery pages use sibling `layout.tsx` metadata; `/feed` lacks OG (`(app)/feed/layout.tsx:5-9`) while siblings have it; legal `/service-agreement` has none and is a client page (`app/service-agreement/page.tsx:1`) whereas `/community-guidelines` is server with metadata.
5. Brand duplication in titles: `app/choose-account/page.tsx:6` ("— Nodbusiness") and `app/guide/page.tsx:8` ("· Nodbusiness") both get `| Nodbusiness` from the root template (`app/layout.tsx:22`); landing avoids it with `absolute`. Brand tagline also differs: root OG "Africa's Superapp" (`layout.tsx:33`) vs landing "build, connect, share, buy and sell in one app" (`landing/page.tsx:16`).
6. Sitemap lists both `/` and `/landing` (`sitemap.ts:36-37`) while `/landing` canonical is `/`. robots.txt disallows `/settings` and `/wallet` but not `/account`, `/orders`, `/messages`, `/cart`, `/privacy` (`robots.ts:8`).
7. Landing comment says CSP uses `'unsafe-inline'` from next.config (`landing/page.tsx:5-8`) but CSP is now nonce-based from proxy (`proxy.ts:94-115`) — stale comment.
8. Error boundaries differ: Sentry only in root (`app/error.tsx:23`); auth boundary omits location context (`(auth)/error.tsx`); all use `<h2>` as the only heading; all hard-coded English while `not-found.tsx` is translated.
9. Confirmation pattern: Cart uses `ConfirmDialog` (`views/Cart.tsx:199`); business tools and Orders use native `window.confirm` (`BusinessClasses.tsx:185`, `BusinessDeliveries.tsx:72`, `BusinessRooms.tsx:291`, `BusinessTours.tsx:113,230`, `Orders.tsx:498`).
10. Loading pattern: 3 different spinners/skeletons — Loader2 (28 views), hand-rolled border spinner (e.g. `views/Wallet.tsx:99`, 10 views), Skeleton (7 views); `(app)/loading.tsx` skeleton is feed-shaped for every page.
11. Toast systems: 32 views use `sonner`; `views/BusinessAnalytics.tsx` uses shadcn `use-toast`; both toasters mounted (`providers.tsx:152-154`).
12. Heading scale: h1 styles vary — `font-display text-2xl` (most), `text-xl font-bold` (Admin, ProfileEdit, OrderStatus), `font-bold text-lg` (AccountStanding, PrivacyAndSecurity, ServiceAgreement, CommunityGuidelines), `text-base` (ChatMembers), `text-3xl` (orders/success, cancel, choose-account). Pages with no h1: `/feed` (Home), `/account`, `/messages/[id]`, `/business/subscription/receipt/[id]`, ShowroomCreate step; SubscriptionReturn has 4 conditional h1s. `orders/cancel` jumps h1→h3 (`:19`); `orders/success` h1→h2→h3.
13. Container widths vary for similar pages: settings family `max-w-lg` (Account, Privacy, Standing, Wallet, Referral) vs `max-w-2xl` (Orders, Cart, Bookmarks) vs `max-w-4xl` (Marketplace, Showrooms, Inventory, NearbyMap) vs `max-w-xl` (Home, Notifications) vs `max-w-3xl` (Scorecard).
14. Feature-flag-off states are bare hard-coded `<p>` ("Classes are not available right now.", `BusinessClasses.tsx:126`; `BusinessDeliveries.tsx:82`; `BusinessTours.tsx:172`).
15. `orders/success` asserts "Payment Confirmed!" without a session id and falls back to 'USD' (`(app)/orders/success/page.tsx:27-31,50,78,86`); `Link` wraps `Button` (nested interactive) here and in `orders/cancel:26-37`.
16. Duplicate route files: `(app)/products/[id]/client.tsx` and `p/[username]/client.tsx` are not used by their page.tsx.
17. `aria-current="page"` only on the Marketplace bottom-nav item (`AppLayout.tsx:1263`); desktop `NavLink` (`:452`) and other bottom items show active state by colour only.
18. Two parallel legacy URL schemes for sites: `/showroom/[slug]` (SC, metadata) vs `/showrooms/[id]` (CC, no metadata) render the same view.
19. Onboarding is in PUBLIC_PATHS (`publicPaths.ts:29`) yet only works signed in (view returns early without user).
20. Hard-coded footer year `{ year: 2026 }` (`AppLayout.tsx:186`); "Sponsored / Ad" card is a house promo labelled as an ad (`:97-108`).

## 6. Top 25 pages to audit first
1. `/login` — credential entry, MFA, OTP, Google popup; account takeover surface.
2. `/register` — personal data, age (DOB), terms consent, email verification.
3. `/auth/google/callback` — id_token handling via postMessage/BroadcastChannel, COOP exemption.
4. `/reset-password` + `/forgot-password` — account recovery, enumeration, token handling.
5. `/products/[id]` — highest-traffic commerce page, SSR + JSON-LD, PurchaseModal entry.
6. `/marketplace` — main discovery, SSR listings, SEO.
7. `/cart` — multi-seller money flow and checkout entry.
8. `/order/[token]` — bearer-token guest order page with buyer PII.
9. `/orders` — buyer/seller order management, status changes, PII.
10. `/orders/success` — payment confirmation correctness (claims paid without verification).
11. `/business/subscription` (+ `/return`, `/receipt/[id]`) — platform revenue, Chapa redirect, receipts.
12. `/wallet` — withdrawals of balances.
13. `/admin` — full platform control, role changes, verification; client-only role gate.
14. `/admin/devops` — error feed and ops data visible read-only to any signed-in user (page level).
15. `/showroom/[slug]` — public business websites, QR target, bookings, quotes, payments, user content rendering (XSS surface).
16. `/showroom/create` (ShowroomWizard/ShowroomCreate) — largest builder (1458+601 lines), publish/legal acknowledgement.
17. `/business/create` / `/business/edit` — business identity, payment accounts, location.
18. `/messages/[id]` — private communications, real-time, attachments.
19. `/privacy` — data export/deletion (GDPR rights), untranslated.
20. `/account` — 2FA, account settings, personal data.
21. `/profile/edit` — avatar/cover uploads, verification request, 28 inputs without `<form>`.
22. `/products/create` (+ `/scan`) — seller listing, uploads, barcode/camera.
23. `/appeal` + `/account/standing` — due process while suspended, signed-out access.
24. `/feed` — default signed-in home, UGC, composer, stories; no h1.
25. `/landing` — first impression, brand, SEO, performance budget.
