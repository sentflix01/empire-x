# Inventory — frontend-next SYSTEM layer (read-only, 2026-12-18)
Scope: /workspace/empire-x/frontend-next shared layer. Inventory only (not findings). Counts are grep-based estimates; nothing was built, run or installed.

## 1. Tree with file counts
| Dir | Files | TS/TSX lines | Notes |
|---|---|---|---|
| app/ | 100 | 1,861 | 71 page.tsx (57 start with 'use client'), 1 loading.tsx (app/(app)/loading.tsx), 3 error.tsx + global-error.tsx, 1 not-found.tsx, 23 files export metadata/generateMetadata, robots.ts, sitemap.ts, opengraph-image.tsx |
| components/ | 256 | 36,850 | 41 subfolders; ui 57, showroom 28, messaging 21, feed 18, business 13, profile 11 |
| views/ | 57 | 21,512 | 53 page-level views (pages are thin wrappers) + views/__tests__ (4) |
| lib/ | 154 | 23,586 | lib/api (18 modules), lib/ai, lib/brand, lib/languages (data.json CLDR), contexts (Auth, Cart, RealMode, ProfileView) |
| hooks/ | 7 | 268 | use-debounce, use-mobile, useCollapse, useDialogFocus, useDragResize, useStudioLayout, useViewerLocation |
| store/ | 6 | 435 | zustand: auth, bookmarks, cart, feed, notifications slices |
| test/ | 208 | 20,477 | Vitest (39 subfolders) |
| e2e/ | 29 | 2,889 | Playwright (24 specs + helpers) |
| public/ | 338 | — | flags 251 (1 MB), promo 56 files (61 MB), brand 8, icons 3, vendor/leaflet, sw.js, manifest.json, .well-known/security.txt |
| scripts/ | 646 | — | promo render pipeline 627, brand 5, language 7, check-color-tokens, check-css-utilities, typecheck-strict, vendor-leaflet |
| locales/ | 4 | — | en.json 245 KB, am 77 KB, fr 16 KB, sw 16 KB |
Largest source files: lib/samplePhotoLibrary.ts 2,539; lib/samplePhotoCredits.ts 2,164; views/DevOps.tsx 1,756; views/ShowroomCreate.tsx 1,458; components/showroom/SectionRenderer.tsx 1,449; components/feed/PostCard.tsx 1,353; components/layout/AppLayout.tsx 1,332; views/Admin.tsx 1,009; components/feed/BusinessShowroomFeed.tsx 953; components/AiAssistant.tsx 910; views/Orders.tsx 882.

Stack (package.json): next 16.4.6 (proxy.ts replaces middleware.ts), react/react-dom 19.3.1, typescript 5.9.3, tailwindcss 4.3.2 (CSS-first config, no tailwind.config), eslint 10 + eslint-config-next 16.4.6, vitest 5.1.1, @playwright/test 1.65.1, axe-core 4.14.1, @sentry/nextjs 11.15.0, @tanstack/react-query 5.108, zustand 5.1, axios 1.21, socket.io-client 4.8, i18next 27 / react-i18next 18, next-themes 0.4.6, Radix (22 packages), shadcn "new-york" (components.json), framer-motion 14, recharts 3, leaflet 1.9 + react-leaflet 5, jspdf 4.2, sonner 2 + react-hot-toast-style use-toast, vaul, cmdk, embla, input-otp, @zxing, emoji-mart, qrcode.react, date-fns 4, moment 2.31.
Scripts: dev (:3002), build, lint (= eslint + check:colors), check:css, check:colors, typecheck:strict, test (vitest --run), test:e2e, language:export/import/check/sections, vendor:leaflet. package.json `overrides` pins 12 transitive deps for CVEs.
tsconfig.json: `"strict": false`; tsconfig.strict.json (strict true) run via scripts/typecheck-strict.mjs with strict-baseline.json = `{}`.

