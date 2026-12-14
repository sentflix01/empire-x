# Project Decisions and Open Questions

This is the concise, cross-cutting decision log for decisions that affect how
work is carried out. Feature-specific technical rationale may remain in
`docs/architecture/ADR.md` or the relevant product specification.

## Confirmed working agreements

These are captured from the repository's current contributor documentation.
They remain subject to an explicit maintainer decision if that documentation
is amended.

| Decision | Source / rationale |
|---|---|
| Work in the existing monorepo, with frontend and backend concerns kept in their respective packages. | Repository structure and `CONTRIBUTING.md`; avoids mixing UI and server responsibilities. |
| Use focused branches with the documented `feat/`, `fix/`, `chore/`, `refactor/`, or `docs/` prefixes. | `CONTRIBUTING.md`; makes change intent visible. |
| Use Conventional Commit messages. | `CONTRIBUTING.md`; keeps change history consistent. |
| Parameterize SQL and apply backend validation, authentication, and resource-ownership checks to protected API behavior. | `CONTRIBUTING.md` and `docs/ENGINEERING_STANDARDS.md`; protects data and prevents injection/unauthorized access. |
| Register and document new feature flags in the existing backend flag system. | `CONTRIBUTING.md` and `docs/product/FEATURE_FLAGS.md`; keeps rollout behavior reviewable. |
| Update maintained documentation when a change affects documented behavior. | `CONTRIBUTING.md`; prevents API, product, and operational guidance from drifting. |
| Keep secrets and local environment files out of Git; use example templates for setup guidance. | `CONTRIBUTING.md`, `.gitignore`, and `SECURITY.md`; protects credentials. |
| Prefer focused tests and package-specific checks; run the broader contributor gates before a pull request. | `CONTRIBUTING.md` and package scripts; balances fast feedback with release confidence. |

## Conflicts requiring verification

These are observations, not decisions. Resolve them in the owning source
documents when verified; do not copy stale values into new work.

| Topic | Conflicting evidence | Required action |
|---|---|---|
| Backend Express version | Root `README.md` describes Express 4; `backend/package.json` currently declares Express 5. | ✅ Resolved 2026-10-31 — `README.md` updated to Express 5. Treat `package.json` as authoritative. |
| Frontend hosting | `frontend-next/README.md` mentions Cloudflare Pages, while root project docs describe Vercel. | ✅ Resolved 2026-10-31 — `frontend-next/README.md` updated to Vercel throughout. Active deployment is Vercel as confirmed by `ENVIRONMENT_VARIABLES.md` and CI/CD workflows. |
| Local developer setup | `docs/ONBOARDING.md` and root `README.md` have differing and partially duplicated setup instructions. | ✅ Resolved 2026-10-31 — `docs/ONBOARDING.md` is the canonical local setup guide. Root `README.md` links to it for detail. |

## Open decisions

- ~~Confirm and document one canonical local setup path~~ ✅ Resolved 2026-10-31 — `docs/ONBOARDING.md` is canonical.
- ~~Confirm the active frontend hosting target~~ ✅ Resolved 2026-10-31 — Vercel confirmed; `frontend-next/README.md` updated.
- Decide whether the engineering handbook's broad statements (for example,
  mandatory feature flags or endpoint versioning) are universal requirements
  or recommendations, then align them with actual practice.

## Accepted feature decisions

### 2026-10-16 — NodBusiness never holds customer funds; revenue is subscriptions only

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Context:** The platform charged a 3% commission and kept a user wallet,
  both of which require holding customer money.
- **Decision:** Remove the platform commission and the money-holding wallet.
  Sellers are paid directly, by external payment or by an integrated provider
  that settles to the seller's own account. Creator partnership commissions
  are recorded and reported only; the parties settle directly.
- **Consequences:** Checkout must never charge into a platform-owned account.
  Real wallet balances must be paid out or zeroed before the wallet is switched off.
- **Related documentation:** [Platform model decisions](../docs/decisions/platform-model-decisions.md) §1

### 2026-10-16 — Guest checkout, external-payment confirmation and address privacy

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Decision:** Guests buy without an account using phone and email and a
  private order link; notifications go by email first and SMS later. For
  external payments the buyer reports payment (receipt optional, stored
  privately) and only the seller confirms; unconfirmed orders expire after 7
  days. Only business contact details are public by default, per-field
  visibility is owner-controlled and server-enforced, and the pickup address
  shows only after an order.
- **Related documentation:** [Platform model decisions](../docs/decisions/platform-model-decisions.md) §2

### 2026-10-16 — ETB subscription plans and owner access until deletion

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Decision:** Plans are Normal ETB 100, Premium ETB 500, Pro ETB 1,000 and
  Enterprise custom per month, replacing the `$12 / $49` table shipped in PR
  #104. USD equivalents are kept only for billing businesses outside Ethiopia.
  After expiry the owner keeps full access (view, edit, renew) to the hidden
  business until the Day-10 deletion, replacing the implemented Day-3 owner
  lockout.
- **Related documentation:** [Platform model decisions](../docs/decisions/platform-model-decisions.md) §3, §6

### 2026-10-16 — Guests browse Real content read-only; Demo only through Try Demo

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Decision:** Visitors without an account browse Real businesses, products,
  services and feeds read-only and never connect to Demo data. A business QR
  code or link opens only that business's public page, with Back to Landing
  and Try Demo buttons. Real published businesses stay findable by search
  engines. Demo/Real separation is audited across reads, writes, profiles,
  feeds, search, showroom pages and cache keys; Demo payments never reach real
  providers. This replaces "Explore as guest shows Demo content only".
- **Related documentation:** [Platform model decisions](../docs/decisions/platform-model-decisions.md) §7

### 2026-10-16 — Demo businesses simulate their core flows, built through the builder

- **Status:** Accepted. **Supersedes** the 2026-10-15 decision below.
- **Decision owner:** Project owner (@Sent)
- **Decision:** Demo businesses (ride service, telecom, booking, supermarket,
  pharmacy, government) simulate their core flows, clearly labelled as Demo,
  with 5–10 or more working products or services each. Every template and demo
  site is built through the real Build/template → customize → publish
  pathway. A research step decides the best presentation for each business
  type before building. The ride-service route line is simulated.
- **Related documentation:** [Platform model decisions](../docs/decisions/platform-model-decisions.md) §8

### 2026-10-15 — Demo storefronts showcase supported flows without simulating external integrations

- **Status:** Superseded on 2026-10-16 by "Demo businesses simulate their core flows, built through the builder" above.
- **Decision owner:** Project owner
- **Context:** The Demo should demonstrate different business models, while the
  current platform does not provide live ride dispatch, telecom provisioning,
  government transactions, or confirmed third-party appointment reservations.
- **Decision:** Seed clearly fictional business-specific storefronts with
  5–10 relevant catalog or service listings. Use the existing order flow for
  listed products and the authenticated inquiry flow for service and booking
  requests. Label requests as inquiries, not confirmations, and disclose where
  a showcase is not an official or integrated service.
- **Rationale:** The examples should be interactive without misleading buyers
  about fulfillment or pretending an external provider is connected.
- **Consequences:** Demo can exercise product discovery, checkout, and
  business-owner inquiry workflows. Live dispatch, provider activation, official
  government submissions, and guaranteed reservations remain out of scope
  until their real backend integrations exist. Keep both personal and business
  identity fields in the existing single profile row; do not create duplicate
  profile rows for the Demo owner.
- **Related documentation:** [Demo workspace deployment](../docs/operations/DEMO_WORKSPACE_DEPLOYMENT.md)

### 2026-10-16 — Owners choose public or private; guests see the business feed only

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Context:** Every business site was open to anyone, and guests could read
  personal posts and profiles.
- **Decision:** Each business is **Public** (default) or **Private**. Private
  businesses, their sites and products are for signed-in users only and are
  hidden from guests, the sitemap and search engines. Guests see the business
  feed only; personal posts, stories, people and personal profiles need
  sign-in. This narrows "open without signing in" and "findable by search
  engines" to public businesses.
- **Consequences:** Guest-facing reads go through `lib/siteVisibility.ts`;
  a guest request for private or personal content gets `401 SIGN_IN_REQUIRED`
  and the page shows "Sign in to view". Response caches split guests from
  members.
- **Related documentation:** [Platform model decisions](../docs/decisions/platform-model-decisions.md) §2, §7.1, §7.3, §7.5

### 2026-10-16 — Legacy websites get a Business profile and a 30-day free period

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Context:** All 12 public production sites were published before every site
  had to belong to a Business profile (`business_id` is null), so the new
  visibility rules would hide them.
- **Decision:** `migrate59` creates one Business profile per real owner from
  their latest site's title and category, links their published sites, grants
  30 days free at the plan tier their sections need, and notifies them in the
  app; the lifecycle job emails each owner once. After the free period the
  normal expiry timeline applies.
- **Consequences:** The free period must not end before owners can pay in ETB
  (Phase 1). If Phase 1 slips, extend the grant before it ends.
- **Related documentation:** [Database](../docs/backend/DATABASE.md), [Platform model decisions](../docs/decisions/platform-model-decisions.md) §4, §6

### 2026-10-16 — globals.css is the only Tailwind configuration; CI fails on missing utilities

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Context:** The Next.js 16 move (2026-07-07) upgraded to Tailwind v4 but kept
  the v3 `tailwind.config.js`, which v4 never loads. Theme colours, enter/exit
  animations and the custom radius were silently missing in production for
  three months (151 utilities).
- **Decision:** `frontend-next/app/globals.css` is the single source of theme
  tokens (`@theme`) and Tailwind plugins (`@plugin`). There is no
  `tailwind.config.js`. `npm run check:css` runs after every CI build and fails
  when the source uses a theme or plugin utility the build did not generate.
- **Consequences:** New tokens, including ones a shadcn component needs, are
  added to `@theme` in the same change. The checker's allowlist is only for
  strings that are not classes.
- **Related documentation:** [Engineering Standards](../docs/ENGINEERING_STANDARDS.md#theme-tokens-and-tailwind-v4) (PR #106)

### 2026-10-16 — The Nodbusiness emblem is the only brand mark; onboarding is personal-only

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Context:** A crown (the 👑 emoji and lucide's `Crown` icon) stood in for
  the brand in the tab title, onboarding, the 404 page, site footers, invoices
  and the Showroom Studio and Showrooms icons. Onboarding also offered a
  Business Profile path that wrote business fields to the user profile without
  creating a business or a website.
- **Decision:** Use the real emblem (`frontend-next/components/brand/BrandLogo.tsx`,
  `/brand/nodbusiness-icon.svg`) everywhere a crown was. A test fails if a
  crown emoji or a lucide `Crown` import returns. Onboarding has a single
  Personal Information step. Businesses and their websites are created later
  from Businesses or Showroom Studio.
- **Consequences:** Invoices draw the emblem as an image. Onboarding never
  changes an existing profile's business flag.
- **Related documentation:** `frontend-next/test/brand/noCrownBranding.test.ts`, `frontend-next/test/onboarding.test.tsx`

### 2026-10-16 — A published website is maintained from the business profile editor

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Context:** The business profile editor had a category grid and a link into
  Showroom Studio, so every content change to a live site meant reopening the
  full builder.
- **Decision:** The editor's "Your website" section loads the owner's
  published site and edits every section it has, saving straight to that site
  (`PUT /api/showrooms/:id`, which re-checks plan entitlements). Adding,
  removing or reordering sections and changing the template stay in Studio.
  Studio and the panel share `lib/showroomSectionsCodec.ts`.
- **Consequences:** Editing the hero's name or tagline also updates the site's
  title or description. The slug never changes, so shared links and QR codes
  keep working. Owners without a published site are sent to Studio.
- **Related documentation:** `frontend-next/components/profile/WebsiteSectionsPanel.tsx`, `frontend-next/test/profile/WebsiteSectionsPanel.test.tsx`

### 2026-10-17 — Legacy websites stay free for six months while the platform is in its trial

- **Status:** Accepted (amends decision 1 of the NodBusiness Build Plan, 2026-10-16)
- **Decision owner:** Project owner (@Sent)
- **Context:** Decision 1 gave the 12 websites published before paid publishing
  a Business profile with a 30-day free period, ending about 2026-11-15. The
  platform is still in a trial with tester-owned sites, much remains to fix
  before beta registration, and ETB checkout (Phase 1, Chapa) is not live, so
  those owners could not pay when the period ended.
- **Decision:** The free period is six months from when each profile was
  created (about 2027-04-16 for the existing 12). `migrate62.js` extends
  existing trialing grants; `migrate59.js` now grants six months to any legacy
  site it still finds.
- **Consequences:** No legacy site enters the expiry timeline before April
  2027. Phase 1 is no longer driven by the November date. Paid (active)
  subscriptions are untouched.
- **Related documentation:** [Database](../docs/backend/DATABASE.md) (migrate62)

### 2026-10-17 — ETB plans are prepaid through Chapa

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Context:** Decision 3 of the Build Plan chose Chapa for ETB
  subscriptions. Chapa has no recurring billing; each payment is a one-time
  checkout.
- **Decision:**
  - Owners prepay 1, 3, 6 or 12 months and are reminded before the period
    ends (no automatic charging).
  - Upgrading mid-period pays the price difference for the days left (30-day
    month, rounded up to whole birr) and keeps the end date; months can be
    added at the new price.
  - Downgrades take effect when the paid period ends.
  - A payment counts only after the backend re-verifies it with Chapa;
    webhooks, callbacks and return pages only trigger that check.
  - Stripe stays for USD.
- **Consequences:** `subscription_payments` holds every checkout and receipt.
  Renewal reminders and the scheduler checks follow in Phase 1's later PRs.
- **Related documentation:** [Subscriptions](../docs/backend/SUBSCRIPTIONS.md#prepaid-etb-through-chapa-phase-1)

### 2026-10-17 — Website cards sell through products or requests

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Context:** Buy Now on cards typed into website sections (services,
  packages, best sellers, pricing plans) opened a dead-end popup, because
  those cards are not catalogue products and orders need a product.
- **Decision:** Both paths:
  - **Linked:** in Showroom Studio a card can be linked to one of the owner's
    catalogue products ("Sell as product"); Buy Now then sells that product at
    its current price and stock.
  - **Not linked but priced:** Buy Now becomes Request to order. The seller
    sets the price, then it is a normal direct order (the buyer pays the
    seller directly). The server accepts requests only for items on that
    seller's own website.
  - **No price, or "Get Quote":** no Buy Now.
- **Consequences:** `orders.listed_price_text` and the `requested` status
  (migrate64), `lib/sectionItemPurchase.ts` (one rule for every card list),
  and the Studio `ProductPicker`. The popup always reloads a linked product,
  so a card's typed price never overrides the real one.
- **Related documentation:** [API](../docs/backend/API.md) (`/api/direct-orders/requests`, `/set-price`) — PRs #123 and this one

### 2026-10-17 — The business profile page shows the published website

- **Status:** Proposed (accepted when its pull request merges)
- **Context:** The business profile page (`/profile/<id>?view=business`)
  rendered the category template's sample sections from `business_sections`
  (for example "Electronics Appliances Standard · From $16"). Owners cannot
  edit those cards or link them to products, so they bypassed the Studio
  site's product links and requests.
- **Decision:** The page shows the business's published Studio site: the most
  recently updated published showroom with that `business_id`, read through
  `GET /api/showrooms` (which applies expiry, private-business and the 24-hour
  post-plan grace rules for visitors). It uses the same `SectionRenderer` and
  Buy flow as the site page, and `PurchaseModal` gets the site's id. The
  template sections are only a fallback when there is no published site.
- **Consequences:** The owner's Edit and View site buttons open that site.
  A site with its own contact section replaces the page's built-in contact
  block. The profile's business list matches a site to its business by
  `business_id` first (titles may differ), and by name only for sites without
  a link, so a linked site no longer appears as a second business.
- **Related documentation:** `frontend-next/components/profile/BusinessProfile.tsx`, `frontend-next/test/profile/BusinessProfile.site.test.tsx`


### 2026-10-17 — Showroom Studio is manual, publish-only, and laid out per device

- **Status:** Proposed (accepted when its pull request merges)
- **Context:** Studio's toolbar held about 25 controls in one sideways-scrolling
  row with Publish last (off-screen at 768px and below); the phone Sections tab
  left about 110px for the list; the tablet sections drawer covered the
  preview. Studio also offered "Export HTML" and "Copy code", and the floating
  AI assistant sat over the form.
- **Decision:** (owner) Websites are published **only on NodBusiness**: the
  HTML export, copy-code and raw-HTML preview are removed (a full-screen
  in-app preview replaces the last). Studio has **no AI inside**: every word,
  photo and price is entered by the owner, and the AI assistant is hidden on
  the Studio route. One top bar on every screen (Back, name and save status,
  Undo/Redo, Style, More, Publish), with Publish always visible. One layout is
  rendered at a time, chosen from Studio's own width: phone (under 520px: Edit
  or Preview, with Sections in a see-through panel over the preview, 40–100%,
  remembered), tablet (sections or editor beside the preview) and desktop
  (three columns from 960px). Undo groups typing in one field until a 1s
  pause; completion counts only the sections on the page.
- **Consequences:** The Sections list shows the page top to bottom with
  labelled move and remove buttons, plus an Add catalogue (the dead
  `resources` entry is gone). The Studio e2e mock now gives the signed-in
  owner a Business profile, since publishing requires one (#117).
- **Related documentation:** `frontend-next/views/ShowroomCreate.tsx`, `frontend-next/components/showroom/studio/`, `frontend-next/hooks/useStudioLayout.ts`, `frontend-next/test/showroom/studioDevices.test.tsx`

### 2026-10-17 — Every Studio section works as shown, in words owners already use

- **Status:** Proposed (accepted when its pull request merges)
- **Context:** A strict review of the Studio sections found:
  - Inventory Catalog and Live Location rendered nothing on published sites
    (owners could pay for Pro and get an empty section).
  - Newsletter saved nothing.
  - The Save button and catalogue were missing from the preview, because the
    preview was a second, separate renderer.
  - Every photo was a pasted image address.
  - The site security policy blocked YouTube and map frames, so Video and Map
    could not show on a live site.
  - The Style font choice and WhatsApp button were never saved, and the fonts
    were never loaded.
  - The top button disappeared when the page had nothing to sell.
- **Decision:**
  - **One renderer.** Studio's preview renders through the published site's
    `SectionRenderer`.
  - **Product catalogue.** It lists the business's real products with search,
    categories and an optional "left in stock".
  - **Live location.** Visitors see the owner's last shared position (10
    minutes, by the existing API) on a map; only the owner sees "Share my
    location now".
  - **Email sign-up.** Addresses are stored in `showroom_newsletter_signups`
    (migrate66; public `POST /api/showrooms/:id/newsletter`, rate-limited, only
    for a published site with that section; owner-only `GET`). The owner sees
    them on their website page. They are personal data: never shown to
    anyone but the site owner, and deleted with the site.
  - **Forms in owners' words.** "Add photo" uploads replace image addresses.
    No colour, icon or map-embed codes in forms: those fields are hidden but
    kept, so existing sites are unchanged. Maps come from the typed address.
  - **Video and maps load.** The policy adds `frame-src` for
    youtube-nocookie/YouTube, Google Maps and OpenStreetMap.
  - **Style is saved.** Font and WhatsApp button are stored on the top
    section, and the fonts are self-hosted with `next/font`.
  - **The top button always lands.** It goes to the catalogue, then
    services, items or price list, then contact.
  - **Plain names.** Every section carries a plain name and a one-line purpose.
- **Consequences:** Section and field keys are unchanged (sites keep their data). `lib/showroomSectionFields.ts`
  (the older business-template editor) still uses image addresses and is a separate follow-up.
- **Related documentation:** `frontend-next/lib/builderSections.ts`, `frontend-next/components/showroom/SectionRenderer.tsx`, `frontend-next/components/showroom/BuilderPreview.tsx`, `backend/routes/showrooms.ts`, `backend/db/migrate66.js`, `frontend-next/test/showroom/sectionsLive.test.tsx`, `backend/test/db/newsletterSignups.db.test.js`

### 2026-10-17 — Studio pieces for local businesses: pay, hours, menu, offer

- **Status:** Proposed (accepted when its pull request merges)
- **Context:** Local businesses need four basics the Studio catalogue lacked:
  - where to send money
  - when they are open (the renderer's old hours block showed made-up
    default hours)
  - a menu
  - a time-limited offer
- **Decision:** Four new sections. Keys are registered in
  `backend/lib/builderSectionRequirements.js`, all on the **free tier**
  (owner may move them to a paid plan later).
  - `payment_info` (**How to pay me**) is a living piece. It reads the
    business's active `business_payment_accounts` through `GET
    /api/businesses/:id/checkout-info`, the same source as checkout, so it is
    never retyped and never out of date. Visitors don't see it when there
    are no accounts. The owner gets a link to add them.
  - `hours` (**Opening hours**) is a weekly picker. It shows "Open now" or
    "Closed now" in the visitor's local time, including hours past midnight.
    No placeholder hours are shown.
  - `menu` (**Menu**) has dishes grouped by the owner's own group names,
    with an optional photo. Order uses the existing buy and request-to-order
    flow.
  - `offer` (**Today's offer**) has a last day. After it, visitors don't see
    the offer and the owner sees a notice. The button goes to what the
    business sells.
- **Consequences:** Older template menus (`menu` with `items`) still render
  as before. The business edit page's payment section has a
  `#payment-accounts` anchor for the owner link.
- **Related documentation:** `frontend-next/components/showroom/NewPieces.tsx`, `frontend-next/lib/openingHours.ts`, `frontend-next/components/showroom/HoursField.tsx`, `frontend-next/lib/builderSections.ts`, `frontend-next/test/showroom/sectionsLive.test.tsx`

### 2026-10-18 — People-first interactions on posts, comments and profiles

- **Status:** Proposed (accepted when its pull request merges)
- **Context:** The owner asked for a post menu like other social apps (picture: reaction row + actions), chosen from best practice across platforms but fitted to NodBusiness, on both sides: what you control on your own posts, and how you interact with other people's posts, comments and likes. Posts had a single heart; comment emoji saved nothing; there was no hide, mute or report; blocks only applied to chat; the Privacy page showed settings it never saved.
- **Decision:**
  - **Reactions:** one per person per post: ❤️ 👍 😂 😮 😢 👏 🔥. They reuse the `likes` row, so existing likes become ❤️ and `like_count` is the total. They come with a "who reacted" list. Comments get reactions too (`comment_reactions`).
  - **The More button (bottom-right of the action bar)** opens the reaction row plus actions:
    - **Your own post:** edit, pin (up to 3, shown first on your profile), who can comment (everyone / followers / no one), hide reaction count, notifications off, copy link, share, delete.
    - **Someone else's post:** reply, save, copy link, share, save photo, follow, not interested (with Undo), mute, block (asks first), report with plain reasons.
  - **The top ⋯** keeps only the Personal/Business view switch.
  - **Comments:**
    - **Your own comment:** edit (shows "edited") and delete.
    - **Someone else's comment:** reply, copy, report, mute or block the author.
    - **On your own post:** restrict a commenter (their comments are seen only by them and you) and delete any comment.
  - **Blocks work both ways everywhere:** posts, comments, reactions, follows, search and new messages. Blocking ends follows both ways.
  - **Privacy settings are saved and enforced:**
    - who can see my posts: everyone / followers / only me (name and photo stay visible)
    - appear in search
    - who can comment on my new posts
    - who can message me: everyone / my followers / nobody
    - show my reactions
    - blocked, muted and restricted people are listed with undo
  - The rules live in `backend/lib/socialGraph.ts` (migrate67).
- **Consequences:**
  - Feeds and post lists filter by visibility, blocks, mutes and hidden posts.
  - The old `POST /api/posts/:id/like` still toggles ❤️.
  - Reports go to the existing moderation queue.
  - Not built yet: "turn on notifications for someone else's post" and a reach/insights view.
- **Related documentation:** `backend/lib/socialGraph.ts`, `backend/routes/social.ts`, `backend/routes/posts.ts`, `backend/db/migrate67.js`, `frontend-next/components/feed/PostMoreMenu.tsx`, `frontend-next/components/feed/CommentMenu.tsx`, `frontend-next/views/PrivacyAndSecurity.tsx`, `backend/test/db/socialInteractions.db.test.js`, `frontend-next/test/feed/PostInteractions.test.tsx`

### 2026-10-18 — Scan a barcode or QR code to add products

- **Status:** Proposed (accepted when its pull request merges)
- **Context:** The owner asked for a supermarket-style way to add products: point the phone at a product's barcode or QR code and have the details fill in by themselves, plus a till-like quick mode for many items. Adding a product used to mean typing everything.
- **Decision:**
  - **Where details come from, in order:**
    1. the seller's own products (offer Add stock instead of a duplicate)
    2. the shared NodBusiness catalogue
    3. the free open databases (Open Food Facts, Open Beauty Facts, Open Products Facts)
    4. not found: the owner types it once
  - **The shared catalogue shares only the description of the product:** name, description, category, brand, size and first photo, taken from other sellers' active products of public businesses. It **never** shares price, stock, cost, supplier or anything from private businesses.
  - **Open data is credited where it is used** ("Filled from Open Food Facts"; CC BY-SA).
    - Their photos are copied into our storage on save. Only from their image hosts, with type, size and bytes checked.
    - Answers are cached for 30 days.
    - "Not found" is cached for 3 days, and only when every database actually answered. A timeout is never remembered as "not found".
  - **One barcode per product per seller.** Scanning a product you already sell offers Add stock.
  - **Quick scan mode** (`/products/scan`):
    - The camera stays open; a repeat scan adds +1.
    - New products need a price.
    - The list stays on the device until "Save all", which saves everything or nothing.
  - **No AI:** details come from real product records. The form's existing optional "AI Generate" description button is unchanged.
  - **Camera permission:** the site's `Permissions-Policy` changes from `camera=()` (camera blocked everywhere, including the verification selfie) to `camera=(self)`. Third-party frames still can't use it.
  - Without a camera, the owner can type the number or pick a photo of the barcode.
- **Consequences:**
  - Products gain `barcode`, `manufacturer` and `unit` in the API.
  - Migration `migrate68` adds the `barcode_lookups` cache and a barcode index.
  - The backend makes outbound requests to the three open databases.
  - Available on every plan.
  - **Open (owner decision):** no product-count limit per plan is enforced anywhere today, for the normal form or for scan-batch.
- **Related documentation:** `docs/backend/API.md` (Products), `backend/lib/barcode.ts`, `backend/lib/productLookup.ts`, `backend/routes/products.ts`, `backend/db/migrate68.js`, `frontend-next/components/products/BarcodeScanner.tsx`, `frontend-next/views/ProductQuickScan.tsx`, `frontend-next/views/ProductCreate.tsx`, `backend/test/db/productScan.db.test.js`, `frontend-next/test/products/scan.test.tsx`

### 2026-10-18 — Messaging rules (audit part 1: server)

- **Status:** Proposed (accepted when its pull request merges)
- **Context:** The owner asked for a professional, end-to-end audit of Messages on both sides. The server audit found several problems:
  - No message ever created a notification: the insert was malformed and its error was swallowed.
  - Edit, delete and forward were served at paths the app didn't call.
  - Inquiries and group creation skipped "who can message me" and blocks.
  - People removed from a group kept receiving live messages.
  - A ban didn't close the socket, and demo sessions couldn't use it.
- **Decision:**
  - **One rules module, `backend/lib/messaging.ts`**, used by every route:
    - **Members:** `conversation_participants` is the source of truth. The legacy JSON columns are still written for older app versions.
    - **First contact:** starting a chat, inquiries, and adding someone to a group follow the other person's "who can message me" and blocks.
    - **Blocks:** while either person blocks the other, a one-to-one chat can't be used.
    - **Channels:** only admins post.
    - **Messages:** 1–4,000 characters. Photos and files must be https links. Replies must be in the same chat.
    - **Edit:** your own text messages, within **15 minutes**.
    - **Delete for everyone:** your own messages, within **24 hours**. "Delete for me" comes with read state in the next part.
    - **Groups:** up to **256** members. When the last admin leaves, the longest-standing member becomes admin.
    - **One-to-one chats:** can't be left, renamed, or deleted for both people.
    - **Rate limits:** 30 messages a minute and 20 new chats a minute per person.
  - **Paths:** message actions answer at `/api/messages/:id`, and the old paths stay.
  - **Notifications:** every message creates a `message` notification and push for the other members, never including anyone's email. Failures are logged, not hidden.
  - **Blocking from a chat:** behaves exactly like the social block, ending follows both ways.
  - **Socket:**
    - Removed people leave the chat room at once.
    - A ban disconnects for real.
    - A recovered connection is checked again.
    - Typing is throttled (3 s).
    - Demo sessions use the demo database.
- **Consequences:**
  - Some requests that used to "succeed" while doing nothing now get a clear error, with `messages_not_allowed` carrying the reason to show.
  - The app's group creation still sends profile IDs, so it now gets a clear error instead of a broken group. Fixed in the groups part (M6).
  - Site admins can still read any chat (unchanged).
  - **Found in the browser check:**
    - The empty toast area was an invisible strip over the bottom-right of every page, including the chat composer and Send button on tablets and desktops. It's now click-through.
    - The security policy turned an `http` API into `wss://` instead of `ws://`, so live chat never connected on local backends. Production (`https` → `wss`) was unaffected.
- **Related documentation:** `docs/backend/API.md` (Messages), `backend/lib/messaging.ts`, `backend/routes/messages.ts`, `backend/socket.ts`, `backend/test/db/messaging.db.test.js`, `backend/test/db/messagingSocket.db.test.js`

### 2026-10-18 — Messaging: unread, ticks, requests (audit part 2)

- **Status:** Proposed (accepted when its pull request merges)
- **Context:**
  - Nothing ever recorded that a chat was read, so unread counts only grew.
  - Every message showed ✓✓, even unread ones.
  - The chat list joined no rooms, so it relied on a 60-second poll.
  - The Privacy page's "Contacts only" last-seen choice was rejected by the server every time.
  - The owner chose real "Seen" with a privacy switch.
- **Decision:**
  - **Ticks:** ✓ sent; ✓✓ delivered, which the app reports whenever it receives a message on any page; blue ✓✓ seen when the chat is open and on screen.
    - **Read receipts** (Settings › Privacy, on by default): when either person turns them off, neither sees "seen" in that chat. This is enforced on the server.
    - **Groups:** a tick needs every other member.
  - **Requests:** a first message from someone you don't follow waits in Requests. Accepting or replying moves it to Chats. Its notification says "Message request from…".
  - **Mute** for 8 hours, 1 week or always: no notifications, and the chat leaves the badge. **Archive** hides a chat until a new message arrives (unless it's muted).
  - **Delete for me:** "Delete chat for me" (and "Clear history") hides the history for you only, until someone writes again. Single messages can also be deleted for you only.
  - **Messages badge:** the number of chats with unread messages. It shows on the sidebar, in the phone drawer, and as a new Messages icon in the phone header. Message notifications count there instead of on the bell, and there's no popup for the chat you're in.
  - **Last seen:** Everyone / Nobody, in one setting on the Privacy page. The copy in the new-chat menu became a link to it.
  - **Live:** chat list, badge and ticks update through each person's own socket room.
    - The socket always uses the current access token.
    - Rooms are joined again after a reconnect.
    - Closing the layout no longer removes every listener in the app.
- **Consequences:**
  - `migrate69` adds per-member read, delivery, request, mute, archive and hide state, plus `user_profiles.read_receipts` and `message_hidden`. Existing chats are marked accepted once.
  - The Requests, Archived and Muted tabs come with the chat UI rebuild (M5). Until then, requests show in the normal list.
- **Related documentation:** `docs/backend/API.md` (Messages), `backend/db/migrate69.js`, `backend/routes/messages.ts`, `frontend-next/lib/readReceipts.ts`, `frontend-next/lib/useMessagesBadge.ts`, `frontend-next/lib/socket.ts`, `backend/test/db/messagingReadState.db.test.js`, `frontend-next/test/messaging/readReceipts.test.tsx`

## Adding a decision

For each durable decision, include a date, status, decision owner (only when
known), context, chosen option, rationale, and consequences. Link the affected
ADR/spec/runbook. Do not turn an assumption into a decision; keep unresolved
items in the open list until confirmed.

### 2026-10-18 — Feed Spotlight

- **Status:** Accepted
- **Decision owner:** Project owner (@Sent)
- **Context:** Business owners wanted a way to show followers one or more of their showroom sections directly in the feed, below the business card, so that followers can interact with products, services, and contact info without navigating to the full showroom page.
- **Decision points:**
  1. Three new columns on `showrooms` (`migrate74`): `spotlight_mode TEXT CHECK('single','carousel')`, `spotlight_section_ids JSONB DEFAULT '[]'`, `spotlight_carousel_count INTEGER DEFAULT 1`.
  2. Only showrooms with `spotlight_mode IS NOT NULL` render a widget in the feed. Business owners who do not configure spotlight are unaffected.
  3. Dedicated `PATCH /api/showrooms/:id/spotlight` endpoint (owner-only) for targeted field updates; the existing `PUT` also writes these fields naturally.
  4. Feed widget (`FeedSpotlightWidget.tsx`) is a lightweight bespoke renderer — does not import the full `SectionRenderer` to avoid carrying map/video/live-location dependencies into the feed bundle.
  5. Product quick-view uses a bottom drawer (`SpotlightProductDrawer.tsx`) with framer-motion slide-up; purchase flow delegates to `PurchaseModal`. Contact Seller delegates to `findOrCreateConversation` (same pattern as the main feed).
  6. Carousel auto-play is fixed at 4 seconds, not configurable by the business owner.
  7. Studio config panel (`FeedSpotlightPanel.tsx`) lives in the `MoreMenu` popover overlay to avoid restructuring the Studio layout columns. A live preview (`FeedSpotlightPreview.tsx`) shows below the config panel so the owner can see the result before publishing.
  8. Seed data: the first four seed showrooms get spotlight configs (single/hero, single/items, single/contact, carousel/3 sections) for visual demo and testing without manual setup.
- **Related documentation:** `backend/db/migrate74.js`, `backend/routes/showrooms.ts`, `frontend-next/components/feed/FeedSpotlightWidget.tsx`, `frontend-next/components/feed/SpotlightProductDrawer.tsx`, `frontend-next/components/feed/BusinessShowroomFeed.tsx`, `frontend-next/components/showroom/studio/FeedSpotlightPanel.tsx`, `frontend-next/components/showroom/studio/FeedSpotlightPreview.tsx`, `frontend-next/views/ShowroomCreate.tsx`

### 2026-10-24 — Every product belongs to a business; the plan rule applies to all of them

- **Status:** Accepted
- **Decision owner:** Project owner (chosen in the launch-audit fix session, 24 Oct 2026)
- **Context:** The launch audit (FUNC-03, UX-08) found that products listed from the normal "Add Product" form were saved without a `business_id`. Checkout looks up payment details through the product's business, so these products could never be ordered, and the Buy sheet showed no action at all. Unlinked products also skipped the existing rule that a business's products are listed and sold only while the business has a paid plan.
- **Decision points:**
  1. A product belongs to its own `business_id`, else its showroom's business, else the seller's business when the seller owns exactly one. Product creation stores that business; checkout and `POST /api/direct-orders` resolve it the same way at read time (`backend/lib/productBusiness.ts`).
  2. A seller with several businesses picks one on the product form ("Sold by").
  3. **The paid-plan rule applies to every business product.** Products of a business without an active paid plan are hidden from buyers until the owner chooses a plan, as for showroom products. (Rejected: keeping unpaid owners' products listed but unbuyable.)
  4. `POST /api/products` returns `payment_ready` and `checkout_blocker` (`no_business`, `no_plan`, `no_payment_method`). The form tells the seller what is missing, with a link to fix it.
  5. When a seller has no payment method, the Buy sheet offers "Message <seller>" (or "Sign in to message" for guests) instead of a dead end; the seller viewing their own product gets "Add a payment method".
- **Consequences:**
  - `migrate77` backfills `business_id` for existing products with no business and no showroom whose seller owns exactly one business. On production this links existing listings, and listings of unpaid businesses disappear from the marketplace.
  - Sellers with several businesses keep unlinked older products until they edit them.
- **Related documentation:** `docs/backend/API.md` (POST /api/products, checkout-info), `backend/lib/productBusiness.ts`, `backend/db/migrate77.js`, `backend/routes/products.ts`, `backend/routes/directOrders.ts`, `frontend-next/views/ProductCreate.tsx`, `frontend-next/components/checkout/PurchaseModal.tsx`, `backend/test/db/productBusiness.db.test.js`, `frontend-next/e2e/buy-normal-product.spec.ts`

### 2026-10-24 — The platform never makes factual claims on a seller's behalf

- **Status:** Accepted
- **Decision owner:** Project owner (approved the launch-audit fixes, 24 Oct 2026)
- **Context:** The launch audit (LEGAL-01, LEGAL-04) found the platform stating things as fact that nobody had entered or measured:
  - business templates promised "Nationwide shipping", "7-day return policy", "Pay on Delivery", "10+ Years", "500+ Deals", opening hours and "Up to 70% off — today only!" on new businesses' public pages
  - the product page always said "Delivery available"
  - the sidebar showed hard-coded "trending" post counts and a "10,000+ users" claim

  These are misleading commercial claims under the EU UCPD, the FTC Act §5 and Ethiopia Proclamation 813/2013.
- **Decision:**
  1. Templates may hold layout and neutral headings, but no facts about delivery, payment, returns, guarantees, experience, counts, hours or discounts. The owner adds those. `test/businessTemplateClaims.test.ts` enforces this.
  2. Product and business pages only show delivery, returns or payment promises the seller set.
  3. Any number shown as a fact (trending counts, user totals) must come from real data. With no data, the block is hidden.
- **Consequences:**
  - The sidebar trending card uses `GET /api/hashtags/trending` (real users' posts only) and stays hidden until real posts use hashtags.
  - None of the 8 publicly listed businesses carried the old template claims (read-only check), so no data cleanup was needed.
- **Related documentation:** `frontend-next/lib/businessTemplates.ts`, `frontend-next/components/layout/AppLayout.tsx`, `frontend-next/views/ProductDetail.tsx`, `frontend-next/test/businessTemplateClaims.test.ts`

### 2026-10-24 — Business Spotlight: one selling section, at its real size, on every card

- **Status:** Accepted
- **Decision owner:** Project owner (requirements given 24 Oct 2026)
- **Context:**
  - The spotlight only appeared on business-feed cards built from a published showroom, and used its own cut-down mini panels.
  - The personal feed's business view and the user-profile business card showed no spotlight.
  - Demo businesses never qualified, because they are shown from their business profile, and a demo-only rule limited the pick to "services" or "about".
- **Decision:**
  1. **Same card everywhere:** the business feed, the personal feed's business view and the user profile show the same card. It merges the business with its published site (`frontend-next/lib/feedBusiness.ts`).
  2. **Same rules for every account:** the spotlight follows one set of rules (`frontend-next/lib/spotlight.ts`), demo or real, showroom or business profile.
  3. **Real size:** a spotlight shows one section at a time, at its real size and layout, rendered by the site's `SectionRenderer`. Catalogue sections show the business's real products.
  4. **Fallback:** when no section has anything to show, the spotlight shows the business's own products (unless the owner turned it off).
  5. **Three modes:**
     - **Automatic (default):** the highest-priority selling section with content.
     - **Off.**
     - **Chosen sections:** one shows alone; several play as a carousel in priority order. Chosen sections that are empty or aren't selling sections fall back to Automatic.
  6. **Priority:** product catalogue → items → menu → services → packages/pricing → offer → events → gallery → portfolio → about/story (about only with a picture).
  7. **Selling points only:** never the hero, contact, location/map, hours or other details the card already shows.
- **Consequences:**
  - The Studio "Spotlight" panel offers Automatic / Choose sections / Off, lists only selling sections, and previews the real sections. The "visible at once" counter was removed.
  - The old `FeedSpotlightWidget` and `SpotlightProductDrawer` were deleted, along with the feed card's separate services preview and the profile's category lists.
  - Automatic launch posts now store the author's name and picture; `migrate80` backfills older posts that showed "Unknown".
- **Related documentation:**
  - Code: `frontend-next/lib/spotlight.ts`, `frontend-next/lib/feedBusiness.ts`, `frontend-next/components/feed/BusinessSpotlight.tsx`, `frontend-next/components/feed/BusinessShowroomFeed.tsx`, `frontend-next/components/feed/PostCard.tsx`, `frontend-next/components/showroom/studio/FeedSpotlightPanel.tsx`
  - Migrations: `backend/db/migrate80.js`
  - Tests: `frontend-next/test/feed/spotlight.test.ts`, `frontend-next/test/feed/businessSpotlight.test.tsx`

### 2026-10-25 — Messages M3: the business inbox

- **Status:** Accepted
- **Decision owner:** Project owner (messaging plan, Oct 2026: "Business inbox")
- **Context:** Customers messaging a business reached the owner's personal chat and saw their personal "last seen". Owners mixed customer questions with personal chats. Nothing in the chat showed which product or order a question was about.
- **Decision:**
  1. **Separate chat:** a customer-to-business chat is its own conversation (`conversations.business_id`), one per customer and business, apart from any personal chat with the owner.
  2. **Business identity:** the customer sees the business (name, logo, "Business"), never the owner's personal presence. The owner answers from a **Business** tab, and each row is badged with the business name.
  3. **Privacy:** the owner's personal "who can message me" doesn't block customers from reaching the business. Blocks still apply. Owners can only start a chat with a customer from one of that customer's orders.
  4. **Context cards:** a chat opened from a product, showroom or order gets a card snapshotting the item's title and photo, linking to the live page, never a price. The server checks that the item belongs to the business.
  5. **Quick replies:** owners keep up to 20 saved replies.
  6. **Server-made cards only:** `product`, `order_update` and `context` messages are created only by the server from real records. The send route refuses them, because before a sender could invent a product price or a paid order status. Products are shared through `POST /api/messages/share-product`.
- **Consequences:**
  - `migrate81` adds `conversations.business_id`, `business_quick_replies` and the message types `product`, `order_update` and `context`. The old CHECK allowed only text/image/file, so FEAT-004 product sharing failed in production until this change.
  - "Message" buttons on products, showrooms, orders and business cards open the business chat (`useStartChat`).
- **Related documentation:**
  - Docs and migration: `docs/backend/API.md` (Messages), `backend/db/migrate81.js`
  - Code: `backend/routes/messages.ts`, `backend/lib/messaging.ts`, `frontend-next/lib/messaging.ts`, `frontend-next/components/messaging/ContextCard.tsx`, `frontend-next/components/messaging/QuickReplies.tsx`
  - Tests: `backend/test/db/messagingBusiness.db.test.js`, `backend/test/db/messageCards.db.test.js`

### 2026-10-25 — Messages M4: every emoji, and pins on screen

- **Status:** Accepted
- **Decision owner:** Project owner (messaging plan, Oct 2026: "full emoji everywhere"; picker choice: "Use emoji-mart")
- **Context:** Post and comment reactions were limited to seven emojis by database CHECKs. Message reactions accepted any string up to 20 characters, and their chips showed "[object Object]". The chat's "+" only said "coming soon", the chat and comment boxes had no emoji button, and pinned messages had no bar to see them.
- **Decision:**
  1. **Any single emoji** is a valid reaction on posts, comments and messages. The server checks it (`backend/lib/emoji.ts`: one grapheme that is an emoji, flag or keycap, at most 32 characters); the database keeps only a length guard.
  2. **Picker:** emoji-mart (MIT), using the device's own emoji. It is loaded only when someone opens it, so no page bundle grows. The quick row of seven stays first, with "+" for everything else.
  3. **Typing emoji:** a smiley button in the chat box and the comment box inserts at the cursor.
  4. **Pins:** a bar at the top of the chat shows the newest pin; each tap jumps to a pin and moves to the next older one.
- **Consequences:**
  - `migrate82` drops the old reaction CHECKs on `likes` and `comment_reactions` and adds length checks there and on `message_reactions`.
  - Tapping your own reaction chip in a chat removes it.
- **Related documentation:**
  - Docs: `docs/backend/API.md` (Posts → Reactions, Messages → Reactions and pins)
  - Code: `backend/lib/emoji.ts`, `backend/db/migrate82.js`, `frontend-next/components/ui/EmojiPicker.tsx`, `frontend-next/components/ui/EmojiInsertButton.tsx`, `frontend-next/components/feed/ReactionPicker.tsx`, `frontend-next/components/messaging/MessageReactions.tsx`, `frontend-next/components/messaging/PinnedBar.tsx`
  - Tests: `backend/__tests__/emoji.test.ts`, `backend/test/db/socialInteractions.db.test.js`, `backend/test/db/messaging.db.test.js`, `frontend-next/test/messaging/emojiReactions.test.tsx`

### 2026-10-25 — Business cards: one size, with a sliding Spotlight strip

- **Status:** Accepted. Replaces the "real section size" part of "Business Spotlight" (24 Oct 2026); its selection rules stay.
- **Decision owner:** Project owner (25 Oct 2026: "every business profile has the same size … slidable … not exceed the red rectangle")
- **Context:** Showing a section at its real site size made feed cards very different heights, from a short About block to a long product grid.
- **Decision:**
  1. **Same size:** every business card in the business feed and in the personal feed's Business Profile view has the same size (480 px on phones). The header has fixed rows: name, owner, tagline and address, each on one line.
  2. **Fixed strip:** the Spotlight is one strip, 248 px tall. It shows the chosen section as small cards (picture, name, price, Order/Book, or View for products).
  3. **Sliding:** more cards than fit slide sideways. Arrows sit on the sides, dots below, and touch screens swipe; it snaps to each card and respects reduced motion.
  4. **Section types:** About, story and offers show as one wide card (picture and shortened text). Gallery and portfolio show as picture cards.
  5. **Several sections:** chosen sections switch with labels at the top of the same frame. They no longer rotate on their own.
  6. **Empty or off:** when the Spotlight is off or has nothing to show, the same space shows the business description and a Visit link.
- **Consequences:**
  - The feed no longer uses `SectionRenderer` for spotlights. `lib/spotlightTiles.ts` turns each section into cards.
  - Catalogue spotlights load up to 12 products, which slide.
  - On phones under 400 px wide, the card's Message button shows only its icon, so the action row fits.
- **Related documentation:**
  - Code: `frontend-next/components/feed/BusinessSpotlight.tsx`, `frontend-next/lib/spotlightTiles.ts`, `frontend-next/components/feed/BusinessShowroomFeed.tsx`
  - Tests: `frontend-next/test/feed/businessSpotlight.test.tsx`

### 2026-10-25 — Messages M5: chat screens rebuilt

- **Status:** Accepted
- **Decision owner:** Project owner (messaging plan, Oct 2026: "M5: rebuild the messages screens and remove Save and Copy link")
- **Context:** The chat screen was one 1,400-line file. Its message menu had Save, Copy link and Translate, which did nothing useful. Delete needed a confusing "tap again". The inbox opened on a contacts list, and its Business tab filtered a list that never contained business chats, so it was always empty. Requests and Archived had no place in the app, and tablets and computers showed one screen at a time.
- **Decision:**
  1. **Parts:** the chat is built from parts in `components/messaging/`: `ChatHeader`, `MessageList`, `MessageBubble`, `MessageActions`, `Composer`, `ForwardDialog`, `ChoiceDialog`, `NewMessageDialog`, `Inbox` and `MessagesShell`. Naming rules live in `lib/chatDisplay.ts` and action rules in `lib/chatRules.ts`.
  2. **Message actions:** react, Reply, Copy, Forward, Pin (up to 3 per chat), Edit (own text, 15 minutes), Delete (for me, or for everyone on your own message within 24 hours) and Report. Save, Copy link and Translate are removed.
  3. **Chat menu:** View profile, Mute (8 hours, 1 week, always), Archive, Block, Report, Leave (groups and channels) and Delete chat for me. A message request shows Accept / Block / Delete at the top.
  4. **Reading:** the chat opens on the newest 50 messages and older ones load as you scroll up, keeping your place. A "New messages" line, day separators, "Jump to latest" with a count, clickable links, and photos in the full-screen viewer.
  5. **Writing:**
     - The box grows with the text and keeps a draft per chat.
     - On a computer Enter sends and Shift+Enter adds a new line; on a phone Enter adds a new line.
     - Up to 10 photos at once, with progress.
     - A failed send stays as "Not sent · Tap to retry".
  6. **Inbox:** opens on Chats. Tabs are Business (when you have customers), Requests (when there are any), Groups and Archived. Long-press or right-click a chat to mute, archive or delete it. "New message" searches people.
  7. **Layout:** phones show the list or a full-screen chat. Tablets and computers show the list on the left and the chat on the right.
- **Consequences:**
  - No backend change. The UI uses existing endpoints: `box=business|requests|archived`, mute, archive, accept, delete for me, `before` paging and `/api/moderation/report`.
  - Not done yet:
    - Strings are not yet moved to `locales/` (they're English in the components).
    - The message list is paged, not virtualised.
    - The Members screen is M6, so its menu item is hidden until then.
- **Related documentation:**
  - Code: `frontend-next/views/ChatRoom.tsx`, `frontend-next/views/Messages.tsx`, `frontend-next/app/(app)/messages/layout.tsx`, `frontend-next/components/messaging/*`, `frontend-next/lib/chatDisplay.ts`, `frontend-next/lib/chatRules.ts`, `frontend-next/lib/useMediaQuery.ts`
  - Tests: `frontend-next/test/messaging/chatUi.test.tsx`

### 2026-10-25 — Messages M6: groups and channels

- **Status:** Accepted
- **Decision owner:** Project owner (messaging plan, Oct 2026: "fix and keep groups and channels")
- **Context:** Creating a group or channel sent profile ids instead of user ids through a generic helper, so it failed. There was no Members screen, and the chat menu link to one led nowhere. There was no way to make someone admin, and open chats didn't notice member changes.
- **Decision:**
  1. **Creating:** one dialog for groups and channels, with a name, a description for channels, and people picked by name. A group needs at least one other person; a channel can start with only its admin. The server's reason is shown when someone can't be added.
  2. **Group info screen** (`/messages/[id]/members`):
     - name, description and members with their roles
     - **Admins:** rename, add people (only people they could message), remove, make admin or take it back, and delete the group
     - **Everyone:** leave; the last admin leaving hands the group to the longest-standing member
  3. **Roles:** `PUT /conversations/:id/members/:userId` changes a role, and a group always keeps one admin. In channels only admins post. Up to 256 members.
  4. **Live:** member, role and name changes send `members_changed` to each affected person's own room. Open chats and the info screen reload, and a removed person's chat closes.
- **Related documentation:**
  - Docs: `docs/backend/API.md` (Messages → Groups)
  - Code: `backend/routes/messages.ts`, `backend/socket.ts`, `frontend-next/components/messaging/CreateGroupDialog.tsx`, `frontend-next/components/messaging/PeoplePicker.tsx`, `frontend-next/views/ChatMembers.tsx`
  - Tests: `backend/test/db/messaging.db.test.js`, `backend/test/db/messagingSocket.db.test.js`, `frontend-next/test/messaging/groups.test.tsx`

### 2026-10-25 — Messages M7: two-person end-to-end proof

- **Status:** Accepted
- **Decision owner:** Project owner (messaging plan, Oct 2026: "M7: two-person tests on phone, tablet and desktop")
- **Context:** Messaging had unit and database tests, but nothing proved two people could actually talk through the real screens on real devices.
- **Decision:**
  1. **One suite** (`frontend-next/e2e/messaging.spec.ts`) drives three people at once through the real UI. It runs on a phone, an iPhone (WebKit), a tablet (WebKit) and a computer.
  2. **Fresh accounts:** each device run reseeds its own accounts (`backend/db/seed-e2e-messaging.js`). The seed refuses any non-local database and needs `ALLOW_E2E_SEED=1`.
  3. **CI:** `.github/workflows/e2e-messaging.yml` runs on messaging changes and on demand, against a Postgres on the runner and a production build. It isn't a required check yet.
- **Consequences:** the suite found three bugs, fixed in the same change:
  - a message sent while a chat was still loading vanished
  - "Message" tapped before the sign-in was restored sent a signed-in person to the login page
  - a message written offline wasn't sent if the live connection survived the blip
- **Related documentation:**
  - Docs: `docs/Production/frontend-next/e2e.md`
  - Code: `frontend-next/e2e/messaging.spec.ts`, `frontend-next/playwright.config.ts`, `backend/db/seed-e2e-messaging.js`, `frontend-next/views/ChatRoom.tsx`, `frontend-next/lib/messaging.ts`

### 2026-10-25 — One profile per person in every list

- **Status:** Accepted
- **Decision owner:** Project owner (25 Oct 2026: "why repeatedly show one user more than one in contacts list and chat list … fix from the root cause")
- **Context:** A person can have several `user_profiles` rows: a personal one and one per business. Production had 52 such people with up to 3 rows each, and nothing enforces one row per person. Every query that joined `user_profiles ON user_id` repeated rows once per profile. Chats appeared three times in the chat list, and people repeated in contacts and search, friends, stories, "who reacted", the blocked list, reviews and returns. Partner payout order counts were multiplied the same way.
- **Decision:**
  1. **Shared rule:** every backend query reads a person's profile through `backend/lib/personProfile.ts` (`personProfileJoin`): exactly one row, the personal profile if there is one, else the oldest.
  2. **People search:** results are one per person.
  3. **Frontend:** contact suggestions and search results are reduced to one entry per person, and the chat list to one row per chat (`uniquePeople`, `uniqueChats` in `frontend-next/lib/chatDisplay.ts`).
- **Consequences:**
  - **Data untouched:** existing profile rows are left as they are.
  - **Open decision:** whether business profiles should stay separate rows, and whether to merge duplicate personal profiles, is still to be decided. A unique index would need that decision first.
- **Related documentation:**
  - Code: `backend/lib/personProfile.ts`, `backend/routes/messages.ts`, `backend/lib/messaging.ts`, `backend/routes/search.ts` and the routes that join profiles
  - Tests: `backend/test/db/messaging.db.test.js` ("people with several profiles"), `backend/test/db/personProfiles.db.test.js`, `frontend-next/test/messaging/uniquePeople.test.ts`

### 2026-10-26 — Photo uploads: checked by file signature

- **Status:** Accepted
- **Decision owner:** Project owner (26 Oct 2026: "I can't … post multiple pictures")
- **Context:** The upload check (SEC-005) asked the `sharp` image library to read each photo. That refused every photo whenever uploads were stored on disk, because only 12 bytes were passed. It also refused HEIC photos from phones, which the prebuilt `sharp` can't read. Separately, the type filter refused photos sent without a file extension, which happens when a phone picks from its gallery. In a chat, several of a batch of photos failed with only "couldn't be sent".
- **Decision:**
  1. **Signature check:** the real content is checked by its format signature (JPEG, PNG, GIF, WebP, HEIC/HEIF/AVIF, PDF) from its first 32 bytes. Something that isn't one of these is still refused.
  2. **Type and extension:** the declared type decides. An extension only has to agree when there is one.
  3. **Error message:** the chat shows the server's reason when a photo fails.
- **Consequences:** HEIC photos upload, but some browsers (Chrome) can't display HEIC. Converting HEIC to JPEG is a possible follow-up.
- **Related documentation:**
  - Code: `backend/middleware/upload.ts`, `backend/routes/upload.ts`, `frontend-next/views/ChatRoom.tsx`
  - Tests: `backend/__tests__/uploadValidation.test.ts`

### 2026-10-26 — Notification history: at least 7 days

- **Status:** Accepted
- **Decision owner:** Project owner (26 Oct 2026: "I need notification history at least 7 days")
- **Context:** Notifications were stored, but the page never showed them.
  - The list endpoint answers `{ notifications, next_cursor }`, and the page and the bell badge read it as a bare list. So the page always said "all caught up" and the badge stayed at 0.
  - Before 24 Oct the request failed outright (FUNC-01).
  - The page also asked for only the 30 newest, with no way back.
- **Decision:**
  1. **Page:** the Notifications page shows the whole last 7 days (`days=7`, up to 500), newest first and grouped by day. "Show older" pages further back with the cursor.
  2. **Bell badge:** it reads the real response.
  3. **Storage:** notifications are kept. Nothing deletes them except the person themselves or deleting their account.
- **Related documentation:**
  - Docs: `docs/backend/API.md` (Notifications)
  - Code: `backend/routes/notifications.ts`, `frontend-next/views/Notifications.tsx`, `frontend-next/components/layout/AppLayout.tsx`
  - Tests: `backend/test/db/notificationHistory.db.test.js`, `frontend-next/test/notifications.history.test.tsx`


### 2026-11-05 — Shared Claude Code setup: permission rules, skills, no MCP servers yet

- **Status:** Accepted
- **Decision owner:** Project owner (5 Nov 2026: approved "commit it to the repo" and "no MCP servers for now, scripts instead")
- **Context:** Agent work had no shared, versioned guardrails or procedures; work notes are spread across `.kiro/specs/`, `.agents/tasks/`, `implementation plan/` and `note/`.
- **Decision:**
  1. **Permissions:** `.claude/settings.json` denies reading or editing local `.env` files, force-push, `--no-verify` commits and staging `.env`; it pre-approves only read-only and check commands. Personal overrides go in the gitignored `.claude/settings.local.json`.
  2. **Skills:** `.claude/skills/` holds `local-stack`, `audit-finding`, `security-audit` and `a11y-audit`. Skills link to existing docs instead of repeating them; `AGENTS.md` stays the single source of working rules.
  3. **MCP servers:** none added. Reproducible scripts and Playwright are used instead. A server may be added later only if it is official or well maintained, pinned to an exact version, least-privilege, pointed at the local stack, and documented in `.mcp.json` and `docs/`.
- **Consequences:** Every Claude Code session in this repo gets the same rules. Custom guard hooks (production, local-database and secret checks) are not part of this change; secret scanning in CI is tracked as an audit finding.
- **Open:** whether to consolidate `.kiro/specs/`, `.agents/tasks/` and `implementation plan/` into one location (owner decision).
- **Related documentation:** `CONTRIBUTING.md` (Agent tooling), `note/2026-11-05-international-audit/README.md`

### 2026-11-06 — Identity documents are private; viewable by admins only; kept until account deletion

- **Status:** Accepted (defaults chosen by the owner: "use the defaults and go ahead", 6 Nov 2026). Revisit the retention period with counsel.
- **Decision owner:** Project owner
- **Context:** Audit finding F-013: verification selfies and government IDs were stored as public uploads with guessable, non-expiring URLs; F-014: files were never deleted when an account was deleted.
- **Decision:**
  1. **Storage:** identity documents live in private storage (`PRIVATE_SUPABASE_BUCKET`, falling back to `RECEIPTS_SUPABASE_BUCKET`); rows hold a `private:` reference, never a URL. Production refuses uploads without a private bucket.
  2. **Who may view:** the person who uploaded them and admins only, through links that expire after 5 minutes (`GET /api/verification/:id/documents`).
  3. **Retention:** kept until the account is deleted; replaced documents are deleted when a new request is submitted.
  4. **Erasure:** deleting an account deletes the person's stored files (identity documents, profile images, post and story media, chat files) after the database change commits.
- **Consequences:** Production must set `PRIVATE_SUPABASE_BUCKET` (a bucket with public access disabled) and run `npm run migrate:verification-docs -- --apply` once to move existing documents. No admin screen shows the documents yet; admins use the API endpoint.
- **Open:** retention after review (delete on decision, or after N days) — owner and counsel.
- **Related documentation:** `docs/backend/API.md` (Verification), `docs/operations/ENVIRONMENT_VARIABLES.md`, `note/2026-11-05-international-audit/FIXES.md`

### 2026-11-06 — Accessible colour shades for text and white-on-colour fills

- **Status:** Accepted for the app (default applied while fixing audit F-041); **owner to confirm** the brand shades for print and marketing.
- **Decision owner:** Project owner
- **Context:** axe found 123 colour-contrast failures on 27 of 36 page states in light mode and more in dark mode. The brand amber `#F59E0B` with white text is 2.1:1; amber text on white 3.2:1; business theme colours such as the default gold `#D4AF37` 2.1:1. WCAG 2.2 AA needs 4.5:1 for normal text.
- **Decision:**
  1. `frontend-next/app/globals.css` redefines amber-500 `#b45309`, amber-600 `#92400e`, red-500 `#c81e1e`, green-600 `#157a3a`, yellow-600 `#a16207`, blue-500 `#2563eb`, and darkens `--muted-foreground` and `--destructive` in light mode. Lighter shades stay for decoration.
  2. Dark mode lightens the same text classes, turns pale `bg-*-50` tints into dark tints, and uses `#2563eb` as primary so white text on it passes; `text-primary` is lightened.
  3. Business-chosen colours keep their hue but are darkened or lightened only as far as needed (`frontend-next/lib/contrast.ts`).
- **Consequences:** Amber buttons and accents look deeper (orange-brown rather than bright amber). axe reports 0 contrast failures on 44 page states in both themes. The brand book still lists `#F59E0B` for primary CTAs; a note there points here.
- **Open:** owner to confirm the on-screen amber and whether the brand book should adopt it.
- **Related documentation:** `docs/product/ACCESSIBILITY.md` (Color Contrast), `docs/product/DESIGN_SYSTEM.md`, `docs/brand/BRAND_GUIDELINES.md`, `note/2026-11-05-international-audit/FIXES.md`

### 2026-11-06 — Nonce-based script policy; pages render per request

- **Status:** Accepted (owner asked to fix F-016, 6 Nov 2026)
- **Decision owner:** Project owner
- **Context:** The production Content-Security-Policy allowed `'unsafe-inline'` scripts, so injected markup such as F-057's map labels could run code. Next.js App Router pages carry inline scripts; the only supported ways to drop `'unsafe-inline'` are a per-request nonce (pages must render per request) or experimental SRI, which was tested and does not cover the per-page inline scripts (4 violations on every page).
- **Decision:** `frontend-next/proxy.ts` creates a nonce for every page request and sends `script-src 'self' 'nonce-…' 'strict-dynamic'` (`lib/csp.ts`); the root layout passes the nonce to the theme script. `X-Powered-By` is turned off. Inline styles stay allowed (React style attributes cannot carry a nonce).
- **Consequences:** The 52 pages that were prerendered as static files now render per request. Measured locally on a production build: about +5 ms server time per page (2.4 → 7.2 ms median). On Vercel these pages are no longer served from the CDN cache, so cold starts can add latency and function usage rises. No CSP violations on 9 guest and 18 signed-in pages; existing browser specs pass.
- **Open:** revisit if Next.js gains hash-based CSP for prerendered pages.
- **Related documentation:** `docs/infrastructure/SECURITY_HARDENING.md`, `docs/operations/TECHNICAL_DEBT.md` (TD-013), `note/2026-11-05-international-audit/FIXES.md`

### 2026-11-06 — Two-factor sign-in with authenticator apps; required for admins

- **Status:** Accepted (owner asked to fix F-017, 6 Nov 2026)
- **Decision owner:** Project owner
- **Context:** Audit finding F-017: no MFA, only a length rule for passwords, and an optional OTP secret.
- **Decision:**
  1. TOTP (RFC 6238) with 10 one-time recovery codes, built on Node crypto (no new dependency). Anyone can turn it on in Settings (`two_factor_auth` flag, default on).
  2. Sign-in (password, Google, email-code verification) answers with a 5-minute, single-use challenge instead of a session when it is on; codes cannot be replayed; 5 wrong codes lock for 15 minutes.
  3. Admins must use it: admin-only routes refuse until it is on (`ADMIN_MFA_REQUIRED`, default on in production). Admins cannot turn it off.
  4. Secrets are encrypted with a key derived from `MFA_ENCRYPTION_KEY`, falling back to `JWT_SECRET`.
  5. Passkeys (WebAuthn) are a later step.
- **Consequences:** After deploying, each admin signs in, opens Account settings and turns on two-factor sign-in before using admin tools. Migration 86 adds `user_mfa`. Rotating `JWT_SECRET` without `MFA_ENCRYPTION_KEY` set breaks existing setups (recovery codes still work); set `MFA_ENCRYPTION_KEY` in production to decouple them.
- **Open:** passkeys; whether business owners should also be required to use it.
- **Related documentation:** `docs/backend/API.md` (Two-factor sign-in), `docs/operations/ENVIRONMENT_VARIABLES.md`, `note/2026-11-05-international-audit/FIXES.md`

### 2026-11-06 — Migrations run once each, recorded in schema_migrations

- **Status:** Accepted (owner asked to fix F-009, 6 Nov 2026)
- **Decision owner:** Project owner
- **Context:** Audit finding F-009: every deploy re-ran all migrations, the server re-ran migrations 83–85 at every start, and nothing recorded what had run. CONTRIBUTING.md already described a `schema_migrations` table that did not exist.
- **Decision:** `backend/db/migrate-all.js` keeps `schema_migrations` with a sha256 checksum per file, runs only unrecorded migrations, refuses to continue when an applied file changed (`--rerun <file>` for deliberate re-runs), and uses a Postgres advisory lock. No manual backfill: the first run on an existing database executes everything once more (as every deploy did) and records it. Migrations must stay idempotent.
- **Consequences:** Deploys run only new migrations. Editing an applied migration now fails the deploy until it is moved to a new file or re-run on purpose. `npm run migrate:status` shows what is pending.
- **Related documentation:** `docs/infrastructure/MIGRATION_GUIDE.md`, `docs/backend/DATABASE.md`, `note/2026-11-05-international-audit/FIXES.md`

### 2026-11-06 — Page guide opens only on request by default; compliance docs no longer claim "Compliant"

- **Status:** Accepted (owner: "continue as you recommended", 6 Nov 2026, on the suggested defaults for F-031 and F-054)
- **Decision owner:** Project owner
- **Decision:**
  1. **F-031:** `page_guided_tours` now only decides whether the guide opens by itself on a first visit, and is **off** by default. The **Page guide** button always works. The guide never opens by itself on the sign-in, register and password pages.
  2. **F-054:** the Ethiopia data protection and GDPR documents say "Aligned, with known gaps — not a legal opinion" instead of "Compliant". The data protection proclamation number is marked "to be confirmed by counsel" (the document cited 1309/2024; the audit brief cites 1321/2024); the number was not chosen here.
- **Open:** counsel to confirm the proclamation number and obligations; update the status after the fixes are deployed and reviewed.
- **Related documentation:** `docs/product/PAGE_GUIDED_TOURS.md`, `docs/product/FEATURE_FLAGS.md`, `docs/compliance/ETHIOPIA_DATA_PROTECTION.md`, `docs/compliance/GDPR_AUDIT.md`

### 2026-11-06 — DevOps console: error triage routes added, Knowledge Base tab removed

- **Status:** Accepted (owner: "ok merge it and continue", 6 Nov 2026; the finding allowed either option)
- **Decision owner:** Project owner
- **Context:** Audit finding F-006: the admin console called 11 routes the backend did not have, and sent PATCH where the backend accepted only PUT.
- **Decision:**
  1. Implemented, admin only: error stats, `since` filtering, PATCH resolve, bulk resolve by level, convert an error to one bug ticket, and saving one version status at a time.
  2. Removed the Knowledge Base tab and its seven `/api/docs/*` calls. The backend image is built from `backend/` only, so `docs/` is not on the server; serving repository files from production would also add a file-reading endpoint for little value. The docs stay readable in the repository.
- **Update 2026-11-08:** the Task Log tab and its `GET /api/devops/log-report` routes are removed for the same reason (owner: "continue as you recommended"). The implementation log stays readable in the repository (`docs/log-report/`).
- **Related documentation:** `docs/Production/backend/routes/devops.md`, `docs/Production/frontend-next/views/DevOps.md`, `note/2026-11-05-international-audit/FIXES.md`

### 2026-11-06 — Migration ledger renamed to migration_ledger

- **Status:** Accepted (fix for the failed production deploy, run #525, 6 Nov 2026)
- **Decision owner:** Project owner
- **Context:** The first deploy after #178 stopped at "Run DB Migrations" with `column "name" does not exist`. Production already had a `schema_migrations` table from another tool, with other columns; `CREATE TABLE IF NOT EXISTS` kept it and the ledger query failed. Nothing ran and the backend and frontend deploys were skipped.
- **Decision:** The ledger table is `migration_ledger`. The existing `schema_migrations` table is left untouched. `migrate-all.js` checks the ledger's columns and stops with a clear message, before running anything, if a `migration_ledger` table has another shape. Supersedes the table name in the 2026-11-06 "Migrations run once each" entry.
- **Consequences:** The next deploy runs every migration once more (all idempotent, as every deploy did before) and records them. The owner may later inspect `schema_migrations` in Supabase and decide whether it is still needed.

### 2026-11-06 — Every product must belong to a business

- **Status:** Accepted (owner: "continue", 6 Nov 2026; fix as recommended in audit F-033)
- **Decision owner:** Project owner
- **Context:** A product with no business was accepted (201) but hidden from everyone except its seller.
- **Decision:** `POST /api/products` and new items in `POST /api/products/scan-batch` answer `422 BUSINESS_REQUIRED` when no business can be resolved (own `business_id`, the showroom's business, or the seller's only business). Admins follow the same rule. The product form says "Create a business first" and links to it.
- **Consequences:** Sellers create a business before listing. Existing products without a business are unchanged (migration 77 already linked those whose seller has exactly one business).

### 2026-11-07 — Proprietary licence; public accessibility statement

- **Status:** Accepted (owner chose "Proprietary" and the shared inbox as contact, 7 Nov 2026; audit F-055)
- **Decision owner:** Project owner
- **Decision:**
  1. The code is proprietary: `LICENSE` says all rights reserved, and every `package.json` has `"license": "UNLICENSED"` (npm's marker for code that may not be reused).
  2. An accessibility statement is published as the Accessibility tab of the legal page: target WCAG 2.2 AA, status partially conformant, known limitations, and the shared contact inbox (`CONTACT_EMAIL`), not a new address.
- **Open (F-055):** a Refund Policy tab needs the owner's or counsel's wording; an OpenAPI file and a docs freshness check are not done yet.
- **Related documentation:** `LICENSE`, `docs/compliance/ACCESSIBILITY_STATEMENT.md`

### 2026-11-07 — One colour system: blue primary, violet secondary, no decorative accent

- **Status:** Accepted (owner, 7 Nov 2026: "agree with major and secondary… don't need decoration for accent… follow like Facebook, LinkedIn"; audit F-046)
- **Decision owner:** Project owner
- **Context:** The two brand documents disagreed (blue vs amber as primary); the app used both, amber meant buttons, warnings and premium at once, and 2,259 raw palette classes plus ~100 hex colours bypassed the theme.
- **Decision:**
  1. Primary blue `#2563eb` for the main action and selection; its tint `#eff6ff` for highlighted areas. Secondary violet `#7c3aed` for the business identity and the AI assistant. Status colours (success, warning, error) only for states; red for unread counts. Neutrals for most of the screen. No gold, no decorative accent, no gradients in the app.
  2. Tokens in `app/globals.css`, mirrored for maps/charts in `lib/colorTokens.ts` (kept in sync by a test). `npm run check:colors` (in `npm run lint`) blocks raw palette classes, arbitrary colour classes and stray hex values.
  3. Exempt: colours each business chooses for its own showroom, other companies' brand colours (Google, Telegram, WhatsApp), the black-and-white logo, and the landing-page hero (the one marketing gradient).
- **Consequences:** New UI must use tokens. `docs/brand/COLOR_SYSTEM.md` is the source of truth; `BRAND_BOOK.md` and `BRAND_GUIDELINES.md` now point to it.

### 2026-11-08 — Logo recoloured: white on brand blue

- **Status:** Accepted (owner, 8 Nov 2026: "convert only the color of the logo to make similar with the app", chose "White on blue")
- **Decision owner:** Project owner
- **Decision:** The logo keeps its shape; only its colours change. The icon is a blue `#2563eb` disc or tile with a white globe ring, network lines (85% white) and boxes, and blue slots. The wordmark's globe is drawn in blue on light backgrounds; its letters stay ink. The white wordmark (dark backgrounds) gets blue slots. The intro videos map black → blue, white → white, greys → blue tints.
- **Consequences:** PWA icons, the Apple touch icon and the favicon are rebuilt from the SVG by `frontend-next/scripts/brand/render-icons.mjs`. Logo backgrounds in the splash, sign-in, landing and share image use `HEX.primary`; the colour guard no longer allows the old black. Docs: `docs/brand/COLOR_SYSTEM.md`, `BRAND_BOOK.md`, `BRAND_GUIDELINES.md`.

### 2026-11-08 — Small logo is a still of the animated logo; logo files are versioned by name

- **Status:** Accepted (owner, 8 Nov 2026: "let the small logo add globe inside the circle like the big one")
- **Decision owner:** Project owner
- **Decision:** The still icon is the last frame of the intro video (network of businesses over the globe, white on blue), cut to a circle, so the small and animated logos are the same picture. Logo files carry a version in their name (`-v2`) and are referenced only through `frontend-next/lib/brandAssets.ts`; when one changes, it gets a new name and the old name redirects (`next.config.ts`).
- **Why:** After the recolour, browsers that had cached the old files under the same name kept showing the black logo. A new name is never in any cache, so every visitor sees a changed logo on the next page load.
- **Consequences:** `scripts/brand/render-icons.mjs` builds the WebP icon, favicon, Apple touch icon and PWA icons from `nodbusiness-intro.mp4`. The icon SVG is retired. A unit test (`test/brand/brandAssets.test.ts`) keeps the names, files, manifest and service worker in step. Docs: `docs/brand/BRAND_BOOK.md`, `BRAND_GUIDELINES.md`.

### 2026-11-09 — Vector logo master; white-ring logo on blue; logo animation plays once

- **Status:** Accepted (owner, 9 Nov 2026: fix logo quality, use the white-ring logo on blue backgrounds, update the wordmark "o"; chose "Animate, end sharp" for sign-in and landing). Supersedes the 2026-11-08 entry "Small logo is a still of the animated logo".
- **Decision owner:** Project owner
- **Decision:** The logo is a vector drawing (`scripts/brand/build-logo.mjs`): blue disc, globe with Natural Earth continents, network lines and eight boxes. It has a white-ring version for blue backgrounds and bolder small versions for 24 px and below. `BrandLogo` takes `variant="onBlue"`; `Wordmark` shows the name with the icon as the "o" in the heavy sans (also used for the app header name). The intro video plays once on the landing hero and the sign-in pages, then fades to the vector icon; reduced motion or data saving shows the icon only. Sign-in may now load the small 62 KB video (the F-045 budget test allows only that file).
- **Why:** The raster still (cut from a compressed video frame) was blurry at small sizes; the blue disc vanished on blue backgrounds; the wordmark "o" was still the old thin mark.
- **Consequences:** PNG and ICO icons are rendered from the vector by `render-icons.mjs`. Files are `-v3`; v1 and v2 names redirect. The share image uses the ringed icon. Unit tests check that logos styled for blue use the ring version and that the icons are vectors.

### 2026-11-09 — An ended Demo session leaves Demo with an explanation

- **Status:** Accepted (owner asked to fix "We could not load business profiles" seen in a Demo session, 9 Nov 2026)
- **Decision owner:** Project owner
- **Decision:** When the API answers with `DEMO_SESSION_EXPIRED`, `DEMO_SESSION_INVALID` or `DEMO_DISABLED`, the web app stops trying to refresh, signs the browser out of Demo and opens `/landing?demo=ended` with a notice; Try Demo starts afresh. Load errors say "check your connection" only when no answer came back.
- **Why:** An ended session made every request fail while the Demo banner stayed on screen, and the feed blamed the visitor's connection.
- **Consequences:** `api/client.ts` (`isDemoEndedResponse`, `DEMO_ENDED_EVENT`), `lib/AuthContext.tsx`, `components/landing/DemoEndedNotice.tsx`, feed message. Tests: `test/demoEnded.test.tsx`, `e2e/demo-ended.spec.ts`. Docs: `docs/operations/DEMO_WORKSPACE_DEPLOYMENT.md`.

### 2026-11-09 — Business Analytics counts product saves, not likes

- **Status:** Accepted (owner, 9 Nov 2026: "Count saves")
- **Decision owner:** Project owner
- **Decision:** Products cannot be liked in Nodbusiness; people can only save (bookmark) them. Business Analytics shows **Product Saves**, read from `GET /api/saves/my-products`, which returns when each of the signed-in seller's products was saved, never who saved it (optional `business_id`). The CSV export uses the same figures.
- **Why:** The screen read product likes from a client stub that always returned nothing, so "Product Likes" was always 0.
- **Consequences:** `backend/routes/saves.ts`, index `idx_saves_target` (migrate88), `frontend-next/api/entities.ts` (`fetchMyProductSaves`), `views/BusinessAnalytics.tsx`, `lib/exportReport.ts`. Tests: `test/db/productSaves.db.test.js`, `test/exportReport.test.ts`, `e2e/business-analytics.spec.ts`. Revenue still counts every order; whether it should count only paid and completed orders is open with the owner.

### 2026-11-09 — Revenue on Business Analytics counts paid orders only

- **Status:** Accepted (owner, 9 Nov 2026: "Paid + completed only")
- **Decision owner:** Project owner
- **Decision:** Revenue (the stat, the 7-day sales series and the CSV "Total Revenue (paid orders)") is money received: orders with status `paid`, `processing`, `shipped`, `delivered` or `completed`. Unpaid (`pending`, `awaiting_payment`, `payment_reported`, `confirmed`), `cancelled`, `expired`, `refunded` and `disputed` orders do not count. The Orders count, status breakdown and recent orders still show all orders.
- **Why:** Revenue previously added every order, including cancelled and unpaid ones.
- **Consequences:** `frontend-next/lib/money.ts` (`isRevenueOrder`), `views/BusinessAnalytics.tsx`, `lib/exportReport.ts`, `components/analytics/StatCard.tsx` (`note`). Tests: `test/money.test.ts`, `test/exportReport.test.ts`, `e2e/business-analytics.spec.ts` (fails without the rule).


### 2026-11-11 — Promo videos load when visible

- **Status:** Accepted (owner, 10 Nov 2026: a wordless video on the feed banner and the landing hero, made as motion graphics; chose "Load when visible". 11 Nov 2026: the story must show the whole platform, detailed enough for children, older people and people who cannot read; chose "Short loop + full guide". 12 Nov 2026: add English text, titles and subtitles; Amharic to follow from the owner's translation. 12 Nov 2026: add exploring the feeds, peeking at friends' businesses and finding a hotel near you; chose "Show the full vision anyway", see Gaps). Supersedes the "app pages load no video" part of the F-045 mobile load budget; the rest of F-045 stands.
- **Decision owner:** Project owner
- **Decision:**
  1. Wordless motion graphics show the whole platform as one person's story: they post their life on the Personal feed; build a website from a ready-made template or from blank sections by adding photos, pasting links and filling simple forms; pick a colour and see it on every device; publish it to the Business feed (followers are told, people scan its QR code); customers order, message them and pay them directly; and the profile flips between Personal and Business. A pointing hand shows every tap, the camera zooms in on each field and a face reacts. The guide and landing clips also carry **English text**: real words on the screens, a subtitle band with highlighted key words and a step tab; the guide adds a title card for each step and callout bubbles beside the hand ("Tap Publish"). All words live in `scripts/promo/copy.js`; another language is a new block there plus a render with `?lang=`. The feed banner stays wordless, because it plays small behind the banner's own headline.
  2. **Feed banner:** a 12 s clip (pick a template, add a photo and a link, publish, the card appears in the Business feed) plays behind the "Build Your Mini Website" text from `sm` up, with solid brand blue under the text fading into the clip (white text stays at 5.2:1). On phones it used to play as a strip under the text. Since 13 Nov 2026 (owner) it plays inside the banner at every size (`components/feed/FeedPromoBanner.tsx`), and the banner stays the size of its text (about 233 px on a 400 px phone instead of about 380 px). The animation shows first, with the badge and text hidden and "Join Free" always visible. A slider next to "Join Free" lets the viewer fade the text in while a solid brand-blue layer covers the clip; at the top the banner is the plain blue text banner (white text 5.2:1). The heading stays in the accessibility tree, and with reduced motion or data saving the text shows with no slider. The pause and guide buttons sit at the top right, clear of the app's floating help buttons.
  3. **Landing hero:** a 59 s version of the story plays inside a phone frame beside the text from `lg` up and under the buttons below `lg`. It replaces the two floating decorative cards.
  4. A clip's file is requested only once its frame is a quarter visible, never with reduced motion or Save-Data on (`useBrandMotion`); the poster still shows instead. Each clip has a small and a large H.264 MP4, and the player picks the smaller one that covers the frame. Budgets: banner ≤ 400 KB, landing ≤ 2 MB (phones load the ≤ 1.1 MB small version).
  5. Every clip has a 44 px pause button (WCAG 2.2.2) and a screen-reader description of the same story.
  6. **Full guide (about 170 s, eight steps):** a "Watch how it works" button under the landing phone, and a round play button on the feed banner, open it in a modal player with controls. It downloads only when opened (budget ≤ 4.5 MB). Its subtitles are also a WebVTT track (`public/promo/guide-v4.en.vtt`) for caption tools.
  7. **Discovery steps:** scrolling the Personal feed and zooming a photo in place; peeking at a friend and switching to their business without leaving the page; the Business feed with shops near you and friends' businesses; searching "hotel room" near you, comparing the closest hotels by rooms, prices and reviews, and booking.
  8. **Builder video (owner, 13 Nov 2026; wording and selling beat 14 Nov 2026; about 114 s, seven steps), "Build, edit & sell your way":** only the owner's side, because the guide already covers feeds, search and buying from the customer's side. It contrasts website makers whose sites need code to change with Studio, where a website is made of pieces: choose what you build (a hotel, shop, city office, company, school or portfolio); start from a ready template or from scratch; add pieces with +; tap a piece to fill a simple form (photo, words, prices) while the preview updates; edit, move up or down, delete or add any piece at any time; pick a colour and see every screen; publish and sell (a booking request and an order arrive on the owner's screen), then come back a week later, change a photo and tap Update. It ends with a city office, a company, a child and a grandmother building their own sites, and the end card "Build any part. Update, change or delete it any time. Publish and sell, your way." Every action matches the real Studio (`SectionsPanel`, `ShowroomWizard`, `BuilderForm`, `BuilderPreview`). The landing hero's second "Watch" row, "Build, edit & sell your way", opens it in the same player; it downloads only when opened (budget ≤ 4.5 MB) and has a WebVTT track (`public/promo/builder-v2.en.vtt`). The other website makers are shown unbranded.
- **Gaps (the video shows features that do not exist yet):** the owner chose on 12 Nov 2026 to show the full vision. Not built yet: the Business feed sorted by distance with a "Near you · x km" chip and a friend tag; distance search and nearest-first sorting for businesses (Search sorts only people and products by distance, `backend/routes/search.ts`); star ratings for whole businesses (only products have reviews); hotel rooms with per-night booking and dates (today rooms are Services or Price list items and "Book or request" sends a message). Follow-up: build these, or re-cut the discovery shots in `scripts/promo/scenes/shots.js` if any is dropped.
- **Gaps resolved (12 Nov 2026):** all four are now built. Business pins and rounded distances ("Business location: exact pin only when the address is public"); the Business feed nearest first with Friend/Following tags and the businesses search tab (`GET /api/feed/businesses`, `routes/search.ts`); star ratings from verified customers ("Business reviews: verified customers only"); rooms with dates and an availability calendar ("Room bookings: availability calendar and 48-hour hold"). The video can stay as it is.
- **Why:** The owner wants visitors who read neither English nor Amharic to understand the product at a glance. Loading only when visible keeps the F-045 aim of a light first load on mobile data.
- **Consequences:** Clips are rendered from code by `frontend-next/scripts/promo/render.mjs` (scenes in `scripts/promo/scenes/`), so they can be edited and re-rendered; files are `public/promo/*-v4.*` (banner `-v2`, builder `-v2`) and are referenced only through `lib/promoAssets.ts`. The builder video's shots are in `scripts/promo/scenes/builderShots.js` (`builder.html`). Players: `components/promo/PromoVideo.tsx` (loops), `components/promo/PromoGuide.tsx` (full guide; `video="builder"` for the builder video). Pages: `views/Home.tsx`, `app/landing/page.tsx`. Tests: `test/PromoVideo.test.tsx`; `e2e/performance-budget.spec.ts` now allows only the banner clip on `/feed` (under 400 KB) and one landing clip (under 2 MB), and still expects no video with reduced motion.

### 2026-11-14 — Feed Spotlight: the owner's sections, in the owner's order; any site colours

- **Status:** Accepted (owner, 14 Nov 2026, from testing Studio: the live preview could not be seen while choosing; ticked sections were missing from the spotlight and came in a different order; only fixed colours were offered). Amends point 599 of "Business Spotlight: one selling section, at its real size, on every card" (2026-10-24), which played chosen sections in priority order and only selling sections.
- **Decision owner:** Project owner
- **Decision:**
  1. In "Choose sections" mode, **every** chosen section the strip can draw (`SPOTLIGHT_TILE_TYPES`: selling sections plus team, FAQ, numbers, why us, process, delivery, certifications, brands, case studies, partners, awards, industries, before/after, jobs, booking, video) becomes a tab, **in the owner's order**. The owner reorders the tabs in the panel. A chosen section with no content yet is skipped until it has some (the panel and preview say which), so a tab is never blank. Automatic mode is unchanged: one best selling section.
  2. The Spotlight settings and the live card preview show together: side by side from 768 px, and the preview pinned above the settings on phones. It is a dialog (Esc, focus kept inside and returned). **Amended the same night (owner: "there is no save button"):** nothing is saved until the owner presses **Save**; **Cancel** restores the saved choice; Esc or ✕ with unsaved changes asks *Save / Discard / Keep editing*. A refused save shows an error with Try again and keeps the dialog open. Before the site is first saved, the choice is kept in Studio and sent with the next draft or publish.
  3. The server keeps the order, de-duplicates, drops retired types, and refuses unknown types or more than 20 sections. The same check (`checkSpotlight` in `backend/lib/showroomInput.ts`) applies to the spotlight route and to website create/update.
  4. Owners can pick **any colours** besides the presets. **Amended 15 Nov 2026 (owner: "users have no idea of the colour code"):** each colour (Main / Second) is chosen by sight and name: a grid of 36 named colours (8 families × 4 shades, plus neutrals; `lib/colourNames.ts`), its name shown in words, "Any other colour…" for the device's full picker, and the hex code folded behind "Have a brand colour code?"; or one colour. The current colours always show as selected. Light colours are darkened only where white text sits on them, so sites stay WCAG AA. The hero button text follows the same rule, and the hero's call to action is one link styled as a button (no button inside a link).
- **Consequences:**
  - Code: `lib/spotlight.ts` (`chosenSlides`, `SPOTLIGHT_TILE_TYPES`), `components/feed/BusinessSpotlight.tsx` (keyboard tabs, tabpanel), `components/showroom/studio/FeedSpotlightPanel.tsx`, `FeedSpotlightPreview.tsx`, `StudioMenus.tsx`, `views/ShowroomCreate.tsx`, `components/showroom/SectionRenderer.tsx`, `backend/routes/showrooms.ts`.
  - Tests: `test/feed/spotlight.test.ts`, `test/feed/businessSpotlight.test.tsx`, `test/showroom/spotlightAndColours.test.tsx`, `backend/test/db/spotlight.db.test.js`.
  - Real-stack check: `note/2026-11-14-showroom-audit/spotlight-run.mjs` (21 checks).

### 2026-11-16 — Spotlight: a ticked section that cannot show says what it needs, with "Fill it in"

- **Status:** Accepted. The owner reported (16 Nov 2026): "when I click the check then it's not displayed in the preview area… I cannot update from one to many spotlight sections."
- **Decision owner:** Project owner
- **Finding:** saving worked. The owner's live site stored four chosen tabs, but only Video had content:
  - the offer had no words and ended on 28 Oct;
  - About and Why choose us were empty.
  
  The panel's small "No content yet" note didn't say what was missing, so ticking looked like it did nothing.
- **Decision:**
  1. Each ticked section that can't show yet says, in plain words, what it needs (`spotlightMissing`, `lib/spotlight.ts`), for example "Write the offer", "This offer ended on 28 Oct. Set a new last day", "Write your story", "Add at least one reason".
  2. Each such row has a **Fill it in** button, in the panel and in the preview's "Ticked, but not on your card yet" list. It saves the Spotlight choice, closes the dialog and opens that section's form in Studio, with its first field focused.
  3. An offer stays live through its whole last day; before, it ended at midnight at the start of that day.
  4. The strip never draws an empty tab **for visitors**. The feed only shows sections with content (2026-11-15 decision).
  5. **Amended 17 Nov 2026** (owner: "the other sections should display like the video section as a preview"; the owner chose a preview of every tab, while the feed shows only filled tabs):
     - Studio's Spotlight preview shows **every ticked section as a tab**, in the owner's order. An empty one shows a dashed card with what it needs and **Fill it in**.
     - The header reads e.g. "4 tabs · 1 on your card now".
     - Only the owner's preview passes `showEmptyChosen` to `BusinessSpotlight`, so visitors never see dashed tabs.
  5b. **Amended again, 17 Nov 2026** (owner, after seeing it live: "I can't see the tabs on the spotlight feed as on the preview"; the owner chose "show every ticked tab"):
     - The feed shows **every ticked section as a tab**, like the preview.
     - An empty About shows the business description, as the website's About section already does.
     - Any other empty section shows visitors "See more on our page" with a **Visit** button until it has content.
     - The owner's preview keeps the dashed card with what the section needs and **Fill it in**.
     - This replaces "the feed only shows sections with content" (point 4 and the 2026-11-15 decision).
  6. **Video tile (17 Nov 2026, owner: "the video is not displaying"):** the feed card's Video tab showed only the title.
     - It now shows the YouTube thumbnail with a play button.
     - Pressing it plays the video in the card, with the privacy-friendly `youtube-nocookie.com` player (`lib/youtube.ts`).
     - A link that isn't a YouTube video counts as empty ("Paste a YouTube link").
- **Consequences:**
  - Code: `lib/spotlight.ts`, `components/showroom/studio/FeedSpotlightPanel.tsx`, `FeedSpotlightPreview.tsx`, `components/showroom/BuilderForm.tsx` (section anchors), `views/ShowroomCreate.tsx`.
  - Tests: `test/feed/spotlight.test.ts`, `test/showroom/spotlightAndColours.test.tsx`.
  - Real-stack replay of the owner's site: `note/2026-11-16-spotlight-empty/owner-site-run.mjs` (11/11 checks pass).

### 2026-11-16 — Spotlight shows the owner's current sections, never template samples

- **Status:** Accepted (owner, 16 Nov 2026: "always use the updated section when the user update the spotlight … only use the user current updated sections, not new sample").
- **Decision owner:** Project owner
- **Decision:**
  1. A feed card's Spotlight draws only the sections of the owner's **published site**, as last saved (`spotlightSectionsOf`, `lib/feedBusiness.ts`). If a business has several sites, the one updated last is used. A business without a published site shows its real products, never the sample sections its business profile was created with.
  2. The Business feed shows a business that has its own site **once, as the site**: matched by `business_id`, not only by an identical title. Before, a site with a different title (e.g. "Fashion Clothing Store") also produced a business-profile card whose Spotlight showed template samples.
  3. Editing a business profile keeps its current sections. Only choosing another category or template starts again from that template (`lib/businessSectionsOnSave.ts`). Before, every save reset them to the template's samples.
  4. In Studio the Spotlight preview uses the editor's latest content. When a live site has changes not published yet, the preview says so: "Tap Update to publish them, and your feed card shows them too."
- **Consequences:**
  - Code: `backend/routes/feed.ts`, `frontend-next/lib/feedBusiness.ts`, `components/feed/BusinessShowroomFeed.tsx`, `lib/businessSectionsOnSave.ts`, `views/BusinessCreate.tsx`, `components/showroom/studio/FeedSpotlightPreview.tsx`, `views/ShowroomCreate.tsx`.
  - Tests: `backend/test/db/businessFeed.db.test.js`, `test/feed/spotlight.test.ts`, `test/businessSectionsOnSave.test.ts`, `test/showroom/spotlightAndColours.test.tsx`.

### 2026-11-15 — Sign-up to first success in under a minute (new-user audit)

- **Status:** Accepted (owner, 15 Nov 2026: "anyone, anywhere, should be able to sign up and start using the app in under 60 seconds"; "fix all of them"). Audit and before/after: `note/2026-11-15-new-user-audit/report.md`.
- **Decision owner:** Project owner
- **Decision:**
  1. **Sign-up form:**
     - email and one password field with show/hide (no "confirm password"), the rule always visible, and a terms box;
     - the button is never disabled; on submit, each problem is shown under its field, announced, and focused;
     - typo emails get a "Did you mean …?" fix;
     - a used email offers Sign in and Forgot password.
  2. **Email code:** checked as soon as 6 digits are in, and the boxes clear after a wrong code.
  3. **After the code:** a new account goes straight to one question, "What should people call you?" (headline, about, city and phone are optional and folded away), then to the feed. The account name is saved too, so it shows everywhere.
  4. **Sign-in:** besides password and Google, people can **sign in with an emailed code** (no password). It reveals nothing about whether an account exists and keeps the lockout and two-step sign-in.
  5. **Clear pages:** floating launchers never cover the sign-up, sign-in or name screens. The Google area is left out when Google is not set up, never shown as a dead button. Sign-up, sign-in and onboarding are fully translatable.
  6. **First feed:** the feed's loading state is the feed's shape (never "Loading map…"). Signed-in people get the post box first. Guests are not shown stories, which need an account.
  7. **Weight and findability:** only English ships with every page; other languages load when chosen. Auth pages and the feed have their own titles and canonical addresses, and the landing link preview is a 1200×630 image with a Privacy link in the footer.
- **Not done:** autofocus on the email field (NU-15). It would move keyboard users past the "Skip to main content" link, which the accessibility tests require first.
- **Consequences:**
  - Code: `views/Register.tsx`, `views/Login.tsx`, `views/Onboarding.tsx`, `components/AuthLayout.tsx`, `lib/emailCheck.ts`, `lib/afterSignIn.ts`, `lib/userInitial.ts`, `lib/i18n.ts`, `backend/routes/auth.ts` (`/login-code`).
  - Tests: `test/register.test.tsx`, `test/login.test.tsx`, `test/onboarding.test.tsx`, `test/i18nLazy.test.ts`, `backend/test/db/loginCode.db.test.js`, `e2e/signup.spec.ts`.
  - Real-stack journey: `note/2026-11-15-new-user-audit/new-user-journey.mjs`.

### 2026-11-15 — Spotlight: "has content" means "draws a card"; a live site's unpublished changes are kept

- **Status:** Accepted (owner, 15 Nov 2026: the Spotlight preview disappeared when ticking back and forth; "test what happens when the owner comes back to update a published showroom"). Report: `note/2026-11-15-spotlight-fuzz/report.md`.
- **Decision owner:** Project owner
- **Decision:**
  1. A section counts as having Spotlight content exactly when it draws at least one card (`spotlightTiles`). Catalogue sections still need products, offers must be running, and Automatic still wants a picture for About. A tab never shows blank, and one empty tab never hides the others.
  2. The strip remembers the active tab by section, scrolls only its own tab row, and loads products whenever they become needed. The preview header and the panel count what the strip really draws.
  3. When an owner edits a live site, changes are kept on the device under that site's own key, together with the live version they started from. On the next visit:
     - **Same live version:** the changes come back with "Not live yet" and **Discard changes**.
     - **Site updated elsewhere since:** the newer live version opens, and the older changes are offered with **Use my older changes** / **Keep live version**.
     - Nothing is lost, and nothing is applied silently.
  4. Samples store numbers as `number`. Older sites that stored `value` still show and edit correctly.
- **Consequences:** `lib/spotlight.ts`, `lib/spotlightTiles.ts`, `components/feed/BusinessSpotlight.tsx`, `components/showroom/studio/FeedSpotlightPanel.tsx`, `FeedSpotlightPreview.tsx`, `views/ShowroomCreate.tsx`, `lib/showroomSectionsCodec.ts`, `lib/showroomTemplateSamples.ts`, `components/showroom/SectionRenderer.tsx`; tests `test/showroom/spotlightStable.test.tsx`, `test/showroom/editReturn.test.tsx`; real-stack scripts in `note/2026-11-15-spotlight-fuzz/`.

### 2026-11-14 — Touch targets: a bigger hit area, never a bigger shape

- **Status:** Accepted (owner, 14 Nov 2026: switches and buttons looked deformed "in so many places, especially on mobile").
- **Decision owner:** Project owner
- **Decision:**
  1. No CSS rule sets a minimum height on every button. The old rule (`min-height: 44px` on all buttons below 1024 px) stretched switches, pills and round icon buttons out of shape.
  2. Small controls keep their designed size and get the `.tap-target` utility: an invisible `::after` hit area of at least 44 × 44 px, centred (WCAG 2.2 SC 2.5.8 needs 24 px; 44 px follows SC 2.5.5 and platform guidelines). Switch, Checkbox, Radio, Slider and the small/icon Button sizes have it built in.
  3. Floating launchers (page guide, assistant) step aside while a modal dialog is open, and inside Studio below 1024 px, where they covered fields and Save. Studio's More menu offers both instead.
  4. Primary buttons darken on hover (`primary-hover`, #1d4ed8) instead of fading, and toast text uses darker tints, so white or coloured text stays WCAG AA.
- **Consequences:** `app/globals.css`; `components/ui/{switch,checkbox,radio-group,slider,button}.tsx`; guards in `test/tapTargets.test.ts`; the platform scan `note/2026-11-14-showroom-audit/controls-scan.mjs` (18 pages × 4 widths) must find nothing.

### 2026-11-14 — Studio: explicit save, one save status, checks before publish

- **Status:** Accepted (owner, 14 Nov 2026: "this create showroom is the main engine… I need everything neat and professional, global level"). Audit: `note/2026-11-14-showroom-audit/studio-audit.md`.
- **Decision owner:** Project owner
- **Decision:**
  1. Studio shows one save status (*Saving… / Saved to your account / Saved on this device*) and a visible **Save draft** button (in More on phones). Auto-save to the device stays; closing the tab while a change is pending asks first.
  2. Publish shows that it is working, cannot be pressed twice, and reads *Update* for a published site.
  3. Fields follow the server's rules as the owner types (`lib/builderFieldRules.ts`): phone, email and link keyboards and checks, `https://` added to bare links, counters where the limit is tight (name 120, description 1000). Publish stops and names the field instead of failing on the server.
  4. Field text is 16 px on phones so iOS does not zoom; menus scroll within the screen; the section library is searchable.
- **Consequences:** `views/ShowroomCreate.tsx`, `views/ShowroomWizard.tsx`, `components/showroom/BuilderForm.tsx`, `components/showroom/studio/*`, `lib/builderFieldRules.ts`; tests `test/showroom/studioAudit.test.tsx`, `test/showroom/builderFieldRules.test.tsx`.

### 2026-11-14 — Reviews are platform-owned and mandatory on every website

- **Status:** Accepted (owner, 14 Nov 2026: "remove customer rating and testimonial from builder sections, then when any user publishes, the app itself adds this to each website, because each website's trust is determined by user feedback, so these two things are mandatory"; reviews from **verified customers only**; old owner-written quotes **removed everywhere**).
- **Decision owner:** Project owner
- **Decision:**
  1. Owners can no longer add customer quotes or ratings. The `testimonials` section ("What customers say", each quote shown with five stars) is retired. It is out of the builder, every category default, template and sample, the spotlight, the external-source mapper and the seeds. Invented ratings in templates ("4.8 Customer rating") are gone too.
  2. Every published website and business profile shows the platform's **Customer reviews** block, which is not a section and cannot be removed. It shows the average and count (also in the site header), each review marked **Verified customer**, "No reviews yet" when empty, the rating form for a signed-in customer with a completed order, and a reason for everyone else.
  3. Only customers with a completed order can review, once per business (decision "Business reviews: verified customers only").
  4. `migrate91.js` removes the retired sections and rating claims from saved sites. Old payloads that still contain them are accepted and the key is dropped, so no site breaks.
- **Why:** Trust must come from real customers. Owner-written testimonials and ratings are unverifiable and, when invented, deceptive (FTC final rule on fake reviews and testimonials, in force since 21 Oct 2024; EU UCPD Annex I point 23b).
- **Consequences:**
  - The `RETIRED_SECTION_TYPES` (frontend) / `RETIRED_SECTIONS` (backend) lists.
  - `components/business/BusinessReviews.tsx`, plus the explain mode in `RateBusinessPrompt.tsx`.
  - `ShowroomView` header rating.
  - Tests: `test/showroom/platformReviewsOnly.test.ts`, `test/reviews/businessReviews.test.tsx`, `backend/__tests__/showroomInput.test.ts`, `backend/test/db/showroomLifecycle.db.test.js`.
  - The same change hardens the create-showroom flow after the builder audit (`note/2026-11-14-showroom-audit/README.md`):
    - a field allowlist, length limits, and no script or data URLs in sections
    - stable addresses
    - no duplicate on publish
    - owner Unpublish and Delete
    - unfilled sections hidden from visitors
    - no stock photos, no invented opening hours, and sample contact details block publishing
    - contrast fixes

### 2026-11-14 — Landing page: showroom-first hero and one type scale

- **Status:** Accepted (owner, 14 Nov 2026: the landing page is the first impression for investors, enterprises, leaders, experts and small sellers alike, so it must look professional to a global standard; chose the "Showroom-first" headline and the "Build, edit & sell your way" video wording).
- **Decision owner:** Project owner
- **Decision:**
  1. **Hero states the value for everyone, not the name, in as few words as possible.** The first pass spoke only to business owners and had too much text (owner, 14 Nov 2026). The final hero speaks to everyone, because Nodbusiness joins social media and commerce: people post and share; people, creators, shops, companies and offices connect; and anyone can buy or sell. The pattern follows leading product sites: a headline of about six words, one sentence, one primary action. The brand appears once in the nav. A small pill with the logo video says "Social + commerce in one app". The h1 is the owner's three lines, **"Build it. / Connect & share it. / Buy or sell it."** (the last line underlined; each line stays whole from 360 px phones up). The one sentence is "Share your moments, build your showroom, and buy or sell with anyone: people, creators and businesses, in one app."
  2. **One call-to-action order everywhere:** a solid **Start free** (to `/register`) and an outline **Try demo**, with a quiet text link "Or explore as a guest" under them. The nav has "Sign in" and "Start free".
  3. **Videos as a "Watch" group** under the hero phone: two full-width rows with their lengths ("How Nodbusiness works · 3 min", "Build, edit & sell your way · 2 min"), each downloading only when pressed.
  4. **Sections, in order:** Built for (people & creators, shops & restaurants, hotels & services, companies, government offices); How it works, which follows the headline ("One app to build, connect, buy and sell": Build it → Connect & share it → Buy or sell it); the platform's six modules; trust (verified customer reviews, direct payment, private contact details, nearby discovery); a final call to action; a three-column footer (Product, Account, Legal) with the year generated.
  5. **One type scale:** eyebrow `text-xs` semibold uppercase with wide tracking; h1 `4xl → 5xl → 6xl` extrabold tight; h2 `3xl → 4xl` bold tight; lead `lg → xl` relaxed; body `base` with `leading-7`; buttons `h-12 rounded-xl`; one container `max-w-6xl`. Sections below the hero use theme tokens (`bg-background`, `bg-card`, `bg-secondary`), so dark mode stays readable.
  6. **No invented numbers:** the old "27+ templates", "24/7 AI" and "1 connected platform" stats are gone. The only count, "N ready templates", is computed from `SHOWROOM_TEMPLATES`.
  7. **Translatable:** every word is a `landing.*` key with the English text as default, so the nav's language switch changes the page; Amharic, French and Swahili use English until translations arrive.
- **Why:** The old hero repeated "Nodbusiness" four times above the fold, its h1 ("Nodbusiness Merchant Commerce") said nothing about the value, five actions competed with equal weight, the stats could not be backed by the product, and the language switch did nothing on this page.
- **Consequences:** `app/landing/page.tsx` (metadata, template count) renders `components/landing/LandingContent.tsx`. `PromoGuide` gains `variant="row"` and `meta`; `TryDemoButton` gains `className`. Tests: `test/landing/landingContent.test.tsx`; the e2e landmarks, performance-budget, CSP, public and demo-ended specs cover the page.

### 2026-11-12 — A failed sign-in check is a 503, not a 401

- **Status:** Accepted (owner, 12 Nov 2026: "Yes, 503 AUTH_UNAVAILABLE")
- **Decision owner:** Project owner
- **Decision:** `requireAuth` answers 401 only for token problems (`INVALID_TOKEN`, `TOKEN_EXPIRED`, `TOKEN_REVOKED`, `USER_NOT_FOUND`, `UNAUTHORIZED`). When the check fails on our side, such as a database error or an exhausted connection pool, it logs the error and answers `503 AUTH_UNAVAILABLE`.
- **Why:** Every error used to become `401 INVALID_TOKEN`. The web client answers a 401 by refreshing and signing out, so a database outage signed people out. It also hid the real cause of the flaky `devopsVersions.db.test.js` (Postgres "too many clients already").
- **Consequences:** `backend/middleware/auth.ts`. Test: `backend/test/authMiddleware.test.js`. Docs: `docs/backend/API_REFERENCE.md`. Investigation: `note/2026-11-12-devops-versions-flake.md`.

### 2026-11-12 — `optionalAuth` also answers 503 on a failed sign-in check

- **Status:** Accepted (owner asked to extend the 503 rule above to `optionalAuth` and to record the choice, 12 Nov 2026)
- **Decision owner:** Project owner
- **Decision:** Follows "A failed sign-in check is a 503, not a 401" above. `optionalAuth` still continues as a guest for a missing, invalid, expired, revoked or banned token, but when a token was sent and the check fails on our side it **answers `503 AUTH_UNAVAILABLE` instead of continuing as a guest**. Token errors are any `jwt.JsonWebTokenError`; everything else counts as our failure. In both middlewares `next()` now runs outside the `try`, so an error from a later handler is never reported as a sign-in failure.
- **Why:** As a guest, a signed-in person would hit guest-only routes that answer `401 SIGN_IN_REQUIRED`, which the web client treats as an expired session (refresh, then sign out), and could be served or cached a guest response.
- **Consequences:** `backend/middleware/auth.ts` (`isTokenError`, `authUnavailable`). The web client needs no change: it refreshes only on 401, `AUTH_UNAVAILABLE` is not a Demo-ended code, and `AuthContext` keeps the session on errors other than 401. Tests: `backend/__tests__/authUnavailable.test.ts`, `frontend-next/test/demoEnded.test.tsx`. Docs: `docs/backend/API.md`, `docs/backend/SECURITY.md`, `docs/backend/API_REFERENCE.md`. Not covered: `POST /api/auth/refresh` and Socket.IO handshake auth during an outage.

### 2026-11-12 — Maximum lengths for text sent to the API

- **Status:** Accepted (owner, 12 Nov 2026: "yes … fix the text limits first", approving the proposed limits)
- **Decision owner:** Project owner
- **Decision:** Every JSON request body is checked after parsing: product name 200, description 5,000, post and comment 5,000, business name 100, website sections 200,000 characters, and 10,000 for any other text field (full list in `backend/lib/textLimits.ts`). Longer text is refused with `422 TEXT_TOO_LONG`; bodies over 2 MB with `413`. The forms use the same limits as `maxLength`.
- **Why:** Re-audit F-058: one member saved 900,000-character products, and every visitor's marketplace list became 2.2 MB and about 20 times slower.
- **Consequences:** `backend/middleware/textLimits.ts` (mounted in `index.ts` after the body parsers), `backend/lib/textLimits.ts`, `frontend-next/lib/textLimits.ts` (kept in step by `backend/__tests__/textLimits.test.ts`), `docs/backend/API.md`, `docs/backend/SECURITY.md`. Rows already longer than a limit stay as they are; editing them requires shortening the text.

### 2026-11-12 — People on the map show a rounded distance, never coordinates

- **Status:** Accepted (owner task, 12 Nov 2026: people on maps get a rounded distance only; hidden and blocked people are left out; pick the simplest clear map option)
- **Decision owner:** Project owner
- **Decision:** `GET /api/maps/nearby` returns people without `latitude`/`longitude`. Each person has `distance_km` rounded **up** to the next 0.5 km (`roundedDistanceKm` in `backend/lib/locationPrivacy.ts`; the smallest value, 0.5, reads "< 0.5 km") and `distance_approx: true`. People who are not searchable, the viewer, and anyone blocked in either direction are left out, as in `/api/search`. The map shows **no pins for people**: people appear only in the result list with their distance ("< 0.5 km away", "≈ 2.5 km away"; never metres).
- **Why:** The endpoint sent every located person's exact coordinates to any signed-in user, ignoring "appear in search" and blocks. Dropping pins was the simplest clear option: people pins on the Home map were built from `/api/search` results, which never include coordinates, so they never rendered; a pin at a coarse position would suggest a real location.
- **Consequences:**
  - The radius filter and the nearest-first order use the exact distance on the server; the rounding only applies to what is sent.
  - Known limit: a signed-in user can still narrow someone's position to about 0.5 km by querying from several chosen points. Accepted for now.
  - Follow-up done (12 Nov 2026): `/api/search` people results now use the same rule: `distance_km` from `roundedDistanceKm` plus `distance_approx: true`, with radius and distance sort still on the exact distance. Products were unchanged (0.1 km) until "Business location" merged on 13 Nov 2026; since then every search distance, products included, is rounded up to 0.5 km. The search viewer id is now a bound `$3` parameter instead of text in the SQL.
  - Fixed (12 Nov 2026): `/api/search` wrote `lat`/`lon` into its distance SQL as `col-${lat}`, so a negative coordinate became a `--` comment and the search failed with 500. Coordinates and `radius_km` are now bound parameters. A `radius_km` that is not a positive finite number is ignored, and a coordinate of exactly 0 now counts as given. The DB test uses negative coordinates.
  - Code: `backend/routes/maps.ts`, `backend/routes/search.ts`, `backend/lib/locationPrivacy.ts`, `frontend-next/components/map/HomeMapTab.tsx`, `frontend-next/lib/personDistance.ts`. Tests: `backend/test/db/mapsPeoplePrivacy.db.test.js`, `backend/test/db/searchPeoplePrivacy.db.test.js`, `backend/test/integration/search.test.js`, `backend/test/locationPrivacy.test.js`, `backend/test/integration/maps.test.js`, `frontend-next/test/personDistance.test.ts`. Docs: `docs/backend/API.md` (Maps, Search).

### 2026-11-12 — Business location: exact pin only when the address is public

- **Status:** Accepted (owner, 12 Nov 2026: "Pin + distance only", while planning the features shown in the promo video)
- **Decision owner:** Project owner
- **Decision:**
  1. A business owner sets a map pin in the business editor (tap the map, drag the pin, or "Use my location").
  2. Other people see the exact pin only when the owner made the address public. Otherwise they get coordinates rounded to about 1 km (enough for a neighbourhood pin on a map) and distances rounded **up** to the next 0.5 km, never below 0.5 km (the same `roundedDistanceKm` rule as people; aligned when this work merged with "People on the map show a rounded distance, never coordinates").
  3. Product coordinates are always rounded the same way for non-owners, because a product's pin can reveal the shop.
  4. Owners and admins always see the exact pin.
- **Why:** "Nearest first" needs every business to have a location, but decision §2.3 keeps a private address hidden until an order. Exact coordinates were already leaking through `GET /api/businesses` and `/api/maps/*` even when the address was private; this closes that leak.
- **Consequences:** `backend/lib/locationPrivacy.ts` (used by `lib/contactPrivacy.ts`, `routes/maps.ts`, `routes/products.ts`); pin validation on business create/update. Frontend: `components/map/LocationPinPicker.tsx`, `components/map/leafletLoader.tsx`, `hooks/useViewerLocation.ts` (one Addis Ababa fallback), the business editor (`views/BusinessCreate.tsx`). Tests: `backend/__tests__/locationPrivacy.test.ts`, `backend/test/db/businessLocation.db.test.js`, `frontend-next/test/map/useViewerLocation.test.tsx`, `frontend-next/e2e/business-location.spec.ts`. People's coordinates on the maps endpoint: done in "People on the map show a rounded distance, never coordinates".

### 2026-11-12 — Business reviews: verified customers only

- **Status:** Accepted (owner, 12 Nov 2026: "Verified customers", while planning the features shown in the promo video)
- **Decision owner:** Project owner
- **Decision:**
  1. Only a signed-in buyer with a `completed` order from a business can rate it (1–5 stars, optional comment of up to 1000 characters). Owners cannot rate their own business.
  2. Each person has one review per business. Sending again edits it.
  3. The business keeps `average_rating` and `review_count`, recalculated from visible reviews whenever a review changes.
  4. Anyone can report a review (`business_review` report target). Admins can hide or show it; hidden reviews leave the list and the average.
- **Why:** The promo shows star ratings on businesses. Limiting them to real customers keeps them trustworthy without heavy moderation. Product reviews (`reviews`) stay as they are.
- **Consequences:**
  - Backend: `backend/db/migrate89.js`, `backend/routes/businessReviews.ts`; ratings in `routes/feed.ts` and `routes/search.ts`.
  - Frontend: `components/ui/Stars.tsx` (shared with product reviews), `components/business/BusinessReviews.tsx` (business profile and site), `components/orders/RateBusinessPrompt.tsx` (`/orders` and `/order/<token>`).
  - Tests: `backend/test/db/businessReviews.db.test.js`, `frontend-next/test/reviews/businessReviews.test.tsx`.

### 2026-11-12 — Room bookings: availability calendar and 48-hour hold

- **Status:** Accepted (owner, 12 Nov 2026: "Full availability calendar", while planning the features shown in the promo video)
- **Decision owner:** Project owner
- **Decision:**
  1. **Room types.** A business lists room types (name, price per night, guests per room, and how many identical rooms). Owners manage them on `/business/rooms`, and visitors book through the premium "Rooms & booking" website section.
  2. **Bookings.** A booking is a direct order with a room type, check-in and check-out dates, guests and rooms. Its total is price × nights × rooms. Check-in must be today or later (Ethiopia's calendar day), at most 365 days ahead, and a stay is 1–30 nights.
  3. **Holds.** A booking holds its rooms for every night from check-in up to check-out while it is open. A new request holds them for **48 hours** while the hotel answers. Once confirmed, the usual 7-day payment window applies. Cancelled, declined, expired, refunded and failed bookings release the rooms, as does an unpaid booking past its expiry, even before the expiry job runs.
  4. **No double-booking.** Each booking locks its room type (`SELECT … FOR UPDATE`) and re-checks every night in one transaction. If a night is short it is refused with `409 ROOMS_UNAVAILABLE` and the full nights listed.
  5. **Owner controls.** Owners can close nights (repairs, private use). Closed nights count as taken. Visitors see only how many rooms are free, never how many are booked.
  6. **Payment.** The hotel confirms the booking at the per-night price (or lower) or declines it. The guest then pays the hotel directly, as with every direct order; NodBusiness never holds the money.
- **Why:** The promo shows a guest choosing a hotel room for dates. A request-only booking with no availability would let two guests take the same last room, and an open-ended hold would block rooms indefinitely when a hotel never answers.
- **Consequences:**
  - Backend: `backend/db/migrate90.js` (room_types, room_blocks, orders stay columns); `backend/lib/roomAvailability.ts` and `backend/lib/roomTypes.ts`; `backend/routes/businessRooms.ts`, `backend/routes/rooms.ts`; `POST /api/direct-orders/bookings`, with set-price multiplying by nights.
  - DATE columns are returned as `YYYY-MM-DD` text (`db/pool.ts`).
  - Frontend: `components/rooms/RoomsSection.tsx`, `components/rooms/BookingSheet.tsx`, `views/BusinessRooms.tsx`, `lib/roomDates.ts`; stay dates on Orders and the order page.
  - Tests: `backend/test/db/roomBookings.db.test.js`, `frontend-next/test/rooms/roomBooking.test.tsx`, `frontend-next/e2e/room-booking.spec.ts`.

### 2026-11-13 — The viewer chooses how far to look

- **Status:** Accepted (owner, 13 Nov 2026: "let make it user input the distance area like what they want by increasing and decreasing the number of distance that will cover and don't be fixed the distance area covered")
- **Decision owner:** Project owner
- **Decision:** Wherever results depend on distance, the viewer sets the distance freely instead of picking from fixed choices. That covers the Business feed's "Near you", Search, the Home map and the Nearby page. One control (`components/ui/DistanceRange.tsx`) is used for all of them:
  - a slider from 1 to 100 km, with − / + buttons (1 km steps up to 10 km, 5 km up to 50 km, then 10 km)
  - "Anywhere" (no limit) where a limit is optional: the feed and Search
  - the chosen distance is sent once the viewer stops moving it
  - the Business feed gained `radius_km` (1–100)
- **Why:** The fixed lists (1/5/10/25/50/100 km in Search, 2/5/10/20/50 on the Home map, 5/10/20/50/100 on Nearby) did not fit every place or need. The feed had no distance limit at all.
- **Not changed:** distances shown are still rounded up to the next 0.5 km. The two 12 Nov rules were merged into that one on 13 Nov; the owner was asked and did not choose otherwise.
- **Consequences:** `backend/routes/feed.ts` (`radius_km`), `frontend-next/components/ui/DistanceRange.tsx`, `components/feed/BusinessShowroomFeed.tsx`, `views/Search.tsx`, `components/map/HomeMapTab.tsx` (a changed distance now re-runs the open search with the new value; the old buttons used the previous one), `views/NearbyMap.tsx`. Tests: `backend/test/db/businessFeed.db.test.js`, `frontend-next/test/distanceRange.test.tsx`, `frontend-next/test/feed/businessFeed.test.tsx`.

### 2026-11-13 — Backend and CI run on Node 22 LTS

- **Status:** Accepted (owner, 13 Nov 2026: "yes upgrade to Node 22 next")
- **Decision owner:** Project owner
- **Decision:** The backend image (`backend/Dockerfile`, which Render builds), `docker-compose.yml` and CI use Node 22 LTS. `backend/package.json` declares `engines.node` `>=22.12`. The frontend unit-test job stays on Node 24, which `@zxing/library` asks for.
- **Why:** Node 20 left maintenance on 30 April 2026 and gets no more security fixes (TD-029). google-auth-library 11 needs Node 22, and Node 22 can `require()` ES-module-only packages such as web-push 4.
- **Consequences:** Developers need Node 22 (README, `docs/ONBOARDING.md`). The two blocked upgrades (#215, #216) can be redone on Node 22 as separate changes; web-push 4 needs a test that push actually loads. Vercel's Node version is a project setting outside the repository.

### 2026-11-13 — The frontend API client lives in `lib/api/`, not a root `api/` folder

- **Status:** Accepted (owner approved the fix for #207's failing Vercel preview, 13 Nov 2026)
- **Decision owner:** Project owner
- **Decision:** `frontend-next/api/` moves to `frontend-next/lib/api/` and imports become `@/lib/api/...`. No top-level `api/` folder may exist in `frontend-next`.
- **Why:** Vercel deploys every file in a project-root `api/` folder as a serverless function. The client modules (`client.ts`, `entities.ts`, …) were each deployed as a useless function (7 on `main`). With #207's three new client files the preview had 14 functions, above the Hobby plan's 12, and failed at "Deploying outputs". `vercel build` on the branch confirmed the count. Moving the folder drops the deployment to the Next.js app's own 4 functions.
- **Consequences:** about 170 imports changed. The `lint` script and the colour and CSS checks no longer list `api`. The guard test is `frontend-next/test/noRootApiFolder.test.ts`. The generated `docs/Production/frontend-next/api*` pages are refreshed by the docs-sync bot.

### 2026-11-14 — Landing hero: one screen tall on every device, a dark hero, a slowly turning globe

- **Status:** Accepted (owner, 14 Nov 2026, in steps:
  - "make it big and bold and make the globe circulate 720 degree", choosing "720° on load, again on hover";
  - "only i need the logo. not the text beside the logo";
  - centred and growing with the screen;
  - then "rotate 720 degree means … the globe inside the logo rotate like real globe";
  - "let put everything that should place in the hero section in a proper and professional way";
  - "the hero background not exceed above 100% view point";
  - "fix the button 'start free' theme toggle is not working";
  - "make sure everything work in all devices";
  - then "move the logo to the red circle" (left, over the headline), show the lead text on phones, "the size of the logo make it increase with percent";
  - "during theme toggle don't remove the hero previous background … only toggle the 'start free' buttons", choosing a white button in dark and brand blue with a white ring in light, and a header that stays dark;
  - "when the globe rotate make it slow and not stop", "make the lines feel connected and interchange connection through them", and "make the globe rotate too much slow and only rotate 720 degree then repeat it";
  - "remove the play and pause button and make it rotate with some time interval. play pause is not good practice for logo".)
- **Decision owner:** Project owner
- **Decision:**
  1. **Logo.**
     - The hero opens with the brand logo alone, at the left of the text column, in line with the headline.
     - It grows with the screen width, capped by the screen height and at 16rem: `clamp(4.5rem, min(30vw, 24svh), 16rem)`.
     - The badge text is removed.
  2. **Globe.**
     - The Earth inside the logo turns like the real planet, west to east, very slowly: 720° over 60 s with a gentle sine ease, then an 8 s rest, then the same turn again. 720° brings the view back to its start, so every turn starts and ends on the still logo.
     - While it turns, signals run along the network lines from box to box, and a box glows when one arrives (CSS only). They disappear while the globe rests.
     - The turn also rests off screen or in a hidden tab, and paints at most 30 times a second.
     - With reduced motion it is the still logo, with no signals.
     - **Accepted accessibility exception.** The logo has no pause/play button: the owner judged a player control wrong for a logo. WCAG 2.2.2 (Pause, Stop, Hide) asks for a way to pause motion that starts by itself and lasts more than 5 s, so the repeating turn does not meet it. What mitigates it: the motion is slow and decorative, it rests between turns, it stops off screen, it carries no information, and anyone who turns on reduced motion in their device settings sees a still logo. Revisit this if an accessibility review or a customer requires full 2.2.2 conformance; the fix would be one turn on load, or a site-wide "reduce motion" setting.
  3. **One screen.** The hero is exactly one screen tall (`100svh`, header included) on every device, and every size in it follows both width and height. On phones and tablets the phone video and the "Watch" rows move to the section right under the hero; on desktop they sit beside the text, sized by the screen height.
  4. **Theme.**
     - The header and hero are dark in both themes: the deep blue → violet gradient with white text, and a `--hero-ink` header that is the same in both themes.
     - Only the "Start free" buttons (hero and header) follow the theme: brand blue with a white ring and white text in light, white with brand-blue text in dark.
     - The sections below the hero follow the theme.
     - The lead text shows on every portrait screen; only screens under 420 px tall (landscape phones) drop it.
  5. **Header.** Below `sm` the header shows the wordmark, theme, language and Sign in; "Start free" is the hero's main button, and the header adds it from `sm`.
  6. **Nothing covers the hero.** The page guide never opens by itself on the landing page; on production its auto-open flag is on (F-059), and its backdrop covered "Start free". Clicking the guide's backdrop closes it. The floating guide and assistant buttons stay out of the hero and appear once you scroll past it (F-061 on phones).
  7. **Language.** Switching language sets `<html lang>`. The hero's Amharic text is still English in `locales/am.json` (F-062): it needs a fluent translator.
- **Why:** On laptops the width-only logo pushed the headline down and clipped the phone video; at 320 px the header overflowed; the theme toggle changed nothing visible above the fold; on a first visit the guide's backdrop blocked every button.
- **Consequences:**
  - Code: `components/brand/GlobeLogo.tsx` (vector still logo plus a canvas that draws the turning Earth pixel by pixel from an equirectangular map, so continents crossing the edge are always correct), `lib/brand/orthographic.ts` (same projection as `scripts/brand/build-logo.mjs`), `lib/brand/globeLand.json` (built by `scripts/brand/build-globe-data.mjs`, Natural Earth, public domain), `lib/brand/logoColors.ts`, `components/landing/LandingContent.tsx`, `LandingControls.tsx`, `DemoEndedNotice.tsx`, `components/promo/PromoGuide.tsx`, `components/PageGuide.tsx`, `components/AiAssistant.tsx`, `lib/i18n.ts`, the `--brand-blue` and `--hero-ink` tokens, and the `globe-signal` keyframes in `app/globals.css`.
  - Tests: `test/brand/globeLogo.test.tsx`, `test/landing/landingContent.test.tsx`, `test/PageGuide*.test.tsx`, and `e2e/landing-hero-fit.spec.ts`. The E2E runs 15 device profiles in light and dark, English and Amharic, checking fit, clipping, covering, contrast against the gradient, axe, the clicks, the globe and the floating buttons. It runs in Chromium, and in WebKit in CI (the `landing-webkit` project). Since 2026-11-23 each engine runs in its own parallel CI job (`landing-chromium`, `landing-webkit`), with screenshots uploaded as the `landing-chromium-screenshots` and `landing-webkit-screenshots` artifacts.

### 2026-11-24 — Missing pages answer a real 404; the landing page keeps its per-request CSP

- **Status:** Accepted (owner asked for the international standard, 24 Nov 2026)
- **Decision owner:** Project owner
- **Decision (QA D-06):** A product (`/products/<id>`) or business site (`/showroom/<slug>`) that doesn't exist answers HTTP **404** with the standard not-found page, instead of a 200 page that says "not found" (a "soft 404"). `proxy.ts` asks the public API for guests and crawlers (`lib/publicResourceStatus.ts`); only the API's own 404 counts. A private business still answers 401 from the API, so its page loads with "Sign in to view" (platform-model-decisions §7.5). A signed-in visitor skips the check, so owners still open their own private pages. A timeout or a sleeping backend lets the page load as before, never a false 404.
- **Why:** Google Search Central: for a removed page with no replacement, return 404 or 410. A 200 that shows an error is a "soft 404": a poor experience, and it wastes crawl budget. RFC 9110 defines 404 for a missing target. These pages render inside the `(app)` loading boundary, which starts the response with 200 before `notFound()` can run, so the Next.js docs (loading.md, "Status codes") advise the Proxy check. Shopify works the same way: unpublished products answer 404 to the public.
- **Decision (QA D-27):** The landing page keeps the nonce-based CSP, rendered per request, and isn't cached at the edge.
- **Why:** The Next.js CSP guide recommends nonces when an app handles sensitive data or must avoid `'unsafe-inline'`; Nodbusiness has payments, orders and private messages. Its static alternative (hash-based SRI) is marked experimental, and covering the App Router's inline scripts would need `'unsafe-inline'`. Measured live on 24 Nov: warm, the landing page's first byte arrives in 280–354 ms and its LCP is 568 ms (Google's "good" thresholds are 800 ms and 2.5 s). One cold load took 2.5 s to first byte: that is the serverless function starting, a hosting setting (Vercel function region and Fluid compute), not the CSP.
- **Consequences:** Code: `frontend-next/proxy.ts`, `frontend-next/lib/publicResourceStatus.ts`; test: `frontend-next/test/publicResourceStatus.test.ts`, which also fails if a new page is added beside `/products/[id]` or `/showroom/[slug]` without being listed. Guests pay one extra API request (capped at 1.5 s) on product and business-site pages. Revisit D-27 if Next.js makes SRI stable with inline-script hashes.

### 2026-11-24 — Stories stay on, kept switchable, without patent-sensitive extras

- **Status:** Accepted (owner, 24 Nov 2026), pending a freedom-to-operate check by a patent attorney
- **Decision owner:** Project owner
- **Decision:** Stories (24-hour photo/video posts with views, reactions and replies) stay on. They can be switched off at once with the `stories` feature flag (`FF_STORIES=false`, or the admin flag): lists then come back empty, story actions answer `503 FEATURE_DISABLED`, the stories bar hides, and stored stories are kept. Until the attorney's check is done, no patent-sensitive extras are added: collaborative/shared stories, location-based story galleries, or galleries that let ephemeral posts become permanent.
- **Why:** The owner asked whether the stories format is patented (by Meta or others). Research on 24 Nov: Snap introduced Stories in 2013 and holds patents on specific methods (for example "Ephemeral gallery of ephemeral messages with opt-in permanence", "Geo-location based event gallery"); Meta has filed for variants such as collaborative stories. The general format has been used by Instagram, Facebook, WhatsApp, YouTube, LinkedIn, Twitter and others, and Snap did not sue Instagram over it. Patents cover specific claimed methods and are territorial. This is background, not legal advice; the attorney's check decides.
- **Consequences:** Code: `backend/lib/featureFlags.ts` (`stories`), `backend/routes/stories.ts` (gate), `backend/routes/flags.ts` (`GET /api/flags/stories`), `frontend-next/views/Stories.tsx` (`useStoriesEnabled`). Tests: `backend/test/db/storiesFlag.db.test.js`, `frontend-next/test/stories/storiesSwitch.test.tsx`. The owner's question on whether stories should follow "Who can see my posts" is parked with this.

### 2026-11-23 — Product reviews need a verified purchase

- **Status:** Proposed (implemented in the QA-audit fixes, 23 Nov 2026; needs the owner to confirm, because the policy docs disagree)
- **Decision owner:** Project owner
- **Decision:** `POST /api/reviews` accepts a review only from a user with an order for that product in status `paid`, `confirmed`, `processing`, `shipped`, `delivered` or `completed`; otherwise `403 REVIEW_REQUIRES_PURCHASE`. The order's id is stored with the review.
- **Why:** The QA audit (D-02) found that `POST /api/reviews` accepted a review from someone with no order for the product. The trust-and-safety docs disagree: `docs/trust-safety/CONTENT_POLICY.md` (User Reviews: verified purchase only) and `SPAM_PREVENTION.md` (only verified buyers can review) against `FRAUD_PREVENTION.md`, whose checklist shows reviews from non-verified purchasers separately, marked "unverified". This follows the first two: they are the stricter rule, and business reviews were already verified-customer only.
- **Consequences:** Existing reviews are kept. Code: `backend/routes/reviews.ts`; tests: `backend/__tests__/reviewsPurchaseAndCartStock.test.ts`, `reviewsIntegrity`, `test/db/qaAuditChanges.db.test.js`. `FRAUD_PREVENTION.md` should be updated to match, or this revisited if the owner prefers marked unverified reviews.


### 2026-11-24 — Rate limits and audit logs key on the visitor, signed by the web app

- **Status:** Accepted in code; takes effect when the owner sets `API_PROXY_SECRET` in both Vercel and Render
- **Decision owner:** Project owner
- **Finding (VERIFIED 24 Nov, production, passive):** 12 requests from one browser to `/api/flags/stories` returned `RateLimit-Remaining` from three interleaved counters with different reset times. The limiter keeps its counts in memory on one Render instance, so one visitor had three keys: the web app's outbound (Vercel) addresses, not the visitor. Every visitor who shares those addresses shares one budget, so one visitor can lock others out of sign-in, and one visitor can spread attempts across the addresses (OWASP API4:2023). Audit logs record the same proxy address.
- **Decision:** `frontend-next/proxy.ts` sends the visitor's address on `/api/*` calls in `x-nb-client-ip` with `x-nb-proxy-secret`. Vercel overwrites `x-forwarded-for` with the client's public IP, so a visitor can't choose it, and the proxy always removes incoming copies of both headers. `backend/lib/trustedClientIp.ts` uses that address as `req.ip` only when the secret matches (timing-safe; at least 32 characters) and the value is an IP; a request sent straight to Render can't set it. Without the secret nothing changes.
- **Why not `trust proxy` 2:** a request sent straight to Render could then choose its own address by sending `X-Forwarded-For`. Vercel's own trusted-proxy feature is Enterprise-only.
- **Consequences:** Code and tests: `backend/lib/trustedClientIp.ts`, `backend/__tests__/trustedClientIp.test.ts`, `frontend-next/lib/clientIpForwarding.ts`, `frontend-next/test/clientIpForwarding.test.ts`. Owner step: generate one random value (for example `openssl rand -hex 32`) and set it as `API_PROXY_SECRET` in Vercel (Production) and Render, then redeploy both. Rotate it the same way.

### 2026-11-25 — Business Create picks a business type: category › subcategory › type

- **Status:** Accepted (owner, 25 Nov 2026)
- **Decision owner:** Project owner
- **Decision:** The Business Create form uses the 10 Showroom Studio categories instead of the older 9 (shop, course…). Each category is split into 4–6 subcategories that hold its 30 Studio business types (49 subcategories, 300 types), with a search box over all types and a "Not listed" free-text type. The Website Template step offers 3 layouts that fit the chosen subcategory (complete site, booking, catalog, landing, menu, courses), filled with the type name; they are saved as `business_template = 'layout:<id>'`.
- **Storage:** `migrate92` adds `businesses.business_main_category`, `business_subcategory` and `business_type`, and fills the main category of existing businesses from their older `business_category`. `business_category` keeps its older meaning and is derived from the main category on save, so the feed, profile and editor screens that read it keep working. The server accepts only the 10 categories, a slug subcategory and a type of at most 100 characters.
- **Why:** The 9 older categories were too coarse for owners to find a fitting template; a flat list of 30 types per category is hard to scan, so a middle level keeps each choice to about 10 options (progressive disclosure), and search serves owners who already know their type.
- **Consequences:** Code: `frontend-next/lib/businessTaxonomy.ts`, `lib/businessLayouts.ts`, `components/business/BusinessTypePicker.tsx`, `views/BusinessCreate.tsx`, `lib/businessSectionsOnSave.ts`; `backend/lib/businessTaxonomy.ts`, `routes/businesses.ts`, `routes/search.ts` (also matches the type), `db/migrate92.js`. Tests: `frontend-next/test/business/businessTaxonomy.test.tsx` (every Studio type grouped once), `test/businessTemplateClaims.test.ts` (layouts make no claims), `backend/__tests__/businessTaxonomy.test.ts`, `backend/test/db/businessType.db.test.js`. Existing businesses keep their sections and template until the owner picks another template; on edit, changing the category or type never swaps the template by itself, and the owner's own sections are saved untouched (they are no longer re-filled with the business name). Cards, lists and search show one label, `businessTypeLabel()` (`frontend-next/lib/businessTypeLabel.ts`): the type, else the main category, else the older category's label, never a raw key. Follow-up the same day: Showroom Studio's template step uses the same subcategory chips (`components/business/SubcategoryChips.tsx`) with an "All" chip; search breaks ties by `POPULAR_TYPES` ("coffee" → Coffee Shop first); the unused 20-category list (`lib/showroomTaxonomy.ts`, `components/showroom/CategoryWizard.tsx`) was removed and Trade Secret #5 updated; all picker and layout wording is in `businessType.*` translation keys, with Amharic drafts in `frontend-next/locales/review/am-2026-11-25.csv` awaiting a native speaker (type names stay English, as in Studio). Shipped behind the `business_type_picker` flag (on by default; CONTRIBUTING: new features ship behind a flag): off brings back the older 9-category grid on Create/Edit Business (`components/business/LegacyCategoryPicker.tsx`) and hides Studio's groups, without a deploy; saved data is kept and the server still accepts the new fields. Public check `GET /api/flags/business-type-picker`; frontend hook `lib/useFeatureFlag.ts` (also used by stories).

### 2026-11-28 — Category template reviews: two kinds of builder

- **Status:** Accepted (owner, 27–28 Nov 2026; restated 28 Nov: "always remember these two kinds of developers until we finish the whole templates review implementation")
- **Decision owner:** Project owner
- **Context:** The 300 Studio templates (10 categories × 30 types) are reviewed one category at a time: Business & Commerce (27 Nov), Health & Medical (28 Nov), Beauty & Personal Care (28 Nov), then the rest.
- **Decision:** Every category review separates two kinds of builder, until all 300 templates are reviewed:
  - **A. No-code owner** — a small business owner building from a Studio template or builder sections. What A needs is **implemented** in that category's batch, behind feature flags.
  - **B. Skilled developer or enterprise** — builds its own landing page or Telegram-style mini app that plugs into the business feed and business page. What B needs is **written as a plan only** in `docs/product/DEVELOPER_PLATFORM_PLAN.md` (one section per category), to be built in the future.
  - Each category's `REPORT.md` and `IMPLEMENTATION.md` label every item A or B. New data built for A (bookings, staff, gift codes…) is designed so that B can later reach it through a scoped API, with the same server-side rules.
- **Consequences:** `note/template-reference-sites/README.md` lists this under "How each category is reviewed". Plan: `docs/product/DEVELOPER_PLATFORM_PLAN.md`.

### 2026-12-14 — This branch's migrations renumbered 104–115

- **Status:** Accepted (owner, 14 Dec 2026: "Merge and renumber")
- **Decision owner:** Project owner
- **Context:** `main` added its own migrate93–migrate103 (test-data cleanup, orders and billing receipts that outlive
  the business, deletion requests, moderation, idempotency keys and job leases, minimum age and Terms, child-safety
  reports, appeals, guest idempotency keys) while this branch used the same numbers for its own changes. The runner
  records migrations by file name in `migration_ledger`, so a database that had run main's files would have
  skipped ours.
- **Decision:** Keep main's numbers. This branch's migrations move up by 11, in their original order:
  93→104 (checkout pricing), 94→105 (appointments), 95→106 (staff, deposits, gift cards), 96→107 (menu orders),
  97→108 (publish acknowledgements), 98→109 (hospitality), 99→110 (professional), 100→111 (education),
  101→112 (transport), 102→113 (construction), 103→114 (agriculture), 104→115 (seventh review fixes).
- **Consequences:** every mention in code, tests, docs and notes was updated with the files. Each migration is safe
  to re-run; on a local database that ran the old names, the renamed files run again (checked 14 Dec: 12 applied,
  then nothing to run). Then main was merged into this branch.

### 2026-12-12 — Paid services go straight to completed

- **Status:** Accepted (owner, 12 Dec 2026: "yes, let paid services go to completed")
- **Decision owner:** Project owner
- **Finding:** the payment loop check after the 300-type build run (`note/2026-12-11-300-type-build-run/README.md`)
  showed that once a tour was paid, the owner's only next steps were "Mark as processing", "Mark as shipped" and
  "Mark as delivered", shop steps that do not fit a tour, stay or event. The server allowed nothing else from `paid`.
- **Decision:**
  - For service orders (`product_type` `room`, `rental`, `tour`, `event`, `catering`, `quote`), the business may
    set a `paid` or `confirmed` order straight to `completed`; Orders shows "Mark as completed" (and then the
    Invoice) instead of "Mark as processing".
  - Goods (`product`, `menu`, and `service`, which also carries goods requests) keep processing → shipped →
    delivered. Only the business can complete; the customer cannot. Unpaid orders cannot be completed.
  - Appointments, enrolments and school applications keep their own flows (attended / no-show, offer a place).
- **Consequences:** Code: `backend/routes/orders.ts` (`SERVICE_ORDER_KINDS`), `frontend-next/views/Orders.tsx`.
  Tests: `backend/test/db/serviceCompletion.db.test.js`, `frontend-next/test/orders/ownerOrderCards.test.tsx`.
  API: `docs/backend/API.md` (PUT /api/orders/:id).

### 2026-12-11 — 300-type build run: Studio stops example text and empty opening hours; forms say what is missing

- **Status:** Accepted (owner, 11 Dec 2026: "keep both blocks"). This applies the owner's existing rule that a
  sample's made-up details never go live (2026-11-14 placeholders, 2026-12-11 sample photos) to template text and
  empty sections.
- **Decision owner:** Project owner
- **Finding:** the 300-type build run (`note/2026-12-11-300-type-build-run/README.md`) built all 600 samples on
  the local stack as a no-code owner would. Every site published and worked for visitors, with 3,209 requests and
  all 2xx. But:
  - template instructions ("Add a name", "Add the price") went live on 578 sites;
  - 137 sites had an Opening hours section that the public page hides;
  - 20 section types could not be added from the Sections panel;
  - 11 visitor forms kept Send grey with no reason.
- **Decision (builder A):**
  - **Example text:** Studio marks it in the form ("Example text") and refuses to publish until it is written
    over or its row deleted. The check is in Studio only (`lib/sampleText.ts`, imported only by
    `ShowroomCreate`).
  - **Opening hours:** a section without days and times stops Publish, with "Use these hours" or "remove the
    section" as the way out (`unsetHoursSection`).
  - **Sections panel:** lists every section type.
  - **Visitor forms:** a disabled Send button shows "To send, add …" in a polite live region
    (`components/ui/MissingHint.tsx`).
- **Builder B (plan only):** these Studio checks, and the placeholder check, move to the server before developer
  write scopes open (`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a).
- **Consequences:**
  - Code: `frontend-next/lib/sampleText.ts`, `views/ShowroomCreate.tsx`, `components/showroom/BuilderForm.tsx`,
    `components/showroom/studio/SectionsPanel.tsx`, `lib/openingHours.ts`, `components/ui/MissingHint.tsx` and
    the 11 forms.
  - Tests: `test/showroom/sampleText.test.tsx`, `sectionsCatalogue.test.tsx`, `hoursOnPublish.test.tsx`,
    `missingHint.test.tsx`, `test/education/educationSite.test.tsx`,
    `test/construction/constructionSite.test.tsx`.

### 2026-12-11 — Template sample photos are examples only; publishing is blocked until they are replaced

- **Status:** Accepted (amends the 2026-11-14 builder-audit rule "no stock photos")
- **Decision owner:** Project owner (@Sent), 10 Dec 2026
- **Context:** The owner asked for every one of the 300 templates to show real, matching photos (cover, products,
  rooms, work) so a template looks like a real business of its type. The 2026-11-14 audit had removed stock photos
  because a visitor could take them for the business's own.
- **Decision:**
  - Templates show sample photos from Unsplash in the gallery, preview and Studio. Each address carries the marker
    `nb-sample=1`.
  - Studio marks each one "Sample photo", with the photographer's credit.
  - A site cannot be published while any sample photo remains, for every account (demo included). The server returns
    `409 sample_photos` naming each place; Studio says the same before sending. This is the same rule as the sample
    contact details.
  - The top of the page gains an optional background photo (`heroImage`), shown under a dark wash so white text
    stays readable.
  - Photos are found and checked one by one with the owner's own Unsplash API key, saved as a network secret on the
    environment; the key is never in Git.
- **Builder B (skilled developers, future):** apps that create sites through the API meet the same `sample_photos`
  refusal; there is no bypass (`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a).
- **Consequences:** `backend/lib/samplePhotos.ts` and its frontend copy `frontend-next/lib/samplePhotos.ts` (parity
  test); `routes/showrooms.ts` create and update; `PhotoField`, `SectionRenderer` hero, `builderSections` hero field;
  tests `backend/__tests__/samplePhotos.test.ts`, `backend/test/db/samplePhotos.db.test.js`,
  `frontend-next/test/showroom/samplePhotos.test.tsx`.
- **Ninth review (11 Dec 2026), fixes to this rule:**
  - Paying for a plan with a saved draft no longer publishes it while a sample photo is left or a "Before you publish"
    topic is unconfirmed (both were skipped because the plan check answered first); the payment return page says
    the site is saved but not published and links to Studio.
  - The share picture and logo are checked; Studio clears the share picture when no About or gallery photo is left.
  - The marker counts only as its own address parameter; messages use Studio's section names.
  - Studio and the wizard found the type from the page address ("bakery pastry"), so no Food photos (and, for names
    with "&", no own sample text) reached the builder; `canonicalTypeName` restores the type's own name for all 300
    types (`frontend-next/test/business/templateNames.test.ts`).
  - Unsplash photos load straight from Unsplash, not through the Next image optimizer (their hotlinking rule).
  - **All 300 types filled (11 Dec 2026):** every type has a top-of-page photo; About, gallery (3 or 6) and item
    photos where a matching photo was found, 1,912 photos in total (after the tenth review). Each was viewed before it was chosen: no logos,
    text or watermarks, no recognisable person as the subject, Team photos left empty. The photos are data in
    `frontend-next/lib/samplePhotoLibrary.ts`, generated from `note/2026-12-11-sample-photos/scripts/picks.py`;
    the per-category table and the items left without a photo are in `note/2026-12-11-sample-photos/README.md`.
    About and gallery photos go only into a sample that shows those sections, so the share picture is never a
    sample photo the owner cannot see in Studio (found in the local-stack check;
    `frontend-next/test/business/samplePhotoLibrary.test.ts`).

### 2026-12-10 — Reference websites: each template is checked against the owner's 600 reference sites

- **Status:** Accepted (owner, 10 Dec 2026: "the point is you check and view and open each website as a user in exact detail and strictly then check how our platform user accurate build it")
- **Decision owner:** Project owner
- **Method:** `note/2026-12-10-reference-sites-review/` opens each site in `note/template-reference-sites/sites.csv` in a real browser (desktop and phone), records menus, buttons, forms and features, and compares each type with what builder A can build. Sites that refuse automated visits are recorded as **blocked by the site** and are not worked around; public web search fills in, marked *(search)*.
- **Decision (builder A, implemented for Business & Commerce):**
  - **Photos** on items and service cards; **sizes and colours** (up to two choice lists) on items, picked by the buyer and checked by the server (flag `item_choices`).
  - **"Our branches"** section (Freemium): name, address, hours, phone, services, with Call and Directions.
  - **Sold by the metre** joins the units (decimals allowed).
  - **Own starter for each of the 30 types** where the reference sites differ from their subcategory: repair and made-to-order requests, events, beauty services, parties, grooming, rentals by the day, branches, gift cards, how-to video; Real Estate lists in the Properties section.
  - Order tracking already exists (the private `/order/<token>` link); no change.
- **Decision (builder A, the other nine categories, starter content only, no new sections or flags):** each category's starter file gains `REFERENCE_PACKS`, merged over the subcategory and type packs (sections replaced, sample content added). What the reference sites showed and Premium now offers:
  - **Health:** insurance and payment, branches, offers, own starters for spa, herbal, lab supplies, medical waste.
  - **Food:** private dining and groups, gift cards, branches, cuts and sizes, food-truck "Where we are this week".
  - **Construction:** branches, offers, design visits, prefab models, inspection packages, paint choices, tile samples.
  - **Transport:** branches, plans, gift cards, fuel prices, container condition.
  - **Education:** centres, free trial classes and visits, lesson packages, gift cards, "Request information".
  - **Professional:** offices, published price lists (notary, registration, translation, assistants, mailing, funeral packages).
  - **Agriculture:** "Where to buy", stores, practices and dealers, farm visits, gift cards, software plans, sample instructions, field days.
  - **Hospitality:** offers and deals, gift vouchers, lists of properties, meetings and groups, private-trip requests, venue tours, cruise timetables, travel-service quotes.
  - **Beauty:** salon lists, memberships, products next to services with choices, subscriptions and packages.
  - Starter samples stay at most five Freemium sections; Premium uses no Pro section; the claims test still checks every type.
  - **Review fixes (10 Dec 2026):** a reference pack only adds to Premium. `frontend-next/lib/starterMerge.ts` puts back any section the type had, in its old place, unless the pack names it in `drop`; a branches list replaces the single map. This restored opening hours, maps, team and process sections that hand-written lists had dropped (clinics, Chiropractic, Nutrition, Bakery, Meal Prep, Canteen, Tej, Prefab, Bajaj, Motorcycle Parts). Deliberate removals are named: Spa (no class timetable), Blood Bank (no insurers), Roadside Help (no place to visit), and own packs.
  - **Second review (10 Dec 2026):** Business & Commerce now uses the same rule (its reference packs had dropped delivery, opening hours, brands, payment details, offers and "why buy here" from 23 shop types; Hardware, Car Care and Chemical Supplies had lost services and booking). The subcategory's sample text fills any restored section. Deliberate removals: Real Estate (items become properties) and Camera Rental (hiring replaces the offer and "why buy here"). Pharmacy gets its payment and social sections back. Hair Extensions and Wig Shop no longer list the same product as both a service and a shop item.
  - **Third review (10 Dec 2026):** Premium keeps every Starter section, or shows the fuller section that replaces it (classes for a timetable; rooms, tours or rentals for a services list; a portfolio for a gallery; booking or rentals for a quote form); `test/business/starterMerge.test.ts` checks all 300 types. Fixed: crop and livestock farms show their licence in Premium; Marketing Agency's Premium shows its monthly packages; Electronics keeps its questions; travel services keep About; Snacks Brand and Coffee Export Starter no longer show opening hours or local delivery; Mailing Service plans are named apart from its services.
  - **Sixth review (10 Dec 2026), item choices:** an independent code review found that two choice lists with the same label made an item impossible to order, that values differing only in case were recorded wrongly, that the server could check the picks against another item with the same name, and that choices typed on an item linked to a catalogue product were ignored. Fixed: labels made unique and values de-duplicated without case (same rule on both sides, parity test), the order request prefers the same-named item that matches what the buyer sent, and the Studio points to the product's own options for linked items (`docs/backend/API.md`, Item choices).
  - **Eighth review (11 Dec 2026), every promise checked:** four independent reviewers checked each "A" fix in the ten comparison files against what all 600 samples contain. One promise was missing (Concrete Cutting's branches and offer), now added. About 120 content faults were fixed: text copied from another type (car questions at a chemical supplier, a flight question for Bajaj, parcel tracking for livestock, course-school text for study-abroad advice, hotel rooms for campgrounds), prices that disagreed between two sections, prices without a unit, Premium samples that lost the Starter's quote form or activities, and choices that showed as nonsense (placeholder text inside colour or size lists; a comma inside one quote choice split it in two). `test/business/sampleChoices.test.ts` now checks every choice in all 600 samples. Open item resolved the same day, see the next bullet.
  - **Price per size (owner decision, 11 Dec 2026):** the owner chose to add it. Builder A: in Studio, an item with choices gets "Price for each choice (optional)", one box per value of the first list (usually the size). The site card lists them ("4 L: 1,100 ETB · 20 L: 4,800 ETB"), the order dialog shows the price of the picked size, and the server records that price from the published item, never one the browser sends; a size with no price falls back to the item's price. Only the first list takes prices, so a colour never changes the price. Orders stay requests the seller confirms; nothing is charged. Samples use it for paint (4 L, 20 L), white honey and berbere (250 g, 500 g, 1 kg). Builder B (plan): `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a. Ninth review: an item priced only per size can be ordered (the lowest size price stands in until a size is picked); the card hides size prices while `item_choices` is off; Studio shows a price saved under another case of the size; only the `options` list takes prices.
  - **Plan periods** follow the field's "/month" style or start with "for"/"per"; the card, spotlight tile and request share one helper (`periodSuffix`), so an owner's bare "month" also reads "500 ETB month", not "500 ETBmonth".
  - Tests: `test/business/starterMerge.test.ts` (no accidental loss; every section a sample turns on has content), `test/business/planPeriods.test.ts`.
- **Builder B (plan only):** `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a, one "from the reference websites" subsection per category (stock per branch, rewards, wishlists, recurring billing, business accounts; portals, online check-in, quizzes, directories, auctions, live status, instant quotes, course stores, donations).
- **Capture result:** 462 of 600 links opened, 123 blocked by the site, 15 not reached, 3 on the wrong page; neither site viewable for 22 types (`note/2026-12-10-reference-sites-review/links-to-replace.md`).
- **Not decided here (owner):** replacing the links in `links-to-replace.md`.
- **Consequences:** Code: `backend/lib/itemChoices.ts`, `backend/lib/agriculture.ts`, `backend/routes/directOrders.ts`, `frontend-next/lib/builderSections.ts`, `frontend-next/components/showroom/SectionRenderer.tsx`, `frontend-next/components/checkout/PurchaseModal.tsx`, `frontend-next/lib/commerceStarterContent.ts`. Tests: `backend/test/itemChoices.test.ts`, `backend/test/db/referenceSites.db.test.js`, `frontend-next/test/referenceSites/shopBasics.test.tsx`, `frontend-next/test/business/commerceStarterContent.test.ts`.

### 2026-12-10 — Agriculture & Farming: units and minimums, availability, repeat requests, export lots, animals, farm visits

- **Status:** Accepted (owner, 10 Dec 2026: "Units + minimum + availability", "Repeat requests", "Both", batch "Content + search + sections, Topic + registration, Vet visits + Call, Hectares + crop")
- **Decision owner:** Project owner
- **Finding:** Agriculture & Farming audit (`note/2026-12-10-agriculture-farming-audit/REPORT.md`, F-001 to F-015). Requests to order, bookings, quotes, tractor hire by the day and click-to-call worked, and every site fitted a phone; but nothing could be ordered by the kg, quintal or litre (whole numbers with no unit), a written minimum order was not applied, out-of-season produce said "Buy Now" with no pre-order or pick-up day, milk and vegetable boxes could not repeat, export lots were shop products with a generic sample request, a farm vet's visit asked nothing about the animals or the farm and Call did not dial, live animals said "Buy Now", pesticides and vet drugs had no registration line and a Buy button, ploughing and soil tests asked no hectares or crop, all 30 types shared one generic sample with "Starter Offer" and "500+", search data was `LocalBusiness`, and nothing covered pesticide, vet-medicine, organic or yield claims.
- **Decision (builder A, implemented):**
  - **Units on items** (kg, quintal, tonne, litre, tray, dozen, piece, head, bag, box, bunch, crate, stem): decimals (2 places) for weight and volume, whole numbers otherwise, up to 100,000; a **minimum order** applied on the server (422 `BELOW_MINIMUM`); **availability** (available now, pre-order from a date, sold out: 409 `SOLD_OUT`) with an optional **pick-up or delivery day** (today to 60 days; a pre-order from its date to 365 days). Stored in `orders.amount` and `orders.unit` (migrate114); the owner prices one unit and the total is price × amount.
  - **Repeat requests** on items the owner marks repeatable: every day or every week from a first day, for 1–12 weeks; `orders.deliveries` counts them and the owner prices one delivery.
  - **Export lots:** origin, process, grade, altitude, harvest, bags and score shown on the card, with "Request a sample" and "Ask for an offer" (`/lot-request`, quantity, unit, destination, port, Incoterm) instead of Buy (409 `EXPORT_LOT`). Exporters' quotes (Coffee, Flower, Spice, Oilseed, Cooperative) ask the lot, quantity and unit, destination and Incoterm.
  - **"Animals for sale"** section (Freemium): breed, age, sex, weight and vaccinations; "Ask about this animal" and "Book a viewing" are stored as **enquiries** with no price, closed after 14 days.
  - **Registration no.** on items, and **"Ask before buying"** (`/item-enquiry`) replaces Buy (409 `ASK_FIRST`).
  - **Farm visits:** vets ask the animals, how many, what is wrong, the area, a landmark and "urgent"; a vet's services named "emergency", "urgent" or "24/7" say **Call**, and starter content turns the hero Call on. Soil tests, adviser and irrigation visits ask the crop, hectares and area; ploughing and irrigation quotes ask the hectares, crop and area.
  - **Starter content** for all 30 types, schema.org types (VeterinaryCare, Store, GardenStore, ProfessionalService), suggested sections, the `agriculture` publish topic with wording warnings, and the guide page `/guide/agriculture` (draft, awaiting legal review).
- **Builder B (plan only):** `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a "Agriculture & Farming" (EUDR traceability, ECTA and ECX links, export contracts, farm and herd management, input marketplaces with agents, price feeds, e-vouchers, sensors, cold chain).
- **Flags (all on):** `agriculture_starter_content`, `farm_units`, `repeat_orders`, `export_lots`, `animal_enquiries`, `farm_details`.
- **Not decided here (owner):** a lawyer's review of `/guide/agriculture` (proclamation numbers, the EUDR date, ECTA rules); how long farm visit details with areas are kept in Orders; whether a repeat request should become separate orders per delivery; payment per delivery for repeats.
- **Consequences:** Code: `backend/db/migrate114.js`, `backend/lib/agriculture.ts`, `backend/routes/directOrders.ts` (units, minimum, availability and repeat on `/requests`; `/lot-request`, `/animal-enquiry`, `/item-enquiry`; vet and field details on appointments and quotes), `backend/lib/builderSectionRequirements.js`, `backend/lib/contentRules.ts` and its frontend copy, `frontend-next/lib/agriculture.ts`, `frontend-next/components/agriculture/*`, `frontend-next/lib/agricultureStarterContent.ts`, `frontend-next/components/showroom/BuilderForm.tsx`, `frontend-next/components/checkout/PurchaseModal.tsx`, `frontend-next/components/showroom/SectionRenderer.tsx`. Tests: `backend/__tests__/agriculture.test.ts`, `backend/test/db/farmOrders.db.test.js`, `backend/test/db/farmEnquiries.db.test.js`, `frontend-next/test/agriculture/agricultureSite.test.tsx`, `frontend-next/test/business/agricultureStarterContent.test.ts`. API: `docs/backend/API.md`. This was the tenth and last category of the template review.

### 2026-12-10 — Construction & Trade: job details, project quotes, equipment hire, property enquiries

- **Status:** Accepted (owner, 10 Dec 2026: "Project fields + site visit", "Area + landmark + job", "Both", batch "Content + search + sections, Topic + warnings, Grade + project fields, Solar, cleaning, security, tiles")
- **Decision owner:** Project owner
- **Finding:** Construction & Trade audit (`note/2026-12-10-construction-trade-audit/REPORT.md`, F-001 to F-014). Quotes, bookings and weekly cleaning worked and every site fitted a phone; but a building quote had no site, size, drawings or visit and its budgets stopped at 200,000 ETB, home visits did not ask where or what, an apartment said "Buy Now" and opened a shop order, a machine was hired with car words and no operator, minimum hire or site, finished projects and licences had no facts or dates, solar, cleaning and guard quotes were generic, tiles had no m² to boxes, the hero "Call" did not dial, all 30 types shared one generic sample with "Starter Offer" and "500+", search data was `LocalBusiness`, and nothing covered contractor grades, permits or warranty and savings promises.
- **Decision (builder A, implemented):**
  - **Project quotes** (19 building and site types): where the site is, m², floors, drawings and permit, an optional **site visit** today to 60 days ahead; budget bands up to **"Over 10,000,000 ETB"** for these types only.
  - **Home visits** (16 trades that come to the customer): area, landmark (optional), what needs doing and "urgent"; cleaning adds the kind of place and rooms. A hero **Call** for trades; services named "emergency", "urgent" or "24/7" at emergency trades say **Call**; Contact gains **"Areas we serve"**.
  - **Solar** quotes: site, what to power, monthly bill, backup hours and roof, with an "Estimate only" size (same formula on the server). **Security** quotes: kind of site, guards and shifts.
  - **"Properties"** section (Freemium): unit facts, payment plan and title status; "Ask about this unit" and "Book a site visit" are stored as **enquiries** with no price, closed after 14 days; the owner cannot price one.
  - **Equipment hire:** room_types kind `equipment` with an operator price per day, hire without an operator allowed or not, deposit (shown, not charged), shortest hire 1–90 days and delivery to the site.
  - **Licences** gain category and grade and "valid until"; Studio warns 60 days before and after; the site says "Expired" and never shows a lapsed licence as valid. **Our work** gains type, area, size, year, value and status (the area, not the address; ask the client first). **Tiles:** m² per box with a box calculator (10% extra).
  - **Starter content** for all 30 types, schema.org types, suggested sections, the `construction` publish topic with wording warnings, and the guide page `/guide/construction` (draft, awaiting legal review); the real-estate guide is version 2 (off-plan). Machine hire, cleaning, security and waste stay `LocalBusiness` on purpose.
- **Builder B (plan only):** `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a "Construction & Trade" (project management and a client portal, estimating and BOQ, crew dispatch, drawings and BIM, permit and CRIS links, solar design tools, payment protection).
- **Flags (all on):** `construction_starter_content`, `job_details`, `equipment_hire`, `unit_enquiries`.
- **Not decided here (owner):** a lawyer's review of `/guide/construction` and the real-estate v2 page (grades, permits, escrow under Proclamation 1357/2024); how long job details with addresses are kept in Orders; whether the architect's consultation booking should ask the site; orders of tiles counted in m².
- **Consequences:** Code: `backend/db/migrate113.js`, `backend/lib/construction.ts`, `backend/lib/roomTypes.ts`, `backend/lib/roomAvailability.ts`, `backend/routes/directOrders.ts` (job details on appointments, quotes and bookings; `/unit-enquiry`), `backend/routes/businessRooms.ts`, `backend/lib/builderSectionRequirements.js`, `backend/lib/contentRules.ts` and its frontend copy, `frontend-next/lib/construction.ts`, `frontend-next/components/construction/*`, `frontend-next/lib/constructionStarterContent.ts`, `frontend-next/views/BusinessRooms.tsx`, `frontend-next/components/showroom/SectionRenderer.tsx`. Tests: `backend/__tests__/construction.test.ts`, `backend/test/db/constructionJobs.db.test.js`, `backend/test/db/equipmentAndUnits.db.test.js`, `frontend-next/test/construction/constructionSite.test.tsx`, `frontend-next/test/business/constructionStarterContent.test.ts`. API: `docs/backend/API.md`.

### 2026-12-10 — Transport & Logistics: trip details, parallel vehicles, quote fields, parcel tracking, rental options, cars for sale

- **Status:** Accepted (owner, 10 Dec 2026: "Trip details + parallel", "Fields + tracking", "Both, licence tick only", batch "Content + search + sections, Transport topic + warnings, Vehicle, tyre size, Call now")
- **Decision owner:** Project owner
- **Finding:** Transport & Logistics audit (`note/2026-12-09-transport-logistics-audit/REPORT.md`, F-001 to F-011). Bookings, quotes and day rentals were stored and every site had call and WhatsApp links; but rides did not ask where to and one ride blocked the business for its length, courier and moving quotes had no from, to or load, parcels could not be tracked, rentals had no driver, deposit or licence, a car for sale said "Buy Now" and opened a shop order, tyres could not be found by size, a wash did not ask for the car, "Call now" on roadside help did not dial, all 30 types shared one generic sample with "Request Delivery", search data was `LocalBusiness`, and nothing covered transport licences or import claims.
- **Decision (builder A, implemented):**
  - **Trip details** on bookings at ride businesses: pick-up, drop-off, passengers, bags and an optional flight number, shown in Orders, with "You pay the driver". The owner sets **"Vehicles at the same time"**, so that many rides can share a time.
  - **Vehicle** (type and plate, optional) on car-service bookings.
  - **Quote fields:** from and to, weight and size for parcels; home size, floors and lift for moves.
  - **Parcel tracking:** the owner page "Deliveries" gives a delivery a 10-character reference number and moves it through booked → picked up → on the way → delivered; the public page `/track` shows the status and times only, and the "Track your parcel" section links to it. **No live location.**
  - **Rental options per car:** with a driver and its price per day, a deposit (shown, not charged), self-drive allowed, licence required. Renters tick "I have a valid driving licence"; **no licence number is stored**; the card is checked at pick-up.
  - **"Vehicles for sale"** section (Freemium) with year, mileage, fuel, gearbox and duty; "Ask about this car" and "Book a viewing" are stored as **enquiries** with no price, closed after 14 days.
  - **Tyre-size filter** on item and product lists when two or more sizes are listed; the hero can show **Call now** and **WhatsApp** (the phone and WhatsApp in the Contact section, or the business profile); roadside services say "Call" instead of "Request".
  - **Starter content** for all 30 types, schema.org types, suggested sections, the `transport` publish topic with wording warnings, and the guide page `/guide/transport` (draft, awaiting legal review). Rides and carriers stay `LocalBusiness` on purpose (schema.org has no type for them).
- **Builder B (plan only):** `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a "Transport & Logistics" (dispatch and driver app, live GPS, fleet and routes, proof of delivery, carrier and customs links).
- **Flags (all on):** `transport_starter_content`, `transport_details`, `parcel_tracking`, `rental_options`, `vehicle_enquiries`.
- **Not decided here (owner):** a lawyer's review of the Transport guide page and its proclamation, plate and import references; how long trip details (pick-up, drop-off, flight) are kept in Orders; whether visitors may send a live location to roadside help (today by WhatsApp); booking a tyre fitting with the tyres.
- **Consequences:** Code: `backend/db/migrate112.js`, `backend/lib/transport.ts`, `backend/lib/slotAvailability.ts`, `backend/routes/directOrders.ts` (trip and vehicle details on appointments, quote fields, rental choice, `/vehicle-enquiry`), `backend/routes/businessRooms.ts`, `backend/routes/businessDeliveries.ts`, `backend/routes/tracking.ts`, `backend/lib/contentRules.ts` and its frontend copy, `frontend-next/components/transport/*`, `frontend-next/app/track/*`, `frontend-next/views/BusinessDeliveries.tsx`, `frontend-next/lib/transport.ts`, `frontend-next/lib/transportStarterContent.ts`, `frontend-next/components/showroom/SectionRenderer.tsx`. Tests: `backend/__tests__/transport.test.ts`, `backend/test/db/transportBookings.db.test.js`, `backend/test/db/transportRentals.db.test.js`, `backend/test/db/parcelTracking.db.test.js`, `frontend-next/test/transport/transportSite.test.tsx`, `frontend-next/test/business/transportStarterContent.test.ts`. API: `docs/backend/API.md`.

### 2026-12-09 — Education: enrolments with class sizes and a waiting list, school applications, learners, weekly lessons

- **Status:** Accepted (owner, 9 Dec 2026: "Enrol, owner confirms", "Count seats + waiting list", "Apply form + 'for my child'", batch "Starters + search data, Education topic + warnings, Suggested sections, Weekly recurring lessons")
- **Decision owner:** Project owner
- **Finding:** Education audit (`note/2026-12-09-education-audit/REPORT.md`, F-001 to F-010). Lesson and trial booking, packages and licences worked; "Book" on a course row opened a shop form with a delivery address and stored 0.00, seats were typed text with no waiting list, schools could not take an application for a child, bookings could not say a lesson was for a child, all 30 types shared one generic shop sample, search data was `LocalBusiness`, and nothing covered children's data or exam and licence promises.
- **Decision (builder A, implemented):**
  - **Enrolment.** On Education sites, "Enrol" (or "Sign up" when free) on a schedule row or a class opens a form with the course and its date, the learner (me or my child) and contact details; no address. It is an `enrolment` order at the listed price; the owner confirms within 7 days, then the learner pays as for other orders. A free one is confirmed at once.
  - **Classes with a class size** (owner page "Classes", "Classes" section, Premium): start date, days and times, size, price or free, for children or not. The server counts seats; visitors see only places left. A full class takes a **waiting list** that holds no seat; the owner offers a freed place, refused with `CLASS_FULL` while the class is still full. Typed schedule rows are not counted.
  - **"Apply for a place"** (Freemium): program, start, the child's first name and date of birth, the parent's details and consent. An `admission` order with no price; the owner contacts the parent or answers "No place available"; it closes after 60 days. **No medical or allergy notes.**
  - **Learners on bookings** for teaching types: "For me / For my child" with the child's first name, an optional age and the parent's consent (a child under 16, PDPP 1321/2024).
  - **Weekly lessons:** a service may allow the same weekly time for 2 to 12 weeks (bookings open 90 days ahead; 12 was 16 before the sixth review); all weeks must be free; one order per week linked by `series_id`; not with deposits or free services.
  - **Starter content** for all 30 types, schema.org types and `Course` data, suggested sections, the `education` publish topic with wording warnings, and the guide page `/guide/education` (draft, awaiting legal review).
- **Builder B (plan only):** `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a "Education" (LMS, school management, parent portal, fee invoices with instalments).
- **Flags (all on):** `education_starter_content`, `class_enrolment`, `school_applications`, `learner_details`, `weekly_lessons`.
- **Not decided here (owner):** a lawyer's review of the Education guide page; how long enrolments and applications with a child's details are kept in Orders; whether typed schedule rows should count seats; "Book" on schedule rows in other categories.
- **Consequences:** Code: `backend/db/migrate111.js`, `backend/lib/classes.ts`, `backend/routes/businessClasses.ts`, `backend/routes/directOrders.ts` (`/enrolments`, `/:id/offer-place`, `/school-application`, learners and weekly series on appointments), `backend/routes/businessAppointments.ts`, `backend/routes/sharePreview.ts` (courses), `backend/lib/contentRules.ts` and its frontend copy, `frontend-next/components/education/*`, `frontend-next/views/BusinessClasses.tsx`, `frontend-next/lib/education.ts`, `frontend-next/lib/educationStarterContent.ts`. Tests: `backend/test/db/education.db.test.js`, `backend/test/db/educationBookings.db.test.js`, `frontend-next/test/education/educationSite.test.tsx`, `frontend-next/test/business/educationStarterContent.test.ts`. API: `docs/backend/API.md`.

### 2026-12-05 — Professional Services: guest quote requests, job applications, meeting choice, licensed professions

- **Status:** Accepted (owner, 5 Dec 2026: "Guest quote request", "Apply, no CV upload", "Yes, for legal & financial", batch "Starter content + search data, Meeting choice + package buttons, Planner date request + licence no., Licensed-professions topic")
- **Decision owner:** Project owner
- **Finding:** Professional Services audit (`note/2026-12-05-professional-services-audit/REPORT.md`, F-001 to F-010). Consultation booking and portfolios worked; "Get Quote" needed an account and asked only for a message, packages said "Buy Now" and lost "/month", recruiters could not take applications, planners could not be asked about a date, bookings did not ask how to meet, all 30 types shared one generic sample, search data was `LocalBusiness`, licences had no number, and nothing covered licensed professions ("We win every case" passed).
- **Decision (builder A, implemented):**
  - **Guest quote requests.** What is needed, a budget range (five fixed ranges), a deadline (today to two years) and contact details, with no account. It is a `requested` order (`product_type: 'quote'`) the owner prices like catering, or declines. A "Request a quote" section (Freemium) and every "Get Quote" card use it; the signed-in message stays as the flag-off fallback.
  - **Job applications** on job cards: name, phone, email, a note and an optional https link, only for a job listed on the site. **No CV upload**, so no CVs are stored. No price can be set; the owner answers "Not taken forward"; unanswered applications close after 30 days.
  - **Meeting choice** (in person, phone, video) per bookable service; the client must choose one of those offered.
  - **Confidentiality:** "Please don't send confidential details yet" on booking and quote forms for legal and financial types (`CONFIDENTIAL_TYPES`). The public showroom response now includes the business type (already public in link previews).
  - **Packages** say "Choose package" and the request keeps the period. **Licence number** on certificates.
  - **Publish topic** `professions` for the 13 licensed types, with warnings on outcome promises and success rates; guide page `/guide/professions` (draft, awaiting legal review).
- **Builder B (plan only):** `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a "Professional Services" (client portal, secure documents, e-signature, practice-management and CRM sync, applicant tracking).
- **Flags (all on):** `professional_starter_content`, `quote_requests`, `job_applications`, `meeting_modes`.
- **Not decided here (owner):** a lawyer's review of the professions guide page and its AABE, NBE and ECMA links; how long application and quote details are kept in Orders (PDPP 1321/2024); recording a client's permission for portfolio items.
- **Consequences:** Code: `backend/db/migrate110.js`, `backend/routes/directOrders.ts` (`/quote-request`, `/job-application`, meeting modes), `backend/routes/businessAppointments.ts`, `backend/routes/showrooms.ts` (business type), `backend/lib/contentRules.ts` and its frontend copy, `frontend-next/components/professional/*`, `frontend-next/lib/professional.ts`, `frontend-next/lib/professionalStarterContent.ts`. Tests: `backend/test/db/professional.db.test.js`, `frontend-next/test/professional/professionalSite.test.tsx`, `frontend-next/test/business/professionalStarterContent.test.ts`. API: `docs/backend/API.md`.

### 2026-12-04 — Hospitality & Tourism: tour departures with seats, date requests, rentals by day, stay rules

- **Status:** Accepted (owner, 4 Dec 2026: "Departure dates + seats", "Venue request + rentals by day", "ETB only, guide explains", batch "Starter content + search data, Stay policy in booking, Fixed start times, Tourism publish topic")
- **Decision owner:** Project owner
- **Finding:** Hospitality & Tourism audit (`note/2026-12-04-hospitality-tourism-audit/REPORT.md`, F-001 to F-009). Rooms and day tours already worked; multi-day tours were refused (services stop at 8 hours), day tours started every 30 minutes, venues and car rental could not ask for dates, no rules were shown before booking, all 30 types shared one generic sample, search data was `LocalBusiness`, and nothing covered tourism licences, star grades or foreign-currency prices.
- **Decision (builder A, implemented):**
  - **Tours with departures.** A tour has days, a price per person, what is and is not included, and fixed departure dates with seats. Travellers book seats (up to 50 per booking) on one departure; seats are counted under a row lock so a departure is never oversold, and a request holds its seats for 48 hours, the same rule as rooms. A departure with bookings is closed, not deleted; seats never drop below those booked. Visitors see seats left, never who booked.
  - **Fixed start times** (up to 12) for a bookable service, e.g. 09:00 and 14:00 for a day tour; without them, slots stay as before.
  - **"Check a date"** for venues: date, guests and kind of event, priced by the owner like a catering request.
  - **Rentals by day** reuse rooms (`kind = 'vehicle'`): price per day, pick-up and return dates, no double-booking. A unit's kind cannot change after creation.
  - **Stay rules** (check-in, check-out, cancellation) and rental and tour rules are shown in the booking sheet before the request.
  - **Currency:** prices stay in ETB. The guide page "Hotels, tours and travel" explains the NBE rule on foreign-currency prices, tourism licences and star grading; a warning appears when an owner types star wording ("5-star").
  - **Publish topic** `tourism` for the category and for sites with tours or rentals.
- **Builder B (plan only):** `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a "Hospitality & Tourism" (channel manager and OTA sync, iCal, tour-system API).
- **Flags (all on):** `hospitality_starter_content`, `tour_departures`, `fixed_start_times`, `date_requests`, `rentals_by_day`.
- **Not decided here (owner):** a lawyer's review of the tourism guide page; checking the NBE and Ministry of Tourism links (not opened: network blocked); deposits or online payment for tours (today paid to the business directly); child or group prices.
- **Consequences:** Code: `backend/db/migrate109.js`, `backend/lib/tours.ts`, `backend/routes/businessTours.ts`, `backend/routes/directOrders.ts` (`/tour-bookings`, `/event-request`, vehicles), `backend/lib/slotAvailability.ts`, `frontend-next/lib/hospitalityStarterContent.ts`, `frontend-next/components/tours/*`, `frontend-next/views/BusinessTours.tsx`. Tests: `backend/test/db/hospitality.db.test.js`, `frontend-next/test/hospitality/hospitalityBooking.test.tsx`, `frontend-next/test/business/hospitalityStarterContent.test.ts`. API: `docs/backend/API.md`.

### 2026-11-30 — Before you publish: owners confirm the legal and sensitive topics their website touches

- **Status:** Accepted (owner, 29 Nov 2026: "Required to publish", "Warn while typing", "I draft, lawyer reviews")
- **Decision owner:** Project owner
- **Context:** The four category reviews found rules owners must follow (health testimonials, alcohol and shisha, cosmetics, client photos, deposits, gift cards, offers, newsletters, payments). The owner asked that owners are told, while they build, which rules apply to their site, can read a plain guide with official sources, and agree to take responsibility before the site goes live.
- **Decision (builder A, implemented):**
  - **Topics.** One rule source (`frontend-next/lib/contentRules.ts`, server copy `backend/lib/contentRules.ts`, parity test) picks the topics a site touches from its business category and type, its sections, a deposit on a booked service, the "Alcohol 18+" label, and risky wording. "You are responsible for your website" always applies.
  - **Required to publish.** Publishing (create, update, "Publish again") returns `409 acknowledgement_required` with the missing topics until the owner has confirmed each one at its current guide version. A refused first publish is kept as a draft; a live site is not changed. Confirmations are stored per business, topic and version (`publish_acknowledgements`, migrate108) with the user who confirmed. Bumping a topic's version asks owners again. Demo users are exempt as before.
  - **Studio:** a "Before you publish" dialog lists the site's topics with a guide link each; every one must be ticked, then the site publishes. Risky wording found on the site is listed there too.
  - **Warn while typing.** Text fields show a warning with a "Read why" link under wording such as "best", "No. 1", "guaranteed", "cure", "whitening", "lose 10 kg", "happy hour" and "shisha". Warnings never block.
  - **Guide pages** at `/guide` and `/guide/<topic>` (public): the rule, what you must do, what Nodbusiness does, and official sources, marked **"Draft – awaiting legal review"** with a "not legal advice" line. Edit Business shows the rules for a sensitive type.
- **Builder B (plan only):** `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a "Publishing rules": apps and the API pass the same acknowledgement; there is no bypass.
- **Flag (on):** `publish_acknowledgements` (off: no topic is required; warnings and guides stay).
- **Not decided here (owner):** a lawyer's review of every guide page (then remove the draft badge, and bump versions where the substance changes); whether existing live sites must confirm before their next edit only (current behaviour) or by a date.
- **Consequences:** Code: `backend/db/migrate108.js`, `backend/lib/publishAcknowledgements.ts`, `backend/routes/publishAcknowledgements.ts`, `backend/routes/showrooms.ts`, `frontend-next/lib/sellerGuide.ts`, `frontend-next/app/guide/*`, `frontend-next/components/showroom/PublishChecklistDialog.tsx`, `BuilderForm.tsx`, `views/BusinessCreate.tsx`. Tests: `backend/__tests__/contentRules.test.ts`, `backend/test/db/showroomLifecycle.db.test.js`, `frontend-next/test/publish/beforeYouPublish.test.tsx`. API: `docs/backend/API.md`.

### 2026-11-29 — Food & Beverage: menu basket, ready times, tables, catering; no shisha; alcohol plainly with 18+

- **Status:** Accepted (owner, 29 Nov 2026: "Rename to Lounge & Café", "Plain listing + 18+ note", "Menu basket", batch "do all as you recommended" with table reservations, order times and hours, catering requests, dietary and allergen tags)
- **Decision owner:** Project owner
- **Finding:** Food & Beverage audit (`note/2026-11-29-food-beverage-audit/REPORT.md`, F-001 to F-010). Ordering a dish was a one-dish request the owner priced by hand; no ready times, tables, catering requests or labels; the "Shisha Lounge" type advertised a product whose sale is banned; alcohol had no age note; all 30 types shared one sample with no menu.
- **Decision (builder A, implemented):**
  - **Menu basket.** Several dishes in one order, **priced by the server from the published menu**; only plain prices can be ordered at that price ("From …" stays a request); a dish linked to a product uses the product's price. Pickup or the business's delivery areas; one order with lines. Paid to the business directly (transfer, on collection or on delivery): the platform never holds money, and no payment account is required for menu orders.
  - **Ready times** from the site's opening hours, every 15 minutes, today and tomorrow, after the owner's preparation time (default 30 minutes); nothing can be ordered for a closed time. Without an hours section, "as soon as possible".
  - **Tables** are free bookings (`is_free`), confirmed straight away, with a party size; places per time are seats. Group services now start every 30 minutes.
  - **Catering requests** carry the event date and guests and are priced by the owner like any request.
  - **No shisha:** the type "Shisha Lounge" is now "Lounge & Café" (migrate107 moves existing businesses; old template links open the new type); the claims test refuses shisha wording.
  - **Alcohol:** drinks listed plainly, labelled "Alcohol 18+", with "Alcohol is sold to adults 18 and over only" on the menu; alcohol types get no offer section; the claims test refuses happy hour, free drinks and similar.
  - **Labels** (fasting/vegan, vegetarian, spicy, contains nuts/gluten/dairy/egg, alcohol 18+) are the owner's own statement, with a fasting filter on the menu; the platform does not certify them.
- **Builder B (plan only):** `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a "Food & Beverage".
- **Flags (all on):** `food_starter_content`, `menu_ordering`, `order_times`, `catering_requests`.
- **Not decided here (owner):** a legal check of the current alcohol advertising rules (sources differ, research §3); whether alcohol may be ordered for delivery; B2B minimum orders for wholesale; order retention.
- **Consequences:** Code: `backend/db/migrate107.js`, `backend/lib/menuOrders.ts`, `backend/lib/checkoutPricing.ts` (`priceExtras`), `backend/routes/directOrders.ts`, `frontend-next/lib/foodStarterContent.ts`, `frontend-next/lib/dishTags.ts`, `frontend-next/components/food/*`. Tests: `backend/test/db/menuOrders.db.test.js`, `backend/test/db/foodRequests.db.test.js`, `backend/__tests__/menuOrders.test.ts`, `frontend-next/test/food/menuOrdering.test.tsx`, `frontend-next/test/business/foodStarterContent.test.ts`. API: `docs/backend/API.md`.

### 2026-11-28 — Beauty & Personal Care: choose a stylist, optional deposits, gift cards and packages

- **Status:** Accepted (owner, 28 Nov 2026: "Choose a stylist", "Optional deposit", "Strict for those types", batch "as you recommended" with stylist booking, deposits, gift cards and packages, portfolio from photos)
- **Decision owner:** Project owner
- **Finding:** Beauty & Personal Care audit (`note/2026-11-28-beauty-personal-care-audit/REPORT.md`, F-001 to F-011). All 30 types shared one generic sample; clients could not choose a stylist; pay-at-the-salon visits were shown as unpaid; no gift cards; service cards said "Buy Now"; generic search data.
- **Decision (builder A, implemented):**
  - **Choose a stylist.** Staff have a display name only, the services they do and optional own hours (otherwise the booking hours). Visitors pick a person or "anyone available"; "anyone" goes to the free person with the fewest bookings that day, inside the booking lock. Generic, so clinics can use it for doctors.
  - **Deposits and paying at the visit.** A service may ask for a deposit, paid to the business directly and held 1–24 hours (never past an hour before the visit); an unpaid deposit releases the time. **Without a deposit a priced booking starts `confirmed`** (time held, paid at the visit, the guest may cancel). The plan first said `requested`; `confirmed` was chosen because `requested` tells the client the price is not set, and `confirmed` already works with Attended, No-show and reminders. This changes Health bookings too while `appointment_deposits` is on; off restores the full-price wait.
  - **Gift cards and packages.** Sold through the direct-order flow; one code per order is issued when the owner confirms payment and emailed. Only its SHA-256 hash and last 4 characters are stored; re-sending replaces it. The owner redeems at the visit; a code can never be overdrawn. No online redemption yet.
  - **Strict for medical-adjacent types.** No skin-lightening, weight or result wording in any Beauty sample (claims test over all 60); service-only reviews also for Weight Loss, Body Sculpting and Cosmetic Dentistry, which also never get a before & after sample.
  - **Client photos:** the gallery and before & after editors remind owners to post client photos only with permission. The platform does not record that consent.
- **Builder B (plan only):** `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a (scopes for staff, slots, bookings and gift offers; no scope ever returns a gift code).
- **Flags (all on, switchable without a deploy):** `beauty_starter_content`, `appointment_staff`, `appointment_deposits`, `gift_cards`; `health_service_reviews` now also covers the three types above.
- **Not decided here (owner):** a legal check of cosmetics advertising (no cosmetics claim list was found in Proclamation 1112/2019 or EFDA guidance); recording client photo consent in the platform; monthly memberships; online gift redemption; staff photos in booking; order retention for health-revealing bookings (still open from Health).
- **Consequences:** Code: `backend/db/migrate106.js`, `backend/lib/slotAvailability.ts`, `backend/lib/giftCodes.ts`, `backend/routes/businessAppointments.ts`, `backend/routes/giftCards.ts`, `backend/routes/directOrders.ts`, `frontend-next/lib/beautyStarterContent.ts`, `frontend-next/components/appointments/*`, `frontend-next/components/gifts/*`. Tests: `backend/test/db/appointmentStaff.db.test.js`, `appointmentDeposits.db.test.js`, `giftCards.db.test.js`, `frontend-next/test/business/beautyStarterContent.test.ts`, `test/gifts/giftCards.test.tsx`. API: `docs/backend/API.md`.

### 2026-11-28 — Health & Medical: service-only reviews, appointment booking without health details

- **Status:** Accepted (owner, 28 Nov 2026: "Service-only reviews", "No health details", build all recommended items)
- **Decision owner:** Project owner
- **Finding:** Health & Medical audit (`note/2026-11-28-health-medical-audit/REPORT.md`, F-001 to F-007).
  - All 30 types started from one sample with outcome and invented claims.
  - Booking was a sign-in-only chat message.
  - Mandatory reviews could publish treatment-outcome testimonials. The Ministry of Health Directive No. 1134/2026 on health-service advertising, as reported by The Reporter (full text not found), bans these in advertising, websites included.
- **Decision:**
  - **Reviews on Health & Medical businesses describe the service only.**
    - Stars still count.
    - The form asks about waiting time, staff, cleanliness and communication.
    - Comments with treatment-outcome, cure or superiority wording (English and Amharic) are refused when posted and hidden on older reviews (`backend/lib/healthReviews.ts`).
    - **To revisit after a legal review** of the directive, including whether the platform, as the publisher, carries duties of its own.
  - **Booking asks no health details.**
    - It asks for name, phone, email, service, time and an optional practical note that says not to include medical details.
    - The position "health data is not collected" (`docs/compliance/ETHIOPIA_DATA_PROTECTION.md`) stays true.
  - **Appointment booking is generic** (any business with bookable services). It is built on the direct-order flow: one order per booking, with the private link, paying the business, expiry and reviews.
    - A booking is held until a day after its time, so "pay at the visit" works.
    - The business marks Attended (completed) or No-show.
    - Guests cancel before the time.
    - The business row is locked while a slot is re-checked, so there is no double booking.
    - Visitors see free times only, never how full a business is.
    - Times are Addis Ababa local time (UTC+3).
  - **Reminders** go about 24 hours before, once (claimed atomically), by email and in-app/Telegram.
  - **Health starter content** per type with no claims; a category registry (`frontend-next/lib/starterContent.ts`) replaces the Business & Commerce-only wiring.
- **Flags (all on):** `health_starter_content`, `health_service_reviews`, `appointment_booking`, `appointment_reminders`. The unused `business_hours` flag was removed.
- **Open for the owner (not decided here):**
  1. A legal review of Directive 1134/2026 and of the platform's role.
  2. A booking at a health business can itself reveal health information (for example addiction treatment), and orders have no retention or deletion period. Decide one with a data-protection review (Proclamation 1321/2024 treats health data as sensitive).
  3. Class seat counts and staff calendars.
  4. Online lab results (health data).
- **Consequences:**
  - Code:
    - `backend/db/migrate105.js`
    - `backend/lib/slotAvailability.ts`, `backend/lib/appointmentReminders.ts`, `backend/lib/healthReviews.ts`
    - `backend/routes/businessAppointments.ts`, `backend/routes/directOrders.ts` (appointments, cancel, attended, no-show)
    - `frontend-next/components/appointments/*`, `frontend-next/lib/healthStarterContent.ts`
  - Tests:
    - `backend/test/db/appointments.db.test.js`, `backend/test/db/healthReviews.db.test.js`
    - `frontend-next/test/appointments/appointmentBooking.test.tsx`, `frontend-next/test/business/healthStarterContent.test.ts`
  - API: `docs/backend/API.md`
  - Scheduler: `appointment-reminders` in `routes/internalJobs.ts` and `.github/workflows/scheduled-jobs.yml`

### 2026-11-28 — Business & Commerce checkout: baskets, coupons, delivery zones and options

- **Status:** Accepted (owner, 27 Nov 2026: "Real starter content, Variants + coupons, Delivery options + SEO, Multi-item checkout" for the first batch)
- **Decision owner:** Project owner
- **Finding:** Business & Commerce audit (`note/2026-11-27-business-commerce-audit/REPORT.md`, F-001 to F-011). A buyer could order one product per order; delivery fees shown on a site never reached the total; coupons only worked in the retired online checkout; options (size, colour) had no screens; each type started from the same Studio sample.
- **Decision:**
  - **One order per shop.** The cart checks out all items of one shop as one order with line items (`order_items`), like a WhatsApp cart message; items from different shops are refused (`MIXED_SHOPS`), so each order still goes to one seller who is paid directly. The platform still never holds money.
  - **The server prices everything** (`backend/lib/checkoutPricing.ts`): product or option price, the seller's own coupon (active, in date, under its limit, minimum on the subtotal), and the delivery fee of the chosen zone (0 above the zone's free-over amount, checked after the discount). `POST /api/direct-orders/quote` shows the full price before ordering.
  - **A coupon counts as used once, when the seller confirms payment**, not when the order is placed (same rule as the retired online checkout).
  - **Delivery** is pickup or one of the business's zones (name, fee, optional free-over amount and time). Zones are replaced as a list; old ones stay inactive so past orders keep their area name.
  - **Options** keep their own stock and optional price; a product with options needs one chosen; option stock is held and released with the order (`order_variant_reservations`).
  - **Studio starter content** per Business & Commerce type, without claims on the owner's behalf; the claims test covers every Business & Commerce sample.
  - **Search data** uses the schema.org type of the business type and only contact fields the owner made public (decision 2026-10-16).
- **Flags (all on, switchable without a deploy):** `commerce_starter_content`, `checkout_coupons`, `product_variants`, `checkout_delivery`, `multi_item_checkout` (`docs/product/FEATURE_FLAGS.md`).
- **Not decided here (owner):** which plan includes the live product grid (F-010); enforcing the plan's product limit; appointment slots, B2B minimum orders and volume prices, prescription upload (health data) and a property listing section — later batches.
- **Consequences:** Code: `backend/db/migrate104.js`, `backend/lib/checkoutPricing.ts`, `backend/routes/directOrders.ts`, `backend/routes/businessDelivery.ts`, `backend/routes/variants.ts`, `backend/services/orderInventory.ts`, `frontend-next/lib/commerceStarterContent.ts`. Tests: `backend/test/db/commerceCheckout.db.test.js`, `backend/test/db/commerceVisibility.db.test.js`, `frontend-next/test/business/commerceStarterContent.test.ts`. API: `docs/backend/API.md`.

### 2026-11-25 — Pages start in English and switch to the saved language after hydration

- **Status:** Accepted (owner, 25 Nov 2026: "do it as recommended")
- **Decision owner:** Project owner
- **Finding (VERIFIED 25 Nov, local stack, dev and production builds):** with a language other than English saved (`empire_lang`) or detected from the browser, every page failed to hydrate ("server rendered text didn't match the client", then a next-themes script warning). `lib/i18n.ts` started i18next in the saved language, but the server has no localStorage and renders English, so React threw away the server HTML and rebuilt each page in the browser.
- **Decision:** i18next always starts in English (server and first browser render). `applySavedLanguage()` in `lib/i18n.ts`, called once on mount from `app/providers.tsx`, reads the saved choice, else the browser's language, loads that language's words first and then switches once. Detection no longer writes to storage, so starting in English never overwrites the saved choice; `toggleLanguage()` saves the owner's pick.
- **Trade-off and follow-up:** a visitor using Amharic, Swahili or French briefly sees English before their language, as before but without the errors and the full rebuild. The complete fix is rendering the chosen language on the server (a language cookie read per request, with a per-request i18n instance); not done yet.
- **Consequences:** Code: `frontend-next/lib/i18n.ts`, `frontend-next/app/providers.tsx`. Tests: `frontend-next/test/i18nHydration.test.ts`.