## 2. Design system and brand
Source of truth: app/globals.css (588 lines; Tailwind v4 `@theme`), lib/colorTokens.ts (token.* CSS vars + HEX.* light values, kept equal by test/colorTokens.test.ts), docs/brand/COLOR_SYSTEM.md and docs/brand/BRAND_BOOK.md (referenced).
Colour tokens (light / dark, HSL with hex comment):
- background 0 0% 97% / 222 47% 9%; foreground 222 47% 11% (#0f172a-ish) / 210 20% 95%; card & popover #fff / 222 39% 13%
- primary 221 83% 53% #2563eb (both themes); primary-hover #1d4ed8; primary-subtle #eff6ff / primary@16%; primary-subtle-foreground #1d4ed8 / #93b4fb
- brand-secondary violet #7c3aed (+ subtle #f5f3ff, subtle-fg #6d28d9 / #c4b5fd)
- success #157a3a, warning #b45309, destructive #c81e1e (dark #dc2626-ish 0 72% 51%), each with -subtle and -subtle-foreground
- rating #d97706 / #fbbf24; inverse #0f172a; brand-blue and hero-ink fixed in both themes
- secondary/muted/accent 220 14% 95% / 224 20% 16%; muted-foreground 220 10% 42% / 220 12% 66%; border/input 220 13% 89% / 224 20% 20%; ring = primary / 217 91% 60%; chat-bg 210 25% 92% / 222 30% 14%
- Contrast ratios are documented inline per token (F-041/F-046).
Radius: --radius 0.875rem; radius-lg/md/sm derived. No spacing, shadow or type-scale tokens (Tailwind defaults).
Z-index scale tokens: raised 10 … overlay 50, chat 55–70, drawer 80, modal 100, preview 120, fullscreen 200, toast 500, guide 1000–1100, assistant 1101, splash 1200, progress 1300, skip 1400.
Typography: Inter via next/font/google (latin subset only, display swap, --font-body) in app/layout.tsx; Inter instantiated a second time plus Playfair Display and Space Grotesk in lib/siteFonts.ts (showroom Style menu). --font-display = Georgia/Times (system serif, no web font), `font-display` class used 125 times. No Ethiopic font subset loaded (Amharic falls back to system fonts). Type scale used: text-sm 1,276, text-xs 993, text-[10px] 224, text-[11px] 150, text-[9px] 33, text-[7px] 2, text-lg 98, text-2xl 64.
Dark mode: next-themes `attribute="class"`, defaultTheme "light", enableSystem; `.dark` variables; globals.css force-overrides `.dark .bg-white`, `.dark .text-black`, `.dark .text-primary` etc. with !important or hex values (globals.css ~258–266). `dark:` utilities used 55 times.
Brand assets: lib/brandAssets.ts BRAND (icon/iconOnBlue/iconSmall/logo/logoWhite *-v3.svg, introVideo 288-v2.mp4, favicon /icons/nodbusiness-icon-v3.png, app icons 192/512 -v3) + BRAND_RENAMES redirects (16 legacy names) via next.config redirects(). Components: components/brand/{BrandLogo, BrandLogoVideo, BrandIntroVideo, GlobeLogo, SplashScreen, Wordmark}. app/favicon.ico also present. public/brand/nodbusiness-intro.mp4 (898 KB) still shipped though BRAND uses the 62 KB version. Next.js template leftovers in public/: file.svg, globe.svg, next.svg, vercel.svg, window.svg (no references found).
Manifest (public/manifest.json): name/short_name "Nodbusiness", theme_color #2563EB, background #ffffff, orientation portrait, icons purpose "any maskable" (combined), lang en. Viewport themeColor in layout is #ffffff/#0f172a (differs from manifest #2563EB).
Metadata: title template "%s | Nodbusiness", OG "Nodbusiness — Africa's Superapp", fallback URL https://nodbusiness.vercel.app.
Brand name variants (app, components, views, lib, locales, e2e, test, manifest):
- "Nodbusiness" 243 (canonical; e.g. app/layout.tsx:22, public/manifest.json:2, locales/en.json 51, am 15, fr 7, sw 7)
- "nodbusiness" 136 (URLs, file names, storage keys; app/layout.tsx:31)
- "NodBusiness" 26 — user-visible copy: components/education/EnrolSheet.tsx:140, components/rooms/BookingSheet.tsx:284, components/food/MenuOrderSheet.tsx:213, components/tours/TourBookingSheet.tsx:143, views/BusinessRooms.tsx:139, components/feed/PostMoreMenu.tsx:75 (share title fallback), lib/productScan.ts:35 ("NodBusiness sellers"), locales/en.json:946,1379,1695,2221,2278,2298,2455,2594,5801,5802 (10), fr.json:165, sw.json:165; comments: components/checkout/PurchaseModal.tsx:3, components/business/PaymentAccountsManager.tsx:4, views/Wallet.tsx:184, views/Cart.tsx:36
- "Empire X"/"EmpireX"/"Empire-X": 0 in frontend. Legacy "empire" only as identifiers: localStorage key `empire_lang` (lib/i18n.ts:49,141; lib/languages/preference.ts:53), template id `empire_elegant`/"Empire Elegant" (lib/layoutTemplates.ts:30-31, lib/showroomSectionFields.ts:587).
Storage key prefixes are mixed: `nb_*` (nb_auth, nb_lang_country, nb_splash_seen, nb_studio_*), `nb.studio.templateColumns`, `nodbusiness_*` (real_mode, ai_pos, ai_history, page_guide_enabled …), `nodbusiness-auth` (zustand persist), `empire_lang`.

## 3. Component library inventory
components/ui (57): shadcn/Radix primitives — accordion, alert, alert-dialog, avatar, badge, breadcrumb, button, card, carousel, chart, checkbox, collapsible, command, dialog, drawer (vaul), dropdown-menu, form, hover-card, input, input-otp, label, pagination, popover, progress, radio-group, scroll-area, select, separator, sheet, skeleton, slider, sonner, switch, table, tabs, textarea, toast, toaster, toggle, toggle-group, tooltip, use-toast; custom — AuthRequired, BookmarkButton, ConfirmDialog, CoverPositionEditor, DistanceRange, EmojiInsertButton, EmojiPicker, ErrorState, ImageUpload, MissingHint, SafeImage, ShareButton, Stars, UserIdentity, VerifiedBadge.
Primitives with no importer found: AuthRequired, accordion, alert, avatar, breadcrumb, card, carousel, chart, checkbox, collapsible, dropdown-menu, form, hover-card, pagination, progress, radio-group, scroll-area, separator, sheet, table, tabs, toggle-group, tooltip.
Usage vs raw HTML: <button> 600 vs <Button> 257; <input> 124 vs <Input> 237; <select> 62 vs <Select> 5; <textarea> 34 vs <Textarea> 13; manual role="tab" 14 (ui/tabs unused); raw type="checkbox" 30 (ui/checkbox unused); ui/card 0 users (cards hand-rolled). 158 <Button> instances override shape with rounded-full while the variant default is rounded-md.
Buttons: ui/button (cva: default, destructive, outline, secondary, ghost, link; sizes default/sm/lg/icon; sm and icon use .tap-target). Focus style in Button is `focus-visible:outline-none focus-visible:ring-1` (thinner than the global 2px outline in globals.css).
Modals/overlays — several implementations:
- Radix ui/dialog (13 importers), ui/alert-dialog (4), ui/ConfirmDialog (3), ui/drawer vaul (1), ui/sheet (0)
- Hand-rolled `fixed inset-0` overlays in 26 non-ui files, e.g. components/checkout/PurchaseModal.tsx, components/profile/ProfilePeek.tsx, components/messaging/{ChoiceDialog, CreateGroupDialog, ForwardDialog, NewMessageDialog, MessageActions}.tsx, components/feed/{PhotoViewer, GuestSignUpPrompt, BusinessShowroomFeed}.tsx, bottom "Sheets": components/education/EnrolSheet.tsx, components/rooms/BookingSheet.tsx, components/food/MenuOrderSheet.tsx, components/professional/ProSheet.tsx, components/appointments/AppointmentSheet.tsx, components/tours/TourBookingSheet.tsx, components/promo/PromoGuide.tsx, components/PageGuide.tsx, views/{Admin, Stories, ShowroomView, ShowroomCreate, ChatMembers}.tsx
- Manual role="dialog" in 21 files; hooks/useDialogFocus used by 8.
- Native window.confirm/prompt: ~19 calls, e.g. components/admin/ReportsQueue.tsx:51-52, components/admin/AppealsQueue.tsx:35, components/profile/ProfilePartnerships.tsx:122-123 (confirm + prompt), views/BusinessClasses.tsx:185, views/Orders.tsx:498, views/Admin.tsx:550 (prompt), views/BusinessRooms.tsx:291.
Feedback/toasts: two Toaster systems mounted in app/providers.tsx — shadcn ui/toaster + use-toast (used by views/BusinessAnalytics.tsx only) and sonner (74 files). react-hot-toast in package.json but not imported. Toast strings: 98 literal vs 101 via t().
Loading: ui/skeleton used by 6 files; animate-pulse 30; Loader2 spinner 226 occurrences / animate-spin 188; only one route loading.tsx. NavigationProgress top bar, SplashScreen.
Empty/error states: ui/ErrorState used by 2 files; no shared EmptyState component (ad-hoc in HomeMapTab, BusinessSpotlight, NearbyMap). ErrorBoundary.tsx + app error.tsx files; lib/PageNotFound.tsx has no importer (app/not-found.tsx is used).
Navigation/layout: components/layout/AppLayout.tsx (1,332 lines: sidebar, header, bottom nav, badges, socket, theme/language toggles), MainContent, PhoneSettingsMenu, WorkspaceSwitcher, DemoEnvironmentBanner; AuthLayout.tsx; components/guide/GuideLayout.tsx; landing/LandingContent.
Near-duplicates: views/AccountSettings.tsx vs components/profile/AccountSettings.tsx; Cart state in lib/CartContext.tsx + store/cartSlice.ts; auth in lib/AuthContext.tsx (65 users of useAuth) + store/authSlice.ts (zustand used by only 4 files); ai-flip-coin vs pg-flip-coin CSS duplicated (globals.css ~455–535); .scrollbar-hide and .no-scrollbar identical; lib/api/apiClient.ts compatibility shim.

## 4. Hard-coded colours / px / inline styles
- Hex literals in TSX: 124 (worst: views/ShowroomCreate.tsx 25, views/ProfileEdit.tsx 12, views/BusinessCreate.tsx 10, components/showroom/BuilderPreview.tsx 9, BusinessShowroomFeed.tsx 7, GlobeLogo.tsx 7, app/(auth)/auth/google/callback/page.tsx 6). Several are exempted in scripts/check-color-tokens.mjs HEX_EXEMPT (business-chosen colours) and THIRD_PARTY_HEX (Telegram/WhatsApp).
- rgb()/rgba() in TSX 22; hex/rgb in globals.css animations (#2563eb→#4f46e5→#7c3aed gradient; #4f46e5 is not a token).
- Raw Tailwind palette classes (bg-blue-500 …): 0 (guarded by check:colors).
- bg-white/text-white/text-black/bg-black: 573 (dark mode relies on !important overrides).
- Gradients (bg-gradient-to/linear-gradient): 33 despite the "solid fills, no gradients" note in globals.css:126.
- Inline style={{}}: 295 (SectionRenderer.tsx 43, PostCard.tsx 14, BusinessShowroomFeed.tsx 14, HomeMapTab.tsx 13, NewPieces.tsx 11, BusinessSpotlight.tsx 11, NearbyMap.tsx 9). app/global-error.tsx uses inline styles (expected). lib/googleAuth.ts:195-225 builds a DOM button with inline styles + innerHTML.
- Arbitrary px classes (-[Npx]): 485 (views/DevOps.tsx 86, AppLayout.tsx 34, views/Admin.tsx 24, ExternalDataSourcePanel.tsx 19, PostCard.tsx 17, FieldMapperPanel.tsx 15, HomeMapTab.tsx 13, AiAssistant.tsx 13).
- Radius usage: rounded-full 878, rounded-xl 465, rounded-2xl 319, rounded-lg 178, rounded-md 66, rounded 38. Shadows: shadow-sm 87, shadow-lg 46, shadow 35, shadow-2xl 31, shadow-md 27, shadow-xl 17 (no shadow tokens).

## 5. Accessibility infrastructure
- Skip link in app/layout.tsx (hard-coded English "Skip to main content", z-skip) → #main-content defined in AppLayout.tsx:950, LandingContent.tsx:154, GuideLayout.tsx:11, AgeGate.tsx:42, app/choose-mode/page.tsx:18,22, views/OrderStatus.tsx:129,130,203.
- Global :focus-visible 2px ring outline (globals.css base); `outline-none` appears 137 times, `focus-visible:` 134.
- .tap-target invisible 44x44 hit area (WCAG 2.5.5/2.5.8) on Button sm/icon, Switch, Checkbox, RadioGroup; sonner close-button hit area; .post-action-btn min-height 44.
- prefers-reduced-motion: global CSS kill-switch (animation/transition 0.01ms) + globe guard; 5 JS references.
- html lang static "en" in layout, synced on languageChanged in lib/i18n.ts (WCAG 3.1.1). Viewport allows zoom (maximumScale 5, userScalable true).
- aria-live/role=status/role=alert: 139 occurrences. aria-label literal 68 vs expression 379. onClick on div/span/li/img: 18. <img> 21 (BrandLogo, BrandLogoVideo, SplashScreen need alt check), SafeImage 65, next/image 15 files. title= attributes 84.
- Forced-colours: Button has forced-colors:border.
- No eslint-plugin-jsx-a11y (eslint.config.mjs uses js, typescript-eslint, react, react-hooks, @next/next core-web-vitals).
- Axe tests: e2e/signed-in-a11y.spec.ts (axe WCAG 2a/2aa/21a/21aa/22aa on /feed, /analytics, /referral, /profile, /orders, /cart, /messages, /notifications, /bookmarks, /privacy-security, /my-business, light and dark), e2e/landing-hero-fit.spec.ts (axe on /landing, chromium + webkit). e2e/landmarks.spec.ts (skip target, one main, heading: /landing, /login, /register, /forgot-password, /service-agreement, /marketplace, /feed, /businesses, /offline, /no-such-page, showroom without hero). e2e/reflow-targets.spec.ts (320px reflow on /feed, /marketplace, /businesses; show-password target; forced colours; profile 320px). Vitest: test/CreatePostForm.a11y.test.tsx, test/contrast.test.ts, test/a11y/iconOnlyButtons.test.ts, test/showrooms/badgeContrast.test.tsx, test/tapTargets.test.ts, test/layout/headerBadgeLabels.test.ts.
- Not axe-covered: public showroom/p/[username], product detail, checkout/PurchaseModal, admin, DevOps, studio/ShowroomCreate, auth pages (only landmarks), order tracking, appeal, guide.

## 6. Performance infrastructure
- Images: next.config images avif/webp, minimumCacheTTL 30 days, remotePatterns from lib/imageHosts.ts (own storage hosts only; others render unoptimised via SafeImage). Raw <img> 21.
- Fonts: next/font Inter (self-hosted, latin only), Inter loaded twice (app/layout.tsx and lib/siteFonts.ts) + Playfair Display + Space Grotesk.
- Client/server: 321 of 562 source files are 'use client'; 57 of 71 page.tsx are client; app/(app)/layout.tsx is 'use client'; app/providers.tsx wraps all pages in client providers (I18n, Theme, Auth, Splash, Cart, React Query, AgeGate).
- Code splitting: 46 dynamic()/import() sites; AiAssistant and PageGuide dynamic + DeferredMount; locales am/fr/sw lazy; language data.json lazy (~65 KB); leaflet/react-leaflet dynamic; @zxing, emoji-mart, country-coder dynamic. Statically imported heavy libs: jspdf (lib/generateInvoice.ts ← views/Orders.tsx:18; lib/generateSubscriptionReceipt.ts ← views/SubscriptionReceipt.tsx:12), recharts (components/ui/chart.tsx; plus 2 others), framer-motion (11 files incl. PostCard, ProfilePeek, MessageActions, HomeMapTab), socket.io-client, qrcode.react (3), embla, cmdk, vaul. en.json (245 KB, 4,325 keys) is bundled into every page (lib/i18n.ts static import).
- Unused dependencies (no imports found): moment, html2canvas, react-day-picker, react-hot-toast. exceljs is devDependency (scripts).
- Data fetching: axios client imported by 111 files; React Query provider configured (staleTime 60s, gcTime 10m, retry 1, refetchOnWindowFocus true) but useQuery/useMutation used in only 1 file (components/suggestions/PeopleYouMayKnow.tsx); remainder useEffect + axios. apiFetch (11 files), raw fetch (7). Axios timeout 60s (Render cold start).
- Caching/revalidation: app/landing/page.tsx `dynamic = 'force-dynamic'`; app/sitemap.ts revalidate 3600; lib/sharePreview.ts revalidate 300/60; publicResourceStatus no-store. proxy.ts runs on every page request and, for guests on full page loads, calls the API to check public resource existence (latency on public pages).
- Observability: Sentry (instrumentation.ts server/edge; instrumentation-client.ts deferred idle load; tracing excluded unless SENTRY_ENABLE_TRACING; source maps uploaded then deleted) + GlobalErrorReporter posting to /api/devops/errors/report (second error pipe). No web-vitals reporting (no useReportWebVitals). e2e/performance-budget.spec.ts budgets video bytes only (no JS/LCP budgets).
- PWA: public/sw.js v6 — offline page, cache-first for /_next/static, network-first for brand assets, no page/API caching (privacy F-048), push + notificationclick (openWindow(data.url) without same-origin check). ServiceWorkerRegistrar component. e2e/service-worker.spec.ts.
- Weight: public/promo 61 MB of mp4/webp in the deploy; nodbusiness-intro.mp4 898 KB unused by BRAND.

## 7. Security in the frontend
- Tokens: access JWT in module memory only (lib/api/client.ts); HttpOnly refresh cookie; non-sensitive `nb_auth=1` hint cookie (SameSite=Lax, Secure on https) used by proxy.ts for route gating; legacy localStorage `access_token` actively removed; single-flight refresh with Web Locks across tabs; preflight refresh when <30s left. Socket.io auth via callback with current token, connects directly to NEXT_PUBLIC_API_BASE_URL (cross-origin) while REST goes via same-origin /api rewrite.
- zustand persist `nodbusiness-auth` stores `user` object + isAuthenticated in sessionStorage (PII in web storage). localStorage: 77 calls incl. AI history `nodbusiness_ai_history`, message drafts `${draftKey}:older`.
- Headers (next.config.ts): X-Content-Type-Options nosniff, X-Frame-Options DENY, X-XSS-Protection "1; mode=block" (deprecated), Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy camera=(self), microphone=(), geolocation=(self), COOP same-origin-allow-popups (unsafe-none on /auth/google/callback), poweredByHeader false. No Strict-Transport-Security set in app config (no vercel.json) — depends on Vercel default: NOT VERIFIED.
- CSP (lib/csp.ts via proxy.ts, per-request nonce): script-src 'self' nonce 'strict-dynamic' accounts.google.com browser.sentry-cdn.com (+unsafe-eval dev); style-src 'unsafe-inline'; img-src https: data: blob:; connect-src api + ws + *.sentry.io, api.chapa.co, accounts.google.com, *.supabase.co/.in; frame-src Google, YouTube, google maps, OSM; object-src none; frame-ancestors none; base-uri/form-action self; upgrade-insecure-requests when https. proxy.ts matcher excludes static assets (CSP header absent on those). e2e/csp.spec.ts.
- dangerouslySetInnerHTML: components/ui/chart.tsx:74 (shadcn chart style tag; chart.tsx has no importer), components/seo/JsonLd.tsx:16 (escaped serializeJsonLd, `<` → \u003c; test/seoStructuredData.test.ts). innerHTML: lib/googleAuth.ts:211 (template with constant label). No eval/new Function.
- External scripts: none via <script>/next/script; Google sign-in is popup + postMessage/BroadcastChannel (origin checked at lib/googleAuth.ts:150-153, but accepts empty origin). Sentry SDK loaded lazily.
- target="_blank" without rel on next/link: components/admin/ReportsQueue.tsx:87 (href from report.target_link), components/showroom/PublishChecklistDialog.tsx:78,95,110,111 (internal). window.open: lib/googleAuth.ts:105.
- NEXT_PUBLIC_ env names: API_BASE_URL, APP_URL, GOOGLE_CLIENT_ID, IMAGE_HOSTS, SENTRY_DSN, SENTRY_ENVIRONMENT, SENTRY_TRACES_SAMPLE_RATE, VERCEL_GIT_COMMIT_SHA. Server-only: API_PROXY_SECRET, SENTRY_AUTH_TOKEN/ORG/PROJECT, SENTRY_DSN, E2E_ALLOW_API_MOCKS. No non-public process.env reads in components/views/hooks.
- Client IP forwarding signed (lib/clientIpForwarding.ts) for /api; E2E mock cookie honoured only with E2E_ALLOW_API_MOCKS server flag. safeReturnPath for redirects (tested).
- robots.ts disallows /admin, /api/, /settings, /wallet.

## 8. i18n
- i18next + react-i18next + browser language detector (localStorage `empire_lang`, navigator); always first render in English then applySavedLanguage after hydration. SUPPORTED_LANGUAGES en, am, sw, fr; separate CLDR language picker (lib/languages, data.json ~hundreds of languages, flags) — picker offers far more languages than have translations.
- Key parity vs en (4,325 leaf keys, 80 namespaces): am 1,056 (24.4%, 0 orphans); fr 283 (6.5%, ~237 identical to English); sw 283 (6.5%, ~233 identical to English). Stubs documented in lib/i18n.ts header.
- Files using translation: 149 of 408 non-test TSX (251 TSX without i18n). Estimated JSX English text nodes ≥264 (Admin 16, ServiceAgreement 13, BusinessAnalytics 13, DevOps 11, CouponsManage 11, AppointmentSetupManager 9, JobFields 8, FarmFields 8, Referral 7); 97 literal placeholders, 68 literal aria-labels, 98 literal toast strings; error pages (app/error.tsx:38, global-error.tsx:44), skip link, metadata, window.confirm texts in English.
- Dates/currency: lib/date.ts (date-fns, no locale passed in excerpts), toLocale(Date|Time)String 139 calls, Intl.* 5, lib/money.ts formatAmount uses toLocaleString(undefined) (browser locale, not app language); ETB/birr strings and lib/etbBilling.ts. No Ethiopian calendar handling seen.
- Tooling: scripts/language export/import/check/sections (workbook), test/i18n (3), test/languages (3).

## 9. Test inventory
- Vitest: 213 test files (test/ 208 incl. showroom 24, business 21, feed 12, messaging 8, orders 6; views/__tests__ 4; lib/__tests__ 2; component-colocated e.g. AiAssistant.test.tsx, SectionRenderer.builder.test.tsx). jsdom, threads pool, maxWorkers 2, setup test/setup.ts (mocks next/navigation), __mocks__/lib/api. @vitest/coverage-v8 installed; no coverage threshold seen in vitest.config.mts. fast-check present (property tests).
- Playwright: 24 specs — auth, signup, google-auth, account-mode-live, demo-mode.mocked, demo-ended, business-analytics, business-location, business-showroom-flow, buy-normal-product, checkout, room-booking, chat, messaging (4 device projects), showroom-sections, public, landmarks, signed-in-a11y, landing-hero-fit (chromium + webkit), reflow-targets, csp, not-found, missing-pages-404, performance-budget, service-worker. Single worker, retries 1 on CI, target-guard refuses non-local DB; check-no-skips.mjs fails CI on skips. Browser projects: chromium only for most; no Firefox.
- Views with no test reference: Admin, BusinessAnalytics (e2e only), BusinessClasses, BusinessDeliveries, BusinessInventory, BusinessTours, Businesses, ChatRoom, CouponsManage, DevOps, ForgotPassword, HashtagFeed, Home, Messages, Profile, ResetPassword, SubscriptionReceipt. Component folders with no tests: analytics, appeals, devops, guide, pwa, subscription, suggestions.
- No visual-regression tests; no Lighthouse/JS bundle budget; no axe in Vitest component tests except helpers.

## 10. Notable inconsistencies (file:line)
1. Brand spelling "NodBusiness" in user-visible copy vs canonical "Nodbusiness": locales/en.json:946,1379,1695,2221,2278,2298,2455,2594,5801,5802; components/education/EnrolSheet.tsx:140; components/rooms/BookingSheet.tsx:284; components/food/MenuOrderSheet.tsx:213; components/tours/TourBookingSheet.tsx:143; views/BusinessRooms.tsx:139; components/feed/PostMoreMenu.tsx:75; lib/productScan.ts:35.
2. Legacy "empire" naming in storage key `empire_lang` (lib/i18n.ts:49) amid nb_/nodbusiness_ prefixes; three storage prefix styles.
3. Two toast systems mounted (app/providers.tsx Toaster + SonnerToaster); use-toast only in views/BusinessAnalytics.tsx.
4. Two state systems for auth and cart (lib/AuthContext.tsx + store/authSlice.ts; lib/CartContext.tsx + store/cartSlice.ts); React Query provider with 1 consumer.
5. Modal patterns: Radix Dialog vs 26 hand-rolled overlays vs window.confirm/prompt (views/Admin.tsx:550, components/profile/ProfilePartnerships.tsx:122-123).
6. Button default radius rounded-md vs 158 rounded-full overrides; Button focus ring-1 vs global 2px outline (components/ui/button.tsx:8).
7. Unused shadcn primitives (card, tabs, checkbox, tooltip, dropdown-menu, table …) while equivalents are hand-built (role="tab" ×14, type="checkbox" ×30).
8. Tiny text sizes text-[7px]/[9px]/[10px] (e.g. components/showroom/ShowroomDoctorPanel.tsx:92, components/showroom/TemplateFeedTile.tsx:151, components/layout/AppLayout.tsx:665,1021).
9. Gradients used (33) despite "solid fills instead of gradients" rule (globals.css:126); non-token #4f46e5 in globals.css coin gradients.
10. Theme colour mismatch: manifest theme_color #2563EB vs layout viewport #ffffff/#0f172a.
11. html lang "en" and English-only error/skip/metadata strings; fr/sw "translations" ~84% identical to English.
12. Duplicate AccountSettings (views/AccountSettings.tsx, components/profile/AccountSettings.tsx); unused lib/PageNotFound.tsx; unused public template SVGs; unused deps moment/html2canvas/react-day-picker/react-hot-toast.
13. tsconfig strict false while tsconfig.strict.json exists with empty baseline.
14. Only one loading.tsx for 71 pages; spinners (Loader2 ×226) dominate over skeletons (6 users).
15. Link target="_blank" without rel at components/admin/ReportsQueue.tsx:87 (dynamic href).
16. Deprecated X-XSS-Protection header; HSTS not set in repo config (NOT VERIFIED at Vercel).
