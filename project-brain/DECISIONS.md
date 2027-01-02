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
  Enterprise custom per month (Normal was removed from sale on 2026-12-22, see
  "Normal plan removed"), replacing the `$12 / $49` table shipped in PR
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
- **Update 2026-12-25 (owner):** Opening the app (`/`) now takes guests to the feed, read-only as above,
  instead of the landing page. See "Guests open the feed…", 2026-12-25.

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

- **Status:** Accepted: its pull request merged; the code is on `main` (checked 15 Dec 2026). Earlier status: Proposed (accepted when its pull request merges).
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

- **Status:** Accepted: its pull request merged; the code is on `main` (checked 15 Dec 2026). Earlier status: Proposed (accepted when its pull request merges).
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

- **Status:** Accepted: its pull request merged; the code is on `main` (checked 15 Dec 2026). Earlier status: Proposed (accepted when its pull request merges).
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

- **Status:** Accepted: its pull request merged; the code is on `main` (checked 15 Dec 2026). Earlier status: Proposed (accepted when its pull request merges).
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

- **Status:** Accepted: its pull request merged; the code is on `main` (checked 15 Dec 2026). Earlier status: Proposed (accepted when its pull request merges).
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

- **Status:** Accepted: its pull request merged; the code is on `main` (checked 15 Dec 2026). Earlier status: Proposed (accepted when its pull request merges).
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

- **Status:** Accepted: its pull request merged; the code is on `main` (checked 15 Dec 2026). Earlier status: Proposed (accepted when its pull request merges).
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

- **Status:** Accepted: its pull request merged; the code is on `main` (checked 15 Dec 2026). Earlier status: Proposed (accepted when its pull request merges).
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

### 2026-12-31 — Business details: license, links, hours and return policy, and an Edit for the profile only

- **Status:** Accepted for the scope (owner, 31 Dec 2026: "make this business edit … only update business profile related things
  but not business website", then "Build first group"). Points marked *Proposed* are for the owner to confirm.
- **Decision owner:** Project owner
- **Problem:** Edit on the business profile also held the website template, payments, delivery, bookings, gifts and deletion.
  A business could not say who legally sells, what its license is, when it is open or how returns work
  (`note/2026-12-31-business-profile-audit/README.md`, group "Now").
- **Decision:**
  0. Nothing of My business shows on the business profile (owner, 31 Dec 2026: "i don't need any thing from My business related things in
     the business profile"): the owner's website and plan notice, **View site** and the "My Businesses" heading left the profile, and the
     pickup address left its Edit. All are in My business. `components/profile/WebsiteStatusBanner.tsx` is kept but not shown anywhere.
  1. Edit on the profile (`/business/edit?id=…&from=profile`) holds profile details only. It never sends the website's template
     or sections, so saving cannot change a website. The full form stays in My business → Business details.
  2. New optional details belong to the business: WhatsApp, Telegram, website, five social links, who sells (registered business or
     individual), legal name, manager's name, registration and license numbers, issuer, valid-until date, TIN, returns and refunds.
     Opening hours use the existing `business_hours`, now checked: seven days as JSON, free text is refused.
  3. They are in their own table, `business_details` (`migrate147.js`), with their own endpoint, because many routes return whole
     `businesses` rows. The TIN reaches only the owner and admins.
  4. License, registration number and manager's name are hidden until the owner shows them. *Proposed:* the legal name shows whenever it
     is filled in, and links show whenever they are filled in; leaving a box empty hides it.
  5. Legal details are marked "Provided by the owner. Nodbusiness has not checked it." and "Expired" after the date (Addis Ababa time).
  6. The return policy and legal name also show at checkout.
  7. Beside a business name the badge says **Owner verified**: only the owner's identity was checked.
  8. *Proposed:* when the profile has hours, the website's own hours section is not repeated on the profile page. The website itself is unchanged.
- **Not included:** license upload, an admin check and a "Verified business" badge; they need legal advice first.
- **Legal:** a lawyer should confirm which details Proclamation 1205/2020 makes compulsory, and the privacy text, before the production clone launches.
- **How to reverse:** revert the change; then `DROP TABLE business_details` (this deletes what owners entered).
- **Related documentation:** `docs/backend/API.md`, `docs/backend/DATABASE.md`, `docs/product/SELLER_HANDBOOK.md`, `docs/legal/PRIVACY_POLICY.md`.
  Tests: `backend/test/db/businessDetails.db.test.js`, `frontend-next/test/business/profileEdit.test.tsx`,
  `frontend-next/test/profile/businessDetailsCard.test.tsx`.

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
- **Update 2026-12-22:** the rule now lives on the server (`REVENUE_STATUSES` in `backend/services/salesSummary.ts`); see "Business Analytics totals come from the server".
- **Consequences:** `frontend-next/lib/money.ts` (`isRevenueOrder`), `views/BusinessAnalytics.tsx`, `lib/exportReport.ts`, `components/analytics/StatCard.tsx` (`note`). Tests: `test/money.test.ts`, `test/exportReport.test.ts`, `e2e/business-analytics.spec.ts` (fails without the rule).


### 2026-11-11 — Promo videos load when visible

- **Status:** Accepted (owner, 10 Nov 2026: a wordless video on the feed banner and the landing hero, made as motion graphics; chose "Load when visible". 11 Nov 2026: the story must show the whole platform, detailed enough for children, older people and people who cannot read; chose "Short loop + full guide". 12 Nov 2026: add English text, titles and subtitles; Amharic to follow from the owner's translation. 12 Nov 2026: add exploring the feeds, peeking at friends' businesses and finding a hotel near you; chose "Show the full vision anyway", see Gaps). Supersedes the "app pages load no video" part of the F-045 mobile load budget; the rest of F-045 stands.
- **Decision owner:** Project owner
- **Decision:**
  1. Wordless motion graphics show the whole platform as one person's story: they post their life on the Personal feed; build a website from a ready-made template or from blank sections by adding photos, pasting links and filling simple forms; pick a colour and see it on every device; publish it to the Business feed (followers are told, people scan its QR code); customers order, message them and pay them directly; and the profile flips between Personal and Business. A pointing hand shows every tap, the camera zooms in on each field and a face reacts. The guide and landing clips also carry **English text**: real words on the screens, a subtitle band with highlighted key words and a step tab; the guide adds a title card for each step and callout bubbles beside the hand ("Tap Publish"). All words live in `scripts/promo/copy.js`; another language is a new block there plus a render with `?lang=`. The feed banner stays wordless, because it plays small behind the banner's own headline.
  2. **Feed banner:** a 12 s clip (pick a template, add a photo and a link, publish, the card appears in the Business feed) plays behind the "Build Your Mini Website" text from `sm` up, with solid brand blue under the text fading into the clip (white text stays at 5.2:1). On phones it used to play as a strip under the text. Since 13 Nov 2026 (owner) it plays inside the banner at every size (`components/feed/FeedPromoBanner.tsx`), and the banner stays the size of its text (about 233 px on a 400 px phone instead of about 380 px). The animation shows first, with the badge and text hidden and "Join Free" always visible. A slider next to "Join Free" lets the viewer fade the text in while a solid brand-blue layer covers the clip; at the top the banner is the plain blue text banner (white text 5.2:1). The heading stays in the accessibility tree, and with reduced motion or data saving the text shows with no slider. The pause and guide buttons sit at the top right, clear of the app's floating help buttons.
  3. **Landing hero:** a 59 s version of the story plays inside a phone frame beside the text from `lg` up and under the buttons below `lg`. It replaces the two floating decorative cards.
     - *Amended 2026-12-21 ("Landing hero on phones: a phone with the real app peeks from the bottom"):* on phones and tablets at least 600 px tall the hero shows a still of the real app in a large phone instead of a clip; the 59 s clip stays beside the text on desktop and in the section under the hero on phones and tablets.
     - *Amended 2026-12-22 ("Landing hero: a video slider with four real-app previews"):* that phone is now a video slider: four silent real-app previews with ◀ ▶ arrows, the title on the phone's screen, the hero growing to hold it on phones and tablets at least 600 px tall; desktop has the same slider beside the text, its title under the phone.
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
     - *Amended 2026-12-24 ("Landing hero: the line under the headline says two everyday skills are enough"):* the lead under the headline ("Share your moments, build your showroom…") is replaced by the owner's line "If you can post photos and write something, you can build your business website, update or edit it anytime and run it."; the old text stays in the locale files as `landing.heroLead`.
  2. **One call-to-action order everywhere:** a solid **Start free** (to `/register`) and an outline **Try demo**, with a quiet text link "Or explore as a guest" under them. The nav has "Sign in" and "Start free".
  3. **Videos as a "Watch" group** under the hero phone: two full-width rows with their lengths ("How Nodbusiness works · 3 min", "Build, edit & sell your way · 2 min"), each downloading only when pressed.
     - *Amended 2026-12-22 ("Landing hero: a video slider with four real-app previews"):* the landing page shows no video lengths (owner: a length can put people off), and the "Watch" rows remain only in the short-phone list under the hero; elsewhere the videos are in the hero's slider.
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
- **Amended 2026-12-09:** the first two Consequences bullets ("radius filter and nearest-first order use the exact distance" and the accepted "known limit") are superseded by the 2026-12-09 App batch entry, decision 4 (NB-006): the viewer and every person are snapped to a 0.01° (~1.1 km) grid before any distance, radius filter or sort (`snapToGrid`, `gridDistanceKm`, `snappedCoordinateSql` in `backend/lib/locationPrivacy.ts`), the radius is at least 1 km in 0.5 km steps (`clampRadiusKm`), ties are broken by user id, and there is no jitter. The core rule above is unchanged: no coordinates or pins for people, shown distance rounded up to 0.5 km.
- **Amended 2026-12-31:** replaced for friends only by "Personal location: private, friends or selected friends, on a full-screen map". A friend who chose to share appears as a pin rounded to about 1 km. Everyone else now gets neither a pin nor a distance.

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
- **Amended 2026-12-09:** for products and businesses whose address is not public, the radius filter and nearest-first order now use the distance between ~1 km grid cells (viewer and pin both snapped), on `/api/maps/*`, `/api/search` and `/api/feed/businesses` (2026-12-09 App batch entry, decision 4; NB-006). "Public" means `public_contact_fields` includes `business_address` (`isAddressPublic` / `addressPublicSql`); those businesses keep the exact distance. The display rules above are unchanged.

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

> *Changed 30 Dec 2026 for the Business feed only: see "The feed's distance sits inside the Near you button".*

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

- **Amended 2026-12-25:** the hero is now the flat logo blue, not dark, and the header uses the footer's colour (see 2026-12-25, "Landing page: …in the logo blue"). The one-screen fit and the globe stand.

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
     - *Amended 2026-12-21 ("Landing hero on phones: a phone with the real app peeks from the bottom"):* on phones and tablets at least 600 px tall the content sits at the top of the hero and a large phone with the real app rises from its bottom edge; the section below keeps the videos and the "Watch" rows.
     - *Amended 2026-12-22 ("Landing hero: a video slider with four real-app previews"):* that phone is now a video slider: four silent real-app previews with ◀ ▶ arrows, the title on the phone's screen, the hero growing to hold it on phones and tablets at least 600 px tall; desktop has the same slider beside the text, its title under the phone.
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
- **Update 2026-12-25 (owner):** stories moved from the feed row onto profile pictures, and businesses can post
  stories too (posted by the owner alone, so not collaborative). See "Stories on profile pictures…", 2026-12-25.

### 2026-11-23 — Product reviews need a verified purchase

- **Status:** Accepted (owner, 15 Dec 2026: "Buyers only"). Earlier status: Proposed (implemented in the QA-audit fixes, 23 Nov 2026; needs the owner to confirm, because the policy docs disagree). `FRAUD_PREVENTION.md` now marks its "unverified" line outdated, so the three trust-and-safety docs agree.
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

### 2026-12-14 — Wikimedia Commons sample photos, and a photo credit line on template cards and the preview

- **Status:** Credit line: Accepted (owner, 14 Dec 2026: "yes use Wikimedia Commons and add the credit line").
  Commons as a source: Accepted by the owner; the licence rules below: **Accepted (owner, 15 Dec 2026: "Confirm
  both")**, earlier status Proposed (owner to confirm). A lawyer should review the licence handling before the
  production clone launches.
- **Decision owner:** Project owner
- **Context:** Unsplash has no usable photo for about 50 template items, most of them Ethiopian (krar, hand
  crosses, kitfo, beyaynetu, tej, teff, Axum, the Lake Tana monasteries). Photos found through Google Images are
  mostly copyrighted, its licence filter only repeats what each site claims, its image API is paid after 100
  searches a day, and scraping it breaks its terms. Before this change, credits appeared only next to a sample photo
  in Studio's photo field, not on the template cards or in the website preview.
- **Decision:**
  - **Credit line (Accepted):** under each template card ("Photos: A and B on Unsplash.") for the photos the card
    shows, and at the foot of Studio's website preview for the sample photos still on the page. Published sites
    never carry sample photos (publishing is blocked), so they need no credit line.
  - **Commons photos (Proposed licence rules):**
    - Use them only for items Unsplash has no photo for; an Unsplash photo always wins.
    - Allowed licences: public domain, CC0, CC BY and CC BY-SA (any version). Never NC (non-commercial) or ND
      (no derivatives).
    - Skip files flagged with restrictions (personality rights, trademarks).
    - The same viewing rules as Unsplash apply: no logos, readable text, watermarks or recognisable person as the
      subject.
    - Credit format (the "TASL" practice Creative Commons recommends): author linked to the file page, licence name
      linked to the licence, "on Wikimedia Commons". The photos are shown unchanged apart from scaling and
      cropping to the frame.
    - Photos are hotlinked from `upload.wikimedia.org` at the thumbnail widths Wikimedia serves (330, 500, 960, 1280,
      1920), carry the `nb-sample=1` marker like every sample photo, and so block publishing until replaced.
- **Options rejected:** Google Images (copyright, unreliable licence filter, paid API, terms); Pexels and Pixabay
  first (their licences are simpler, but they have few Ethiopian subjects; they remain the next option for general
  items).
- **How to reverse:** empty `COMMONS_PHOTOS` and `COMMONS_ITEMS` in `frontend-next/lib/sampleCommonsPhotos.ts` (or
  run `commons_add.py` with an empty `picks_commons.py`); the items go back to having no photo. The credit line is
  `components/showroom/SamplePhotoCreditLine.tsx`, used in `TemplateFeedTile.tsx` and `BuilderPreview.tsx`.
- **Sources:** Creative Commons, "Recommended practices for attribution"; Wikimedia Commons, "Reusing content
  outside Wikimedia" and the licence of each file page; Unsplash API guidelines (attribution).
- **Consequences:** `frontend-next/lib/sampleCommonsPhotos.ts`, `lib/samplePhotoCredit.ts` (one credit shape for both
  sources), `lib/samplePhotos.ts` (`samplePhotosIn`), `lib/samplePhotoLibrary.ts` and `scripts/lib.tail.ts`,
  `lib/templateFeedPreview.ts`; data and checks in `note/2026-12-11-sample-photos/commons_photos.json`,
  `scripts/picks_commons.py` and `scripts/commons_add.py`; tests `test/showroom/samplePhotoCredits.test.tsx`,
  `templateFeedTiles.test.tsx`, `sectionsLive.test.tsx`, `test/business/samplePhotoLibrary.test.ts`.

### 2026-12-15 — Flickr sample photos found through Openverse; Pexels and Pixabay not used yet

- **Status:** Openverse as a search tool: Accepted (owner, 15 Dec 2026, chose "Openverse first"). Using Flickr
  photos under the same licence and credit rules as Commons: **Accepted (owner, 15 Dec 2026: "Confirm both")**,
  earlier status Proposed (owner to confirm); a lawyer should review it with the Commons rules before the production
  clone launches.
- **Decision owner:** Project owner
- **Context:** About 43 template items still have no sample photo after the Unsplash and Commons batches. The owner
  asked to try Pexels and Pixabay. Pexels has paused issuing new API keys. Pixabay needs an account and an API key
  (an owner action), and its API terms forbid permanent hotlinking, so its photos would have to be copied into the
  repository or our own storage. Openverse (run by WordPress.org) searches openly licensed images on Wikimedia
  Commons, Flickr and others with no key (anonymous limits: 100 a minute, 1,000 a day for searches; 20,000 a day
  for thumbnails).
- **Decision (Accepted 15 Dec 2026; was Proposed):**
  - Search with Openverse, keep only public domain, CC0, CC BY and CC BY-SA results, view each photo before
    choosing it (thumbnails through Openverse's thumbnail service), and apply the same rules as for Commons (no
    logos, readable text, watermarks or recognisable person as the subject; an Unsplash photo always wins).
  - Wikimedia results go through the Commons path. Flickr results are stored as `FLICKR_PHOTOS` in
    `frontend-next/lib/sampleCommonsPhotos.ts`, hotlinked from `live.staticflickr.com` at a size Flickr serves
    (w 400, z 640, c 800, b 1024) with the `nb-sample=1` marker, and credited "author (licence) on Flickr", the
    author linked to the Flickr photo page (Flickr's terms ask for a link back when a photo is shown).
- **Options rejected:** Pexels (no new API keys at present); Pixabay for now (owner account and key, and
  self-hosting copies: about 5–6 MB for 40 photos; it stays the next option); taking photos from sites without an
  open licence.
- **How to reverse:** empty `FLICKR_PHOTOS` and remove the `fl-…` picks from `scripts/picks_commons.py`, then run
  `commons_add.py`; the items go back to having no photo.
- **Sources:** Openverse API documentation (rate limits, licence filters); Flickr Community Guidelines (link back
  to Flickr when showing a photo); Creative Commons, "Recommended practices for attribution"; Pexels API page
  ("New API key issuance is currently paused"); Pixabay API documentation (no permanent hotlinking, 24-hour cache).
- **Consequences:** `lib/sampleCommonsPhotos.ts` (`FlickrPhoto`, `flickrPhotoUrl`, `smallFlickrPhoto`,
  `flickrIdOf`), `lib/samplePhotoCredit.ts` (source "Flickr"), `components/showroom/SamplePhotoCreditLine.tsx`,
  `lib/templateFeedPreview.ts`, `lib/samplePhotoLibrary.ts` and `scripts/lib.tail.ts`; `scripts/commons_add.py`
  writes Flickr records; tests `test/showroom/samplePhotoCredits.test.tsx` and
  `test/business/samplePhotoLibrary.test.ts`.

### 2026-12-14 — Template cards look like the business feed card; feed cover uses the top photo first

- **Status:** Template cards and grid size: Accepted (owner, 14 Dec 2026: "yes build it, including the feed cover
  change"). Cover order: **Accepted (owner, 15 Dec 2026: "Confirm")**; earlier status Proposed (owner to confirm after
  seeing it live). It stays easy to reverse (below).
- **Decision owner:** Project owner
- **Context:** On Studio's template step every template showed the same two blue boxes ("Starter", "Premium") with
  three item names, so the owner could not tell from the grid what a site would look like or whether it had photos.
  The feed card's cover picture came only from the About photo or the first gallery photo. Starter samples have
  neither section, so a published Starter site showed a plain colour band in the feed, with no picture.
- **Decision:**
  1. Each template on the template step is the real business feed card (`BusinessFeedCard` in a display-only,
     inert `preview` mode) filled from the template's sample: name, tagline, category, cover, Spotlight strip and
     contact bar (`lib/templateFeedPreview.ts`, `components/showroom/TemplateFeedTile.tsx`). It never loads
     products (`BusinessSpotlight` `noProducts`). *(Updated 16 Dec 2026: the Spotlight's tab row, arrows and dots now
     work on these cards; see decision 2026-12-15 "Template cards show every section", item 5.)* A "Starter | Premium"
     switch changes only the view. Clicking the tile selects the template as before; the name row is the button for keyboards and screen readers. A "Sample
     photos" label stays on each card.
  2. A grid size control ("−  N per row  +") sets how many cards fit in a row: phone 1–3 (starts at 1), tablet 2–5
     (2), laptop 2–6 (3), wide 3–8 (4), by the width the grid has. Narrow cards are scaled down as a whole so they
     keep the feed's look; smaller cards load smaller photos; cards load only near the screen. The choice is kept per
     size band in browser storage (`nb.studio.templateColumns`), a convenience only.
  3. **Accepted 15 Dec 2026 (was Proposed):** the cover picture (`showrooms.cover_image`) is the top-of-page photo when the page shows the top
     section, else the About photo, else the first gallery photo (`frontend-next/lib/showroomCover.ts`). The feed
     card, share previews, chat site cards and the "now live" post use it. The server's sample-photo message now
     says "Share picture (from the top photo, About or the gallery)".
- **Options rejected:** a mini website pane on each card (owner preferred the feed card); two feed cards per tile
  (too tall); fixed columns (owner asked to choose the size); keeping About/Gallery-only covers (Starter posts
  without a picture).
- **Sources:** owner messages of 14 Dec 2026 with screenshots of the template step and the business feed;
  WCAG 2.2 (2.1.1 keyboard, 4.1.2 name/role/value, 4.1.3 status messages for the "N per row" count, 1.4.10 reflow).
- **Consequences:** Sites already published keep their cover until the owner next saves or publishes in Studio. An
  empty Gallery section on a business profile falls back to the cover, which may now be the top photo. Builder B:
  `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a "Feed card preview and cover picture".
- **How to reverse:** cover order: remove the hero line in `coverCandidates` (`lib/showroomCover.ts`) and restore
  the label in `backend/lib/samplePhotos.ts`. Template cards: render the previous `WizardTemplateCard` mini panes
  (git history of `views/ShowroomWizard.tsx` before this change).

### 2026-12-15 — Owner answers on the open Proposed items

- **Status:** Accepted (owner, 15 Dec 2026; each answer was the recommended option)
- **Decision owner:** Project owner
- **Answers:**
  - **Product reviews (2026-11-23):** "Buyers only". Only a user with a paid or later order for the product can review it (`backend/routes/reviews.ts`, `403 REVIEW_REQUIRES_PURCHASE`), as on Etsy. `docs/trust-safety/FRAUD_PREVENTION.md` keeps its "unverified reviews" line, marked outdated. Reverse: accept reviews without an order and label them "unverified" (backend and frontend work).
  - **Sample photo licences, Wikimedia Commons (2026-12-14) and Flickr through Openverse (2026-12-15):** "Confirm both". Public domain, CC0, CC BY and CC BY-SA only; never NC or ND; credited author, licence and source; sample photos block publishing until replaced. A lawyer reviews the licence handling before the production clone launches. Reverse: empty `COMMONS_PHOTOS` / `FLICKR_PHOTOS` in `frontend-next/lib/sampleCommonsPhotos.ts`.
  - **Feed cover order (2026-12-14):** "Confirm". Top-of-page photo, then About, then the first gallery photo (`frontend-next/lib/showroomCover.ts`). Reverse: remove the hero line in `coverCandidates`.
- **Housekeeping:** eight entries of 17–18 Oct 2026 said "Proposed (accepted when its pull request merges)". Their code is on `main` (business profile site, Studio layout, Studio sections, local-business pieces, people-first interactions, barcode scanning, messaging parts 1 and 2), so their status now says Accepted, with the earlier wording kept.
- **Still open:** none of the "Proposed (owner to confirm)" items; the lawyer reviews named in the legal and photo entries stay pending before launch.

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
- **Update (1 Jan 2027, VERIFIED on the live site):** what is inside `<Suspense>` hydrates after the page's first effect, so with the words already cached six pages (`/register`, `/login`, `/forgot-password`, `/choose-mode`, `/marketplace`, `/auth/telegram/callback`) still failed to hydrate. Pages now use `components/PageSuspense.tsx`: a `useSyncExternalStore` server snapshot starts that part in an English copy of i18next (`firstRenderI18n`), then it switches. Rejected: swapping the words in the page's outer provider, because React does not hydrate the inner part with the old context first. Words read from `lib/i18n.ts` directly while rendering are not covered: use `useTranslation()` in components.
- **Consequences:** Code: `frontend-next/lib/i18n.ts`, `frontend-next/app/providers.tsx`, `frontend-next/components/PageSuspense.tsx`. Tests: `frontend-next/test/i18nHydration.test.ts`, `frontend-next/test/layout/pageSuspense.test.tsx`.

### 2026-11-26 — Navigation redesign: feed tabs, a shorter sidebar, a new phone bottom bar

- **Status:** Accepted (owner, 26 Nov 2026)
- **Decision owner:** Project owner
- **Decision:** The Personal | Business pill under Home becomes **Social | Business** tabs at the top of the feed (signed-in users; guests keep the business feed). The sidebar's top section is **Home, Profile, Messages**: Explore is removed from the menus (the page stays), and Friends, Businesses and Marketplace move under **Discover** next to Showrooms, so every screen size can still reach them. The Personal | Business pill under Profile is removed from the sidebar; the Profile page keeps its own toggle. The phone bottom bar is **More, Businesses, Friends, Marketplace, Settings** (Social-Feed and Business-Feed removed); the phone top bar loses its Messages icon, so the unread-messages count shows on **More** ("More, 3 unread messages"). The language button that takes the Messages icon's place comes with the language picker (separate change).
- **Why:** The owner asked for a simpler, platform-style navigation: one place to switch the feed, fewer top-level items, and Explore's content is already covered by Friends, Businesses and Marketplace.
- **Safety:** Behind the `navigation_v2` flag (on by default); off restores the earlier layout without a deploy. Public check `GET /api/flags/navigation-v2`.
- **Consequences:** Code: `frontend-next/components/layout/AppLayout.tsx`, `components/feed/FeedModeTabs.tsx`, `views/Home.tsx`, `components/PageGuide.tsx` (new "Social or Business" step); `backend/lib/featureFlags.ts`, `routes/flags.ts`. Tests: `frontend-next/test/layout/navigationV2.test.tsx`, `test/feed/feedModeTabs.test.tsx`, `backend/test/db/navigationFlag.db.test.js`. New labels' Amharic drafts: `frontend-next/locales/review/am-2026-11-26.csv`.
- **Update 2026-11-27 (owner):** One Settings on phones. The bottom bar's **Settings** opens the settings menu (Language, Theme, Account Settings, Analytics, Admin Panel for admins; guests get Language and Theme) that used to sit behind a second Settings button in the More drawer's footer; the footer keeps only **Log out** (or Sign in). `/settings` already redirects to Account Settings, so nothing is lost. Code: `components/layout/PhoneSettingsMenu.tsx`. Flag off keeps the earlier drawer footer.
- **Update 2026-12-23 (owner):** The bottom bar is **More, Businesses, Marketplace, My business**; Settings is back beside Log out in the More menu, still the one Settings entry on phones. See "My business", 2026-12-23.
- **Update 2026-12-25 (owner):** The selected Social | Business tab is the brand blue for both feeds (Business was purple), and the tabs stick under the top bar while the feed scrolls. See "Guests open the feed…", 2026-12-25.

### 2026-11-26 — Language picker: by country or by language, with flags and nearby suggestions

- **Status:** Accepted (owner, 26 Nov 2026)
- **Decision owner:** Project owner
- **Decision:** A language button in the top bar on every device (in the Messages icon's old place) shows 🌐 until the visitor chooses, then the chosen language's short form (አማ, OM, EN). It opens a popover (desktop) or bottom sheet (phones) with: an English ⇄ አማርኛ quick switch; "Suggest languages near you?"; **Your area** (main language of the visitor's country + 2 more); **Spoken in many countries**; and everything **By language** or **By country** (country → its languages), with search by name, native name, country or code. Every row: flag · country code · **CODE (short) native name**, e.g. 🇪🇹 ET **AM (አማ) አማርኛ**; the English name is read to screen readers.
- **Data:** Unicode CLDR 49 (Unicode-3.0): a country lists languages spoken by ≥ 1% of its people or official there; codes are ISO 639-1, else 639-3 (Sidamo `sid`); native names from CLDR, English where CLDR has none; short form is the code for Latin-script languages, else the first two characters of the native name (one where two run long; small overrides such as Arabic عر). "Spoken in many countries": official in ≥ 3 countries, most speakers first (without a country the top 6 are English, Chinese, Spanish, Arabic, French, Portuguese). Generated once by `frontend-next/scripts/generate-language-data.mjs` into `lib/languages/data.json` (65 KB, loaded only when the picker opens). Flags: SVGs from `country-flag-icons` (MIT) in `public/flags/`, not emoji, which Windows shows as letters.
- **Location and privacy:** asked once, only when the visitor taps "Use my location" (the browser's own prompt follows); the position is turned into a country code on the device (`@rapideditor/country-coder`, ISC, loaded only then) and only that code is kept, in the browser; coordinates are never stored or sent. Without it, the country comes from the profile's location text, then the browser language's region.
- **Update 2026-11-27 (owner report: "it says my location is USA"):** in the owner's browser the device location failed, so the picker fell back to the browser language's region, and "en-US" made it the United States. Now: (1) when the visitor has already allowed location for the site, the picker locates by itself on opening, with no second question; it asks only when the browser would have to; (2) when the device can't locate, "Your area" uses the **network's country** from Vercel's edge (`x-vercel-ip-country`, echoed by `frontend-next/app/geo/country/route.ts`; nothing stored or logged, cached per browser session), then the profile's location text; (3) the browser language's region is never used for "Your area"; (4) a failure says why (blocked, device can't locate with a Location Services hint for Mac, too slow) with "Try again". Tests: `test/languages/languagePicker.test.tsx`, `test/languages/geoCountryRoute.test.ts`.
- **Update 2026-11-28 (owner):** One language control in the app. The top-bar language button is removed on every device (signed in and guests); **Settings → Language** opens the same picker instead, as a dialog on desktop (sidebar Settings) and a bottom sheet on phones (bottom-bar Settings), and the row shows the chosen short form (አማ, OM, EN). The landing page keeps its own EN ⇄ አማ switch. Flag off: Settings → Language flips English ⇄ Amharic as before. Code: `components/i18n/LanguagePicker.tsx` (`LanguagePickerDialog`, `useLanguageShort`), `components/layout/AppLayout.tsx`, `components/layout/PhoneSettingsMenu.tsx`.
- **Translations:** only English and Amharic translate the app today; any other choice is saved and the app stays in English with a note, so `<html lang>` always names the language on screen. Picker wording's Amharic drafts: `frontend-next/locales/review/am-2026-11-27.csv`.
- **Safety:** behind the `language_picker` flag (on by default); off hides the button (English ⇄ Amharic stays in Settings).
- **Not yet done (owner's roadmap):** translations for other languages; ordering search, social and business content by the visitor's location and language.
- **Consequences:** Code: `frontend-next/components/i18n/LanguagePicker.tsx`, `lib/languages/` (data, ranking, preference), `lib/i18n.ts` (`setChosenLanguage`), `components/layout/AppLayout.tsx`; `backend/lib/featureFlags.ts`, `routes/flags.ts`. Tests: `frontend-next/test/languages/`, `test/layout/navigationV2.test.tsx`, `backend/test/db/languagePickerFlag.db.test.js`.

### 2026-11-27 — CI evidence uploads never decide a job

- **Status:** Accepted (owner, 27 Nov 2026: "go ahead and make the upload non-blocking")
- **Decision owner:** Project owner
- **Finding (VERIFIED 27 Nov, PR sentflix01/empire-x#302):** both "Landing hero on every device" jobs failed after all their tests passed, because uploading screenshots hit the repository's GitHub Actions artifact storage quota ("Artifact storage quota has been hit"). The same would fail `main` and block every deploy.
- **Decision:** the `actions/upload-artifact` steps in `.github/workflows/ci.yml` and `e2e-messaging.yml` run with `continue-on-error: true`. A failed upload shows as a warning; a test failure still fails the job, so the release gate is unchanged.
- **Consequences:** when the quota is full, screenshots and failure evidence are missing from the run until space is freed (delete old artifacts or raise the Actions storage limit). Docs: `docs/infrastructure/CI_CD_PIPELINE.md`.

### 2026-11-28 — Translating the app area by area, with a guard for keys

- **Status:** Accepted (owner, 28 Nov 2026: "as you recommended")
- **Decision owner:** Project owner
- **Decision:** About 1,600 English strings are written straight into 157 components, so choosing Amharic leaves much of the app in English. They move into `locales/en.json` one area per change, in the order people see them: the app frame (top bar, sidebar, phone bottom bar, menus, right-hand panel) first, then feed, profile, messaging, checkout and orders, business pages, Showroom Studio, settings, and last the internal Admin and DevOps pages. Each change adds its Amharic drafts to a dated review sheet in `frontend-next/locales/review/`; they ship only after a native speaker approves them. Existing keys are reused where they already have Amharic (`common.*`, `nav.*`).
- **Guard:** `frontend-next/test/i18n/usedKeys.test.ts` fails when code uses a literal key missing from `en.json`. On its first run it found two keys that showed their raw names on screen (`bookmarks.untitled`, `wallet.withdrawSuccess`) and ten more with English defaults only; all are now in `en.json`.
- **Consequences:** First area: `components/layout/AppLayout.tsx`, `components/layout/PhoneSettingsMenu.tsx` (`shell.*`), sheet `am-2026-11-28.csv`. Landmark names ("Main navigation", "Mobile navigation") are translated too; English names are unchanged, so tests and screen readers in English see no change.
- **Update 2026-11-29:** Second area, the feed: `components/feed/*` (post and comment menus, post card, report/edit dialogs, reactions, photo viewer, business spotlight, business feed) and `views/Home.tsx`; reaction names in `lib/socialApi.ts` follow the app language. 226 strings, sheet `am-2026-11-29.csv`. Tests that fake react-i18next can use `test/utils/i18nMock.ts`, which renders the real English. The owner suggested Addis AI (addisassistant.com, an Amharic language-model API) for better drafts; using it needs an API key from the owner's account, and drafts would still go through native-speaker review.
- **Update 2026-11-29 (profile):** Third area, the profile: `views/Profile.tsx`, `views/ProfileEdit.tsx`, `components/profile/*` (except the unused `ProfileToggle` and `AccountSettings`). 283 strings, sheet `am-2026-11-29-profile.csv`. Select options that are stored as English text (business type, team size) keep their English value; only the label is translated. The owner also asked to use the Addis AI web chat: its demo is behind Cloudflare's human check and refuses automated messages (403), so it can't be used from here; the API key route remains open.
- **Update 2026-11-30 (messages):** Fourth area, messaging: `components/messaging/*` and `views/Messages.tsx`. 108 strings, sheet `am-2026-11-30-messages.csv`. Helpers that return text outside React (`dayLabel`, `pinPreviewText`) use `lib/tx.ts`, which translates once i18next has started and returns the English otherwise. Existing `messages.*` keys with different wording ("New Message", "Send") were kept, and new keys got distinct names so no English text changes.
- **Update 2026-12-01 (checkout and orders):** Fifth area: the Buy window (`components/checkout/PurchaseModal.tsx`), the buyer's private order page (`views/OrderStatus.tsx`), the Orders page (`views/Orders.tsx`) and the seller's price answer (`components/orders/RequestPricing.tsx`). 178 strings, sheet `am-2026-12-01-checkout.csv`. Delivery steps and return reasons are still saved in English, because the seller and the backend read them; only their labels are translated. Sentences with bold words or a link use `<Trans>`, so translators can move the bold part within the sentence.
- **Update 2026-12-01 (marketplace and products):** Sixth area: the Marketplace page, the product page, the product form (list / edit), the barcode scanner and "Scan many". 140 strings, sheet `am-2026-12-01-marketplace.csv`. Categories are still stored in English and shown through `marketplace.categories.*`. English changed only where it was wrong: plural forms ("1 item(s)" → "1 item"), emoji removed from toasts, and the price alert toast now falls back to ETB like the rest of the page instead of USD.
- **Update 2026-12-01 (business setup):** Seventh area: the Businesses directory, Create / Edit Business, payment accounts, the visibility choice (public / private) and the older category picker. 71 strings, sheet `am-2026-12-01-businesses.csv`. Saved values (visibility, public contact fields, payment method) stay in English; only labels are translated. Payment method names reuse the Buy view's `checkout.method.*`. Subscription and billing pages are the next area.
- **Update 2026-12-01 (subscription and billing):** Eighth area: the Subscription page, the Chapa checkout panel, billing history, the test-mode helper, the payment return page and the receipt page. 128 strings, sheet `am-2026-12-01-billing.csv`. Plan names (Normal, Premium, Pro) are translated on screen through `billing.tier.*`; plan labels and feature lists that come from the API stay as the backend sends them, and so do `describePayment` and the PDF receipt, which are a later step. Toasts fired from effects use `lib/tx.ts` so effects keep their dependencies.
- **Update 2026-12-01 (account, wallet, notifications):** Ninth area: Account Settings, two-factor sign-in, the Wallet and the Notifications page. 87 strings, sheet `am-2026-12-01-account.csv`. Notification titles and bodies come from the backend and stay as sent. The change-password and withdraw forms now tie each label to its input, and the show/hide password and banner close buttons have accessible names. Search and Friends are the next area.
- **Update 2026-12-01 (search and friends):** Tenth area: the Search page (sort options, voice search, filters) and the Friends page with its user cards. 23 strings, sheet `am-2026-12-01-search-friends.csv`. Error states on Friends hold translation keys, so they follow the language without new effect dependencies. The Search filter button and price fields gained accessible names.
- **Update 2026-12-01 (open chat and group info):** Gap found by a sweep for hard-coded text: the open chat screen (`views/ChatRoom.tsx`, route `/messages/[id]`) and group / channel info (`views/ChatMembers.tsx`) were still English. 107 strings, sheet `am-2026-12-01-chat-room.csv`, keys `messages.room.*` and `messages.group.*` (`messages.members` is already a plain string). Every English key now has Amharic either approved or in a review sheet; what remains hard-coded is the page tours, admin / DevOps tools, showroom builder, legal pages and some smaller screens. The Terms and Privacy pages are legal text and need a qualified translator, not drafts.

### 2026-12-04 — One translation workbook per language, in `language/`

- **Status:** Accepted (owner, 4 Dec 2026: "create one folder called 'language' … under this folder create files for each language … table with two columns one for english and another one for the translated language … use international level best experience"; then "yes go ahead, prefill drafts, add oromo and tigrinya")
- **Decision owner:** Project owner
- **Decision:** Translators work in one Excel workbook per language: `language/amharic.xlsx`, `language/afaan-oromo.xlsx`, `language/tigrinya.xlsx`. Each row shows English next to the translation, with "Where it appears", a Status (only **Approved** reaches the app) and translator notes. A hidden, locked ID keeps each row tied to its key, so two identical English words with different meanings are never mixed up. English stays in `frontend-next/locales/en.json`, the single source. `npm run language:export` regenerates the workbooks and keeps translation work; `npm run language:import` loads approved rows into `locales/<code>.json` and refuses rows whose `{{placeholders}}` or `<b>`/`<a>` tags differ from the English. This follows how translation-management tools (Crowdin, Lokalise, Phrase) work: stable IDs, context, protected placeholders, review status, change detection and a glossary.
- **Replaces:** the 14 review sheets in `frontend-next/locales/review/` and `scripts/apply-locale-review.mjs`. Their Amharic drafts are now the workbook's "Draft - please check" rows.
- **Findings when building it:** 236 values in `am.json` were copies of the English, kept so the app showed English rather than a raw key. They are now drafts in the workbook and are no longer in `am.json`. The app looks the same because missing keys fall back to English. `am.json` stored "1 item" under `cart.itemCount`, a name English does not use, so the Amharic cart showed English for one item. It is now `cart.itemCount_one`. English had no singular for three showroom-wizard counts ("1 templates"), so `_one` forms were added.
- **Guard:** `frontend-next/test/i18n/languageWorkbooks.test.ts` fails when a workbook is out of step with `en.json`, or a locale file differs from its approved rows. Anyone adding English text runs `language:export` in the same pull request.
- **Consequences:** Afaan Oromo and Tigrinya start with English only; the app shows them once they are mostly translated and switched on in `lib/i18n.ts`. `exceljs` (development only, used by the scripts) brings two moderate `uuid` advisories that are not reachable from how the scripts use it. Guide: `language/README.md`.
- **Update 2026-12-04 (page tours):** The page tours (`components/PageGuide.tsx`) kept their English and Amharic text inside the component, out of reach of the workbooks and of any third language. Their 220 steps and 5 buttons now live in `locales/*.json` under `tours.*` (445 rows per workbook, area "Page tours"). Two steps no tour used (`welcome`, `feedGuestBanner`) were dropped. The existing Amharic is kept as Approved so nothing changes on screen; much of it mixes in English words ("Feedዎን ያጣሩ … Nearby፣ Following") and should be among the first rows the Amharic reviewer checks. `language:export` now also fills new rows from text already in `locales/<code>.json`.
- **Update 2026-12-15 (showroom builder, part 1 of 2):** The website builder's editor (Studio): `views/ShowroomCreate.tsx`, `components/showroom/studio/*`, the publish dialogs (`PublishBusinessDialog`, `PublishChecklistDialog`), `PhotoField`, `HoursField`, `ProductPicker`, `ShowroomDoctorPanel`, `NewsletterSignupsPanel` and the external data panels (`ExternalDataSourcePanel`, `FieldMapperPanel`, `DataSourceStatusPanel`). 320 strings under `studio.*`, area "Showroom builder (Studio)". Their Amharic drafts went straight into `language/amharic.xlsx` as "Draft - please check" with the new `npm run language:export -- --drafts am=<file.json>` option, so nothing Amharic is live until a reviewer approves it. Kept in English on purpose: the sample template text (the publish check compares against it), opening-hour day names as stored (only their labels are translated), section names in the catalogue and the content-rule topics from `lib/contentRules` (part 2). The publish checklist rows are marked "legal text, needs legal review" for the translator. `test/i18n/usedKeys.test.ts` now also checks that every `tx(key, 'English')` key exists and that its English matches `en.json`; the shared test mock renders `<Trans>` links and bold text as real elements. Part 2: the section catalogue, the published website and showroom pages, and the sample-photo credit line on template cards (`SamplePhotoCreditLine`).
- **Update 2026-12-15 (showroom builder, part 2a: sections and fields):** The section catalogue (`lib/builderSections.ts`: 51 sections, their purposes, plan notes, field labels, placeholders, hints and "Add …" buttons; 710 strings) is now translatable without changing the catalogue itself, because its keys are stored in published sites, the backend parity test reads it and the sample-text check compares against its placeholders. `lib/sectionText.ts` gives each piece a key under `builder.sections.<section>` and returns a translated copy (`lib/useLocalizedSections.ts` in components); `npm run language:sections` writes the English into `en.json`, and `test/i18n/sectionText.test.ts` fails when the two drift. Field rules (`lib/builderFieldRules.ts`) spot phone and link fields by their English label, so translated fields carry `englishLabel` and the rules keep reading it (`test/showroom/builderFormLanguage.test.tsx`). Also translated: the builder form (`components/showroom/BuilderForm.tsx`), the field-rule messages and the publish messages about sample photos and example text. Amharic: 748 drafts in the workbook, nothing live until approved. Notes for the reviewer: the drafts write example clock times in Ethiopian time ("8am–8pm" → ከጠዋቱ 2 እስከ ምሽቱ 2 ሰዓት) and some example months as Ethiopian months; brand names, prices ("250 ETB"), codes and the Share / Copy link button names stay as they are. Part 2b: the published website and showroom pages.
- **Update 2026-12-15 (showroom builder, part 2b: published website):** The words the app adds to a published business website and the showroom pages now follow the visitor's language: default section titles and buttons, empty-section notices for the owner, the product catalogue search and filters, the newsletter sign-up, the save button, before-and-after labels, licence dates, the feed announcement preview, the quote request form, the QR welcome, the owner's publish, unpublish and delete actions, the live location, opening hours, menu and offer pieces, the photo credit line and the Showrooms list (`components/showroom/SectionRenderer.tsx`, `NewPieces.tsx`, `BuilderPreview.tsx`, `LiveLocationSection.tsx`, `OwnerSiteActions.tsx`, `QRLandingModal.tsx`, `QrVisitorActions.tsx`, `SamplePhotoCreditLine.tsx`, `WhatsAppFloat.tsx`, `views/ShowroomView.tsx`, `views/Showrooms.tsx`; keys under `site.*`, workbook area "Published website (what visitors see)"). What the owner typed (titles, descriptions, prices, item names) is shown as typed. The request subject and message sent to the business (for example "Appointment request") stay in English on purpose, so the business always receives the same words; the visitor's prefilled message follows their language. Not translated yet: the sections drawn by other components (rooms, tours, classes, cars, homes and animals for sale, parcel tracking, booking and quote forms), the spotlight tab names, and dish tags and units stored with the item. Amharic: 208 drafts in the workbook, nothing live until approved (`test/showroom/siteLanguage.test.tsx` checks that untranslated words fall back to English, never a key). To reverse: revert the change; stored data is untouched.
- **Update 2026-12-30 (showroom builder, part 3: section blocks):** The section blocks a published website draws with their own components now follow the visitor's language too: rooms and car or machine hire (`components/rooms/RoomsSection.tsx`, `BookingSheet.tsx`), tours (`components/tours/*`), catering and event requests (`components/food/CateringSection.tsx`; the event kinds are shown translated, the stored values stay English), classes, enrolment and school applications (`components/education/*`, including `LearnerFields`, which the appointment sheet also uses), the quote and job application forms (`components/professional/*`), cars, homes and animals for sale with their enquiry forms, parcel tracking (status labels translated by status, falling back to the English the API sends), the tile box counter and the farm forms (`components/transport/*`, `components/construction/*`, `components/agriculture/*`), and the shared "To send, add …" hint under every form (`components/ui/MissingHint.tsx`, with the Amharic list separator ፣). Keys under `site.*` (`site.tours`, `site.rooms`, `site.catering`, `site.booking`, `site.classes`, `site.schedule`, `site.enrol`, `site.school`, `site.quoteForm`, `site.job`, `site.vehicles`, `site.homes`, `site.animals`, `site.farm`, `site.track`, `site.tiles`, `site.enquiry`, `site.missing`, `site.form`). As before, what the owner typed is shown as typed, and what is sent to the business (request and enquiry text, budget bands, the "Event" title of an order) stays English. Amharic: 346 drafts in the workbook, nothing live until approved; the parent's consent (`site.enrol.consent`) and the confidentiality note (`site.quoteForm.confidential`) are marked "legal text, needs legal review". Note for the reviewer: one example date uses an Ethiopian month and year ("For example: September 2027" → መስከረም 2020). Still English: the shared trip, job and farm detail fields inside the quote form (`TripFields`, `JobFields`, `FarmFields`), and text built in `lib/` (farm availability and unit names in `lib/agriculture.ts`, day formatting in `lib/roomDates.ts`, class prices in `lib/education.ts`, `lib/professional.ts`). Tested by `test/showroom/sectionBlocksLanguage.test.tsx`. To reverse: revert the change; stored data is untouched.
- **Update 2027-01-01 (new sections, design options, plan page):** 581 drafts for the empty rows of `builder`, `studio`, `site`, `billing`, `showroomWizard`, `spotlight` and related groups, and 54 older drafts corrected whose English had changed (plan levels, price, "seller" → "business") or that called the feed "food". `scripts/language/export.mjs` now marks such a draft "English changed - please check". Terms used: plan እቅድ, Free ነፃ, Premium ፕሪሚየም, Pro ፕሮ, loyalty card የታማኝነት ካርድ, stamp ማህተም, membership አባልነት, waiting list የተጠባባቂ ዝርዝር, version ስሪት, Undo ቀልብስ. Still English because the words are in the code: Studio's "Sections" and "Edit" tabs, "(done)" in its steps, and the plan feature lists the server sends. A native speaker should read the drafts.

### 2026-12-04 — Backups go to a private bucket of their own; sign-in limits are shared across instances

- **Status:** Accepted (owner, 4 Dec 2026: "start with backups and rate limits")
- **Decision owner:** Project owner
- **Decision:**
  - **Backups (TD-022):** database dumps are stored only in a separate private R2 bucket (`BACKUP_R2_BUCKET_NAME`), ideally with a token limited to that bucket. The uploads bucket (`R2_BUCKET_NAME`) is public through `R2_PUBLIC_URL`, and dumps have guessable timestamp names, so `backend/scripts/backup-database.js` refuses it. A dump kept only on local disk is recorded as `not_durable`, so the stale-backup alert keeps firing. Retention deletes dumps older than `BACKUP_RETENTION_DAYS` but always keeps the newest 3. A run claim in `app_settings` stops two instances dumping at once.
  - **Rate limits (TD-026):** the sign-in, sign-up, password, MFA and coupon limiters keep their counts in Redis by default (`RATE_LIMIT_STORE=auth`), so they hold across instances. They fall back to per-instance memory when Redis is missing or over quota, never to an error or to no limit. The global `/api` limiter stays per instance unless `RATE_LIMIT_STORE=all`, to protect the Upstash free-tier quota.
- **Consequences:** The owner must create the private bucket and set the variables on Render (`docs/operations/BACKUPS.md`). If R2 uploads were ever configured, any `backups/` objects already in the public uploads bucket must be deleted. Code: `backend/lib/rateLimitStore.ts`, `backend/index.ts`, `backend/scripts/backup-database.js`; tests: `backend/test/rateLimitStore.test.js`, `backend/test/backupDatabase.test.js`.

### 2026-12-04 — Frontend error tracking: errors only, loaded when idle, no IP or replay

- **Status:** Accepted (owner, 4 Dec 2026: "do the error tracking next")
- **Decision owner:** Project owner
- **Decision:** The Next.js app reports errors to Sentry with `@sentry/nextjs` (TD-011). In the browser the SDK is loaded after the page is idle, not in the first-load script, so slow mobile connections are not delayed (about +2 KB instead of +66 KB gzipped). Errors before then are buffered. By default only errors are sent: performance tracing and Session Replay are left out of the bundle, and tracing can be brought back with `SENTRY_ENABLE_TRACING=true`. Events carry the user id only. Sentry's automatic collection of IP addresses, cookies, request bodies and local variables is turned off, and the existing URL scrubbing (`lib/redact.ts`) still applies. Nothing is sent without a DSN.
- **Consequences:** The owner sets `NEXT_PUBLIC_SENTRY_DSN` on Vercel (and, for readable stack traces, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`), and turns on "Prevent Storing of IP Addresses" in the Sentry project. An error in the first second or two of a page load is sent slightly later. Code: `frontend-next/lib/sentry.ts`, `instrumentation-client.ts`, `instrumentation.ts`, `next.config.ts`; test: `frontend-next/test/sentryOptions.test.ts`.

### 2026-12-05 — Redis TLS certificates are verified by default

- **Status:** Accepted (owner, 5 Dec 2026: "all of it", approving the two security follow-ups from the documentation audit)
- **Decision owner:** Project owner
- **Decision:** The main Redis client now verifies `rediss://` server certificates by default, like the database and the Socket.IO adapter already did. Both Redis clients use one helper, `redisTlsOptions` in `backend/lib/redis.ts`, and turn verification off only when `REDIS_TLS_REJECT_UNAUTHORIZED=false`. Before this, the main client verified only when the variable was exactly `true`, so an unset variable encrypted traffic without authenticating the server.
- **Consequences:** Upstash has valid certificates, so no setting is needed on Render. A Redis server with a self-signed certificate now fails the TLS handshake: the client logs errors and keeps retrying, and Redis-backed features fall back where they handle Redis errors (for example the rate-limit store uses per-instance memory), until the certificate is replaced or the variable is set to `false`. The second follow-up, an Origin check on the cookie routes, needed no change: `requireTrustedOrigin` already guards `/api/auth/refresh`, `/logout`, `/logout-all` and `/demo`. Test: `backend/test/redisTls.test.js`.

### 2026-12-07 — Owners can delete a business; billing receipts and orders are kept

- **Status:** Accepted (owner, 7 Dec 2026: "how can this user delete this business website … check all and fix them all"; then "allow the delete with the receipts in the database")
- **Decision owner:** Project owner
- **Decision:** Edit Business (`/business/edit?id=…`, reached from "Business settings" on the profile's business view) has a "Delete this business" section. The owner types the business name to confirm. `DELETE /api/businesses/:id` deletes the business and its website (showrooms cascade), archives its products, and keeps:
  - **orders** — `migrate94` makes `orders.business_id` `ON DELETE SET NULL` (before, any business that had an order could not be deleted);
  - **billing receipts**, including for paid plans — `migrate95` makes `subscription_payments.business_id` nullable and `ON DELETE SET NULL` and stores the business name on the receipt. The payer can still open the receipt. Unfinished checkouts are marked `expired`; if Chapa confirms one anyway, it is recorded as paid with a receipt and `failure_reason = 'business_deleted: refund due'`, and an error is logged so the payment can be refunded by hand.
- **Consequences:** time left on a deleted business's plan is not refunded; the confirmation dialog says so. *(Corrected 2027-01-01, owner: "fix the refund wording": the published Refund Policy gives a full refund within 14 days of paying or renewing, on request, and the windows now say so. Nothing is refunded automatically. The 14-day rule itself is still Proposed, 2026-12-09.)* Billing history (`GET /api/subscriptions/payments`) is listed per business, so receipts of deleted businesses are listed per payer instead (`GET /api/subscriptions/payments/deleted-businesses`, "Receipts from deleted businesses" on the plan page, added 2026-12-08).
- **Related fixes:** the owner's own business and website lists were sent with `Cache-Control: max-age=15, stale-while-revalidate=30`, and the business list was never invalidated, so a new or renamed business stayed missing from the profile for up to 45 s — the likely cause of owners creating the same business twice. Those lists are now `no-store` for the owner and invalidated on change; `POST /api/businesses` also answers a same-owner, same-name create within 2 minutes with the existing business.
- **Code/tests:** `backend/routes/businesses.ts`, `backend/routes/showrooms.ts`, `backend/routes/subscriptionsEtb.ts`, `backend/lib/subscriptionPayments.ts`, `backend/db/migrate94.js`, `backend/db/migrate95.js`, `frontend-next/components/business/DeleteBusinessSection.tsx`; `backend/test/db/businessDelete.db.test.js`, `backend/test/db/subscriptionPayments.db.test.js`, `frontend-next/test/business/deleteBusiness.test.tsx`.
- **Amended 2026-12-08:** direct deletion by the owner applies only to a fresh business; see the next entry.

### 2026-12-08 — An active business is closed through a reviewed deletion request with a customer announcement

- **Status:** Accepted (owner, 8 Dec 2026: "once this user start to sell product and service to there customers … this business owner should apply to the deletion service to the nodbusiness"; "the owner fill form to notify or announce to their customers"; points 2–5 "as per your recommendation")
- **Decision owner:** Project owner
- **Decision:**
  - A business is **fresh** while it has no customer activity: no orders (by business or product), reviews (business or product), products/services/rooms/jobs/courses listed (any status), paid plan, messages from customers, newsletter subscribers, wishlist saves, partnerships, API keys or webhooks (`backend/lib/businessDeletion.ts`, `businessActivity`). Having been published does not count. Followers do not count: follows belong to the owner's account, not to one business.
  - The owner deletes a fresh business directly. For any other business `DELETE /api/businesses/:id` answers `409 BUSINESS_ACTIVE`, and the owner applies with `POST /api/businesses/:id/deletion-requests`: a reason, details for the team, and — in the same form — the announcement title and message for customers, with an explicit agreement that it is sent. One open request per business.
  - The Nodbusiness team reviews in Admin → Deletions. **Approve** is refused while any order is pending, paid or processing. Approval starts a **30-day closing period**: products are archived, rooms are switched off, the announcement is sent as a notification to every customer with an account (buyers, reviewers, people who messaged the business or saved its products, newsletter subscribers with an account), and the website and business profile show it. A scheduled job (`business-deletions`, every 15 minutes) deletes the business when the period ends, unless an order is still unfinished. **Reject** requires a note, which the owner sees. The owner can withdraw a pending request.
  - Admins keep direct deletion for moderation; deleting someone else's business is audit-logged.
- **Consequences:** an owner can no longer remove a business that has customers without the team's review; the announcement reaches customers who have an account (anonymous visitors see it on the website). Orders and receipts are kept as in the 2026-12-07 entry.
- **Code/tests:** `backend/db/migrate96.js`, `backend/lib/businessDeletion.ts`, `backend/routes/businesses.ts`, `backend/routes/admin.ts`, `backend/routes/internalJobs.ts`, `.github/workflows/scheduled-jobs.yml`; `frontend-next/components/business/DeleteBusinessSection.tsx`, `frontend-next/components/business/ClosingNotice.tsx`, `frontend-next/components/admin/BusinessDeletionsPanel.tsx`; `backend/test/db/businessDelete.db.test.js`, `frontend-next/test/business/deleteBusiness.test.tsx`, `frontend-next/test/business/closingNotice.test.tsx`.

### 2026-12-09 — This app is the pre-launch reference; free options first; agents decide on the owner's behalf

- **Status:** Accepted (owner, 9 Dec 2026: "as long as it … cost always use free option in any situations because this app is only work as for development team, testing team … the main production app is the exact clone of this app … in every decision make research … from the most similar and most related platform behalf of me")
- **Decision owner:** Project owner
- **Decision:**
  - This repository and its deployment are the **pre-launch reference app** for the development and testing teams. Production will be an exact clone. Every change is built to production standard: security, privacy, legal, performance, scalability, reliability, health and observability.
  - **Free first:** when an option costs money, use the free option. If none meets the need, build the best free alternative and record the gap and the paid option here. Agents never buy or sign up for anything.
  - **Agents decide open product, security, privacy and legal questions** on the owner's behalf. Each decision rests on researched best practice, the applicable law and how the most similar platforms handle it, and is recorded here as "Decided by agent on the owner's behalf", with its sources, the options rejected and how to reverse it.
  - Actions only the owner can take (live secrets, provider account settings, payments) stay with the owner; agents prepare them and list the exact steps. Legal and policy texts record that a lawyer should review them before the production clone launches.
- **Consequences:**
  - The 2026-12-09 audit's cost findings change meaning. Free hosting tiers (Vercel Hobby, Render free, Supabase free) are acceptable here: Vercel's Hobby plan is limited to non-commercial use, and this deployment is internal. The paid upgrades in the audit roadmap (T1) move to the production clone's launch checklist.
  - GitHub branch protection on a private repository needs a paid plan. The free alternative is to keep CI strict and run the same checks before merge; the paid option is recorded for the production clone.
  - `AGENTS.md` carries these instructions so every agent session starts with them.
- **Related documentation:** `AGENTS.md` (Owner's standing instructions), `audit-report/08-ROADMAP.md`.
- **Amended 2026-12-09 (owner: "don't change or remove anything … add as more optional … keep `ask when a decision is unspecified` … helps to me to know and engage with each tasks"):** the existing rule to stop and surface unspecified decisions stays as written. These instructions are added on top of it: agents bring the owner a researched recommendation instead of a bare question; work that cannot wait uses the recommended option only when it is easy to reverse, recorded as **Status: Proposed (owner to confirm)**, with no deletion or move of existing content; and agents keep the owner informed at every step. The "decide on the owner's behalf" wording above is replaced by this.

### 2026-12-09 — Generated documentation: what to keep (docs/log-report, docs/Production, docs-sync)

- **Status:** Accepted (owner, 9 Dec 2026: "Accept all", recommended option C). Earlier status: Proposed.
- **Amended 2026-12-10:** these steps were carried out on 9 Dec (commit `c967a7e0`, merged in #336) before the owner's rule "don't delete anything unless I ask". Every removed file is still in Git history and can be restored from the parent of that commit. Whether to restore them (all, only the pages, or not) is open for the owner (see the 2026-12-10 entry). The remote `docs-sync` branch is kept.
- **Proposed by:** agent, after research, under the owner's standing instructions of 2026-12-09
- **Context (measured 2026-12-09):**
  - `docs/log-report/` has 862 pages, one per commit, that restate `git show --stat` and the first lines of the message. 179 of the index rows are merge commits that duplicate their branch commits. The newest report covers commit `34e9490a1` (2026-11-24). The 91 commits on `main` after it (69 without merges) have none.
  - `docs/Production/` has 779 pages. About 142 are hand-written notes. 621 are generated placeholders ("narrative pending curation", line count and source path only). 45 describe deleted files. Endpoint tables in route pages are copied from the API catalogue and drift: `npm run production:sync:check` reports 88 pending changes.
  - `.github/workflows/docs-sync.yml` regenerated all of this after every green CI run on `main` and force-pushed it to the `docs-sync` branch. `main` is protected, so the output reaches it only through a pull request that someone opens by hand. The last merge was #281 on 2026-11-24.
- **What best practice says:**
  - Reference must match the machinery. Generating it from the code is the way to keep it accurate. ([Diátaxis, Reference](https://diataxis.fr/reference/))
  - Keep minimum viable documentation, update the docs in the same change as the code, and delete dead documentation; when unsure, default to deleting. ([Google documentation guide, Best practices](https://google.github.io/styleguide/docguide/best_practices.html))
  - Docs as code: the same tools as code, including version control, review and automated tests in CI. ([Write the Docs, Docs as Code](https://www.writethedocs.org/guide/docs-as-code/))
  - One source of truth per fact; link to it instead of copying. ([GitLab Documentation Style Guide](https://docs.gitlab.com/development/documentation/styleguide/))
  - A changelog is curated for people; do not dump git logs into it. ([Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/))
- **Options:**

  | Option | For | Against |
  |---|---|---|
  | A. Keep everything and fix the bot (auto-merge its pull request, or push straight to `main`) | No content lost | Needs a protection bypass or a token that can push to `main`. It keeps 621 placeholders that look like documentation and a per-commit log that duplicates git. Uses Actions minutes on every merge |
  | B. Generate in the same pull request: run `production:sync --check` and `log:sync` in CI | Always fresh | Forces a placeholder page for every new file and a log page for every commit: more noise, and more friction on every pull request |
  | **C. Recommended: keep only generated reference that CI verifies; delete the rest** | One home per fact. The API reference stays fresh and checked. About 1,500 fewer files to search and clone | Loses the per-commit pages (git and pull requests hold the same facts). The 142 notes become frozen until the restructure moves them next to the code |
  | D. Delete `docs/Production/` entirely, the notes included | Simplest | Loses the only written "why" for some modules |

- **Recommendation: option C.**
- **Done now (additive, easy to reverse):**
  - `ci.yml` (docs-freshness job): a new step regenerates `docs/backend/API_REFERENCE.md` and `openapi.json` and fails a pull request whose committed copy differs (the `Generated:` date line is ignored).
  - `docs-sync.yml`: the automatic trigger is paused; manual runs (`workflow_dispatch`) only. The old trigger is kept in a comment.
  - Honest status banners in `docs/log-report/README.md` and `docs/Production/README.md` (NB-146): what each folder holds, that it is generated, and how fresh it is.
  - `backend/lib/scorecard.ts`: the admin readiness scorecard no longer reports these trees as "pass".
  - Updated `docs/README.md`, `docs/infrastructure/CI_CD_PIPELINE.md` (§7, docs-sync section) and the `project-brain/README.md` register.
  - **To reverse:** revert the commit.
- **Steps once the owner approves option C:**
  1. Remove `docs/log-report/` and `scripts/generate-task-report.cjs`, and the `log:sync` script in the root `package.json`.
  2. Remove the generated placeholders and the pages for deleted files: every file under `docs/Production/` that contains `AUTO-STUB`, `narrative pending curation`, `GROUPED-STUB` or `**HISTORICAL**` (634 files on 2026-12-09), plus `docs/Production/frontend-next/api.md` (the root `frontend-next/api/` folder no longer exists). Regenerate `docs/Production/INDEX.md` for the 142 remaining notes.
  3. In the 41 route notes, replace the `### Endpoints (N)` table with a link to `docs/backend/API_REFERENCE.md`.
  4. Rewrite `docs/Production/README.md` as "frozen module notes; code wins; do not add pages". Keep the folder exempt from the freshness gate except its README (`scripts/docs-freshness.mjs`, `GENERATED`).
  5. Remove `scripts/production-docs-sync.cjs` and `.github/workflows/docs-sync.yml`. Remove the `production:sync` and `production:sync:check` scripts and the `docs-sync.yml` line in `ci.yml` `paths-ignore`. Delete the remote `docs-sync` branch.
  6. Stop committing `docs/DOCS_FRESHNESS.md`: untrack it, add it to `.gitignore`, and keep `npm run docs:freshness` for local reports.
  7. `backend/lib/scorecard.ts` and `frontend-next/views/Scorecard.tsx`: remove the `prodDocs` and `logReports` signals and the two tiles.
  8. Update the remaining mentions: `docs/README.md`, `docs/infrastructure/CI_CD_PIPELINE.md`, `docs/infrastructure/COST_BREAKDOWN.md` (line 21), `docs/operations/DEPLOYMENT.md` (line 29) and the `project-brain/README.md` register.
  9. Later: add a curated root `CHANGELOG.md` at release time (`audit-report/07-TARGET-DOCS-STRUCTURE.md` §4), and move the 142 notes into module header comments (§3.3).
  10. Check the result:
      - `node scripts/docs-freshness.mjs --changed origin/main`;
      - a search for links into the removed paths (none at 2026-12-09 outside `audit-report/`, `note/` and this file);
      - in `backend/`: `npm run docs:api` and `npx jest __tests__/openapi __tests__/generateApiDocs`.
- Carried out 2026-12-09: steps 1–8 and 10. Removed `docs/log-report/` (862 files), `scripts/generate-task-report.cjs`, `scripts/production-docs-sync.cjs`, `.github/workflows/docs-sync.yml` and the `log:sync`, `production:sync` and `production:sync:check` scripts; removed 634 placeholder/historical pages and `docs/Production/frontend-next/api.md`, leaving 142 notes with a regenerated `INDEX.md` and a "frozen" README; the 41 route notes now link to `docs/backend/API_REFERENCE.md` instead of copying endpoint tables; `docs/DOCS_FRESHNESS.md` is untracked and git-ignored; `docs/Production/` (except its README) stays exempt from the freshness gate and its links are now checked as normal docs; scorecard signals, checks and tiles removed (new tests `backend/__tests__/scorecard.test.ts`, `frontend-next/views/__tests__/Scorecard.test.tsx`); mentions updated in `ci.yml`, `docs/README.md`, `CI_CD_PIPELINE.md`, `COST_BREAKDOWN.md`, `ENVIRONMENT_VARIABLES.md` (`LOG_BASE_COMMIT` row), `PRODUCTION_READINESS_SCORECARD.md`, a research note and the `project-brain/README.md` register (`DEPLOYMENT.md` had no mention left). Still open: delete the remote `docs-sync` branch (owner; agents do not push) and step 9 (later).

### 2026-12-09 — Business-confidential documents (investor, patent, people, finance) in the code repository

- **Status:** Accepted (owner, 9 Dec 2026: "Accept all", option C). The folders are removed only after the owner confirms the export to private storage. Earlier status: Proposed.
- **Amended 2026-12-10 (owner: "as long as i ask you don't delete anything or try to remove so keep it"):** the folders **stay in the repository**. The removal steps below are not carried out unless the owner asks for them. The "Confidential: do not copy to the production clone" notices stay. The owner may still copy them to private storage; that is no longer a step before anything else.
- **Proposed by:** agent, after research, under the owner's standing instructions of 2026-12-09
- **Context:**
  - The repository holds four business-confidential folders:
    - `docs/investor/` (16 files): cap table, valuation, negotiation positions.
    - `docs/patent/` (11): unfiled patent drafts, and a trade-secret register that says "CEO + 1 Lead Engineer only".
    - `docs/people/` (9): compensation bands, equity plan, org chart.
    - `docs/finance/` (3): projections, a projected cap table, funding rounds, tax and entity structure.
  - Every collaborator, CI job and coding agent can read the repository. The production app will be cloned from it, so anything here is copied there, with its full history.
  - No code, test or CI job reads these files.
  - NB-188 is already done (commit `e2dcba66`): three patent drafts and the filing package were labelled "Attorney-Client Privileged" or "Attorney Work Product", although no attorney prepared or reviewed them. They now read "founder draft, not privileged".
- **What the sources say:**
  - Trade-secret protection depends on the owner having "taken reasonable measures to keep such information secret" ([18 U.S.C. § 1839(3)](https://www.law.cornell.edu/uscode/text/18/1839)). A register readable by every collaborator weakens that. A lawyer should confirm the equivalent under Ethiopian law before the production clone launches.
  - Deleting a file leaves it in history. Removing it everywhere takes a history rewrite (git-filter-repo `--sensitive-data-removal --invert-paths`), a force-push, GitHub Support to purge cached views and pull-request refs, and a re-clone by every collaborator ([GitHub Docs, Removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository); [git-filter-repo](https://github.com/newren/git-filter-repo)).
  - A repository created from a template starts with a single commit, while a fork includes the entire history ([GitHub Docs, Creating a repository from a template](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template)).
  - `audit-report/07-TARGET-DOCS-STRUCTURE.md` §1.4 places business-confidential material outside the code repository.
- **Options:**

  | Option | For | Against |
  |---|---|---|
  | A. Keep the files with "Confidential" banners | No work; nothing lost | Banners do not limit who can read them; every clone copies them, the production one included |
  | B. Encrypt them in place (git-crypt or similar) | Stay next to the code | Key management for one person; ciphertext and full plaintext history still go to every clone |
  | **C. Recommended: move them to the owner's private storage, leave one pointer page, and create the production repository without history** | Only the people who need them can read them; nothing confidential reaches production; free | The owner must export the files and keep the private copy current |
  | D. Option C plus rewriting this repository's history | Removes them from this repository too | Irreversible; changes every commit SHA under open branches; needs a force-push and GitHub Support |

- **Recommendation: option C now; option D optional, when no branches are open.**
- **Done now (additive):**
  - A "Confidential: do not copy to the production clone" notice under the title of all 39 files.
  - The same note in the `docs/README.md` folder table and in the `project-brain/README.md` register.
  - **To reverse:** revert the commit.
- **Steps once the owner approves option C (all free):**
  1. **Owner:** copy `docs/investor/`, `docs/patent/`, `docs/people/` and `docs/finance/` to private storage that only the people who need them can open. Examples: the owner's own cloud drive with sharing off, or a separate private GitHub repository with no other collaborators.
  2. **Agent:** remove the four folders. Add `docs/CONFIDENTIAL_MATERIAL.md`, one pointer page that covers:
     - what was there and where it lives now;
     - the facts other pages rely on: no patents filed; subscriptions-only revenue (`backend/lib/subscriptionPlans.ts`); the people docs are templates;
     - the open owner decisions: equity-issuing entity (`docs/DOCUMENTATION_AUDIT.md` O-10) and investor figures (NB-028);
     - how to restore the files from the parent of the removal commit with `git archive`.
  3. **Agent:** repoint the references to these folders:
     - links: `docs/strategy/AI_ML_STRATEGY.md:79`, the four rows in `docs/README.md`;
     - path mentions: `docs/strategy/LAUNCH_PREPARATION_GUIDE.md:1165`, `docs/strategy/GO_TO_MARKET_STRATEGY.md:147`, `docs/legal/PRE_LAUNCH_PROTECTION.md:13`, `docs/architecture/CURRENCY_AND_COMMISSION.md:70`.

     Then update the `project-brain/README.md` register.
  4. **Owner:** create the production repository **without this history**. From a clean checkout of the commit to ship, export a plain tree (`git archive --format=tar <commit>`), extract it to a new folder, then initialise a new repository there, make one initial commit, add the new private remote and push. Alternatively, mark this repository as a template in its GitHub settings and use "Use this template". Never fork or mirror-clone it for production. If the production repository is created before step 2, leave the four folders out of the export.
  5. **Owner, optional (option D):** with no open pull requests, take a fresh mirror clone and run `git filter-repo --sensitive-data-removal --invert-paths --path docs/investor/ --path docs/patent/ --path docs/people/ --path docs/finance/` (git-filter-repo 2.47 or later). Then:
     - add the pointer page from step 2 back;
     - force-push the mirror;
     - ask GitHub Support to purge cached views and pull-request refs;
     - have every collaborator re-clone.

     Short quotations of these files also appear in `audit-report/`, `DOCS_AUDIT_REPORT.md` and `docs/log-report/`. Search for "cap table" and "TRADE_SECRET" first.
  6. **Owner:** keep the trade-secret register where only the people it names can open it, and have a lawyer confirm the "reasonable measures" under Ethiopian law before launch.

### 2026-12-09 — One environment reference, checked in CI; one deploy-and-rollback procedure

- **Status:** Accepted (owner, 9 Dec 2026: "Accept all"). Earlier status: Proposed.
- **Decision owner:** Project owner (proposed by the operations-docs agent)
- **Problem:** environment variables were documented in four places and the deploy procedure in three; the copies disagreed (audit NB-158, NB-159, NB-168). Rollback steps told people to `git revert … && git push origin main` or push an empty commit (NB-099), which bypasses review and, for a docs-only or empty commit, does not even start CI. The GitHub `DATABASE_URL` secret was described as both the 6543 transaction pooler and the direct 5432 host (NB-016).
- **Proposal:**
  - `docs/operations/ENVIRONMENT_VARIABLES.md` is the single reference for backend, frontend, script and workflow variables. `scripts/check-env-reference.cjs` (run as a backend Jest test and as a step in the CI docs job) fails on drift in either direction, on workflow secrets missing from the reference, and on dead names in `.env*.example` / `render.yaml`. Provider-injected names (`RENDER_GIT_COMMIT`, `VERCEL_*`, `NEXT_RUNTIME`, `CI`) sit on a commented allow-list.
  - `docs/operations/DEPLOYMENT.md` is the single deploy, migration and rollback procedure. The old copies (`DEPLOYMENT_VARIABLES.md`, `GITHUB_SECRETS_SETUP.md`, `GITHUB_SECRETS_COPY_PASTE.md`, `docs/infrastructure/DEPLOYMENT_GUIDE.md`) keep their paths as pointers that say what moved where.
  - Rollback order: (a) Render dashboard **Rollback** to a previous deploy (free plan: the two most recent previous deploys); (b) Vercel **Instant Rollback** (Hobby: the immediately previous production deployment only), then **Undo Rollback** once fixed, because Vercel stops assigning the domain to new production deploys after a rollback; (c) a revert pull request with an expedited review. Never push to `main`. Migrations are forward-only and must keep the previous app version working (expand → migrate → contract), so an app rollback never needs a schema rollback.
  - The GitHub `DATABASE_URL` secret is the Supabase **session pooler (port 5432)**: `migrate-all.js` holds a session-level `pg_advisory_lock`, which a transaction pooler cannot keep, and the direct host is IPv6-only (GitHub runners have no IPv6). Render keeps the 6543 transaction pooler (`render.yaml`). **Conflict to confirm:** `backend/.env.production.example` and `DEMO_WORKSPACE_DEPLOYMENT.md` advise the session pooler for the Render runtime too; the reference follows `render.yaml` (6543) and does not change it.
- **Sources:** Render rollbacks https://render.com/docs/rollbacks and https://render.com/articles/how-to-rollback-a-broken-deployment-quickly ; Vercel Instant Rollback https://vercel.com/docs/instant-rollback and CLI https://vercel.com/docs/cli/rollback ; Supabase connection modes https://supabase.com/docs/guides/database/connecting-to-postgres (checked 2026-12-09 through search results; the provider pages could not be fetched from this session).
- **Options rejected:** keeping several copies with "keep in sync" notes (they drifted within weeks); a revert pushed to `main` as the primary rollback (slower than the platform rollback, skips review); paid plans for longer rollback history (free-first; listed in DEPLOYMENT.md § Production clone checklist).
- **How to reverse:** remove the "Environment variable reference" step from `.github/workflows/ci.yml` and `backend/__tests__/envReference.test.ts`; restore the old file contents from git history.
- **Owner actions:** check that the GitHub `DATABASE_URL` secret (repository or `production` environment) is the session pooler URL on port 5432; confirm the Render runtime URL choice above.

### 2026-12-09 — Storage backup: daily copy of Supabase Storage to the private R2 bucket

- **Status:** Accepted (owner, 9 Dec 2026: "Accept all"); stays off until the owner adds its GitHub secrets. Earlier status: Proposed.
- **Decision owner:** Project owner (proposed by the operations-docs agent)
- **Problem:** Supabase database backups do not include Storage objects, and the free plan has no restorable database backups at all. Identity documents, receipts and every uploaded image had no backup (audit NB-017, High); the docs claimed otherwise.
- **Proposal:** `backend/scripts/backup-storage.js` run daily by `.github/workflows/storage-backup.yml`. It copies new or changed objects of `SUPABASE_BUCKET`, `PRIVATE_SUPABASE_BUCKET` and `RECEIPTS_SUPABASE_BUCKET` to `storage/<bucket>/` in the existing private backup bucket (`BACKUP_R2_BUCKET_NAME`). Files deleted in Supabase are moved to `storage-deleted/<date>/` and purged after `BACKUP_RETENTION_DAYS` (14), matching the database dumps: a mistaken delete is recoverable for two weeks, and erased personal data (GDPR Art. 17, Ethiopian Personal Data Protection Proclamation No. 1321/2024) leaves the backup within the same bounded window. It refuses to soft-delete more than half of a bucket's copies in one run. Without its secrets the workflow only warns. Cloudflare R2's free tier (10 GB-month) covers the current data.
- **Options rejected:** accept the risk and document it only (the High finding stays open); a pure mirror without soft delete (a bad delete propagates within a day); dated full snapshots (multiplies storage beyond the free tier); running it inside the backend through the internal jobs endpoint (no new GitHub secrets, but loads the 512 MB free Render instance with file transfers and touches files owned by other work); Supabase Pro (paid, and still excludes Storage).
- **How to reverse:** delete `.github/workflows/storage-backup.yml` (or leave its secrets unset) and remove the `storage/` and `storage-deleted/` prefixes from the backup bucket.
- **Owner actions:** add the GitHub secrets listed in `docs/operations/BACKUPS.md` § Storage files, with an R2 token that can write the backup bucket; run the workflow once with *dry run*, then for real.

### 2026-12-09 — Staging email uses a real free provider

- **Status:** Accepted (owner, 9 Dec 2026: "Accept all"). Earlier status: Proposed.
- **Decision owner:** Project owner (proposed by the operations-docs agent)
- **Problem:** the staging guide said to leave email unset so messages are logged; with `NODE_ENV=production` the mailer refuses to log and sign-up fails (audit NB-019).
- **Proposal:** staging keeps `NODE_ENV=production` and sends through a separate Gmail account with an App Password (free, any test inbox, same transport as production). Alternatives documented in `docs/operations/STAGING_PREVIEWS.md` § Email on staging: an email-capture sandbox (Mailtrap free: about 50 test emails a month, https://mailtrap.io/pricing/) or Resend with a verified domain.
- **Options rejected:** an `EMAIL_TRANSPORT=console` flag in the app (a code path that logs one-time codes in a production-mode server is an account-takeover risk if it is ever set on production); `NODE_ENV=development` on staging (turns off production security checks).
- **How to reverse:** edit the staging table in `STAGING_PREVIEWS.md`; nothing in code depends on it.

### 2026-12-09 — Legal texts and community guidelines aligned with the code (Part G)

- **Status:** Accepted (owner, 9 Dec 2026: "Confirm all"). Factual corrections applied. The choices listed under "Proposed" were confirmed; item 3 (appeal route) is superseded by the App batch decision 3 (in-app appeal, 180 days). A lawyer should review every changed text before the production clone launches.
- **Decision owner:** Project owner (agent prepared the change and the recommendations)
- **Findings:** audit NB-024, NB-025, NB-027, NB-030, NB-031, NB-117, NB-118, NB-119, NB-123, NB-124, NB-127 (`audit-report/06-FINDINGS-REGISTER.md`).
- **Factual corrections (the texts said things the product does not do):**
  - In-app Privacy Policy (`frontend-next/views/ServiceAgreement.tsx`) now lists the data the code collects: ID document and selfie (verification), receipts, phone and delivery address, live location, Telegram chat ID, security logs with IP (NB-024); and one provider list built from code and environment variables, including Upstash, Cloudflare R2 and Workers AI (the post/message classifier in `backend/lib/clef.ts`), Resend or Gmail, the configured AI provider (code default OpenAI), push services, Telegram and YouTube. Cloudflare is no longer described as a proxy in front of the API (NB-031). The single list is `docs/legal/PRIVACY_POLICY.md` §4.1; `DPA_TEMPLATE.md` and `GDPR_AUDIT.md` follow it. "Marketing emails (only with opt-in)" was removed: no marketing email exists.
  - Cookie tab lists `refresh_token`, `nb_auth` and the demo cookies, as `docs/legal/COOKIE_POLICY.md` does; `access_token` (never set) and `_vercel_jwt` are gone (NB-123).
  - Seller Agreement (in-app and `docs/legal/SELLER_AGREEMENT.md`): "Pending payouts will be held during investigation" and "admin decision is final" removed; Nodbusiness never holds funds (decision 2026-10-16), has no dispute tool and does not approve refunds for sellers. It may warn, restrict or suspend, and the seller can appeal (NB-027).
  - Developer placeholders ("the safety contact (`CONTACT_EMAIL` in …)") replaced by nodbusinesses@gmail.com in user-facing docs (NB-118); addresses on the unregistered `nodbusiness.app` removed (NB-119).
  - Moderation is described as built: automatic text check, human review of reports, remove / warn / suspend with a reason notification (`backend/lib/moderation.ts`), appeals by email; no in-app appeal or portal is promised.
- **Added:** a public Community Guidelines page (`/community-guidelines`, `frontend-next/views/CommunityGuidelines.tsx`, source text `docs/trust-safety/COMMUNITY_STANDARDS.md`), also a Service Agreement tab, linked from the landing footer, Privacy & Security settings and the report dialog (NB-117); a Refund Policy tab from `docs/legal/REFUND_POLICY.md` (NB-127). Each tab shows its own "Last updated" date (`POLICY_DATES` in `frontend-next/lib/legalIdentity.ts`).
- **Proposed (owner to confirm) (answered 9 Dec 2026, see "Owner answers on the Proposed items of the docs and app batches"):**
  1. **Retention schedule** (NB-025), one schedule in the app and in `PRIVACY_POLICY.md` §9: account deleted/anonymised at once on deletion; content and messages until deleted; ID documents until account deletion (owner decision 2026-11-06 kept); orders, receipts and plan payments **10 years**; reports **2 years**; security/audit logs and internal events **1 year**; server logs up to 30 days; error reports up to 90 days; backups **14 days**. Why: the code already deletes on request and keeps backups 14 days; the Federal Tax Administration Proclamation No. 983/2016 requires records for at least 5 years from the declaration, or the Commercial Code period if longer, which we could not confirm, so 10 years covers both; 1 year for security logs follows PCI DSS 10.5.1; 2 years for reports keeps repeat-abuse history. Rejected: the 7-year figure (no Ethiopian source), "account + 90 days" and 30-day backups (contradict the code), keeping logs and reports indefinitely (storage limitation, GDPR Art. 5(1)(e)). **Gaps where the code keeps data longer** (no purge job yet): orders/receipts/plan payments past 10 years; `reports` past 2 years; `audit_logs` and `telemetry_events` past 1 year; `audit_logs.actor_email` survives account deletion. Not built here; to be scheduled as backend work.
  2. **Governing law and venue** (NB-124): Ethiopian law, courts of Addis Ababa, consumers keep their mandatory home-country protections — the text already published in the app; `TERMS_OF_SERVICE.md` §14 now matches. Rejected: per-country law (Ethiopia/Kenya/Nigeria/England) with ICC mediation and arbitration — the operator is one Ethiopian business, ICC fees are out of proportion to consumer claims, and the EU-style consumer rule is kept anyway. Old wording: `git show 0a49d138:docs/legal/TERMS_OF_SERVICE.md`.
  3. **Appeal route**: email nodbusinesses@gmail.com, subject "Appeal", within **30 days**, reviewed again by a person (where possible not the first decider), reply target **14 days**; works for suspended accounts (they cannot sign in). Constants `APPEAL_WINDOW_DAYS` / `APPEAL_REPLY_DAYS`. Rejected: 14-day window (old seller draft; too short), 48 h / 72 h SLAs and an in-app form (not built; would over-promise). Benchmark: Santa Clara Principles (notice with reason, timely human appeal). Follow-up outside this change: the moderation notification text in `backend/lib/moderation.ts` should state the appeal route.
  4. **Guideline rules**: every rule in the earlier Community Standards is kept, in plain language; removed only what is false (in-app appeal process, placeholders). Old wording: `git show 0a49d138:docs/trust-safety/COMMUNITY_STANDARDS.md`. The in-app Seller Agreement keeps its 24 h / 48 h duties.
  5. **Law citation** (NB-030): "Personal Data Protection Proclamation No. 1321/2024" is cited in the app. Several independent secondary sources agree on the number (approved April 2024, Negarit Gazette July 2024); the gazette text itself could not be fetched from this environment, so counsel must confirm. Also corrected in `ETHIOPIA_DATA_PROTECTION.md`: Electronic Transactions Proclamation No. 1205/2020 (not 1234/2021), Computer Crime Proclamation No. 958/2016 (not 1247/2021); added 813/2013 and 1185/2020. The unsourced "SCCs (Ethiopia DPA approved)" row and the GDPR-style penalty table are marked unverified rather than deleted. Rejected: citing 1309/2024 (no source).
  6. **14-day plan refund** (NB-127): published as drafted in `REFUND_POLICY.md`. Rejected: no refunds at all (Shopify/Etsy style) — less consumer-friendly while Ethiopian cooling-off rules for distance contracts are unconfirmed.
- **Known risk for counsel:** all providers are outside Ethiopia; Proclamation No. 1321/2024 restricts cross-border transfers and reportedly requires local storage. The app now states the transfer plainly and claims no mechanism.
- **How to reverse:** each text is in `frontend-next/views/ServiceAgreement.tsx`, `frontend-next/views/CommunityGuidelines.tsx` and the docs named above; the previous versions are at commit `0a49d138`. Change the period, law or contact in the view and doc together and update `POLICY_DATES`.
- **Sources:**
  - Proclamation No. 1321/2024: https://www.mondaq.com/privacy-protection/1766200/ethiopian-personal-data-protection-law-proclamation-13212024-business-compliance-guide ; https://cipit.strathmore.edu/?p=4868 ; https://digitalpolicyalert.org/event/24927-adopted-personal-data-protection-proclamation-proclamation-no-13212024-including-data-protection-authority-governance ; https://www.michalsons.com/blog/the-ethiopian-data-protection-law/75488
  - Electronic Transactions Proclamation No. 1205/2020: https://digitalpolicyalert.org/event/27370-electronic-transactions-proclamation-no-12052020-including-consumer-protection-regulation-adopted-by-ethiopian-government ; https://www.trade.gov/country-commercial-guides/ethiopia-digital-economy
  - Proclamation No. 813/2013: https://www.tralac.org/images/docs/6961/ethiopia-proclomation-on-trade-competition-and-consumer-protection-2013.pdf
  - Proclamation No. 1185/2020: https://www.article19.org/wp-content/uploads/2021/01/Hate-Speech-and-Disinformation-Prevention-and-Suppression-Proclamation.pdf
  - Tax record keeping (Proclamation No. 983/2016): https://taxsummaries.pwc.com/ethiopia/corporate/tax-administration
  - Santa Clara Principles: https://santaclaraprinciples.org/
  - Comparable platforms: Jiji prohibited items https://jiji.ng/faq/prohibited-items ; Meta Community Standards (Amharic available) https://transparency.meta.com/am-et/policies/community-standards/restricted-goods-services/
  - GDPR Art. 13 (transparency benchmark): https://gdpr-info.eu/art-13-gdpr/
- **Code/tests:** `frontend-next/views/ServiceAgreement.tsx`, `frontend-next/views/CommunityGuidelines.tsx`, `frontend-next/app/community-guidelines/page.tsx`, `frontend-next/lib/legalIdentity.ts`, `frontend-next/lib/publicPaths.ts`, `frontend-next/components/feed/ReportDialog.tsx`, `frontend-next/components/landing/LandingContent.tsx`, `frontend-next/views/PrivacyAndSecurity.tsx`; `frontend-next/test/legalPages.test.tsx`, `frontend-next/test/communityGuidelines.test.tsx`, `frontend-next/test/landing/landingContent.test.tsx`.

### 2026-12-09 — Onboarding path checked in CI; one local credential set; Compose frontend shares the backend network

- **Status:** Accepted (owner, 9 Dec 2026: "Confirm all"; originally Proposed)
- **Decision owner:** Project owner (proposed by agent, audit NB-075, NB-076, NB-165, NB-175)
- **Proposal:**
  - **One local credential set** everywhere: role `nodbusiness`, password `nodbusiness_dev`, database `nodbusiness` (what `docker-compose.yml` already used). README and `docs/ONBOARDING.md` now create it; `backend/.env.example` still has a `postgres:yourpassword` placeholder for `DATABASE_URL` (owner of the env templates to align it).
  - **Root `npm run dev`** is a dependency-free Node script (`scripts/dev.mjs`) that runs both servers on any OS, instead of adding `concurrently`.
  - **Compose frontend shares the backend container's network** (`network_mode: "service:backend"`), so the Next.js `/api` rewrite and server rendering reach `localhost:3001` as the browser does. Rejected: a separate server-only API URL variable in `next.config.ts` (a frontend code change for a dev-only problem); `host` networking (Linux only).
  - **`.github/workflows/onboarding.yml`** runs the guide on free GitHub-hosted runners: on pull requests that touch a setup file, every Monday, and on demand. It is not a required check (a path-filtered workflow cannot be one), and the Docker Compose job is `continue-on-error`, because Docker Hub's anonymous pull limit can fail it without a real defect. About 10 runner minutes per run, inside the free private-repo allowance.
- **Sources:** GitHub, "Troubleshooting required status checks" (path-filtered workflows stay pending): https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks ; Docker, "Usage and limits" (Docker Hub pull limits): https://docs.docker.com/docker-hub/usage/ ; Compose `network_mode`: https://docs.docker.com/reference/compose-file/services/#network_mode
- **How to reverse:** delete `.github/workflows/onboarding.yml`; set `continue-on-error: false` on the Docker job to make it blocking; restore the old `dev` script in the root `package.json`; in `docker-compose.yml`, remove `network_mode` and move the 3002 port back to the frontend service.

### 2026-12-09 — Markdown link check: in-repo Node script, report-only at first

- **Status:** Accepted (owner, 9 Dec 2026: "Confirm all"; originally Proposed)
- **Decision owner:** Project owner (proposed by agent, audit NB-156)
- **Proposal:** `scripts/check-md-links.mjs` (`npm run docs:links`) checks every tracked Markdown file offline: relative links, images and `#anchors` with GitHub's slug rules; external URLs are never fetched. Generated trees (`docs/Production/`, `docs/log-report/`, `API_REFERENCE.md`) only warn. CI runs it as the `docs-links` job in `ci.yml` with `continue-on-error: true`, so a broken link shows as a PR annotation but does not block. Recommended next step: make it blocking (remove `continue-on-error`) after a few weeks without false positives; it found exactly the 5 broken links the audit counted, 4 fixed by hand and 1 in generated output.
- **Options rejected:** lychee (`lycheeverse/lychee-action`, `--offline --include-fragments`): free and mature, but a third-party binary to pin and update, and one more tool whose anchor rules would need checking against GitHub's; markdown-link-check: fetches external URLs by default (flaky, slow); no check (the count rose to 155 before the last manual sweep).
- **Sources:** lychee: https://github.com/lycheeverse/lychee ; GitHub heading anchors: https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#section-links ; Write the Docs, "Docs as code" testing: https://www.writethedocs.org/guide/docs-as-code/
- **How to reverse:** delete the `docs-links` job from `ci.yml` and `scripts/check-md-links.mjs`; or swap the step for `lycheeverse/lychee-action` pinned to a commit SHA with `args: --offline --include-fragments --no-progress '**/*.md'`.

### 2026-12-09 — App batch: age 18+, child safety, appeals, location grid, private chat photos, evidence retention

- **Status:** Accepted (owner, 9 Dec 2026, answering the researched brief: "18+, date of birth", "1 km grid", "Keep 180 days", "Accept all"). Implementation in progress; each part updates this entry's code and test list.
- **Decision owner:** Project owner
- **Research:** agent brief of 9 Dec 2026 (law: Revised Family Code Art. 215 majority at 18; Personal Data Protection Proclamation No. 1321/2024 treats under-16s as minors, counsel to confirm (NB-030); Computer Crime Proclamation 958/2016 duty to notify the security agency and police; Consumer Protection Proclamation 813/2013 on misleading advertising; DSA Art. 17 and 20 as the benchmark for statements of reasons and appeals. Platforms compared: Facebook Marketplace, Instagram, Telegram, WhatsApp, Jiji, Etsy, Discord, Tinder and Bumble).
- **Decision:**
  1. **Minimum age 18, date of birth at signup** for email and Google sign-up, checked on the server. Store only the birth year, the time the age was confirmed and the Terms version accepted; never the full date. Existing accounts confirm at their next sign-in before they can continue.
  2. **Child-safety reports:** new report reasons `child_safety` and `underage`, at the top of the queue. A report instantly alerts every admin through the free channels already in the code (Telegram, email fallback) without any of the content in the alert. The reported item is hidden until reviewed and its evidence kept for 1 year. Admins report to the Ethiopian police and security agency by hand; NCMEC reporting is voluntary (not built). CSAM hash matching is a later item (Cloudflare's free tool needs media served through a Cloudflare-proxied domain).
  3. **Appeals:** an in-app appeal against a moderation decision, one per decision, within 180 days, reviewed by a different admin than the one who decided. Banned users appeal from a signed-out `/appeal` page using a code sent to their email. Outcomes: upheld or reversed (reversal restores content or lifts the ban). Both sides are notified. Replaces the email-only appeal route proposed in the legal-texts entry.
  4. **Location privacy:** snap both the viewer and the target to a ~1 km grid before any distance calculation, radius filter or sort; minimum radius 1 km in 0.5 km steps; no random jitter. Replaces two bullets of the 2026-11-12 decision ("radius filter and nearest-first use the exact distance" and the accepted known limit); its core rule stays (no coordinates or pins for people, distance rounded up to 0.5 km).
  5. **Private chat photos:** new chat photos go to the private bucket and are served through links signed on read, valid 1 hour (60 seconds in moderator views). A one-off script moves existing public chat photos. Requires `PRIVATE_SUPABASE_BUCKET` in every environment.
  6. **Webhooks and API keys:** removed from the paid feature lists and shown as "Coming soon, not included yet"; their create screens are off behind a flag until built. Also fix "Everything in Pro" on the Pro plan to "Everything in Premium".
  7. **Admin delete:** keeps the open-orders and wallet block; an admin may override with a reason only when the user's open orders are unpaid and the wallet is empty. Audit-logged.
  8. **Removed content and evidence:** moderator-removed content is purged 180 days after the decision or when an appeal closes, whichever is later; an evidence hold (child safety: 1 year) overrides this. Account deletion keeps removed, reported or held content until that purge and erases everything else at once. Changes the 2026-10-15 account-deletion decision accordingly.
  9. **Guest checkout:** guests may send an `Idempotency-Key` of at least 32 characters, scoped to guest orders, valid 24 hours. The order link token for a direct order is derived from the key with a server secret, so a repeated request returns the link without storing anything new.
  10. **Stale-backup alerts:** a backup older than 50 hours, or missing, sends a Telegram alert to every admin who linked Telegram, at most once a day, with email as the fallback.
- **Consequences:** the community guidelines, terms, privacy notice and moderation ops docs are updated to describe what is built (appeals and the retention periods above).
- **How to reverse:** each part is behind its own code path and migration; reversing a part means a new migration and a change to this entry. Purged data cannot be restored.
- **Part E2 code/tests (decisions 6, 7, 9):** decision 6: `backend/lib/subscriptionPlans.ts` (`COMING_SOON_FEATURES`, plan `comingSoon` list; "Everything in Premium"), flag `business_integrations` (default off) in `backend/lib/featureFlags.ts` gating `POST /api/business-api-keys`, `POST` and `PUT /api/business-webhooks` (503 `FEATURE_DISABLED`; list and revoke stay open, rows kept), `frontend-next/views/BusinessSubscription.tsx` ("Coming soon, not included yet"), `TierGatedSection.tsx`; tests `backend/__tests__/businessSubscriptionPolicy.test.ts`, `ownershipChecks.test.ts`, `frontend-next/views/__tests__/BusinessSubscription.currency.test.tsx`. Checked against code: no custom-domain mapping and no white-label switch exist ("Powered by Nodbusiness" is always shown in `ShowroomView.tsx`), so "Custom domain support" and "White-label option" also moved to "Coming soon". Decision 7: `backend/lib/adminDeletionOverride.ts`, `backend/routes/admin.ts`, `frontend-next/components/admin/DeleteUserBlockedDialog.tsx`, `views/Admin.tsx`; tests `backend/test/db/adminDeleteOverride.db.test.js`, `frontend-next/test/admin/deleteUserBlockedDialog.test.tsx`. "Unpaid" means `requested`, `awaiting_payment` (cancelled, stock released) or `expired` with no reported payment (left as is); every other open status and any wallet balance still block. Decision 9: `backend/lib/idempotencyKey.ts`, `backend/routes/directOrders.ts`, `backend/db/migrate103.js`, `frontend-next/components/checkout/PurchaseModal.tsx`; tests `backend/test/db/orderIdempotency.db.test.js`, `backend/__tests__/idempotencyKey.test.ts`, `frontend-next/test/checkout/purchaseModal.test.tsx`. **Proposed (owner to confirm) (answered 9 Dec 2026, see "Owner answers on the Proposed items of the docs and app batches"), easy to reverse:** (a) the override reason must be at least 20 characters, and the other party is told in-app (guest buyers by email); (b) the order-link secret is a purpose-bound key derived from `JWT_SECRET` (no new env var; rotating it only stops replays within 24 h from returning the link); (c) signed-in replays also return the derived link; (d) a guest key older than 24 hours is cleared from its old order so the unique index lets a new order use it.
- **Part C2 code/tests (decision 3, appeals, NB-012):** `backend/db/migrate101.js` (creates `moderation_decisions` IF NOT EXISTS with the migrate100 columns, plus `appeals` and `appeal_codes`), `backend/lib/appeals.ts`, `backend/routes/appeals.ts` (mounted at `/api/appeals` in `backend/index.ts`, with per-IP limits on `/start` and `/verify`), `APPEAL_HINT`/`APPEAL_LINK` in `backend/lib/moderation.ts`; `frontend-next/app/appeal/page.tsx` (public, noindex), `views/AppealPage.tsx`, `app/(app)/account/standing/page.tsx`, `views/AccountStanding.tsx`, `components/appeals/DecisionList.tsx`, `components/admin/AppealsQueue.tsx` (Admin → Appeals tab), `lib/api/appeals.ts`; appeal wording in `views/CommunityGuidelines.tsx`, `views/ServiceAgreement.tsx`, `lib/legalIdentity.ts` (`APPEAL_WINDOW_DAYS` = 180), `docs/legal/`, `docs/trust-safety/`, `docs/backend/API.md`. Tests: `backend/test/db/appeals.db.test.js`, `frontend-next/test/appeals/*.test.tsx`, `test/admin/appealsQueue.test.tsx`, `test/communityGuidelines.test.tsx`.
  - **Proposed (owner to confirm) (answered 9 Dec 2026, see "Owner answers on the Proposed items of the docs and app batches"), part C2:** (a) when the deciding admin is the only active admin, they may review the appeal; `appeals.same_reviewer` and the `appeal.<outcome>` audit row record it, the queue warns, and it never applies to a `child_safety` decision (brief §3; reverse: make `reviewRule` in `lib/appeals.ts` always refuse the decider). (b) Appealable actions are `remove_content`, `warn`, `ban`; dismissals are not (DSA Art. 20 also covers reporters; add later if needed). (c) A reversed listing returns as a **draft**, not on sale, so the seller checks stock and price. (d) Reversing a ban leaves the account suspended when another suspension decision about the same person still stands. (e) After an upheld appeal `purge_after` = the later of 180 days after the decision and the close; after a reversal `purge_after` = NULL (nothing left to purge), so an evidence hold must not be stored only in `purge_after`. (f) The signed-out code is emailed only to accounts with at least one appealable decision (5 per address per hour; 10 per IP per 15 min); the answer is always `{ sent: true }`. (g) Child-safety decisions can be appealed (second admin only), although `TRUST_SAFETY_FRAMEWORK.md` §5 lists "CSAM: no appeal" as target design. (h) The appeal UI is English only for now; Amharic strings go through the language workbooks later.
- **Part A2 code/tests (decision 1, minimum age 18):** `backend/db/migrate99.js`, `backend/lib/legalVersions.ts`, `backend/lib/ageRequirement.ts`, `backend/routes/auth.ts` (`/register`, `/google`, new `/google/complete` and `/confirm-age`, `/me` fields), `backend/middleware/auth.ts` (gate), `backend/socket.ts` (handshake refused until confirmed), seeds (`seed.js`, `seed-demo.js`, `seed-e2e.js`, `seed-e2e-messaging.js` mark personas and test accounts confirmed); web: `frontend-next/lib/legalVersions.ts`, `components/auth/{DateOfBirthField,AgeAndTermsForm,GoogleSignupCompletion,AgeGate}.tsx`, `views/Register.tsx`, `views/Login.tsx`. Tests: `backend/__tests__/{ageRequirement,ageGate,registerAge}.test.ts`, `backend/test/db/ageRequirement.db.test.js`, `frontend-next/test/{ageGate.test.tsx,ageGateResponse.test.ts,register.test.tsx}`, `frontend-next/e2e/signup.spec.ts`. Details not settled above, **Status: Proposed (owner to confirm)** (answered 9 Dec 2026, see "Owner answers on the Proposed items of the docs and app batches"): (a) an under-18 answer on the confirm screen restricts the account as a ban with `ban_reason = 'under_minimum_age'` that may still sign in only to see that, download its data or delete the account (brief option; plain bans block deletion), reversed by an admin unban or a reversed appeal, after which the person confirms again; (b) a refused date holds for 24 hours per hashed email or Google account (friction against an instant retry with another date; a mistyped year waits a day or writes to support); reverse by setting `AGE_REFUSAL_HOLD_SECONDS` to 0; (c) demo and seed personas and E2E test accounts are marked confirmed without a birth year; (d) age is counted on the Ethiopian date (UTC+3); (e) the Terms version is the ISO date of `POLICY_DATES.terms`, kept in step by a test; a new Terms version does not yet ask existing accounts to accept again, and there is no append-only consent history table (later item if counsel wants proof per version).
- **Part B2 code/tests (decisions 2, 8, 10; NB-026, NB-201, NB-062):** `backend/db/migrate100.js` (reason check, `messages.removed_*`, `products.purged_at`, `evidence_holds`, `moderation_decisions`), `backend/lib/moderation.ts` (`createReport`, hide pending review, evidence hold, `alertUrgentReport`, `message` removable, one `moderation_decisions` row per action, `APPEAL_HINT` + `APPEAL_LINK = '/account/standing'` on removal, warning and suspension notices), `backend/routes/moderation.ts`, `backend/lib/moderationRetention.ts` (purge job `moderation-purge`, `retainedSql`), `backend/lib/accountData.ts` (deletion keeps evidence; an `expired` order without a reported payment no longer blocks deletion), `backend/lib/alerts.ts` (`notifyAllAdmins`: every admin, Telegram then email; SEV1 hourly, stale/missing backup daily), `backend/routes/internalJobs.ts`, `.github/workflows/scheduled-jobs.yml`, `backend/routes/messages.ts` + `backend/lib/messaging.ts` (hidden messages filtered, 404 on single-message actions), owner-delete guard in `backend/routes/posts.ts` and `backend/routes/products.ts`; frontend `components/feed/ReportDialog.tsx`, `views/ChatRoom.tsx` (reasons), `lib/socialApi.ts`, `components/admin/ReportsQueue.tsx`, `lib/api/moderation.ts`, `locales/en.json`, `language/*.xlsx`. Tests: `backend/test/db/childSafety.db.test.js`, `backend/test/db/accountExport.db.test.js`, `backend/test/db/scheduledJobs.db.test.js`, `backend/test/integration/internalJobs.test.js`, `frontend-next/test/admin/reportsQueue.test.tsx`, `frontend-next/test/feed/reportDialogChildSafety.test.tsx`. Docs: ABUSE_REPORTING §0/§2/§3.3, CONTENT_MODERATION_OPS §0 (child-safety runbook, retention table, appeals contract), MONITORING, DATABASE, API, account-deletion-decisions.
  - **Appeals contract (`moderation_decisions`):** one row per moderator action on a report (`id, report_id, target_type, target_id, action, reason, decided_by, decided_at, appeal_pending, appeal_closed_at, purge_after, purged_at`). The appeals feature sets `appeal_pending = TRUE` while an appeal is open and `appeal_pending = FALSE` plus `appeal_closed_at` when it closes; a reversal restores the content (clears `removed_at`). The purge never touches a target with `appeal_pending` or before `GREATEST(purge_after, appeal_closed_at)`. Content removed with the admin Content-tab buttons has no decision row and counts from `removed_at`.
  - **Choices made in B2 (Proposed, owner to confirm; each easy to reverse in `lib/moderation.ts`):** (a) `underage` reports get the same auto-hide, hold and alert as `child_safety`; (b) abuse limit: a reporter's sixth child-safety report in 24 hours is queued first but hides nothing and alerts nobody (brief scenario 2); (c) `self_harm` added as a reason (NB-201), sorted third, no alert yet; (d) a `warn` or `ban` on an item hidden pending review also confirms the removal; `dismiss` restores it and releases the hold; (e) one alert per reported item per 24 hours; (f) other SEV2 alerts (error spike, payment rate) stay dashboard-only; (g) a removed chat message cannot be deleted even by an admin, and owners cannot delete removed posts, comments or listings (they are evidence until the purge); (h) an `expired` direct order blocks deletion only when `payment_reported_at` is set. Not built: SHA-256 of held files, CSAM hash matching, an `audit_logs` field for police/INSA reference numbers.
- **Part D2 code/tests (decisions 4 and 5, NB-006, NB-207, NB-077, NB-059):** Location grid: `backend/lib/locationPrivacy.ts` (`snapToGrid`, `gridDistanceKm`, `privacyDistanceKm`, `clampRadiusKm`, `snappedCoordinateSql`, `addressPublicSql`, `canSeeLiveLocation`), `backend/routes/maps.ts`, `backend/routes/search.ts`, `backend/routes/feed.ts`, `backend/routes/locations.ts`, `backend/socket.ts` (`join_business_tracking`). Private chat photos: `backend/lib/chatMedia.ts`, `backend/lib/privateFiles.ts` (`privateFileLinks`, `PRIVATE_STORAGE_UNAVAILABLE`), `backend/routes/messages.ts` (`POST /conversations/:id/attachments`, `GET /messages/:id/media`, signing in the list, send response and `new_message`), `backend/routes/privateFiles.ts`, `backend/scripts/migrate-chat-photos.ts` (`npm run migrate:chat-photos`), `frontend-next/lib/chatPhotos.ts`, `frontend-next/views/ChatRoom.tsx`, `frontend-next/components/messaging/MessageBubble.tsx`. Report buttons: `frontend-next/components/feed/ReportButton.tsx`, `ReportDialog.tsx`, `views/ProductDetail.tsx`, `views/ShowroomView.tsx`, `components/profile/BusinessProfile.tsx`, `components/business/BusinessReviews.tsx`. Tests: `backend/__tests__/locationPrivacy.test.ts` (trilateration regression), `backend/test/integration/maps.test.js`, `backend/test/integration/search.test.js`, `backend/test/db/searchPeoplePrivacy.db.test.js`, `backend/__tests__/chatMedia.test.ts`, `backend/__tests__/migrateChatPhotos.test.ts`, `backend/test/db/chatPhotos.db.test.js`, `backend/test/db/messaging.db.test.js`, `frontend-next/test/messaging/chatPhotos.test.tsx`, `frontend-next/test/reportButton.test.tsx`. Docs: `docs/backend/API.md` (Maps "Location grid", Search, Business feed, Messages), `docs/backend/SUBSCRIPTIONS.md` (live location), `docs/operations/ENVIRONMENT_VARIABLES.md`. No migration was needed (102 unused).
- **Part D2 choices not settled above — Status: Proposed (owner to confirm) (answered 9 Dec 2026, see "Owner answers on the Proposed items of the docs and app batches"):** (a) the grid is 0.01° (≈1.1 km; narrower east–west far from the equator), the same grid as the coarse business pin; (b) a radius below 1 km is clamped up and rounded to the nearest 0.5 km step, not rejected; the maps cap it at 100 km, search at 200 km; (c) products always use the grid; a business or site keeps the exact distance only when `public_contact_fields` includes `business_address`; (d) image messages must carry the sender's own `private:messages/<chat>/<sender>/…` reference, while `file` messages still accept `https` links; (e) the migration script keeps a public copy while any message still points at it and only reads this app's own storage; (f) a business profile or website is reported through the owner's account (`target_type: user`, with the business or site named in `details`) because the API has no `business`/`showroom` report target; adding those targets to `lib/moderation.ts` is left to the moderation part. Reverse each by changing the constant or call site named above.

### 2026-12-09 — Owner answers on the Proposed items of the docs and app batches

- **Status:** Accepted (owner, 9 Dec 2026)
- **Decision owner:** Project owner
- **Answers:**
  - **Legal texts (Part G):** "Confirm all". Retention schedule, governing law and venue are accepted; the email appeal route (item 3) is superseded by the in-app appeal of App batch decision 3. A lawyer still reviews every legal text before the production clone launches.
  - **Child-safety appeals (App batch C2 (g)):** "Appeal, 2nd admin". Child-safety decisions can be appealed and only an admin other than the decider may review them, never the only-admin exception of C2 (a). `docs/trust-safety/TRUST_SAFETY_FRAMEWORK.md` §5 now says so; its "CSAM: no appeal" line is struck through, not deleted.
  - **Age details (App batch A2):** "No 24-hour block". A2 (b) is changed: the refusal hold is now **off by default** and stays available as an option. `ageRefusalHoldSeconds()` in `backend/lib/ageRequirement.ts` reads `AGE_REFUSAL_HOLD_SECONDS` (default 0, capped at 30 days); `checkAgeAndTerms` in `backend/routes/auth.ts` neither stores nor checks the hold when it is 0. Why: a mistyped year can be corrected at once, and the hold was only friction, never proof of age. Abuse scenario accepted: a child can retry at once with an older date; the confirm-age gate, reports (`underage` reason, B2 (a)) and moderation remain the controls. Reverse: set `AGE_REFUSAL_HOLD_SECONDS=86400`. A2 (a), (c), (d), (e) are confirmed as written. Tests: `backend/__tests__/registerAge.test.ts` (default: corrected retry works and stores no hold; with the variable set: the retry is refused for the email and the Google account). Docs: `docs/backend/API.md`, `docs/operations/ENVIRONMENT_VARIABLES.md`.
  - **Everything else:** "Confirm all". Onboarding and link check (above), and the Proposed sub-items of App batch parts B2, C2 (except (g) as above, which is confirmed in its stricter form), D2 and E2 are accepted as written.

### 2026-12-09 — A recurring error reopens its resolved Live Error Feed entry

- **Status:** Accepted (owner, 9 Dec 2026: "confirm the reopen rule")
- **Decision owner:** Project owner
- **Decision:** `error_events.fingerprint` is unique, so a recurrence can only update the existing row. The upsert used to skip the update when the row was resolved or last seen over 24 hours ago, which dropped the new occurrence entirely: a fixed bug that came back never reappeared in the feed. A recurrence now increments the count, updates `last_seen_at`, and marks the event unresolved again (clearing who resolved it and the note), as error trackers treat a regression.
- **Consequences:** resolving an error that still happens brings it back on the next occurrence. Browser reports (`POST /api/devops/errors/report`) are now recorded with the page path the browser sent, not the report endpoint, and cannot set level `critical`.
- **Code/tests:** `backend/lib/errorCollector.ts`, `backend/routes/devops.ts`; `backend/test/db/devopsConsole.db.test.js`.

### 2026-12-10 — Keep everything; delete only on the owner's ask; cleanup only for cost; docs always current

- **Status:** Accepted (owner, 10 Dec 2026)
- **Decision owner:** Project owner
- **Owner's words:** "as long as i ask you don't delete anything or try to remove so keep it. only clean unnecessary thing that take cost and not help for this project even when you clean them let me know each but the docs don't touch it and if you can make it updated every time"
- **Rule (added to `AGENTS.md`, "Owner's standing instructions"):**
  1. Nothing is deleted, removed or moved away (files, folders, docs, branches, data, history) unless the owner asks for that item. Additive changes are preferred: mark something outdated instead of removing it.
  2. Cleanup is allowed only for things that cost money or paid quota and do not help the project. Each item is listed for the owner first (what it costs, why it does not help, how to undo), done only after the owner approves it, and reported afterwards.
  3. Docs are never removed. Every change updates the docs it affects in the same change, and regenerates generated references, so the docs match the code.
- **Effect on earlier decisions:**
  - Business-confidential folders (2026-12-09): they stay in the repository; no removal step is carried out.
  - Generated documentation (2026-12-09): the removal was already done in #336 (`c967a7e0`) before this rule. **Owner, 10 Dec 2026: "restore the docs without the workflow".** `docs/log-report/` and `docs/Production/` are restored exactly as they were before `c967a7e0` (nothing had changed them since), with a dated status note at the top of each README. Not restored: `.github/workflows/docs-sync.yml` (it used paid GitHub Actions minutes) and its two generator scripts, so the pages are no longer regenerated. `scripts/check-md-links.mjs` and `scripts/docs-freshness.mjs` treat both folders as generated again (warnings only, not dated), as before. `docs/DOCS_FRESHNESS.md` stays a local report (`npm run docs:freshness`).
  - Merged working branches (`claude/*`) and the remote `docs-sync` branch are kept.
- **How to reverse:** remove the three bullets dated 2026-12-10 from `AGENTS.md`.


### 2026-12-10 — Reactions pop up from the reaction button (hover or click); removed from the ⋯ menus

- **Status:** Accepted. Owner, 17 Nov 2026: "move those reaction emojis from the right-click and the popup page to the front: when the user clicks the reaction button, the emojis pop up and the user selects one."
- **Decision owner:** Project owner
- **Decision:**
  1. **One reaction button** (`components/feed/ReactButton.tsx`) on posts, comments and replies.
     - Hovering with a mouse (about 350 ms) or clicking/tapping opens the emoji row: the quick reactions plus "+" for every emoji.
     - Picking an emoji saves it. Picking the current reaction again, or "Remove reaction", removes it.
  2. **The ⋯ menus** for posts and comments no longer show the emoji row. The long-press and right-click picker on the heart is gone.
  3. **Accessibility:**
     - The row is labelled ("Choose a reaction"); Esc closes it and returns focus to the button.
     - Keyboard users land on the first emoji.
     - Touch devices open on tap only, never on hover.
- **Consequences:**
  - Code: `components/feed/ReactButton.tsx` (new), `PostCard.tsx`, `PostMoreMenu.tsx`, `CommentMenu.tsx`.
  - Tests: `test/feed/PostInteractions.test.tsx`.
  - Real-stack check: `note/2026-12-10-reactions/reactions-run.mjs` (12/12; screenshots in `shots/`).
- **How to reverse:** put the `ReactionPicker` row back at the top of `PostMoreMenu`/`CommentMenu` and restore the heart's quick ❤️ toggle.

### 2026-12-10 — Promo videos with AI-made people: labelled, free first, real app screens

- **Status:** Accepted (owner, 10 Dec 2026: "AI-made people + the real app screens placed on their phones + voice-over and captions… free only for now"; TikTok, Reels and Telegram, Amharic).
- **Decision owner:** Project owner
- **Decision:**
  1. **AI-made people.** Promo videos may show AI-made people using the app. The video carries the label "AI-generated people · real Nodbusiness app" and never presents them as real customers. This follows the rule against fake reviews and testimonials. No real person's face or likeness is used.
  2. **Real phone screens.** Every phone screen shows the **real app**, recorded from the local stack with demo data. Shots are never faked UI.
  3. **Free first.** The kit (storyboard, prompts, screen recordings, captions, compositor, draft video) is free. Paid AI video generation, for example through the Vercel AI Gateway (Veo, Kling, Seedance, Wan, HeyGen), is used only if the owner approves a budget.
  4. **Amended the same day** (owner: "do it all by yourself with free"; no AI Gateway balance, no GPU here):
     - The finished video uses **illustrated characters**, drawn and animated here for free (`tools/make-scenes.mjs`).
     - It is labelled "Illustrated characters · real Nodbusiness app".
     - Photo-real AI people stay an option for later, with the "AI-generated people" label.
  5. **On the landing page** (owner, 10 Dec 2026: "add the video to the landing page"): the finished video is the third "Watch" row in the landing hero, "See it in action: Selam Café", next to the guide and builder videos. It plays in the same phone-shaped player, is downloaded only when pressed, has English captions and no sound track. The landing videos still explain the features; this one shows the app in use.
- **Consequences:** `note/2026-12-10-promo-ai-people/` holds the kit and how to finish it (`README.md`). The landing copies are `frontend-next/public/promo/story-{480x854,720x1280}-v1.mp4` (with posters and `story-v1.en.vtt`), made from `build/nodbusiness-promo-am.mp4` with ffmpeg (`-an`, poster at 3 s) and referenced only through `lib/promoAssets.ts` (`PROMO.story`) and `PromoGuide video="story"`. To fit three rows on a 1280×720 laptop, the desktop hero phone is sized `min(46svh,460px)` instead of `min(54svh,520px)`; `e2e/landing-hero-fit.spec.ts` checks it.
- **How to reverse:** stop using the kit; for the landing page, remove the third `PromoGuide` row in `components/landing/LandingContent.tsx` (the phone size can go back to `54svh`).
- **Amended 2026-12-11** (owner: "I don't like those human animation… make it the screen like the first two videos"): the landing copy of the story no longer uses illustrated people. It is rebuilt in the guide's animated style with real app screens and no people (`story-v2`, see the entry "Promo videos show the real app" below). The kit in `note/2026-12-10-promo-ai-people/` and the `story-v1` files stay as they are for social posts.

### 2026-12-11 — Promo videos show the real app in the animated style

- **Status:** Accepted (owner, 10–11 Dec 2026: "the first two video animation flow is very smooth and nice; the only thing I need is replace those picture with real… even in the third video… delete those human animation and make it the screen like the first two videos").
- **Decision owner:** Project owner
- **Decision:**
  1. **Real screens, same motion.** In the guide ("Watch how it works") and builder ("Build, edit & sell your way") videos, every drawn app screen is replaced by **screenshots of the real app** at the same moments. Each shot keeps its length, title card, subtitles, camera and gliding hand, so the flow stays as smooth as before. Stills cross-fade, or slide by exactly the distance the real page scrolled. No raw screen recording is used (that is what made the first story video jumpy).
  2. **The story video** (Selam Café) is rebuilt the same way: real screens, English subtitles, no illustrated people.
  3. **Nothing faked.** The stills come from the local stack with demo data (`@example.com` users, removed after each capture). Where the real app differs from the drawing, the subtitle is reworded to match the app (new `*R` keys in `copy.js`), never the other way round. The computer/tablet/phone still is three real screenshots of the live demo site.
  4. **Still drawn:** the guide's intro and finale, the builder's "problem", "anyone can build" and finale scenes (ideas, not app screens), the landing hero loop and the feed banner.
- **Consequences:**
  - New: `frontend-next/scripts/promo/real/` (seed, capture scripts, stills, `README.md`), `scenes/real.js`, `scenes/guideReal.js`, `scenes/builderReal.js`, `scenes/story.html`, `scenes/storyShots.js`.
  - Renders: `guide-v5`, `builder-v3`, `story-v2` in `frontend-next/public/promo/`, referenced through `lib/promoAssets.ts`. The older files stay.
  - The capture found and fixed three app bugs: at 360 px the post box and the chat box pushed their send buttons off screen (`CreatePostForm.tsx`, `Composer.tsx`, `min-w-0`), and seven Studio pieces, including "Rooms & booking", could not be added back once removed because they were in no Sections group (`SectionsPanel.tsx`; test `test/showroom/sectionGroups.test.ts`).
  - After a visible UI change, re-capture (`scripts/promo/real/README.md`) and bump the scene version.
- **Options rejected:** screen recordings cut together (not smooth, the owner's complaint about the first story video); keeping the drawn screens (the owner asked for the real app); illustrated or AI people (the owner asked to remove them).
- **How to reverse:** point `lib/promoAssets.ts` back to `guide-v4`, `builder-v2` and `story-v1` (those files are kept).

### 2026-12-14 — Three audience videos replace the landing videos

- **Status:** Accepted (owner, 12–14 Dec 2026: three videos, "1) for anyone… signup and setup personal and business profile in detail, 2) for business owners… build their business from scratch… add another business, 3) for customers… comparing prices, trust… nearby… supermarket… hotel… food"; rules: detailed, real app only, smooth, main features first; a free-licence YouTube video; TikTok left out). The Premium-plan item below (4) was Proposed and is now **Accepted (owner, 14 Dec 2026: "approve … the Proposed items")**. The Amharic title of the "Get started" video, "በኖድቢዝነስ ይጀምሩ", was approved the same day (`language/amharic.xlsx`, `locales/am.json`). Owner, 14 Dec 2026 ("without generating any video can we translate only the context?"): the other two titles, their Watch buttons and all three descriptions are approved in Amharic. Amharic subtitles were added without a new render: `public/promo/{start,owner,customer}-v1.am.vtt`, the same cues and timings as English, shown by default when the app is in Amharic and offered in the CC menu otherwise. The words drawn into the picture stay English. The assistant drafted these texts, so a native speaker should review them before the production clone launches. Reverse: remove `captionsAm` from `lib/promoAssets.ts` and set the `promo.*` rows back to Draft in the workbook.
- **Decision owner:** Project owner
- **Decision:**
  1. The landing page's three video slots play **"Get started"** (`start-v1`, anyone: sign-up, the For You and Business feeds, like, follow, profile with a YouTube link, a business, a website with a Video part, Feed Spotlight, the publish checklist, the video on the site and in the feed), **"For business owners"** (`owner-v1`: what a template is, a site from scratch, publish, change the live site with no code, a second business with a menu, switching, selling) and **"For customers"** (`customer-v1`: the For You feed with react, comment, save and share to a friend in Messages; the Business feed; the Nearby map finding milk at two shops with two prices; Search sorted cheapest first and nearest first; a supermarket order from home with its stars and reviews, a cart, "I've paid", delivery tracking and a 5-star review; a hotel room request; two restaurants' prices compared; a salon appointment at a real free time; a price-drop alert, Saved, notifications, Explore, invite a friend).
  2. Same engine and style as the 11 Dec videos (`scenes/engine.js`, `scenes/real.js`), real app screens only, a few big words per scene, title cards between chapters. New smooth motions: a tall still panned like a real scroll (`pan`), pages pushed in from the right (`push`), sheets that rise (`sheet`).
  3. **The YouTube video.** The demo link is *Big Buck Bunny* (Blender Foundation, CC BY 3.0). YouTube refuses to play videos to the cloud computer that captures the screens ("Video unavailable"), so the real player is captured with its real thumbnail and play button, and 6 s of the film itself (`real/shots/film/`) are laid into the player's box while it "plays". This is the only composited moment; it is listed in `real/README.md`. Credit: "Big Buck Bunny © Blender Foundation, peach.blender.org, CC BY 3.0".
  4. **Accepted (owner, 14 Dec 2026; was Proposed):** the Video and Map website parts need a paid plan to publish. The demo gives the new businesses in the videos (Liya Toy Shop, Abebe Café) a Premium plan in the local database, as the seed already does for the other demo shops, and video 1 says "Video part (Premium plan)" on screen. Reverse: remove the two `INSERT INTO business_subscriptions` lines from `capture-start.mjs` / `capture-owner.mjs` and show the plan page instead.
- **Found while capturing:**
  - Fixed: at 360 px the Message button on another person's profile ran off the screen (`views/Profile.tsx`, row wraps; test `e2e/reflow-targets.spec.ts`).
  - Fixed: an order link (`/orders?order=<id>`, from an order card in a chat) opened an empty "My Sales" for a buyer who sells nothing, and for anyone it never opened the order's details (it looked for the card while the list was still loading). `views/Orders.tsx`; test `test/orders/orderLinkBuyer.test.tsx` (fails without the fix).
  - Fixed: the Nearby map's product search and product pins never found a real shop's products, because products are created without coordinates and only a product's own coordinates were used. A product without coordinates now takes its business's pin (`backend/routes/maps.ts`), still rounded to about 1 km like every product pin, so nothing more is shown than the business pin itself. Test `backend/test/db/mapsProductLocation.db.test.js` (fails without the fix); `docs/backend/API.md` updated.
  - Seller steps Kebede cannot see in video 3 (the shop confirming the payment, the delivery updates, the order completed) are written to the local database by the capture script; the owner video shows the seller's side of the same flow in the real app.
  - Fixed 15 Dec 2026 (owner chose it next): on the Business feed, tapping **Newest** while the location was still being found was undone when the location arrived (the feed switched back to Near you), and a slower earlier load could replace a newer one. Now the viewer's latest choice and the latest load win (`components/feed/BusinessShowroomFeed.tsx`, `sortRequestRef` / `loadSeqRef`; tests in `test/feed/businessFeed.test.tsx` fail without the fix).
  - Gaps shown as they are, not faked: no side-by-side compare screen, no sort by rating, no in-app payment (buyers pay the seller directly), no wishlist page (the heart and the price-drop alert are on the product page; alerts are under Saved → Alerts), no TikTok player (owner: leave TikTok out).
- **Consequences:** new `scripts/promo/real/capture-start.mjs`, `capture-owner.mjs`, `capture-customer.mjs`, `scenes/start.html`, `owner.html`, `customer.html` with their `*Shots.js`; `lib/promoAssets.ts` points the guide/builder/story slots at the new files; landing titles, descriptions and lengths updated in all locales.
- **Options rejected:** cut-together screen recordings (jumpy); a paid stock video or a TikTok link (owner: free licence, TikTok out); a faked YouTube player UI (the player in the video is the real one).
- **How to reverse:** point `lib/promoAssets.ts` back to `guide-v5`, `builder-v3` and `story-v2` and restore the old landing strings (all files are kept).

### 2026-12-15 — Template cards show every section as a Spotlight tab; every such tab works on real cards

- **Status:** Accepted (owner, 15 Dec 2026: "show all sections that templates uses but dont repeat and shows already
  the card shows … for free template only use free sections and for premium include the premium sections"; "all the
  tabs in the template preview must work on the real also"). The tile layouts for the new types (below):
  **Accepted (owner, 16 Dec 2026: "mark the tab designs accepted", after seeing them live)**; earlier status Proposed
  (owner to confirm after seeing them). Each is one `case` in `lib/spotlightTiles.ts`, easy to change.
- **Decision owner:** Project owner
- **Context:** On Studio's template step (DECISIONS 2026-12-14) each card's Spotlight strip used Automatic mode, so it
  showed one section only (usually Items), and the owner could not see what the template contains. 16 section types
  used by the 300 templates (Hours, How to pay, Branches, Properties, Vehicles, Animals, Get a quote, Catering,
  Events, Tracking, Apply, Gift cards, Tours, Classes, Rentals, Rooms) had no Spotlight card at all.
- **Decision:**
  1. A template card's Spotlight is set to every section its sample uses, once each, in page order, except what the
     card already shows elsewhere (`ON_CARD_TYPES` in `lib/spotlight.ts`: top section, contact, social links, map)
     (`templateSpotlightTabs` in `lib/templateFeedPreview.ts`). The Starter card shows the Starter sample's sections,
     the Premium card the Premium sample's, which already include the premium-only sections.
  2. A sample section with nothing to show yet (for example Hours without days, or a catalogue before products) is a
     dashed tab saying what to add (`showEmptyChosen` on the preview card), never hidden.
  3. The 16 types are Spotlight types for real businesses too (`SPOTLIGHT_TILE_TYPES`): owners can choose them in
     Studio's Spotlight panel (Hours and How to pay are no longer excluded), the server already accepted them, and the
     feed draws them. Automatic mode is unchanged: it still picks one selling section (decision 2026-10-24).
  4. Tile layouts: Properties, Vehicles, Animals and Branches as item cards (picture, name, price or detail); Hours
     as one card with grouped days ("Mon–Sat 8:00 AM – 6:00 PM"), only once days and times are set; How to pay as
     one card with the owner's note (the accounts themselves stay on the website, which loads them live); request
     forms and sections whose items live on the website (Get a quote, Catering, Events, Tracking, Apply, Gift cards,
     Tours, Classes, Rentals, Rooms) as one card with the section's heading and description, and "See all" opens the
     website. Labels: `spotlight.labels.*` in `locales/en.json` (other languages fall back to English).
  5. **Accepted (owner, 16 Dec 2026: "yes make the tab row clickable on template cards"):** on a template card the
     Spotlight's tab row and the strip's arrows and dots work, so people can open every section before choosing.
     They never select the template; a click anywhere else on the card still does, and the name row stays the
     button for keyboards and screen readers. Everything else on the card (cover, header, cards in the strip, "See
     all", contact bar) stays display-only (`inert`), via `BusinessSpotlight` `displayOnly` and `BusinessFeedCard`
     `preview`. Keyboard: Tab reaches the active tab, ← / → move between tabs (WAI-ARIA tabs pattern).
- **Options rejected:** a full mini website on each template card (owner chose the feed card on 14 Dec); showing hero,
  contact, social or map as tabs (repeats the card); loading tours, classes, rooms or payment accounts for every
  feed card (one extra request per card per section; the website already shows them).
- **Sources:** owner messages and screenshot of 15 Dec 2026; WCAG 2.2 4.1.2 (tabs keep `role="tab"` and
  `aria-selected`), 2.1.1 (tab row is keyboard operable, unchanged).
- **Consequences:** Code: `frontend-next/lib/spotlight.ts`, `lib/spotlightTiles.ts`, `lib/templateFeedPreview.ts`,
  `components/feed/BusinessShowroomFeed.tsx`, `components/showroom/studio/FeedSpotlightPanel.tsx`,
  `locales/en.json`. Tests: `frontend-next/test/showroom/templateSpotlightTabs.test.tsx` (all 300 templates, both
  samples), `test/showroom/spotlightAndColours.test.tsx`, `backend/__tests__/showroomInput.test.ts`. No database or
  API change. The demo seed (`backend/db/seed-demo.js`) still leaves Hours and How to pay out of demo tabs.
- **How to reverse:** clickable tabs: put `inert`, `aria-hidden="true"` and `pointer-events-none` back on the card
  wrapper in `TemplateFeedTile.tsx`. All tabs: set `spotlight_mode: null, spotlight_section_ids: []` again in
  `templateFeedBusiness` and drop `showEmptyChosen={preview}`; to stop real cards drawing a type, remove it from `SPOTLIGHT_TILE_TYPES` (saved
  choices with that type are then skipped, not lost).

### 2026-12-17 — Studio: edit, move, delete and add sections from the Live preview; "Hide form"

- **Status:** Accepted (owner, 17 Dec 2026), Step 1 of 2: there are two ways to change the page, the form ("Your words
  and photos") and the Live preview, and both change the same page; a toggle hides **only the form** (the Sections
  list stays); Delete **asks first** ("Ask before deleting", chosen over delete-at-once with Undo). The details that
  were Proposed (items 5–7 and English-only labels) are **Accepted (owner, 17 Dec 2026: "1. yes. 2, yes. 3. ok.
  4. ok.")**. Step 2 (typing straight onto the page: headings, then photos,
  then item names and prices) waits for the owner's go-ahead after seeing Step 1.
- **Decision owner:** Project owner
- **Context:** On Studio step 3 the Live preview was view-only. Owners had to find a section in the form or the list
  to change it (owner's screenshot and message, 17 Dec 2026).
- **Decision:**
  1. Each section in the Live preview has a toolbar: **Edit · Move up · Move down · Add a section below · Delete**
     (`components/showroom/studio/PreviewSectionFrame.tsx`, used by `BuilderPreview` when it gets `editing`). It
     shows on hover, on keyboard focus and on the chosen section (a tap chooses one on touch screens). The contact
     block Studio adds when the page has none and the footer have no toolbar. The full-screen preview stays view-only.
  2. **Delete** opens "Remove {section}?" (the app's `ConfirmDialog`); only **Remove** removes it. The section's
     words and photos stay in the draft, so adding it back restores them; Undo also brings it back.
  3. **Add a section below** lists the sections not on the page, in the Sections list's groups, with Premium / Pro
     badges and a search box, and puts the chosen one right after this section (`insertSectionAfter`, with Undo).
  4. The list, the form and the preview stay in step: choosing a section in the preview outlines it in the list and
     scrolls the form to it (without taking focus); choosing a row name in the list outlines the section in the
     preview and scrolls to it. Move, Delete and Add in either place change the same `activeSections`.
  5. **"Hide form" / "Show form"** in the Live preview header (computer and tablet) hides only the form. On a
     computer the form column goes and the preview widens; on a tablet the left side shows only Sections. With the
     form hidden, **Edit** opens just that section's form beside the preview ("Edit: {section}", ✕ and Esc close it,
     focus goes back to the Edit button). *Accepted (was Proposed):* the choice is remembered on this device
     (`localStorage` `nb_studio_form_hidden`), and the form shows by default.
  6. *Accepted (was Proposed):* on a phone there is no "Hide form" (Edit and Preview are already separate tabs); Edit in the preview
     switches to the Edit tab at that section.
  7. *Accepted (was Proposed):* behind the flag `studio_preview_editing`, **on** (100%) by default, public check
     `GET /api/flags/studio-preview-editing`. Off: the preview is view-only and there is no toggle, as before.
- **Options rejected:** Delete at once with an Undo toast (owner chose to be asked); hiding the Sections list with
  the form (owner: only the form); a floating editor over the preview (it hides the section being edited); typing
  straight onto the page in this step (Step 2, after the owner sees Step 1).
- **Sources:** owner messages of 17 Dec 2026; WAI-ARIA Authoring Practices: toolbar pattern (`role="toolbar"`,
  labelled buttons) and alert dialog pattern (confirm before a destructive action); WCAG 2.2 2.1.1 Keyboard (toolbar
  buttons stay in the tab order and appear on focus), 2.4.3 Focus Order and 2.4.11 Focus Not Obscured (focus returns
  to Edit when the panel closes), 4.1.2 Name, Role, Value (every button is named after its section); OWASP: no
  server change, the sections are still checked by the server when saved (`backend/lib/showroomInput.ts`). Similar
  site builders (Wix, Squarespace, Shopify theme editor) all let owners pick, move, add and delete sections on the
  page itself, with a section toolbar and an "add section" point between sections.
- **Consequences:** Code: `frontend-next/views/ShowroomCreate.tsx`, `components/showroom/BuilderPreview.tsx`,
  `components/showroom/studio/PreviewSectionFrame.tsx` (new), `components/showroom/studio/SectionsPanel.tsx`
  (`selectedKey`, `onSelect`; `TierBadge` and `SectionIcon` exported), `locales/en.json` (`studio.previewEdit.*`;
  other languages fall back to English until translated, accepted by the owner 17 Dec 2026), `backend/lib/featureFlags.ts`, `backend/routes/flags.ts`.
  Tests: `frontend-next/test/showroom/previewEditing.test.tsx`, `test/showroom/previewSectionFrame.test.tsx` (with an
  axe check). Docs: `docs/product/FEATURE_FLAGS.md`, `docs/frontend/COMPONENTS.md`, regenerated
  `docs/backend/API_REFERENCE.md` and `openapi.json`. No database change; the saved showroom format is unchanged.
- **How to reverse:** turn the flag off (`FF_STUDIO_PREVIEW_EDITING=false` or the admin flag route): the preview is
  view-only and the form always shows. To change only the Delete question, swap `ConfirmDialog` in
  `PreviewSectionFrame.tsx` for a direct `onRemove` with an Undo toast. To forget "Hide form", stop reading
  `nb_studio_form_hidden` in `ShowroomCreate.tsx`.

### 2026-12-18 — Studio: type on the page in the Live preview (Step 2, part 1: words)

- **Status:** Accepted (owner, 18 Dec 2026: "start step 2", following the plan agreed on 17 Dec: words first, then
  photos, then item names and prices). The details that were Proposed (items 2–5) are **Accepted (owner, 18 Dec 2026: "Yes, continue to photos",
  after seeing them)**. Photos
  and item names and prices (parts 2 and 3) wait for the owner after seeing this part.
- **Decision owner:** Project owner
- **Context:** Step 1 (decision 2026-12-17) let owners edit, move, add and delete sections from the Live preview,
  but words could only be changed in the form.
- **Decision:**
  1. A click on a section's words in the Live preview opens a typing box exactly over them, in the page's own
     lettering, size and colour; the words underneath are hidden while it is open. Each change goes to the same
     field as the form, so the form, the preview and Undo follow as in the form.
  2. *Accepted (was Proposed):* which words: every plain text field with words in it (headings, descriptions, the line about you,
     button words, the address). Phone numbers, emails and links stay in the form, which checks them as you type.
     Words the page shows differently from the field (shortened, or joined with other words) are not typable.
  3. *Accepted (was Proposed):* Enter keeps one-line words (Ctrl+Enter for several lines), a click elsewhere also keeps them, Esc
     puts the old words back; a hint above the box says so. A click on a button's words opens the box and does not
     run the button.
  4. *Accepted (was Proposed):* keyboard: the words are not extra Tab stops (a page with many would be slow to move through);
     keyboard and screen-reader users change the same words with the section's **Edit** button (Step 1), which
     opens that section's form. The typing box itself is a labelled textbox ("Business name, typing on the page").
  5. *Accepted (was Proposed):* behind its own flag `studio_inline_text`, **on** (100%), public check
     `GET /api/flags/studio-inline-text`, so typing can be turned off without losing Step 1's section tools.
- **How it works (no change to the published site):** the page is still drawn by `SectionRenderer`. After each
  render Studio finds the element showing each field's words (`lib/inlineTextFields.ts`) and marks it; the typing
  box (`components/showroom/studio/InlineTextEditor.tsx`) is placed over it. Studio never edits the page's own
  elements' text, so React keeps control of the page.
- **Options rejected:** making the page's elements `contenteditable` (React then loses track of the text and can
  show stale words or crash; pasted formatting would need cleaning); changing every section in `SectionRenderer`
  to draw its own editor (about 40 places in the code visitors use, high risk for no gain to visitors); a pop-up
  editor beside the text (not "on the page", as the owner asked).
- **Sources:** owner messages of 17–18 Dec 2026; WCAG 2.2 2.1.1 Keyboard (the same change is available by keyboard
  through Edit), 4.1.2 Name, Role, Value (the box is a labelled textbox), 1.4.12 Text Spacing and 1.4.4 Resize Text
  (the box copies the page's computed sizes and grows with the words); React documentation on `contentEditable`
  (React warns against managing children of editable elements); site builders such as Wix and Squarespace let
  owners click text on the page to type in it.
- **Consequences:** Code: `frontend-next/lib/inlineTextFields.ts` and `components/showroom/studio/InlineTextEditor.tsx`
  (new), `components/showroom/studio/PreviewSectionFrame.tsx`, `components/showroom/BuilderPreview.tsx`,
  `views/ShowroomCreate.tsx`, `app/globals.css`, `locales/en.json` (`studio.inlineEdit.*`; other languages fall back
  to English until translated), `backend/lib/featureFlags.ts`, `backend/routes/flags.ts`. Tests:
  `frontend-next/test/showroom/inlineText.test.tsx`, `test/showroom/previewEditing.test.tsx`. Docs:
  `docs/product/FEATURE_FLAGS.md`, `docs/frontend/COMPONENTS.md`, regenerated API reference. No database or saved
  format change. Known small gap: Esc after typing leaves one Undo step that changes nothing. **Fixed 18 Dec 2026** (owner: "all", after the list of next steps): opening the typing box marks where Undo stands (`onTypingStart`), and Esc puts the words back through `onFieldRevert`, which also returns Undo and Redo to that mark, so no empty or cancelled step is left (`views/ShowroomCreate.tsx`, `components/showroom/studio/InlineTextEditor.tsx`, `PreviewSectionFrame.tsx`; tests in `test/showroom/inlineText.test.tsx` and `test/showroom/previewEditing.test.tsx`).
- **How to reverse:** turn the flag off (`FF_STUDIO_INLINE_TEXT=false` or the admin flag route): words change in the
  form only and Step 1's section tools stay. To remove it for good, drop `onFieldChange` from `previewEditing` in
  `ShowroomCreate.tsx`.

### 2026-12-18 — Studio: change and remove photos on the page in the Live preview (Step 2, part 2)

- **Status:** Accepted (owner, 18 Dec 2026: "Yes, continue to photos"). The details that were Proposed (items 3–6) are
  **Accepted (owner, 18 Dec 2026: "Yes, continue to items", after seeing them)**. Item names and prices (part 3) wait for the owner after seeing this part.
- **Decision owner:** Project owner
- **Context:** Part 1 (same date) let owners type words on the page; photos could only be changed in the form.
- **Decision:**
  1. Each photo of the section that is chosen (clicked, or chosen in the Sections list) or pointed at gets two
     buttons in its top-left corner: **Change photo** and **Remove**. This covers the section's own photos (top
     background, About photo, offer photo …) and photos of list entries (items, gallery, team …).
  2. **Change photo** opens the file picker and uses exactly the form's checks and upload (photos only, 10 MB at
     most; `photoFileProblem` is now shared with `PhotoField`, and the server still checks every upload). The new
     photo is saved through the same field as the form, so the form's thumbnail, the preview and Undo follow.
  3. *Accepted (was Proposed):* **Remove** asks first ("Remove this photo (Linen shirt)?" · Cancel / Remove photo), as the owner
     chose for deleting sections; Undo also brings it back. Removing a list entry's photo keeps the entry.
  4. *Accepted (was Proposed):* a list entry's photo is named after the entry ("Change photo: Linen shirt"), else "Items 2".
  5. *Accepted (was Proposed):* keyboard: the buttons appear when the section is chosen, so keyboard users choose it by its name in
     the Sections list and Tab to them (no extra Tab stops on sections that are not chosen).
  6. *Accepted (was Proposed):* behind its own flag `studio_inline_photos`, **on** (100%), public check
     `GET /api/flags/studio-inline-photos`.
- **How it works (no change to the published site):** as for words, Studio finds the picture that shows each photo
  field (`lib/inlinePhotos.ts`, also through the image optimizer's address) and places the buttons over it
  (`components/showroom/studio/InlinePhotoControls.tsx`). Using a button chooses the section, so the buttons stay
  while the file picker or the question is open.
- **Options rejected:** clicking the photo itself (the top section's photo sits under a dark layer and items' photos
  are links, so a click there is ambiguous); dragging a file onto the photo (possible later; no keyboard way);
  removing without asking (owner chose to be asked before deleting).
- **Sources:** owner messages of 17–18 Dec 2026; WCAG 2.2 2.1.1 Keyboard, 2.4.7 Focus Visible and 4.1.2 Name, Role,
  Value (named buttons, reachable by keyboard once the section is chosen), 3.3.1 Error Identification (a wrong file
  says what to choose, as in the form); OWASP File Upload Cheat Sheet (type and size checked in the browser for a
  quick message, and by the server on every upload, unchanged).
- **Consequences:** Code: `frontend-next/lib/inlinePhotos.ts` and
  `components/showroom/studio/InlinePhotoControls.tsx` (new), `components/showroom/studio/PreviewSectionFrame.tsx`,
  `components/showroom/PhotoField.tsx` (shared check), `views/ShowroomCreate.tsx`, `locales/en.json`
  (`studio.inlinePhoto.*`; other languages fall back to English), `backend/lib/featureFlags.ts`,
  `backend/routes/flags.ts`. Tests: `frontend-next/test/showroom/inlinePhotos.test.tsx`,
  `test/showroom/previewEditing.test.tsx`. Docs: `docs/product/FEATURE_FLAGS.md`, `docs/frontend/COMPONENTS.md`,
  regenerated API reference. No database, upload route or saved format change.
- **Found while checking (local only, not changed):** on the local stack a newly uploaded top background photo does
  not draw, in the form's way too: Next.js's image optimizer refuses `localhost` addresses ("url parameter is not
  allowed"), while `lib/imageHosts.ts` counts local uploads as optimizable. Production uploads are on https
  storage hosts, so it does not happen there. **Fixed 18 Dec 2026** (owner: "fix the localhost image optimizer
  issue"): see the entry "Local uploads load without the image optimizer" below.
- **How to reverse:** turn the flag off (`FF_STUDIO_INLINE_PHOTOS=false` or the admin flag route): photos change in
  the form only; words and section tools stay.

### 2026-12-18 — Studio: type item names, descriptions and prices on the page (Step 2, part 3)

- **Status:** Accepted (owner, 18 Dec 2026: "Yes, continue to items"). The details marked *Proposed* below were accepted by
  the owner on 18 Dec 2026 ("Accept and open PR"). With this part, Step 2 (typing straight onto the page) is complete.
- **Decision owner:** Project owner
- **Context:** Parts 1 and 2 (same date) made a section's own words and its photos changeable on the page; the
  words of list entries (an item's name and price) still had to be changed in the form.
- **Decision:**
  1. The words of each list entry can be typed on the page in the same typing box as part 1: item names,
     descriptions and prices, and the same for other lists (plans, team members, questions, services …).
  2. Each change replaces only that entry in its list (the other entries, its photo and its choices stay), through
     the same field as the form, with Undo.
  3. *Accepted (was Proposed):* which words: an entry's plain text fields with words in them, as in part 1. Words a section shows
     differently (a price per size, "4 L: 1,100 ETB · 20 L: 4,800 ETB"; links; product choices) stay in the form.
  4. *Accepted (was Proposed):* two entries with the same words (two items at 500 ETB) each keep their own words, in page order.
  5. *Accepted (was Proposed):* the typing box is named after the entry ("Price (Scarf), typing on the page"), else "Items 2".
  6. *Accepted (was Proposed):* behind its own flag `studio_inline_items`, **on** (100%), public check
     `GET /api/flags/studio-inline-items`; it needs `studio_inline_text`.
- **Options rejected:** a pop-up "edit item" card on the page (more clicks than typing in place, and the form already
  has the full card); changing prices through the item's product link (the product's own price is changed on the
  product, not in the website).
- **Sources:** owner messages of 17–18 Dec 2026; WCAG 2.2 4.1.2 Name, Role, Value (the box names the entry and the
  field), 2.1.1 Keyboard (the same words by the section's Edit button and the form).
- **Consequences:** Code: `frontend-next/lib/inlineTextFields.ts` (list words; search that skips words already
  used), `lib/inlinePhotos.ts` (`slotValue` shared), `components/showroom/studio/PreviewSectionFrame.tsx`,
  `views/ShowroomCreate.tsx`, `locales/en.json` (`studio.inlineEdit.listLabel`), `backend/lib/featureFlags.ts`,
  `backend/routes/flags.ts`. Tests: `frontend-next/test/showroom/inlineText.test.tsx`,
  `test/showroom/previewEditing.test.tsx`. Docs: `docs/product/FEATURE_FLAGS.md`, `docs/frontend/COMPONENTS.md`,
  regenerated API reference. No database or saved format change.
- **How to reverse:** turn the flag off (`FF_STUDIO_INLINE_ITEMS=false` or the admin flag route): list words change
  in the form only; headings, words and photos on the page stay.

### 2026-12-18 — Local uploads load without the image optimizer

- **Status:** Accepted (owner, 18 Dec 2026: "fix the localhost image optimizer issue"). The choice of fix was accepted by the
  owner on 18 Dec 2026 ("Accept and open PR").
- **Decision owner:** Project owner
- **Context:** On the local stack, an uploaded photo (`http://localhost:3001/uploads/...`) did not draw. Next.js 16's
  image optimizer refuses any image whose host resolves to a local, loopback or private IP address and answers
  `400 "url" parameter is not allowed` (an SSRF guard; `node_modules/next/dist/server/image-optimizer.js`,
  `images.dangerouslyAllowLocalIP`, default off). `lib/imageHosts.ts` still listed the local API host as optimizable,
  so `SafeImage` sent those photos through the optimizer. Production storage hosts are public https hosts and were
  not affected; CI's production build and local testing were.
- **Decision:** *Accepted (was Proposed):* keep the optimizer's guard on. `isOptimizableImageUrl` now returns false for `localhost`,
  `*.localhost` and literal loopback, private (10/8, 172.16/12, 192.168/16, 100.64/10), link-local (169.254/16,
  fe80::/10), unique-local (fc00::/7), unspecified and IPv4-mapped IPv6 addresses (`isLocalNetworkHost`). `SafeImage`
  then renders those images `unoptimized`, so the browser loads them straight from the backend. Public hosts are
  unchanged.
- **Options rejected:** `images.dangerouslyAllowLocalIP: true` (opens the optimizer to the server's own network, an SSRF
  risk Next.js warns against, and the setting would reach production builds); turning it on only in development (CI's
  production build and the local stack's production mode would still fail, and the setting is easy to copy into
  production); removing the localhost entry from `images.remotePatterns` (any `next/image` that is not a `SafeImage`
  would then throw for a local upload instead of drawing).
- **Sources:** Next.js 16 `images.dangerouslyAllowLocalIP` docs (`node_modules/next/dist/docs/01-app/03-api-reference/
  02-components/image.md`); OWASP Top 10:2025 A01 (SSRF folded into broken access control) and the OWASP SSRF
  Prevention Cheat Sheet; RFC 1918, RFC 6598, RFC 3927, RFC 4193, RFC 4291.
- **Consequences:** Code: `frontend-next/lib/imageHosts.ts`. Tests: `frontend-next/lib/__tests__/imageHosts.test.ts`.
  Docs: `docs/Production/frontend-next/next-config.md`. Checked on the local stack: a newly uploaded top
  background photo draws (loaded from `localhost:3001/uploads`, natural width 640). Local images are not resized or
  converted to webp/avif, which only matters for local testing.
- **How to reverse:** remove the `isLocalNetworkHost` check from `isOptimizableImageUrl`.

### 2026-12-18 — Websites can be reported and taken down; a taken-down site shows "unavailable"

- **Status:** Accepted (owner, 18 Dec 2026: "yes build both, show unavailable page") for reporting, admin takedown
  and the "unavailable" page. Items 5–8 were proposed while building and accepted by the owner on 18 Dec 2026
  ("accept all four proposed choices and merge the PR"); each can still be reversed as described.
- **Decision owner:** Project owner
- **Context:** Admins could hide posts, listings, comments, messages and reviews, but not a whole website. Only its owner
  could unpublish or delete a site, so removing a scam or impersonating site needed a database change by hand. The
  website "Report" button reported the owner's account with the site named in the details, because the API had no
  website target (NB-059).
- **Decision:**
  1. A website is a report target: `target_type: 'showroom'` (`POST /api/moderation/report`). The website page's
     Report button sends the site itself. Business profiles are still reported through the owner's account.
  2. **Takedown** (`remove_content` on a website report, or Admin → Websites → Take down,
     `POST /api/admin/showrooms/:id/takedown`): the site is set to `archived` with `removed_at`/`removed_by`/
     `removal_reason`, and its old status is kept in `status_before_removal`. Every public read uses
     `status = 'published'`, so the site drops out of search, feeds, the business profile, link previews, the
     sitemap and ordering at once. The row and its sections are kept. The database refuses to publish it while it is
     taken down (`showrooms_removed_not_published`, `migrate116.js`). Takedown needs a reason; the owner gets a
     statement of reasons with the appeal link; reporters are told; open reports on the site close; an audit row
     `showroom.takedown` and a `moderation_decisions` row are written (so the owner can appeal).
  3. **Unavailable page:** the site's address answers `410 { error: 'site_unavailable' }`. Visitors see "This
     website is unavailable" with no reason and no business details. The signed-in owner also sees the reason and an
     "Appeal this decision" link (`/account/standing`). Since 30 Dec 2026 the address with the site's number answers the
     same, and My business, the business page, Website texts and Studio lead the owner there; they said "no website yet"
     or opened the editor before.
  4. **Restore:** an admin (Admin → Websites → Restore, `POST /api/admin/showrooms/:id/restore`, reason required and
     sent to the owner) or a reversed appeal puts the site back with its old status. A site that was live is live
     again at the same address.
  5. *Accepted (was Proposed; owner, 18 Dec 2026):* while taken down, the owner cannot edit, publish or delete the site (`423
     site_taken_down`); it stays as evidence until the decision or an appeal is settled. Reverse: remove the
     `removed_at` checks in `PUT`/`DELETE /api/showrooms/:id`.
  6. *Accepted (was Proposed; owner, 18 Dec 2026):* the owner's paid plan keeps running during a takedown; nothing is refunded or
     paused automatically. Reverse: no code to undo; a pause would be new work in `lib/subscriptionPayments.ts`.
  7. *Accepted (was Proposed; owner, 18 Dec 2026):* a child-safety report on a **website** is queued first and pages the admins, and
     its evidence is held, but it does **not** hide the whole site on its own, unlike a post. One report must not be
     able to take a business offline; an admin decides. Reverse: add `showroom` to `hideForReview` in
     `backend/lib/moderation.ts`.
  8. *Accepted (was Proposed; owner, 18 Dec 2026):* taken-down websites are not purged by the daily moderation purge (keep-everything
     rule, 2026-12-10); deleting one is a manual owner decision. Reverse: add a showroom branch to
     `backend/lib/moderationRetention.ts`.
- **Also fixed:** `GET /api/showrooms` without `owner_id` and without sign-in listed every status (drafts and
  archived sites), because `owner_id === req.user?.id` was `undefined === undefined`. It now lists only published
  sites unless a signed-in owner asks for their own list.
- **Options rejected:** setting a taken-down site to `draft` (drafts expire and can be republished by the owner);
  filtering `removed_at IS NULL` in each of the ~20 public queries (easy to miss one); answering 404 instead of 410
  (the owner asked for an "unavailable" page, and 410 tells search engines to drop the address); showing visitors the
  reason (it could harm a business whose appeal later succeeds).
- **Sources:** EU Digital Services Act Art. 16–17 (notice and action, statement of reasons) and Art. 20 (internal
  appeals), followed already for posts (decision 2026-12-09); Ethiopia's Hate Speech and Disinformation Proclamation
  No. 1185/2020 (platform duty to act on notices; counsel to confirm); RFC 9110 §15.5.11 (410 Gone); how website
  builders and marketplaces handle it (a suspended store or site shows a neutral "unavailable" page to visitors and the
  reason only to the owner, who can appeal); OWASP ASVS 5.0 V8 (authorization on every admin action) and V16
  (security logging).
- **Consequences:** Code: `backend/db/migrate116.js`, `backend/lib/moderation.ts` (`takeDownSite`, `restoreSite`,
  `takeDownSiteAsAdmin`, `restoreSiteAsAdmin`), `backend/lib/appeals.ts`, `backend/routes/admin.ts`,
  `backend/routes/showrooms.ts`; `frontend-next/views/ShowroomView.tsx`, `components/admin/WebsitesPanel.tsx`,
  `components/admin/ReportsQueue.tsx`, `views/Admin.tsx` (Websites tab). Tests: `backend/test/db/siteTakedown.db.test.js`,
  `frontend-next/test/admin/websitesPanel.test.tsx`, `frontend-next/test/ShowroomView.takenDown.test.tsx`,
  `frontend-next/test/reportButton.test.tsx`. Docs: `docs/backend/API.md`, `docs/backend/DATABASE.md`,
  `docs/trust-safety/CONTENT_MODERATION_OPS.md`, generated API reference. Legal text: a lawyer should review the
  takedown and appeal wording before the production clone launches.
- **How to reverse:** hide the Websites tab and the "Take down website" button; restore any taken-down sites from
  Admin → Websites; then the rollback in `migrate116.js`.

### 2026-12-18 — Studio: move, copy and delete list items on the page (Step 3, parts 1–3)

- **Status:** Accepted (owner, 18 Dec 2026: "Start Step 3", with the four recommended choices below).
- **Decision owner:** Project owner
- **Context:** Step 2 made the words and photos of list items changeable on the page; moving, copying and deleting
  an item still needed the form, and the form could only add and remove items.
- **Decision:**
  1. Each list item on the page (a product, menu item, plan, team member, question …) gets a small toolbar in its
     top-right corner: Move earlier, Move later, Copy and Delete. It shows on the item the pointer is on, on the item
     tapped, and on keyboard focus; the buttons stay in the tab order and the focus follows the item after a move.
     A status line tells screen readers what changed.
  2. Delete asks first ("Delete Linen shirt? It leaves your page. Undo brings it back."), as deleting a section and a
     photo do (the owner's "Ask before deleting").
  3. A copy goes right after the original and keeps everything, its photo and any catalogue product link included.
  4. Buttons, not dragging (WCAG 2.2 2.5.7 Dragging Movements needs a non-drag way anyway); dragging may come later,
     next to the buttons.
  5. Each move, copy or delete is its own Undo step, also right after typing in the same list. The whole new list is
     saved through the same field as the form.
  6. Lists filled from an enabled connected data source get no item buttons (the form hides those lists too).
  7. Behind the flag `studio_inline_list_items`, **on** (100%), public check `GET /api/flags/studio-inline-list-items`.
- **How items are found:** the page is drawn by the published site's own code, which Studio does not change. An
  item's box is the largest element around the elements that show its words and photo that holds nothing of another
  item or of the section's heading and photos (`findItemElements`). An item with nothing on the page (empty) has no
  box: the form is the way to it. In a section with one item the box may be the whole list.
- **Options rejected:** drag only (fails WCAG 2.5.7, hard on phones); adding data attributes to the site's renderers
  (changes the published site's code for an editor feature); delete without asking (the owner asked to be asked).
- **Sources:** owner messages of 18 Dec 2026; how Wix, Squarespace and Shopify's theme editor offer copy, delete and
  move on a selected item; WCAG 2.2 2.5.7, 2.5.8 (targets at least 24 px; these are 32 px), 4.1.2, 4.1.3 (status
  messages), 2.4.3 (focus order).
- **Consequences:** Code: `frontend-next/lib/inlineListItems.ts`, `components/showroom/studio/InlineItemControls.tsx`,
  `components/showroom/studio/PreviewSectionFrame.tsx`, `views/ShowroomCreate.tsx`, `locales/en.json`
  (`studio.inlineItem.*`), `backend/lib/featureFlags.ts`, `backend/routes/flags.ts`. Tests:
  `frontend-next/test/showroom/inlineListItems.test.tsx`, `test/showroom/previewEditing.test.tsx`. Docs:
  `docs/product/FEATURE_FLAGS.md`, `docs/frontend/COMPONENTS.md`, regenerated API reference. No database or saved
  format change; the server's section size limit still applies to copies.
- **Part 2 (same day, owner: "Continue to part 2"):** "Add item" under the last item on the page adds an empty item at
  the end (as the form's Add does) and opens it where it is filled in: the form, or the one-section panel when the form
  is hidden, or the Edit tab on a phone, with the focus in its first field (an empty item has nothing on the page to
  type over; choice 3 of the plan). The form's item cards get Move up, Move down and Copy under their remove button,
  behind the same flag, so both ways can do the same things; each is its own Undo step there too. Code:
  `lib/inlineListItems.ts` (`emptyItem`), `PreviewSectionFrame.tsx`, `BuilderForm.tsx` (`onListChange` prop),
  `views/ShowroomCreate.tsx` (`openItem`), `locales/en.json` (`builder.form.moveItemUp`, `moveItemDown`, `copyItem`,
  `studio.inlineItem.added`).
- **Part 3 (checks, 18 Dec 2026):** Step 3 is complete. On a phone (iPhone 13 size, touch) a tap on an item
  shows its toolbar; the buttons are 32×32 px (WCAG 2.2 SC 2.5.8 target size, AA minimum 24 px); every toolbar
  stays inside the screen; Move earlier works; Delete asks first and Cancel keeps the item; Add item switches to
  the Edit tab with the new item's first field focused. With the keyboard alone, Tab reaches each item toolbar
  (after the section's own buttons and links), Enter moves the item, focus stays on a button of the same item
  (on "Move earlier" when "Move later" became disabled at the end of the list), and the status line announces
  "{name} moved to place {n} of {count}." A focused toolbar is fully shown (`focus-within`, WCAG SC 2.4.7)
  once its 150 ms fade ends. No code change was needed in part 3.
- **How to reverse:** turn the flag off (`FF_STUDIO_INLINE_LIST_ITEMS=false` or the admin flag route): items are
  added and removed in the form only; typing and photos on the page stay.

### 2026-12-18 — A backend deploy only passes once Render runs the deployed commit

- **Status:** Accepted (owner, 18 Dec 2026: "add the commit check to health and deploy").
- **Decision owner:** Project owner
- **Context:** The deploy of `a07e9ca` (website takedown, PR #406) was green in GitHub, but Render's new instance
  never opened its port: Render timed out after 15 minutes and kept serving the previous build. The deploy job only
  checked that Render accepted the deploy hook, and the post-deploy health check only checked that `/health`
  answered, which the old build still did. The next deploy (`b964da4`) went live, so the cause looked one-off.
- **Decision:**
  1. `GET /health` returns `commit`: the Git SHA the instance was built from (`RENDER_GIT_COMMIT`, which Render
     sets at build and run time on every runtime, Docker included; else `GIT_COMMIT`, baked into the image from the
     same build argument). Only a 7–40 character hex value is shown; anything else is `null`.
  2. The deploy workflow's `deploy-backend` job waits up to 30 minutes for `/health` to report that commit, or a
     newer one that contains it, and fails (with a Telegram alert when configured) if it does not. A present but
     `null` `commit` fails at once, because the deploy cannot be confirmed. Details in
     `docs/infrastructure/CI_CD_PIPELINE.md` § deploy-backend.
- **Disclosure:** the SHA is public on `/health`. The repository is private, so it reveals nothing an outsider can
  look up; Vercel and most hosts show the deployed commit the same way. `version` was already public.
- **Options rejected:** polling Render's API for the deploy status (needs a Render API key as a new secret, and
  ties the check to one host); a fixed longer wait before the health check (still cannot tell old code from new);
  a Render-side health check only (`/livez` keeps a broken new instance from taking traffic, but cannot make the
  GitHub deploy fail).
- **Cost:** free. Up to 30 extra GitHub Actions minutes on a failed deploy, normally 2–5.
- **To reverse:** delete the "Wait until Render runs this commit" and "Notify Telegram when Render did not switch"
  steps and the job's `timeout-minutes` in `.github/workflows/deploy.yml`. The `commit` field can stay; remove it
  from `lib/health.ts`, `index.ts` and the `Dockerfile` only if it is not wanted.

### 2026-12-18 — Studio: drag sections to a new place (Step 4, parts 1–3: the Sections list and the Live preview)

- **Status:** Accepted (owner, 18 Dec 2026: "Start Step 4", with the four recommended choices below).
- **Decision owner:** Project owner
- **Context:** sections move one place at a time with the arrow buttons (in the Sections list and in each
  section's toolbar on the Live preview). Moving a section from the bottom of a long page to the top took many
  clicks. Comparable builders: Shopify's theme editor drags sections by a handle in the sidebar list and has move
  up and down on the page; Squarespace and Wix drag on the page; Notion drags blocks by a ⋮⋮ grip. On phones they
  drag from a small grip so the rest of the screen still scrolls.
- **Decision (the four choices):**
  1. Dragging works in the Sections list (part 1, this entry) and later on the Live preview (part 2), each next to
     the arrow buttons.
  2. Phones drag from the grip in the Sections list; on the preview they keep the arrows.
  3. The arrow buttons stay everywhere. WCAG 2.2 SC 2.5.7 (Dragging Movements, AA) needs a single-pointer way
     that does not drag, and keyboard and screen-reader users (SC 2.1.1) use the arrows. The grip is therefore
     `aria-hidden` and not in the tab order (a focusable button that does nothing on Enter would mislead).
  4. List items (Step 3) stay buttons only; no item dragging.
- **How it works (part 1):** each row of "On your page" has a ⋮⋮ grip (24×36 px, at least the 24 px of WCAG 2.2
  SC 2.5.8). Pressing it with a mouse, pen or finger and moving shows a line where the section will land; near
  the list's top or bottom edge the list scrolls. Letting go moves the section as one Undo step; Esc cancels
  (and only ends the drag, not other Esc actions). A status line announces "Contact moved to place 1 of 5."
  Only the grip takes touch (`touch-action: none`), so the list still scrolls with a finger elsewhere. A second
  finger and a right click are ignored. Positions count the shown sections; an unknown or retired key from an
  old draft keeps its slot, the same rule as the arrows (`lib/sectionOrder.ts`). No new library: pointer events
  work for mouse, pen and touch (the browser's own drag and drop does not work with touch), so nothing is paid
  or added to the bundle.
- **Checks:** unit tests for the order helpers and the panel drag (down, to the end, to the top, dropped in
  place, Esc, right click, second finger) and a Studio test (one Undo step; flag off leaves no grips). In the
  real app on a 1440 px screen, dragging Contact from place 5 to the top moved it on the page too, showed the
  drop line, announced the move, Esc left the order unchanged and Undo restored it; on an iPhone 13 size screen a
  touch drag did the same.
- **Feature flag:** `studio_section_drag` (on). Public check: `GET /api/flags/studio-section-drag`.
- **Part 2 (the Live preview):** each section's toolbar on the preview starts with the same ⋮⋮ grip (24×36 px,
  `aria-hidden`, not in the tab order) on computers and tablets. Dragging it dims the section, shows a line across
  the preview where it will land and scrolls the preview near its top and bottom edges (faster closer to the
  edge). The drop places the section before the one under the line (or at the end); it is one Undo step, the
  section stays chosen, and its status line says "Contact moved to place 1 of 5." Esc cancels; a drop right
  above or below where it started, a right click and a second finger move nothing; closing the preview mid-drag
  ends it cleanly. Phones get no grip on the preview (choice 2): there the preview's arrows stay and dragging is in
  the Sections list. Code: `lib/previewSectionDrag.ts` (the drag, without React state on every pointer move) and
  `moveSectionBefore` in `lib/sectionOrder.ts`. Checked in the real app: on a 1440 px screen and on an iPad Mini
  (landscape, touch), dragging Contact from the bottom to the top edge scrolled the preview to the top, showed the
  line above the first section, and dropped Contact there; Undo restored the order. On an iPhone 13 size screen the
  preview had no grips and its 10 arrow buttons.
- **Part 3 (checks, 18 Dec 2026):** Step 4 is complete; no code change was needed. Keyboard: Tab through the
  Sections list goes name, Move up, Move down, Remove for each row and never stops on a grip; Enter on "Move
  Contact up" moves it. Screen readers: every grip (list and preview) is `aria-hidden` with no tab stop, the list
  reads as "On your page" with numbered rows and named buttons, and moves are announced in status lines. axe-core
  (WCAG 2.0–2.2 A and AA rules) on the Sections list and the preview, on a computer and a phone, found nothing in
  the drag; its one finding was already on main, in the "Add a section" catalogue (see below). Hide form: dragging
  on the preview still works. 320 px wide (WCAG 1.4.10 reflow): the rows with their grip fit and the page does
  not scroll sideways. Phone: a finger swipe that starts on a row (not its grip) scrolls the list and moves
  nothing, so the grip's `touch-action: none` does not trap scrolling.
- **Found while checking, and fixed (owner, 18 Dec 2026: "Fix catalogue names too"):** axe
  `label-content-name-mismatch` (WCAG 2.5.3 Label in Name, level A) on the "Add a section" buttons that show a
  Premium or Pro badge, in the Sections list and in the preview's "Add a section below" picker. This was already on
  main. The button was named "Add Big button" while its visible text is "Big button Premium", so a voice-control
  user saying what they see did not match it. Now `addSectionName` (in `SectionsPanel.tsx`) names it "Add Big
  button Premium" (new text `studio.addSectionTier`, "Add {{name}} {{tier}}"), and a space between the name and the
  badge makes the button's text read "Big button Premium" rather than "Big buttonPremium" (the space is not drawn:
  the button lays them out with flex). Checked on a blank page with axe-core 4.14.1 (every case failed without the
  space and passed with it) and in the real app: axe finds nothing on the Sections list, the preview and the
  picker, on a computer and a phone. Tests check that each badged button's name ends with its visible text.
- **How to reverse:** turn the flag off (`FF_STUDIO_SECTION_DRAG=false` or the admin flag route): the grips go
  from the list and the preview, and sections move with the arrows only, as before.

### 2026-12-18 — Studio: fill in what is missing, on the page (Step 5, part 1: empty words)

- **Status:** Accepted (owner, 18 Dec 2026: "Start Step 5", with the four recommended choices below).
- **Decision owner:** Project owner
- **Context:** after Steps 1–4, words that are empty (a removed subtitle, no button words, an empty section heading)
  are not drawn on the page, so there was nothing to click: they could only be filled in on the form. Contact
  details and links (phone, WhatsApp, email, social links, the video link: 12 fields) and switches, choices and
  dates (about 10 fields) also needed the form.
- **Decision (the four choices):**
  1. Empty words show as "Add …" chips on the chosen section only (not faint placeholder text in every section,
     which looks busy and can be mistaken for real words). Studio only; never on the published site.
  2. A tap opens an empty typing box (the field's name as a hint), not sample words.
  3. (Part 2) A wrong phone, email or link keeps its box open with a message saying what is wrong.
  4. Switches, choices and dates stay in the form (the section's Edit button opens it).
- **How it works (part 1):** each empty plain-word field of the chosen section (not phone, email or link fields,
  not the words of list entries, which come with "Add item") gets a chip "Add One line about you" at the section's
  bottom left (32 px tall, in a group "Empty words in Top of your page"). A tap puts the field's name in as a
  stand-in, ending in an invisible word joiner (U+2060) so it is told apart from the same words elsewhere, so the
  page draws it where it belongs; the Step 2 typing box then opens over it, empty, with the field's name as its
  hint. Typing fills the field (the form follows); Enter or a click elsewhere keeps it. Esc, or closing it with
  nothing typed, leaves the field empty and Undo where it was (no step). The stand-in is one Undo step whose
  "before" is the empty field and the first keystroke joins it however long the owner waits, so one Undo empties
  the field again and never brings the stand-in back. A stand-in is never stored: the draft autosave and the
  publish payload empty any value ending in the mark (`withoutStandIns`). While the box is open the form shows the
  stand-in in that field until the first keystroke. Some sections draw a field only together with other content
  (for example a team heading with its members): checked in tests, 80 of the 90 plain-word fields show on their
  own; for the others the tap puts the field back to empty and opens the form at that section, and a status line
  says so.
- **Checks:** unit tests (which fields are empty; chips only on the chosen section and with the flag; typing,
  Enter, Esc, closing empty; a field the section does not draw opens the form; a stand-in is never saved) and
  Studio tests (a slow first keystroke still undoes in one step; the draft saved while the box is open has no
  stand-in; flag off). In the real app on a 1440 px screen and an iPhone 13 size screen: emptying "One line about
  you" in the form showed the chip on the chosen top section; a tap opened the empty, focused box with its hint;
  after a 1.5 s pause, typing showed on the page and in the form; one Undo emptied it and the chip came back; Esc
  after typing left it empty.
- **Found while checking (already on main, not part of this change):** on a phone the top section's "Change photo"
  and "Remove photo" buttons overlap the section's own toolbar. Listed for the owner. **Fixed 19 Dec 2026** (Step 6
  part 1, entry below).
- **Feature flag:** `studio_add_missing_words` (on). Public check: `GET /api/flags/studio-add-missing-words`.
- **How to reverse:** turn the flag off (`FF_STUDIO_ADD_MISSING_WORDS=false` or the admin flag route): no chips;
  empty words are filled in on the form only. Typing over words already on the page stays.
- **Part 2: contact details and links on the page** (owner, 18 Dec 2026: "Continue to part 2"). The contact
  section's phone, email and WhatsApp number and the social section's seven links are drawn as links
  (`tel:`, `mailto:`, `https://wa.me/…`, the link itself); Studio finds each by its address (`lib/inlineDetails.ts`)
  without changing how sections draw. In Studio a click on one opens a small box under it instead of following the
  link (the link also gets a screen-reader hint "In Studio this opens a box to change it."). The box has the
  field's label, the right keyboard (`type="tel"`, `email`, `url`) and the form's own checks
  (`lib/builderFieldRules.ts`): a wrong value keeps the box open, with `aria-invalid` and a message saying what is
  wrong (choice 3); `https://` is added to a bare link; `javascript:` and similar links are refused. Enter or Save
  keeps it, Esc, Cancel or a press outside leaves it as it was; saving it empty removes it (the box says so). Each
  save is its own Undo step. Empty ones, and the video link (which shows a player, not a link), get "Add Email" or
  "Change YouTube link" chips on the chosen section, next to part 1's chips. Focus goes back to the link (or its
  chip) when the box closes; a status line says "Email saved." or "Email removed.". The phone numbers of branches
  (inside a list) stay in the form with the rest of the branch.
- **Part 2 checks:** unit tests (which fields; finding each link; a click opens the box and does not follow the
  link; Enter saves; a wrong number keeps the box open with its message; Esc and Cancel; an empty save removes it
  and the chip comes back; `https://` added and `javascript:` refused; the video chip; focus returns; flag off) and
  Studio tests (two quick saves are two Undo steps; flag off). In tests, all 10 phone, email and social fields were
  found as links on the page; the video link gets a chip.
- **Part 2 feature flag:** `studio_inline_details` (on). Public check: `GET /api/flags/studio-inline-details`.
  **How to reverse:** turn it off (`FF_STUDIO_INLINE_DETAILS=false`): links on the Studio preview are left alone
  and these fields change in the form only.
- **Part 3: phone, keyboard and screen-reader checks** (owner, 18 Dec 2026: "Continue to part 3"). Checked in the
  real app on a 1440 px screen, an iPhone 13 size screen and a 320 px wide screen (WCAG 1.4.10 reflow), with
  axe-core (WCAG 2.2 A and AA) on the chosen section and on the open box, Tab and Esc runs, and the accessibility
  tree. Found and fixed:
  1. Tab could leave the box while it stayed open, and Esc then did nothing. The box is now a modal dialog
     (`aria-modal`) and Tab and Shift+Tab stay inside it (WAI-ARIA dialog pattern); Esc, Cancel or Save leave it.
  2. After typing words opened from an "Add …" chip, focus was left on the page body (WCAG 2.4.3). It now goes to
     that chip if the words are still empty, else to the next chip, else to the section's tools.
  3. After removing a contact detail, focus was left on the page body too: Studio hands the preview its words a
     moment later (`useDeferredValue`), so focus was put on the old link just before it went. Focus now waits for
     the page to redraw, then goes to the link or its new chip.
  4. The chips were drawn over the bottom of the chosen section and covered its content (axe `target-size` on the
     contact section's "Chat on WhatsApp" button). They now sit in a row below the section's content, so the
     chosen section is about 40 px taller in Studio while chips show; nothing is covered.
  5. The Save button's hover colour (`bg-primary/90`) had a contrast of 4.32:1 with its white words; it now darkens
     on hover instead (`hover:brightness-90`).
  After the fixes: no axe findings on any of the three screens; the box stays inside the screen (304 px wide on a
  320 px screen); chips are 32 px tall and the box buttons 36 px (WCAG 2.5.8 asks for 24 px); every link Studio
  opens a box from has the description "In Studio this opens a box to change it."; the box is a dialog named after
  the field, its field is marked invalid with the message as its description and an alert. Not checked: a real
  screen reader (VoiceOver, TalkBack, NVDA) and a phone's on-screen keyboard covering the box; the box scrolls
  itself into view and phones also scroll a focused field into view. Listed for the owner to try on a phone.
  The phone overlap of the top section's photo buttons with its toolbar (above) was fixed in Step 6 part 1.

### 2026-12-19 — Studio: reach every word and link on the page with a keyboard or screen reader (Step 6)

- **Status:** Accepted (owner, 19 Dec 2026: "Start Step 6", with the recommended option 1).
- **Decision owner:** Project owner
- **Context:** after Steps 1–5, a mouse or touch user can type over words, change photos, list items, contact
  details and links on Studio's Live preview, but words already on the page are reached only by clicking them. A
  keyboard or screen-reader user had to use the form for them. That meets WCAG 2.1.1 (the form does the same), but
  is not the same experience.
- **Options:** (1) a "Words" button in each section's toolbar opening a menu of the section's words and links,
  each opening the same box a click opens (WAI-ARIA menu button pattern; one more Tab stop per section; site
  builders such as Wix and Squarespace let keyboard users pick text from a panel or menu); (2) make every word on
  the page a Tab stop (rejected: the top section alone adds 3 stops and a product list dozens, and the page reads
  differently to a screen reader while editing); (3) arrow keys within a chosen section (rejected: hard to
  discover, and it clashes with screen-reader keys). Chosen: 1.
- **Part 1, phone photo buttons (the item listed in the Step 5 entry):** on a phone the top section's "Change
  photo" and "Remove photo" buttons (in the photo's top-left corner) were under the section's toolbar (top-right,
  about 310 px wide on a 390 px screen). They already stepped below an item's toolbar; they now step below the
  section's toolbar too, the same way. On a wide screen they stay in the photo's corner. Checked on an iPhone 13
  size screen (toolbar 173–215 px, buttons from 219 px: no overlap) and in tests (narrow and wide).
- **Part 2, the "Words" menu (section words and links):** each section's toolbar has a "Words" button (a "T", named
  "Words and links in Top of your page") after Edit. It opens a menu (Radix `DropdownMenu`: Enter, Space or ArrowDown
  opens it, arrow keys, Home and End move, Esc closes and gives focus back to the button) listing the section's own
  words and links in the form's order, each with its current words under its name. Choosing one does what a click or
  chip does: words on the page open the Step 2 typing box over them; empty words ("Add One line about you") the Step 5
  empty box; a phone, email or link (Step 5 part 2) its box, under the link or else under the button; words the
  section does not show on their own (such as a team heading with no members) say so and open the form at the
  section. When that box closes (Enter, Esc, Save, Cancel), focus goes back to the Words button. Words of list entries
  are not in this menu (part 3). The menu stays 8 px inside the screen.
- **Part 2 checks:** unit tests (the order and names; typing, Esc and focus back; "Add" and Enter; a contact detail;
  a field the section does not show opens the form; flag off) and a Studio test (flag off). In the real app on a 1440
  px screen with the keyboard only: Tab from Edit reaches Words; Enter opens the menu on the first entry; arrows, Home,
  End move; Esc closes back to the button; Enter on "Business name" opened the typing box, typing and Enter kept it and
  focus came back to Words; Ctrl+Z undid it; in the contact section "Phone" opened its box and Esc came back to Words.
  On an iPhone 13 size screen the same by touch. axe on the open menu: no findings.
- **Part 3, words of list entries:** each list entry's own toolbar (Step 3: move, copy, delete) now starts with a
  Words button ("Words in Linen shirt") opening a menu of that entry's words only (name, description, price …), each
  opening the typing box over them on the page; words the entry does not show on their own (a product's choices) say
  so and open the form at the section. Focus comes back to that entry's Words button when the box closes. The menu
  is the same component as the section's (`components/showroom/studio/WordsMenu.tsx`), under the same flag; there
  is no "Add …" for an entry's empty words (as in Step 5, "Add item" covers new entries). The entry toolbar is one
  button (32 px) wider.
- **Part 3 checks:** a unit test (the entry's own words only; typing over the price changes only that entry; focus
  comes back to its Words button). In the real app on a 1440 px screen, keyboard only: Tab reached the first
  product's Words button, Enter opened its menu (name, short description, price, and four choice fields marked
  "opens the form"), ArrowDown and Enter opened the typing box over the description, Esc came back to the button. On
  an iPhone 13 size screen the same by touch. axe on the menu: no findings.
- **Part 2 feature flag:** `studio_words_menu` (on). Public check: `GET /api/flags/studio-words-menu`. **How to
  reverse:** turn it off (`FF_STUDIO_WORDS_MENU=false`): no Words button; words are reached by clicking them or in the
  form.
- **Part 4, checks:** full gates (lint with no errors, type check, all 3419 frontend tests, the production build, the
  CSS check, backend type check and flag tests, docs freshness). In the real app on a 1440 px screen, an iPhone 13 size
  screen and a 320 px wide screen (WCAG 1.4.10 reflow), every section of the starter page: the Words menu opened by
  keyboard, listed the section's words with its name and words as each entry's name (screen readers read "Business
  name Fashion & Clothing Store"), stayed inside the screen, had no axe findings (WCAG 2.2 A and AA), and Esc gave
  focus back to the button; axe on the whole preview with toolbars showing: no findings. Found and fixed:
  1. On a 320 px screen the section toolbar, one button wider with Words, was 348 px and started 25 px off the screen.
     Each section frame is now a CSS container (`@container`) and the toolbar's section name (shown for sighted users
     only; every button already says it) hides when the section is narrower than 24rem (384 px): 232 px, inside.
  2. On a 320 px screen the left product cards' toolbars (174 px with Words, on 140 px cards) started 26 px off the
     screen. An entry's toolbar now never starts left of the section.
  3. (Already on main since Step 2.) On narrow product cards the "Change photo" button (about 180 px with Remove)
     spilled over the next card and covered its Remove button. On a photo narrower than 220 px, Change photo now
     shows its icon only (36 px, with its full name for screen readers and as a tooltip).
  Not checked: a real screen reader (VoiceOver, TalkBack, NVDA); listed for the owner. A production build right after
  the local dev server failed on unrelated pages with stale dev files in `.next`; with a clean `.next` it passes.

### 2026-12-20 — Studio: typing on a large page stays fast, and on-page editing is guarded by browser tests (Step 7)

- **Status:** Accepted (owner, 20 Dec 2026: "Start Step 7", with the recommended option 1). Parts 1–4 done (20 Dec 2026).
- **Decision owner:** Project owner
- **Context:** Steps 1–6 added editing on Studio's Live preview. Nothing measured how fast typing stays on a big
  page, and no browser test covered on-page editing. Target: Google's Interaction to Next Paint (INP) "good" limit,
  200 ms or less for most interactions (web.dev/articles/inp), checked at a 4× slowed CPU (Chrome DevTools'
  standard stand-in for a mid-range phone).
- **Part 1, how it was measured:** the production build on the local stack, Starter account, all 51 sections on one
  page (about 8,500 elements) with 24 products, in Chromium with the Event Timing API (the slowest event of each
  key press or click, as INP counts it). Three actions: typing 12 keys in the form's "Business name", typing 12 keys
  in the typing box over the business name on the page, and four clicks choosing other sections. The
  measuring script became the speed guard of part 3. Runs vary by about ±30%; each line is a typical run.
- **Part 1, what was slow:** (1) every key press in the form redrew every field of all 51 sections (each field got a
  new handler on every keystroke), about 57 ms of the browser updating inputs per key at 4× CPU; (2) the preview
  rebuilt every section's data on each change, so every section redrew and searched its page for words and links
  again; (3) choosing a section changed the object handed to the preview, so all 51 frames and sections redrew.
- **Part 1, changes (no visible change, no new flag; the existing flags still switch each feature):**
  1. `BuilderForm`: a section's fields redraw only when one of that section's own values changes (`React.memo` on
     `SectionFields`); Studio hands the form handlers that never change.
  2. `BuilderPreview`: a section whose values did not change keeps its data object, and the published
     `SectionRenderer` is memoised (with steady props: products, profile, callbacks), so it is not redrawn.
  3. `PreviewSectionFrame`: it looks for its words and links again only when its page was redrawn (a
     `MutationObserver` on the section) or what it looks for changed, instead of after every redraw.
  4. The chosen section reaches the frames through a small store (`lib/selectionStore.ts`,
     `useSyncExternalStore`): choosing another section redraws two frames, not the whole preview.
- **Part 1, results (slowest event per key or click; p50 / p75 / max, ms):**

  | Screen, CPU | Typing in the form | Typing on the page | Choosing a section |
  |---|---|---|---|
  | Computer 1440 px, 1× before | 72 / 72 / 80 | 80 / 88 / 152 | 112 / 128 / 128 |
  | Computer 1440 px, 1× after | 24 / 24 / 24 | 40 / 40 / 48 | 40 / 64 / 144 |
  | Computer 1440 px, 4× before | 448 / 496 / 680 | 304 / 416 / 480 | 584 / 1,272 / 1,272 |
  | Computer 1440 px, 4× after | 48 / 56 / 72 | 80 / 88 / 144 | 160 / 192 / 256 |
  | iPhone 13 size, 4× before | 264 / 296 / 696 | 56 / 72 / 80 | 464 / 632 / 632 |
  | iPhone 13 size, 4× after | 48 / 56 / 80 | 40 / 72 / 88 | 120 / 128 / 192 |

  Everything is now inside the 200 ms "good" limit at p75 on a 4× slowed CPU, except one run's choosing a section on
  the computer (256 ms at p75, 192 ms in the others). What is left there is mostly the browser laying out the
  8,500-element page and placing the chosen section's photo and item buttons; a real page with 51 sections is rare.
- **Part 1 checks:** unit tests (`test/showroom/previewSpeed.test.tsx`: the form and the preview redraw only the
  changed section, and fail without the change; the chosen section through the store; words found again when a
  page redraws with the same data), all 3438 frontend tests, lint, type check, production build and CSS check. In
  the real app the earlier real-browser checks were run again: typing over words and Undo, Add item and moves,
  list entry words, contact details by keyboard (tab order, the box's Tab trap, Esc focus), the Words menu (axe:
  no findings). All unchanged.
- **Options rejected:** a virtualised preview, drawing only the sections on screen (it changes what the owner sees
  while scrolling and breaks the find-on-page approach); deferring section choice with `startTransition` (the
  outline would lag behind the click); turning features off on big pages.
- **Cost:** free. **To reverse:** revert the part 1 commit; nothing is stored or sent differently.
- **Part 2, browser tests:** `frontend-next/e2e/studio-preview-editing.spec.ts`, in the existing `chromium`
  project of the CI job `e2e` (production build, throwaway Postgres, seeded E2E account; no new job, no new secret).
  Six tests on a 1440 px screen, each starting from the first Business & Commerce template: typing over the business
  name changes the page and the form, Esc leaves words as they were, Undo puts them back; "Add" for an empty contact
  word; a wrong phone number is refused with a message and `aria-invalid`, a right one is saved as a `tel:` link and
  focus comes back to it; moving a product earlier changes the page and Undo moves it back, focus staying on the
  moved product's buttons; the Words menu by keyboard alone (Tab to it, Enter opens on the first entry, Esc back to
  the button, Enter on an entry opens the typing box with focus, Esc back to the button); axe (WCAG 2.2 A and AA) on
  the chosen contact section with its tools and chips showing. Locally: 18 of 18 runs passed (each test three
  times), about 8 seconds per test.
- **Part 2, found and fixed:** pressing Enter on a Words menu entry very quickly after the menu opened (as a test
  does, and as a fast keyboard or switch user might) opened the typing box and closed it again at once: the closing
  menu took the focus back from the box. The box now opens only when the menu has finished closing
  (`onCloseAutoFocus` in `WordsMenu.tsx`); the test failed 3 of 3 times before and passes 3 of 3 after.
- **Part 2, CI cost:** about 1 minute more per run of the `e2e` job (six tests, each signing in and opening
  Studio). GitHub Actions minutes on this public repository are free; nothing else changes.
- **Part 3, the speed guard:** `frontend-next/e2e/studio-typing-speed.spec.ts`, in the same `chromium` project. It
  does what part 1 measured (every section, 24 products, CPU slowed 4× through the Chrome DevTools Protocol; 12 keys
  in the form, 12 keys in the typing box on the page, four clicks choosing sections) and fails if the p75 of any of
  the three is over 600 ms, 3× the 200 ms target, so a slower CI machine does not fail it but a gross regression
  does. Each run's numbers are attached to the test result and printed in the CI log. Locally: three runs passed
  (p75 64–96 ms typing in the form, 80–96 ms on the page, 192–208 ms choosing a section). With part 1's changes taken
  out again it failed as it should (choosing a section 944 ms; typing 360 and 376 ms). It times the browser on the
  CI machine, so it guards against big slowdowns, not small ones. **To reverse:** delete the spec file. The sign-in
  and template steps both Studio specs use are in `frontend-next/e2e/studio.ts`.
- **Part 3, CI cost:** about 30 seconds more per `e2e` run (free on this public repository).
- **Part 4, docs and checks:** the browser tests and the speed guard are described in
  `docs/ENGINEERING_STANDARDS.md` (Testing Standards) and the speed work in `docs/frontend/COMPONENTS.md`. After
  merging main: lint (no errors), type check and strict type check, all 3438 frontend unit tests, the production
  build, the CSS check, docs freshness and links; on that build the seven Studio browser tests and the other
  showroom browser tests (11 passed; speed guard p75 80 / 104 / 216 ms). No backend change, so no backend checks.
  The whole `e2e` job (every spec, with its sandbox payment and Google settings) runs in CI on the pull request.
  **Total CI cost of Step 7:** about 1.5 minutes more per `e2e` run, free on this public repository.
- **Not checked:** a real phone (the 4× slowed CPU stands in for one), and Safari's engine (the Studio specs run in
  the `chromium` project only, like the other CI journeys).

### 2026-12-20 — Studio: drag list items on the Live preview (Step 8)

- **Status:** Accepted (owner, 20 Dec 2026: "Start Step 8", with the recommended option 1). Parts 1–3 done
  (20 Dec 2026).
- **Decision owner:** Project owner
- **Context:** Step 3 gave each list item on the page a toolbar with Move earlier and Move later. Moving an item
  from first to last place in a list of 12 takes 11 clicks. Website builders let owners drag the item instead
  (Wix, Squarespace and Shopify's theme editor all show a grip handle and a drop line). WCAG 2.2 SC 2.5.7
  (Dragging Movements, AA) requires a way to do the same without dragging; the Step 3 buttons are that way and stay.
- **Decision (part 1, computers and tablets), behind the new flag `studio_item_drag` (on):**
  1. When a list has two or more items, each item toolbar starts with a grip (`data-item-grip`, a "Drag to move …"
     tooltip). It is hidden from screen readers, which use the move buttons.
  2. Pressing the grip and moving the pointer dims the item and shows a drop line before or after the nearest item:
     between items in a row (a vertical line) or between rows (a horizontal line), so grids and columns both work.
     Near the top or bottom of the preview it scrolls, like the section drag of Step 4.
  3. Letting go saves the new order as one Undo step and says "… moved to place 3 of 5." in the toolbar's status
     line; a drop in the same place changes nothing. Esc cancels ("… stays in place 3."). Only the main mouse
     button starts a drag.
  4. On the phone layout the grip is not shown yet (part 2 adds a short press, so scrolling keeps working).
     **Done in part 2,** see below.
  Code: `lib/previewItemDrag.ts` (where the drop goes, the move, the drag itself), `InlineItemControls` (the
  grip), `PreviewSectionFrame` (saving and the status line), `ShowroomCreate` (the flag).
- **Options rejected:** a drag library such as dnd-kit (another dependency for one gesture; the section drag of
  Step 4 already works without one); dragging the whole item instead of a grip (it would clash with clicking words
  and photos to edit them); dropping the move buttons (needed for WCAG 2.5.7 and the keyboard).
- **Part 1 checks:** unit tests `test/showroom/itemDrag.test.tsx` (drop positions in a column and a grid, the
  move, the grip and the flag, drop, drop in place, Esc, right button), all 3446 frontend unit tests, lint, type
  check, backend type check and flag tests, the production build and CSS check. In Chromium on the production
  build (Starter, Fashion & Clothing): the items grid (two cards a row) and the FAQ column at 1440, 1024, 900 and
  768 px wide: the drop line shows between the right items, a drop saves the new order and says so, one Undo puts
  it back, Esc leaves the item in place and says so, no text gets selected while dragging, and every item toolbar
  with its grip stays inside the screen.
- **Part 2, phones and touch screens (owner, 20 Dec 2026: "Continue to part 2"):**
  1. A finger lifts the item only after resting on the grip for 300 ms (moving less than 8 px), the pattern of
     Android's and iOS's own reorderable lists and of dnd-kit's touch sensor. A finger that moves first is a scroll,
     so a swipe that starts on the grip scrolls the page and nothing is moved or said. A quick tap does nothing.
  2. Once lifted, the page stops scrolling under the finger (a non-passive `touchmove`; each grip keeps one from
     the start, since browsers decide when a touch begins whether it may block scrolling). The long-press menu and
     text selection are held back, and Android phones give a 10 ms vibration (`navigator.vibrate`, where offered).
  3. The edges scroll the preview only after the pointer has moved 16 px, so pressing a grip near the top of the
     preview no longer scrolls it at once (found in this part's browser check; mouse and pen too).
  4. The phone layout gets the grip. The grip is 24 × 32 px (WCAG 2.2 SC 2.5.8 asks for 24 px at least), and the
     toolbar grows from 174 to 200 px, still inside a 320 px screen.
  Mouse and pen start at once, as before.
- **Part 2 checks:** four more unit tests (a short press lifts and then blocks scrolling; a swipe scrolls with no
  change or message; a tap does nothing; no edge scroll before the pointer moves), each failing without its change;
  all frontend unit tests, lint, type check, production build. In Chromium with touch (`Input.dispatchTouchEvent`)
  at iPhone 13, iPhone SE, Pixel 7 and 320 px sizes: a fast swipe starting on the grip scrolled the preview by
  about 340 px and moved nothing; a press of 450 ms lifted the item; the page did not move under the finger; the
  drop line showed beside the next card; the drop saved and said "… moved to place 2 of 3."; one Undo put it back;
  no text was selected; the toolbar stayed inside the screen. **Not checked:** a real phone, and Safari's engine
  (iOS Safari is expected to behave the same: it honours non-passive `touchmove` the same way).
- **Part 3, browser tests (owner, 20 Dec 2026: "Continue to part 3"):** two tests in
  `e2e/studio-preview-editing.spec.ts`, run by the CI `e2e` job against the real API: (1) at 1440 px, the mouse drags
  the first card onto the second (drop line shown, the order changes, "… moved to place 2 of 3."), one Undo puts
  it back, and Esc during a second drag leaves the order and says "… stays in place 1."; (2) at 390 px with touch
  (Chrome DevTools Protocol touch events, so Chromium only, as all the CI journeys are), a fast swipe starting on
  the grip scrolls the preview and moves nothing, then a short press lifts the card, the page does not scroll under
  the finger, the drop moves it and Undo puts it back. The touch test was checked to fail when the short press is
  removed (the swipe then drags instead of scrolling). About 20 seconds more per `e2e` run.
- **Part 3 checks:** lint, type check and strict type check, all frontend unit tests, the production build and CSS
  check, docs freshness and links, backend type check and flag tests; on that build every Studio browser test
  three times in a row (27 of 27 passed; speed guard p75 under 270 ms, limit 600 ms). The whole `e2e` job runs in
  CI on the pull request.
- **Cost:** free; no backend or database change apart from the flag.
- **To reverse:** turn `studio_item_drag` off (or `FF_STUDIO_ITEM_DRAG=false`); the move buttons are unchanged.

### 2026-12-20 — Studio: change a section's settings on the Live preview (Step 9)

- **Status:** Accepted (owner, 20 Dec 2026: "Start Step 9", with the recommended option 1). Parts 1–4 done
  (20–21 Dec 2026).
- **Decision owner:** Project owner
- **Context:** after Step 8 every word, photo, list item, link and contact detail can be changed on the page. What
  is left in the form are settings with nothing to click on the page: switches (the top section's "Add a Call now
  button" and "Add a WhatsApp button", the catalogue's "Show how many are left"), dates (the offer's "Last day")
  and opening hours; and per item, "Sell as product", "Sold by", "Availability" and its date, and three switches.
  Website builders put such options in a settings panel opened from the element (Wix's "Settings" button,
  Squarespace's block editor, Shopify's theme editor sidebar).
- **Options considered:** (1) a Settings button in the section toolbar opening a small panel with the form's own
  controls (chosen); (2) the owner checks Steps 6–8 on a real phone and with a screen reader first (not code; still
  open for the owner, any time); (3) leave settings in the form.
- **Decision (part 1, section settings), behind the new flag `studio_inline_settings` (on):**
  1. A section with settings gets a Settings button (sliders icon, "Settings for …") in its toolbar. It opens the
     section's switches, dates and opening hours (`settingsFields` in `lib/inlineSettings.ts`) with the form's own
     controls (`FieldControl`), so they look, work and are checked as in the form.
  2. A popover on computers and tablets; a sheet from the bottom of the screen on the phone layout, with a title
     and a close button. Focus goes into the panel and back to the button when it closes (Esc or outside).
  3. Each change shows on the page at once and is an Undo step (quick repeats of the same field share one, as in
     the form).
  4. The section toolbar now drops the section's name below a 448 px wide section (was 384 px): with the extra
     button the toolbar was 4 px off the screen on an iPhone 13 (WCAG 1.4.10).
  Code: `components/showroom/studio/SectionSettings.tsx`, `PreviewSectionFrame` (the button), `ShowroomCreate`
  (the flag and saving), `BuilderForm` (exports `FieldControl`); backend: the flag.
- **Part 1 checks:** unit tests `test/showroom/sectionSettings.test.tsx` (which fields are settings; the button
  only on sections with settings and only with the flag; the switches with their state, a change goes to Studio;
  the date; the phone sheet; axe: no WCAG 2.2 AA findings in the panel), all showroom unit tests, lint, type check,
  backend type check and flag tests, the production build and CSS check. In Chromium on the production build at
  1440 px, iPhone 13, Pixel 7 and 320 px sizes: the Call now switch adds the button to the page and the form's
  switch follows; Esc closes the panel and focus is back on the button; Undo takes it away; the offer's Last day
  reaches the form; the opening hours editor works in the panel (desktop); the toolbar stays inside the screen.
- **Part 2, item settings (owner, 20 Dec 2026: "Continue to part 2"):**
  1. Each list item's toolbar gets a Settings button ("Settings for Teff flour") when the item has settings: its
     choices ("Sold by", "Availability"), dates ("Available from"), switches ("Can be ordered every day or week",
     "Ask before buying", "This is an export lot") and a dish's labels (`itemSettingsFields`). The form's own item
     fields (`ItemField`) are used; the "sell" and "lot" groups stay hidden where the form hides them (flags
     `farm-units`, `export-lots`). A change saves the whole new list as one Undo step, like the item's other buttons.
  2. **Bug fixed (since Step 3):** an item toolbar that was not shown still took taps. On a narrow grid (phones,
     two cards to a row) both cards' toolbars sit in the same place, so a tap on the first card's Delete could press
     the second card's hidden button on top of it. Hidden toolbars now take no taps or clicks (keyboard focus still
     shows and enables them).
  3. **Bug fixed (since Step 3):** on a phone the first tap on an item of a section not chosen yet only chose the
     section, and the item's buttons were hidden again about 20 ms after showing: after a tap, browsers send a
     "mouse leave" for the finger when the page changes under it. The frame now ignores that leave after a touch
     and remembers the tapped item, so one tap shows its buttons.
- **Part 2 checks:** six more unit tests in `test/showroom/sectionSettings.test.tsx` (which item fields are
  settings and the hidden groups; a change saves the list with only that item changed, with its own ids, axe clean;
  none without the flag; hidden toolbars take no clicks; the first tap; the finger's "mouse leave"), the last three
  each failing without its fix. In Chromium on the production build at 1440 px, iPhone 13, Pixel 7 and 320 px: the
  item's Settings open (a sheet on phones) with the six fields; "Sold out" shows on the page and its Buy button goes;
  the panel stays open through changes; Esc closes it with focus back on the button; Undo puts it back; the form
  agrees. All 8 Studio on-page browser tests pass on that build, the finger drag included.
- **Part 3, "Sell as product" (owner, 21 Dec 2026: "Continue to part 3"):** the item's Settings also hold the
  catalogue product it sells ("Sell as product", "Sell a ticket", "Collect application fee"), with the form's
  `ProductPicker`: the owner's own products (one shared request per Studio visit), "Not linked: buyers send a
  request", a note with a link to add a product when there are none, and a note when a linked product was removed.
  Linking changes what Buy does, not how the card looks: a linked card buys that product at its real price and
  stock, an unlinked priced card sends a request (`lib/sectionItemPurchase.ts`). The server's order rules are
  unchanged and still decide what can be bought. Checks: a unit test (the picker lists the owner's product; picking
  it saves the list with only that item linked); in Chromium on the production build at 1440 px and iPhone 13 with a
  local test product (removed afterwards): the product is listed with its price, linking reaches the form, and Undo
  clears it; an account with no products sees the form's note and link.
- **Part 4, browser tests (owner, 21 Dec 2026: "Continue to part 4"):** three tests added to
  `frontend-next/e2e/studio-preview-editing.spec.ts`, in the existing CI `e2e` job: at 1440 px the top section's
  "Add a Call now button" switch changes the page and the form's switch, Esc closes the panel with focus back on its
  button, and Undo takes it back; the first list item's Availability set to "Sold out" shows on the page and in the
  form (`#items-0-availability`), axe (WCAG 2.2 A/AA tags) finds nothing in the open panel, and Undo puts it back;
  at 390 px with touch, one tap on a card not chosen yet shows its Settings button and it stays after the browser's
  mouse-leave, the panel opens as a sheet at the bottom of the screen, a change shows "Sold out", and Undo works.
  The phone test was shown to fail on a build with the touch mouse-leave fix taken out. On the production build all
  12 Studio browser tests (11 on-page, 1 speed) passed 3 times each, none skipped.
- **Known limit:** on a computer the popover can cover the section it changes (the opening hours section is
  short); the page shows the change once it closes, and the form beside it shows the same values.
- **Cost:** free; no backend or database change apart from the flag. The three browser tests add about 40 s to
  the CI `e2e` job (free GitHub Actions minutes on this public repository's plan).
- **To reverse:** turn `studio_inline_settings` off (or `FF_STUDIO_INLINE_SETTINGS=false`); the form keeps every
  setting.

### 2026-12-21 — Studio: the last words on the Live preview (Step 10)

- **Status:** Accepted (owner, 21 Dec 2026: "Start Step 10", after the plan with four parts). Parts 1–4 done
  (21 Dec 2026).
- **Decision owner:** Project owner
- **Context:** after Step 9 a scratch count (every section rendered with test words in the unit-test setup) found
  54 words that still needed the form: 28 shown on the page but inside a longer line (a car's "2019 · 85,000 km ·
  Diesel", "Licence no. 4512", a plan's price next to "/month"), so Studio could not find an element holding just
  that value; 3 comma-separated choice lists shown as a dropdown in the quote and school forms; 23 not shown on
  the page at all (an item's choices, coffee lot details when export lots are off, room check-in times and the
  stay, tour and rental rules, a branch phone, gallery captions).
- **Plan (owner's go-ahead):** behind the flag `studio_page_words`, one commit and report per part. 1. Facts in a
  line become typeable. 2. Words with no place on the page go in the section's or the item's Settings panel. 3. A
  guard test that fails when a field has no way to be changed on the page, and browser tests. 4. Docs and checks.
  Whether "Hide form" becomes the default afterwards is a separate product decision for the owner.
- **Part 1 decision:** section renderers draw lines of facts with `FactsLine` and values inside a sentence with
  `ValueIn` (`frontend-next/components/showroom/ValueText.tsx`) instead of joining strings: vehicles, animals,
  property units, portfolio projects, event date and seats, licence number and valid-until, plan price, case
  study result, areas served, a farm item's minimum order, registration number and lot facts (`lotFacts` in
  `lib/agriculture.ts`; `lotLine` keeps its text for orders). Only inside Studio's Live preview with the flag on
  (`FactSpansProvider` in `BuilderPreview`) is each value drawn in its own `<span data-fact>`; the usual search
  then finds it and the typing box opens over it, saving through the same field as the form.
- **Option rejected:** drawing the spans on the published site too. It is simpler, but VoiceOver on iPhone stops
  at each inline element, so a visitor would hear one line as several pieces. The published site's markup is
  unchanged (an existing test that reads "Licence no. FA/1234/15" as one text found this).
- **Checks (part 1):** 8 unit tests (`frontend-next/test/showroom/pageWords.test.tsx`): the line reads the same
  with each fact in its own span in Studio and as one piece of text elsewhere; a value inside a sentence; the lot
  line for orders is unchanged; every fact of each car is typeable and two cars' equal facts stay their own;
  typing the mileage saves only that car; a licence number and date; flag off finds what it found before. The
  scratch count: 54 gaps before, 26 with the flag on, the same 54 with it off. In Chromium on the production build
  at 1440 px, iPhone 13 and 320 px: each fact of the Vehicle Import template's car is typeable, the typing box sits
  exactly over the mileage, the change reaches the form and Undo puts it back. The 12 Studio browser tests pass.
- **Part 2 decision (owner, 21 Dec 2026: "Continue to part 2"):** words the page never shows are listed in
  `OFF_PAGE_WORDS` and `OFF_PAGE_ITEM_WORDS` (`frontend-next/lib/inlineSettings.ts`): a room's check-in and
  check-out times and stay rules, the tour and rental rules, the quote and school forms' choice lists, the feed
  ticker's message type; an item's choices, box coverage, minimum order and coffee lot details, a gallery caption,
  a branch's phone. They are in the section's or the item's Settings panel (Step 9), with the form's own fields and
  checks, together with any filled words the page is not showing at that moment; words the page shows (marked for
  typing after each render) are left out. The Words menu lists them as "Not shown on the page: opens Settings" and
  opens the panel with focus on that field; the "Add …" chip is not offered for them. A section's phone, email and
  links keep their own box on the page (Step 5).
- **Found and fixed in part 2:** typing quickly in a panel lost letters ("Parcels, Documents, Furniture" became the
  old words plus "se") in Chromium on the production build. The panel is fed the preview's data, which Studio hands
  over a moment after the form's (`useDeferredValue`, Step 7), so the field was reset to words from before the last
  key. `HeldValue` keeps the field's own words while it has focus. Typed item words save through the field change
  that merges quick repeats, so one edit is one Undo step, as typing on the page.
- **Checks (part 2):** 8 more unit tests in `pageWords.test.tsx`: which words go in Settings (never shown, filled
  and not on the page, not links or phones, hidden groups); a room's rules in its Settings, saved like the form,
  axe clean; no "Add …" for them; the Words menu opens Settings with focus on the field; flag off as before; an
  item's choices saved as one Undo step; the typed words survive late data (fails without `HeldValue`). Four of
  them fail with the feature switched off. In Chromium on the production build at 1440 px and iPhone 13 (a sheet
  at the bottom): the quote form's service list from the Words menu, typed at full speed, reaches the form, and
  one Undo puts it back; an item's choices the same. The 12 Studio browser tests pass.
- **Not covered by part 2:** words of a section that shows nothing until it has data (gift cards without gift
  products) are in Settings only when filled; an empty one still opens the form from "Add …". Part 3's guard test
  will list such cases exactly. **Closed in part 3** (below).
- **Part 3, guard and browser tests (owner, 21 Dec 2026: "Continue to part 3"):** the unit guard
  `frontend-next/test/showroom/pageWordsGuard.test.tsx` draws each of the 51 sections Studio offers with words in
  every field and fails, naming the field, when a word the page does not draw is missing from the off-page lists,
  when the lists name a field that does not exist, or when a field type has no way on the page. It found the two
  remaining gaps: the gift cards section's heading and words (drawn only once gift cards are on sale; now listed)
  and an item's price for each choice (`choicePrices`, which no panel offered; now in the item's Settings after its
  choices, behind the same flag). With part 1 switched off it fails on the ten sections whose facts it made
  typeable. Three browser tests in the CI `e2e` job (`e2e/studio-preview-editing.spec.ts`; `openStudio` in
  `e2e/studio.ts` now takes a category and template name): at 1440 px a car's mileage in the Vehicle Import
  template is typed over, the typing box sits over the fact, the form follows and Undo puts it back; the quote
  form's service list opens in Settings from the Words menu with focus on it, typed with no pause between keys,
  axe finds nothing in the panel, the form follows and one Undo puts it back; at 390 px with touch a tap on the
  mileage opens the typing box. The quick-typing test was shown to fail on a build without `HeldValue` (it read
  "… Business pick-upse", the bug part 2 fixed).
- **Speed guard, one failure seen:** in one combined run of the Studio browser tests (3 repeats) the speed test
  failed once: "choosing a section", a single measurement, went over 600 ms. All 39 runs after it passed: 4 alone
  (one at 552 ms), 16 alone with Step 10 on, 16 alone with it off, and 3 in a new combined run of 45 tests. With Step 10 on, choosing a section measured 144–256 ms; with it off, 168–272 ms: no
  difference. Recorded so that a CI failure of this test is looked into again, not re-run.
- **Part 4, docs and checks (owner, 21 Dec 2026: "Continue to part 4"):** the descriptions of `studio_words_menu`
  and `studio_add_missing_words` (backend and `docs/product/FEATURE_FLAGS.md`) now say that, with
  `studio_page_words` on, words a section never shows open its Settings panel instead of the form; main merged in
  (sample photos only); the full checks run again on the merged branch.
- **Open for the owner:** with Step 10 every field of every section can be changed on the page (the guard keeps it
  so). Whether "Hide form" then becomes the default on computers and tablets is a product decision not taken here;
  it would come to the owner with research first.
- **Cost:** free; no backend or database change apart from the flag. The three browser tests add about 25 s to
  the CI `e2e` job (free Actions minutes: the repository is public).
- **To reverse:** turn `studio_page_words` off (or `FF_STUDIO_PAGE_WORDS=false`); the form keeps every field and
  the published site is unchanged either way.

### 2026-12-18 — The app copes with a busy API; the proxy secret must be set

- **Status:** Accepted (owner, 18 Dec 2026: "fix all this") for items 1–3. Item 4 is an owner step. Item 5 is
  **Open (owner to decide)**.
- **Decision owner:** Project owner
- **Context:** On 18 Dec 2026 the live app showed rows of `429 Too Many Requests` and printed an HTML page as the
  feed's error. Two separate causes:
  - Cloudflare, in front of Render, answered with a bot challenge (`cf-mitigated: challenge`, "Just a moment...")
    on every path, `/health` included, on and off every few minutes. No Render incident was posted. Requests reach
    Render from Vercel's servers (the `/api` rewrite), so Cloudflare sees datacenter addresses, which community
    reports say it challenges more often.
  - `API_PROXY_SECRET` is not set in Vercel, so the backend cannot see visitors' addresses: everyone behind the
    web app shares one bucket of our own limiter (500 calls per 15 minutes site-wide, 10 Demo starts).
- **Decision:**
  1. `frontend-next/lib/api/client.ts` turns an edge challenge or an HTML 429/502/503/504 page into one error,
     `{ error: "The service is busy right now. Please try again in a moment.", code: "SERVICE_BUSY", status }`, and
     retries a GET once after 1.5–3 seconds (or a `Retry-After` of 10 seconds or less). Other methods are never
     retried, so nothing is done twice.
  2. Error reports pause for 30 seconds after such an answer; a `SERVICE_BUSY` rejection is never reported.
  3. Feature-flag checks are shared: one answer per flag for five minutes, reused by every component, dropped when
     the signed-in person changes. A guest feed load made 7 API calls, 4 of them flag checks (one twice).
  4. **Owner step:** set the same random 32+ character `API_PROXY_SECRET` in Render and in Vercel (Production and
     Preview, marked Sensitive), then redeploy both. The backend now warns at start-up and the Vercel proxy logs a
     warning while it is missing.
  5. **Open:** if the challenges continue, either (a) ask Render support, with `cf-ray` values, why their edge
     challenges this service, or (b) let the browser call the API on Render directly (CORS plus cross-site cookie
     changes), so Cloudflare sees visitors instead of Vercel's servers. (b) is an architecture and security change
     (cookies, CSRF, the refresh cookie's SameSite rules) and needs the owner's decision first. Recommended: (a) first.
- **Options rejected:** retrying every method (could repeat an order or a payment); retrying more than once (more
  load on an edge that is already refusing); raising our own limits instead of fixing the shared address.
- **Cost:** free. Render's paid plans do not change its edge protection as far as its docs say.
- **To reverse:** revert the commit; the client, reporter and flag hook go back to one request per call.
- **Runbook:** `docs/operations/RUNBOOKS.md` Runbook 9.

### 2026-12-21 — Sample photos: the clearest photo wins, whatever the source

- **Status:** Accepted (owner, 21 Dec 2026, answering the open photo questions: "as long as the photo describes or
  indicate the exact goals of the business and also any one across the globe can understand easily the business by
  inspecting the picture and the quality of the picture for the users is good ... it ok"). A lawyer should still
  review the Commons and Flickr licence handling before the production clone launches.
- **Decision owner:** Project owner
- **Context:** The 2026-12-14 Commons decision allowed Wikimedia Commons photos only where Unsplash had no photo
  ("an Unsplash photo always wins"). Some Unsplash photos are weak: shared between types, credited to brand or
  web-address accounts, or not clearly about the business (the Ethiopian place heroes Lalibela and Gondar, the
  dishes shiro and tibs, 7 heroes that are also another type's item, 4 shared item photos). Two gallery photos were
  credited to web-address accounts (Saif71.com, Firmbee.com).
- **Decision:**
  - A Wikimedia Commons (or Openverse/Flickr) photo may replace an Unsplash photo when it shows the business more
    clearly. The licence, credit and viewing rules of the 2026-12-14 and 2026-12-15 entries are unchanged.
  - Every sample photo, from any source, is chosen by these tests:
    1. It shows what the business does or sells, so that anyone anywhere can tell the business from the picture
       alone, without reading text.
    2. It is good quality: sharp, well exposed, large enough for the hero size, and readable on a phone.
    3. It stays clear of logos, readable brand text, watermarks, number plates and recognisable faces as the
       subject, and avoids children's faces.
    4. Its subject is distinct enough to describe in a short alt text, for screen-reader users.
  - The web-address-credited gallery photos (Saif71.com, Firmbee.com) are replaced when a clearer photo is found.
- **Options rejected:** keeping the "Unsplash always wins" rule (leaves weak photos in place); replacing every photo
  with Commons (Commons has fewer general business photos and needs more licence checks).
- **How to reverse:** restore the "an Unsplash photo always wins" rule; photos already replaced stay valid under
  their own licences, or can be put back from `note/2026-12-11-sample-photos/scripts/picks_added.py` history.
- **Consequences:** `note/2026-12-11-sample-photos/README.md` (selection rules); later photo batches.

### 2026-12-21 — Landing videos v2: the six P1 fixes

- **Status:** Accepted (owner, 21 Dec 2026: "Approve the drafts"; was Proposed). The owner asked for the six P1 fixes on 21 Dec 2026 ("Start the six P1
  items") and chose: record the builder scenes on today's Live preview ("the builder is finished"); new and changed
  Amharic lines ship as drafts for the owner to approve; credit *Big Buck Bunny*, do not replace it. The wording of
  the promise lines, the closing card and the chip below is Claude's; the owner approved it and the Amharic drafts
  on 21 Dec 2026. A lawyer should still review the film credit before the production clone launches.
- **Decision owner:** Project owner
- **Context:** The landing video review (21 Dec 2026, artifact "Landing video review") found, in the three audience
  videos (`start-v1`, `owner-v1`, `customer-v1`): no promise in the first seconds (the posters were frames from the
  middle, at 140 s, 70 s and 80 s); no "Start free" in or around the videos; the owner video showing the old
  fill-a-form builder although owners now edit, add, move and delete on the Live preview (Steps 1–9); a
  `localhost` link in the customer video at about 0:41; empty caption bars at each step change; the hotel booking
  dialog showing the room list through it at about 3:04; and the film in the start video without a credit.
- **Decision:**
  1. **A promise first.** Each video opens with a 3 s shot: the logo and one line over a result still, and the
     poster is that frame (`poster: 1.5`):
     - Get started: "Your friends, your shop, your website. One free app."
     - For business owners: "Your shop's website in minutes. No code."
     - For customers: "Find it near you. Compare. Buy or book."
  2. **"Start free" in and around the videos.** A chip "Free to start. Takes a minute." at 65 % of each video, and
     a closing card (logo, one line, a "Start free" button picture, "Personal and business, in one app.") with no
     web address, so no domain choice is needed. Around the video, on the landing page only (`PromoGuide` `cta`):
     a "Start free" link to `/register` under the player and, when the video ends, "Ready to try it?" with "Start
     free" and "Watch again". The signed-in feed banner gets none.
  3. **A Watch link above the fold on phones and tablets**, under "Or explore as a guest" (`lg:hidden`).
     - *Amended 2026-12-21 ("Landing hero on phones: a phone with the real app peeks from the bottom"):* where the hero shows the phone with the real app (phones and tablets at least 600 px tall), that phone carries the same "Watch how it works" button with `cta` and the small link steps aside; the link stays on phones 500–599 px tall.
     - *Amended 2026-12-22 ("Landing hero: a video slider with four real-app previews"):* that phone is now a video slider: four silent real-app previews with ◀ ▶ arrows, the title on the phone's screen, the hero growing to hold it on phones and tablets at least 600 px tall; desktop has the same slider beside the text, its title under the phone.
  4. **The owner video's builder part is recorded on the Live preview** (`capture-owner.mjs` steps `o2-tpl`,
     `o2-build`, `o2-edit`): tap a heading and type, item Settings → Sold out, Delete item, Add a section below,
     Move up, Remove, the Video part's link, the owner's own contact details, Change photo (the sample photos
     are replaced with demo photos, because Publish is refused while sample photos remain), Publish and
     Update. The v1 stills stay (`o-tpl`, `o-build`, `o-edit`).
  5. **Customer video errors fixed.** The shared link shows the public address
     (`https://nodbusiness.vercel.app`, the default in `postLink()`) instead of the local test server's; the post
     id is the real one (demo data, like the `@example.com` users). Captions fade in with their band. The hotel,
     market and salon dialogs rise from their own top edges; the food menu's cart bar fades in instead of rising.
  6. **The film is credited** (TASL): "Big Buck Bunny, © 2008 Blender Foundation, www.bigbuckbunny.org, licensed
     under CC BY 3.0 (creativecommons.org/licenses/by/3.0)": on screen in the start video while the film or its
     picture is visible ("Film: Big Buck Bunny © Blender Foundation, CC BY 3.0"), in the video's description
     (`promo.filmCredit`) and in `scripts/promo/real/README.md`.
  7. **Amharic subtitles from one source.** `scripts/promo/copy.js` has an `am` block: the 139 approved v1 lines,
     keyed, and `render.mjs` writes `<name>-v2.am.vtt` with the English timings. The Amharic track also carries the
     words drawn on the picture (promise, chip, closing card), which stay English in the frame. **Approved by the
     owner on 21 Dec 2026 (were drafts):** `hook.start`, `hook.owner`, `hook.customer`, `end.start`, `end.owner`, `end.customer`,
     `cta`, `startFree`, `freeLine`, `credit.film` in `copy.js`, the owner video's new or changed caption lines
     (`v2n1`–`v2n10`), and the new app words `promo.endTitle`, `promo.watchAgain`, `promo.filmCredit` in
     `language/amharic.xlsx`. The owner video's description `promo.builderDescription` had changed in English, so
     Claude wrote a new Amharic translation of it; the owner asked Claude to approve it ("approve the language by
     yourself then if it has any defect i will tell you"), so it is approved and the owner will report any defect.
- **Sources:** video marketing guidance that viewers decide in the first seconds and that a video should end on
  one clear next step (Wistia, Vidyard and YouTube's own end-screen guidance); WCAG 2.2 (1.2.2 captions, 2.2.2
  no autoplay with sound: the player stays muted, 2.4.3 focus order: "Watch again" returns focus to the video);
  Creative Commons "Best practices for attribution" (title, author, source, licence: TASL).
- **Options rejected:** a web address on the closing card (needs the domain decision, and the player's real link
  is better); replacing the film (the owner chose to credit it); re-recording everything (only the builder part
  changed); machine-translating the new Amharic lines into the approved set without review.
- **How to reverse:** point `frontend-next/lib/promoAssets.ts` back at the `v1` files (they stay in
  `public/promo/`); remove `cta` from the three `HeroMedia` rows and the `link` button in
  `components/landing/LandingContent.tsx`. The `v1` stills and renders are kept.
- **Consequences:** `scripts/promo/real/README.md` ("Landing videos v2"),
  `docs/Production/frontend-next/components/promo/PromoGuide.md`, `docs/Production/frontend-next/lib/promoAssets.md`.

### 2026-12-21 — Studio: the Settings panel opens beside its section (Step 11)

- **Status:** Done, behind the flag `studio_settings_beside` (on). The owner chose this fix first ("Popover fix
  first", 21 Dec 2026), ahead of the Safari-engine Studio tests.
- **Decision owner:** Project owner
- **Context:** Step 9's Settings popover opened below the Settings button in the section's toolbar, over the
  section it changes. Measured on the production build: it covered 49% of "Top of your page" at 1440 × 900 and 40%
  at 1024 × 768, over the title and the spot where "Call now" appears, and on "Request a quote" it covered the very
  list ("What do you need?") its field fills, so an owner could not see the change they were making.
- **Decision:**
  - On computers and tablets the panel (a section's or a list item's) opens beside the section, on its left over
    the form column (or the Sections list with "Hide form"), level with its button, with a 12 px gap.
  - Only when a whole panel fits between the window's edge and the section (`besidePlace`); otherwise it opens
    below the button as before. Measured each time it opens and when the window changes size.
  - It moves with the section when the preview scrolls (the anchor's `contextElement` is the button).
  - Phones keep the sheet from the bottom. Focus, Esc and focus return are unchanged.
- **Checks:** 0% of the section covered at 1440 × 900 (with and without "Hide form"), 1280 × 720, 1024 × 768, and
  touch tablets at 820 × 1180 and 768 × 1024, for section and item panels. The "Call now" button a switch adds is in
  view with nothing over it. The panel moves by the same distance as its button when the preview scrolls.
  Unit tests in `test/showroom/sectionSettings.test.tsx` and a browser test in `e2e/studio-preview-editing.spec.ts`
  (5 of 5 repeated runs passed).
- **Options rejected:**
  - *Beside on the right of the section:* the right side is the app's own column (Quick Links, ads) on a computer
    and the window's edge on a tablet; there is rarely room.
  - *A panel docked to the side of the preview for good (as in large site builders):* a bigger change to Studio's
    layout; it would take room from the form for every section, not only while a panel is open.
  - *Letting the owner drag the panel:* more work, harder with a keyboard and a screen reader, and it does not fix
    where it first opens.
- **Known limits:** No right-to-left language is offered today; with one, "beside" would need to be the right side.
  When the toolbar is scrolled under Studio's header, the panel stays in the window (as before) rather than
  following the button off-screen.
- **Cost:** none (one more short browser test, about 10 s of CI).
- **How to reverse:** set the flag `studio_settings_beside` off (or `FF_STUDIO_SETTINGS_BESIDE=false` on the
  backend): panels open below the button again. Removing the code means dropping `beside`/`besidePlace` in
  `SectionSettings.tsx` and `settingsBeside` in `PreviewSectionFrame.tsx` and `ShowroomCreate.tsx`.

### 2026-12-21 — Opening hours in the business's time zone, shown after the page loads

- **Status:** Accepted (owner, 21 Dec 2026: "Confirm Addis Ababa time for opening hours"; was Proposed). Claude chose it while recording the owner video; easy to reverse.
- **Decision owner:** Project owner
- **Context:** Recording the café part of the owner video showed a hydration error on a published site's Opening
  hours section: the server (UTC, still Monday) rendered no "today" row, the browser (Addis Ababa, already Tuesday
  00:xx) marked Tuesday. "Open now" and "today" also used the **visitor's** clock, so a visitor in another time zone
  (the diaspora, an important audience) saw the wrong day and a wrong "Open now".
- **Decision:**
  1. `lib/openingHours.ts` evaluates hours on the business's clock: `BUSINESS_TIME_ZONE = 'Africa/Addis_Ababa'`
     (UTC+3, no daylight saving), via `Intl.DateTimeFormat` (`businessClock`). `isOpenNow` and `todayIndex` take an
     optional time zone for a later per-business setting.
  2. `OpeningHoursSection` shows today's row and the Open now / Closed now badge only after mount (and refreshes
     them every minute), so the server's HTML and the browser's first render are the same.
- **Sources:** React's hydration rules (server and first client render must match; time-dependent output belongs
  in an effect); Google Maps and similar directories show a place's hours and "Open now" in the place's local time;
  IANA time zone database (`Africa/Addis_Ababa`).
- **Options rejected:** the visitor's clock (wrong abroad); `suppressHydrationWarning` (hides the error, keeps the
  wrong day); a per-business time-zone field now (every business is in Ethiopia; it needs a backend column and a
  Studio setting, so it waits until a business outside Ethiopia is allowed).
- **How to reverse:** pass the visitor's zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`) as `timeZone`,
  or revert the commit; tests in `test/showroom/sectionsLive.test.tsx` name the expected days in UTC instants.

### 2026-12-21 — Owner video v3: the café part on the Live preview (P2)

- **Status:** Accepted (owner, 21 Dec 2026: "Start the P2 café and order scenes"). The six new Amharic captions
  (`v2c1`–`v2c6`) were approved by Claude under the owner's standing instruction of 21 Dec 2026 ("approve the
  language by yourself then if it has any defect i will tell you"); the owner flags any defect.
- **Decision owner:** Project owner
- **Context:** After the six P1 fixes (entry "Landing videos v2" above), the owner video's second business, Abebe
  Café, was still shown in the old fill-a-form builder (Start from scratch, Sections and Edit tabs, a dish form).
- **Decision:**
  1. New capture step `o2-cafe` (`scripts/promo/real/capture-owner.mjs`): the Coffee Shop template, then on the
     Live preview the name and line, two prices and Croissant → Sambusa, Add dish (Spiced tea, 40 ETB), his own
     photos (dishes, top photo, gallery, so Publish has a share picture), Opening hours with "Use these hours",
     the café's own phone and WhatsApp, a demo Premium plan (as in 2026-12-14), the Which-business dialog, the
     checklist, live, and a visitor's view. The order steps (`o-switch`, `o-buy`, `o-sell`) were re-captured
     against the v2 store.
  2. `scenes/ownerShots.js` gets `cafeTpl`, `cafeMenu`, `cafePhotos`, `cafeLive2`; `owner.html` plays them in
     place of `menu` and `cafeLive` (kept). The video is about 4 min 43 s (was 4 min 24 s).
  3. The owner video renders as `owner-v3` (en and am subtitles); `lib/promoAssets.ts` `builder` points at v3.
     The v2 files stay in `public/promo/`.
- **How to reverse:** point `PROMO.builder` at `v2` again; the v2 renders and the `o-cafe` stills are unchanged.

### 2026-12-21 — Studio: the editing tests also run in Safari's engine (Step 12)

- **Status:** Done (owner, 21 Dec 2026: "Start the Safari-engine Studio tests"). Making the job a required check for
  `main` is a GitHub setting for the owner.
- **Decision owner:** Project owner
- **Context:** Steps 1–11 were checked in Chromium only. Every browser on an iPhone uses Safari's engine (WebKit),
  which handles focus, selection, popovers and touch in its own way.
- **Decision:**
  - Two Playwright projects run `e2e/studio-preview-editing.spec.ts` in WebKit: `studio-webkit` (Safari on a
    computer) and `studio-iphone` (an iPhone 14, the tests tagged `@phone`).
  - A CI job, "E2E — Studio editing, Safari engine (blocking)", runs both on every pull request, with the same
    zero-skips check as the other browser jobs. The plan was to start it as non-blocking and fix what it found
    first; it passed at once, so it blocks from the start.
  - The finger-drag test sends real touches through the Chrome DevTools Protocol, so it is tagged `@chromium-only`.
    A new test checks the press, lift, drop and Undo in every engine with the pointer events a finger makes.
- **Found:** no fault in the app. All 15 tests (12 computer, 3 iPhone) passed on the first run, with 0 flaky and 0
  skipped.
  Changing `playwright.config.ts` also ran the two-person messaging suite, which had not run since 11 Dec 2026 and
  now failed: the product page's button became "Message the business" on 14 Dec 2026 and the test still looked for
  "Message seller". The test was corrected; the app was right. That workflow only runs on messaging files and is not
  a required check, so a change of words elsewhere can break it unseen.
- **Not checked:** a real iPhone or Mac. Playwright's WebKit on Linux has the engine but not Safari's on-screen
  keyboard, its toolbar that changes the window's height, or the way Safari on a Mac handles focus on a clicked
  button. Whether a swipe on the grip scrolls is checked in Chromium only, and so is the typing speed guard: both
  need the Chrome DevTools Protocol.
- **Options rejected:** a paid cloud of real devices (free first; the gap is the list above); running every browser
  test in WebKit (the journeys are not Studio's, and it would lengthen every pull request).
- **Cost:** none in money: the repository is public, so GitHub's standard runners are free. The job takes about
  5 minutes beside the others, so pull requests do not wait longer. In a private production clone it would use
  about 5 Actions minutes per run.
- **How to reverse:** remove the `studio-webkit` entry and its step from `.github/workflows/ci.yml`, and the two
  projects from `frontend-next/playwright.config.ts`.

### 2026-12-21 — Studio: the form starts hidden on computers and tablets (Step 13)

- **Status:** Accepted (owner, 21 Dec 2026: "Start Step 13", choosing the recommended option). All 4 parts done: the
  default, the one-time hint, leading owners to the right field, and the last checks.
- **Decision owner:** Project owner
- **Context:** Since Step 10 every section field can be changed from the Live preview
  (`test/showroom/pageWordsGuard.test.tsx` guards it), so the form repeats what the page offers.
- **Decision (part 1):**
  - On computers and tablets Studio opens with the Sections list and the Live preview, without the form. "Show form"
    in the preview header brings it back. Behind the flag `studio_form_hidden_default` (on).
  - An owner's own "Show form" or "Hide form" choice on the device (`nb_studio_form_hidden`) always wins. The default
    is never saved as a choice, so turning the flag off reaches everyone who never chose.
  - The choice is read before the first draw, so the form does not flash up.
  - With `studio_preview_editing` off the form always shows: it is then the only way to edit.
  - Phones do not change: Edit and Preview are already separate tabs.
- **Decision (part 2), the one-time hint:**
  - A strip above the preview says "Click or tap anything on the page to change it.", with "Show form" and "Got it".
    It has its own row, so it never covers the page. "or tap" was added to the planned words for tablets.
  - Only owners who start with the form hidden and never chose see it. Not on phones, and not while
    `studio_inline_text` is off, as its words would then be untrue. It has no flag of its own: turning off
    `studio_form_hidden_default` also removes it.
  - "Got it", "Show form" or a first change on the page counts as seen, on that device (`nb_studio_page_hint_seen`).
    After a first change the strip stays until Studio is next opened, so the page does not jump under someone typing.
    Opening Studio and leaving does not use it up.
  - When it closes, keyboard focus moves to the "Show form" / "Hide form" button in the preview header.
- **Decision (part 3), leading owners to the right field** (flag `studio_show_problems`, on):
  - Before this, a stopped Publish only showed a message, with the form or without it. Now the field it stopped on
    also opens with the focus in it: in the section's own panel when the form is hidden, in the form when it is shown,
    in the Edit tab on a phone. Esc in the panel goes back to Publish. This is what browsers do with a form's first
    invalid field, and it helps with WCAG 2.2 SC 3.3.1 (Error Identification).
  - "74% filled" is a button that lists what is left: first what stops publishing (example text, sample photos and
    details, unset hours, a wrong link), then fields still empty. Each row opens its field. It is also how owners find
    "Example text" without the form, where those notes used to be the only sign.
  - `lib/studioTodo.ts` finds the places. A test runs it on every template and checks that it agrees with what Publish
    refuses. The rules for publishing have not changed.
  - **The score changed:** it counted values owners cannot fill in there (colours, lettering) and switches that are
    off, so 100% could hardly be reached. It now counts only fields an owner can fill in, the same ones the list shows.
    This part has no flag.
  - The message for a missing name said "in the Hero section", a name owners never see. It now says "Top of your page".
- **Fixed on the way:** with the form hidden, "Fill it in" in the feed spotlight looked for the form and did nothing.
  It now opens that section as Edit on the page does.
- **Checks (part 4):** keyboard only, axe (WCAG 2.0 to 2.2, A and AA), 200% zoom (720 px), 320 px, dark mode and
  Studio's own dark panels. Found and fixed: on a phone, Esc in the "% filled" list also closed the Sections sheet
  and the focus was lost. Not tested by hand with a screen reader or on a real iPhone.
- **What it changes by screen:** where Studio is at least 960 px wide (windows of about 1470 px and up with the
  app's side menus) the form's column goes and the preview gets its room. On narrower computers and on tablets the
  left side shows Sections instead of the Sections / Edit tabs, and the preview keeps its width.
- **Sources:** Shopify's theme editor (a list of sections; a click on one, or on the preview, opens its settings);
  Nielsen Norman Group on progressive disclosure (showing less first helps beginners when the way to the rest is
  obvious).
- **Options rejected:** hiding it for new sites only (two groups of owners would see different screens); leaving it
  shown (the same words twice).
- **Not known:** how many owners prefer the form; there is no usage data. Try it with 3 to 5 shop owners before launch.
- **Cost:** none.
- **How to reverse:** turn the flag off (`FF_STUDIO_FORM_HIDDEN_DEFAULT=false` or the admin flag route).

### 2026-12-21 — Landing hero on phones: a phone with the real app peeks from the bottom

- **Superseded 2026-12-22** by "Landing hero: a video slider with four real-app previews" (owner): on the live site the cut-off phone was followed straight away by a second phone with another video. The text below is kept as the record.

- **Status:** Accepted (owner, 21 Dec 2026). In steps: the owner asked to move the hero's content up and put the promo
  video in the empty space at the bottom on phones; after research chose "Approve recommended" (logo stays left, a
  short video, measure with tests now and with the free Vercel Web Analytics tier after launch); then judged the
  first build ("a 15 s teaser in a small phone") "not professional" and asked for an audit; then chose the audited
  alternative shown on a Pixel 7 ("let update like the last part on the picture"), replacing the small Watch link
  where the phone shows ("no", to keeping both), and "Yes start building".
- **Decision owner:** Project owner
- **Context:** The hero is one screen tall and centred its content, leaving an empty band under "Or explore as a
  guest" on most phones (139 px at 320×774, 159 px at 390×844) and no picture of the product on a phone's first
  screen. "Landing videos v2" (same day) added a small "Watch how it works · 3 min" link there.
- **Research (sources):**
  - People look most at the first screen and scan it in an F-shape on phones too
    ([NN/g](https://www.nngroup.com/articles/F-shaped-pattern-reading-web-content/)): the value and "Start free" stay
    first and left-aligned ([WebAIM](https://webaim.org/techniques/textlayout/)).
  - A hero video often becomes the page's Largest Contentful Paint and its effect on sign-ups is mixed
    ([web.dev](https://web.dev/learn/performance/video-performance),
    [Shopify](https://performance.shopify.com/blogs/blog/fast-video-banners)); data costs about $0.47–1.71 per GB in
    Ethiopia ([RAMP Q1 2025](https://researchictafrica.net/2025/03/31/ramp-index-insights-quarter-1-2025/)).
  - A muted video that plays by itself for more than 5 s needs a pause control
    ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide)); a still needs none.
- **Audit of the first build (15 s teaser, never merged):** iPhones never saw it (Safari's visible height, 664 px on
  an iPhone 14, was under its 700 px threshold); its flat drawings and zoomed-in words looked like a wireframe; the
  frame was 117–158 px wide with a 44 px pause button over it; a large "Watch" card beside it competed with "Start
  free"; and the small phone and card looked unbalanced.
- **Decision:**
  1. **Phones and tablets at least 600 px tall** (below `lg`; 600 px includes real phones in their browsers): the
     hero's content sits at the top, unchanged and left-aligned, and `HeroShot` shows a large phone (72 % of the
     width, up to 18rem) with a still of the **real app**: the Business feed with Bole Fresh Market (cover, distance,
     rating, catalogue, prices, Order), from "Get started" v2 at 50.9 s (`HERO_SHOT`, 26 KB on phones). The phone
     rises from the hero's bottom edge and is cut by it, which invites the scroll.
  2. **One Watch cue:** "Watch how it works" (`PromoGuide` `pill` with `cta`) sits near the top of the phone, so it is
     on screen even where only a strip of the phone shows; it opens the full video with its "Start free" panel. The
     small Watch link of "Landing videos v2" steps aside on these screens and stays on phones 500–599 px tall.
  3. **No video with the page:** the picture is a still, so nothing moves (no pause button needed) and nothing large
     downloads; it is `loading="lazy"`, so short phones, phones held sideways and desktop never fetch it.
  4. **Unchanged:** shorter phones (content centred), desktop (the phone video beside the text), the logo rule of
     14 Nov 2026, and the section under the hero (the 59 s loop and the three "Watch" rows).
- **Options rejected:** the 15 s teaser in a small phone (audit above); a centred logo; keeping both the phone and
  the small link (two Watch cues together); a hero taller than one screen; a paid stock clip (free first).
- **Measuring:** `e2e/performance-budget.spec.ts` (a phone fetches one still under 60 KB; a short phone and a desktop
  fetch none) and `e2e/landing-hero-fit.spec.ts` (15 device profiles: the phone under the guest link with at least
  90 px showing and its Watch button on screen; no second Watch link; no phone on short screens or desktop). After
  launch, compare "Start free" taps with and without the phone on the free tier of Vercel Web Analytics.
- **Known limits:** the still shows the demo's hand pointer about 70 % down the screen, below what most phones
  show; on a tall tablet more of the phone shows. Re-take the still (command in `lib/promoAssets.ts`) if "Get started"
  is re-recorded.
- **How to reverse:** in `components/landing/LandingContent.tsx` remove `<HeroShot />` and the
  `max-lg:[@media(min-height:600px)]:…` classes (the hero centres its content again and the small link returns on
  every phone). The still and the teaser files can stay.
- **Consequences:** `components/landing/LandingContent.tsx` (`HeroShot`), `lib/promoAssets.ts` (`HERO_SHOT`, and
  `PROMO.teaser` kept unused), `public/promo/hero-shop-*-v1.webp`, `public/promo/teaser-*-v1.*`,
  `scripts/promo/render.mjs` and `scripts/promo/scenes/teaser.html` (the teaser, kept); tests
  `test/landing/landingContent.test.tsx`, `e2e/landing-hero-fit.spec.ts`, `e2e/performance-budget.spec.ts`; module
  notes under `docs/Production/frontend-next/` (LandingContent, PromoGuide, promoAssets). Amends point 3 of the
  2026-11-14 hero decision, point 3 of the 2026-11-11 promo video decision and point 3 of "Landing videos v2".

### 2026-12-22 — Feature clips: short videos for the features the long videos miss

- **Status:** Accepted (owner, 21 Dec 2026: chose "Short clips" and "Selling tools" first when asked). The clip's
  wording is Claude's. Its Amharic captions and the five new landing and player lines were approved by Claude under the
  owner's standing instruction of 21 Dec 2026 ("approve the language by yourself then if it has any defect i will tell
  you").
- **Decision owner:** Project owner
- **Context:** The landing video review (21 Dec 2026) found about 20 built features that none of the three audience
  videos shows. Those videos are already 4–5 minutes, and most viewers stop within the first minute.
- **Decision:**
  1. Missing features get **short clips** (30–60 s, 9:16, English titles and subtitles, Amharic subtitle track), one
     group each, in a new **"More features"** section on the landing page under the hero. The hero, with its
     one-screen tests, is unchanged.
     - *Amended 2026-12-22 ("Landing hero: a video slider with four real-app previews"):* Selling tools is now the 4th video of the hero's slider and in the short-phone list, so "More features" is hidden (`hidden` on the section) while it has no other clip; remove `hidden` when a clip is added that the slider does not carry.
     - *Amended 2026-12-22 (Try it first):* "More features" shows again. It holds only "Try it first"; Selling tools stays in the slider and the short-phone list and is not repeated.
  2. **Planned groups, in this order:**
     - Selling tools: done, `selling-v1`.
     - Try it first: guest and demo, the Amharic switch, install like an app, the AI assistant and Page guide.
       Done as `try-v1` with the guest, the Amharic switch and the Page guide; see item 6 for what was left out.
     - Safe and private: reporting, appeals, two-factor sign-in, data export.
       Done as `safe-v1` (24 Dec 2026); see item 7.
     - Social: Stories, groups and channels, hashtags and directories.
     - Track an order: parcel tracking and the guest order link.
       Done as `track-v1` (24 Dec 2026); see item 9.
     - More kinds of business: tours, classes, rentals, gift cards, quotes, jobs.
       Done as `kinds-v1` (24 Dec 2026); see item 8.
  3. **Selling tools** (`scripts/promo/real/capture-selling.mjs`, `scenes/selling.html`):
     - Scan many products. The barcode is typed, the app's own fallback when there is no camera; the caption says
       "Scan a barcode, or type its number".
     - A low-stock notification and Inventory.
     - A coupon (TEFF10) that a customer applies at checkout.
     - Business Analytics.
  4. **Left out of the clip, on purpose:**
     - The **AI description**. Its button only shows when an AI provider is configured, and the clip does not fake an
       AI result.
     - The **plans page**. On the local stack it says "Checkout is not configured for ETB on this plan yet". Plans
       appear as one caption: "Free to start. Plans from 100 ETB a month" (the prices from `/api/subscriptions/plans`).
  5. **Demo data** (local database only, removed with the seeded users), the same practice as 2026-12-14:
     - 12 orders over the last 7 days and product view counts for Abebe Store;
     - a barcode on Teff flour, so a re-scan adds stock.
- **Found while recording, fixed:** Business Analytics on phones squeezed its title into a narrow column beside the
  Export CSV and Google Sheets buttons, and the page was wider than a 360 px screen. The header now wraps.
- **How to reverse:** remove the "More features" section from `components/landing/LandingContent.tsx`; the clip files
  can stay in `public/promo/`.
- **6. Try it first** (owner, 22 Dec 2026: "Record Try it first"; "Leave it out" for Install). The wording is Claude's;
  its Amharic captions and the three new player lines were approved by Claude under the owner's standing instruction
  of 21 Dec 2026.
  - `scripts/promo/real/capture-try.mjs`, `scenes/try.html`, `scenes/tryShots.js`, rendered as `try-v1` (en and am
    subtitles). `PROMO.tryFirst`, `PromoGuide video="try"`, the "More features" row.
  - **Guest:** the landing page's "Or explore as a guest", the businesses near you, Visit, then "Continue as guest"
    in the join sheet, and the shop's website.
  - **Amharic:** the bottom-bar Settings, Language, አማርኛ, and the feed in Amharic.
  - **Page guide:** the ? button and three of its steps, then close. Promo captures hide the button; this step shows
    it again.
  - **Left out, on purpose:**
    - **Try demo.** A local Demo database was set up (second database and role, `migrate:demo`, `seed:demo`), but
      the backend refuses to start Demo without a separate private Supabase storage project
      (`verifyDemoStorageIsolation`). The check is right and was not bypassed.
    - **Install like an app.** The app has no Install button; installing is the browser's own menu.
    - **The AI chat.** No AI provider on the capture stack, and answers are not faked. See "AI assistant provider"
      below.
    - **The landing page's EN ⇄ አማ switch.** Its words have no Amharic yet (`landing.*` rows are drafts), so little on
      the screen changes. The clip films the in-app switch instead.
  - **Found while recording, not fixed (for the owner):** the landing page shows English after switching to አማ,
    because its `landing.*` rows in `language/amharic.xlsx` are not approved yet.
- **7. Safe and private** (owner, 24 Dec 2026: "Safe and private (Recommended)"). The wording is Claude's; its
  Amharic captions and the three new player lines were approved by Claude under the owner's standing instruction
  of 21 Dec 2026.
  - `scripts/promo/real/capture-safe.mjs`, `scenes/safe.html`, `scenes/safeShots.js`, rendered as `safe-v1` (en and
    am subtitles). `PROMO.safe`, `PromoGuide video="safe"`, a second "More features" row.
  - **Report:** a friend's spam post, ⋯, Report post, Spam, Send report, and the "not told who reported" toast.
  - **Appeal:** Privacy & Security, Account standing, a post removed as spam, Appeal this decision, a short
    statement, Send appeal. The removed post and its moderation decision are seeded by the capture script (the
    clip does not film a moderator), then deleted.
  - **Two-factor sign-in:** Privacy & Security, Two-Factor Authentication, Account, Turn on, password, the QR code,
    the 6-digit code, and the recovery codes. The code is worked out from the secret the app returns, as an
    authenticator app would. The account, its secret and its recovery codes are local and thrown away.
  - **Your data:** Privacy & Security, Export My Data, the "Data exported successfully" toast.
  - **Found while recording, and fixed in the same change** (easy to reverse, each with a test):
    - The Privacy & Security page showed a "Two-Factor Authentication (coming soon)" switch that only said "2FA
      is coming in the next update", although two-factor sign-in works on the Account page. It is now a link to
      `/account` (`views/PrivacyAndSecurity.tsx`).
    - Dialogs had no height limit: on a 360 × 640 phone the Report dialog ran off the screen and "Send report"
      could not be reached (WCAG 2.2 SC 1.4.10 Reflow). `components/ui/dialog.tsx` now caps every dialog at
      `90dvh` and scrolls inside.
    - The post ⋯ menu could open below a post at its full height and run off a small screen, hiding "Report post".
      It is now capped at the room Radix measures on its side (`components/feed/PostMoreMenu.tsx`).
    - To reverse any of them: revert that file's change.
- **8. More kinds of business** (owner, 24 Dec 2026: "More kinds of business (tours, classes, rentals, gift cards,
  quotes, jobs)"). The wording is Claude's; its Amharic captions and the three new player lines were approved by
  Claude under the owner's standing instruction of 21 Dec 2026.
  - `scripts/promo/real/capture-kinds.mjs`, `scenes/kinds.html`, `scenes/kindsShots.js`, rendered as `kinds-v1` (en
    and am subtitles, about 1 min 15 s). `PROMO.kinds`, `PromoGuide video="kinds"`, a third "More features" row.
  - Filmed from the customer's side, one business's own website per kind, each ending on the app's own answer:
    **Tours** (Book seats, a departure, people), **Classes** (Enrol, for me or for my child), **Rentals** (a car by
    the day, pick-up and return dates), **Gift cards** (Buy, for a friend), **Quotes** (what is needed, a budget,
    by when) and **Jobs** (Apply, no CV upload). The capture checks each request is saved as an order of that
    business. The four new businesses, the gift card and the job are fictional and deleted after the capture.
  - The clip runs about 1 min 15 s, longer than the 1 min aimed for: six kinds with a title card each. To shorten
    it, drop a kind from `kinds.html`.
  - **Found while recording:** nothing that needed a fix.
- **9. Track an order** (owner, 24 Dec 2026: "Track an order (Recommended)"). The wording is Claude's; its Amharic
  captions and the three new player lines were approved by Claude under the owner's standing instruction of 21 Dec
  2026. With it, all the clips listed in item 2 are done.
  - `scripts/promo/real/capture-track.mjs`, `scenes/track.html`, `scenes/trackShots.js`, rendered as `track-v1` (en
    and am subtitles, about 1 min). `PROMO.track`, `PromoGuide video="track"`, a fourth "More features" row.
  - **Tracking number:** a courier (Bole Express) makes a number on Deliveries with a private note and moves it to
    Picked up and On the way; a guest types it on the courier's website and sees `/track/NUMBER`, which shows only
    the steps and times (no sender or receiver).
  - **Guest order link:** a guest books a tour with no account, opens View my booking (`/order/<token>`), and after
    the owner confirms the price pays directly (a telebirr reference, I've paid); the owner confirms the payment and
    the guest's page says "Payment confirmed by the business". The capture checks the delivery's status and that the
    order is paid. The courier, the tour and the guest's details are fictional and deleted after the capture.
  - **Found while recording:** nothing that needed a fix.

### 2026-12-22 — AI assistant provider: options for when Gemini's free tier is not enough

- **Status:** Accepted: option 3, stay on Gemini free (owner, 23 Dec 2026: "Stay on Gemini free"). Earlier, on
  22 Dec 2026, the owner chose "Claude Haiku on Console" (option 1), then changed to option 3 before any Console
  account, credit or key was set up.
- **Update 23 Dec 2026:** the owner asked whether the claude.ai "Usage credits" already bought ($25.33) could pay for
  option 1. They cannot: those credits pay only for the owner's own use of Claude and Claude Code, while the app's
  API key is billed from the Claude Console's own prepaid credit. The owner then chose to stay on Gemini free.
  Nothing to set up now, and production keeps Gemini. Option 1 stays ready: to switch later, the owner follows the
  option 1 steps below (Console credit, a workspace with a monthly limit, a key, the Render settings). The handover
  code done on 22 Dec stays; with Gemini as the main provider it changes nothing.
- **Decision owner:** Project owner
- **Context:** The owner (22 Dec 2026): "Gemini free is not enough", and asked for the cheapest way. The owner's
  Claude Max plan and its claude.ai "Usage credits" pay only for the owner's own use of Claude and Claude Code; they
  cannot pay for an API key that the app's backend uses. API use is billed separately in the Claude Console.
- **Already in the code** (`backend/lib/ai.ts`, no change needed): `AI_PROVIDER` picks `anthropic`, `gemini` or
  `openai`; `AI_FALLBACK_PROVIDER` hands over to a second provider when the first is busy, slow or unreachable (tests:
  `backend/__tests__/aiProviderFallback.test.ts`); 50 chats an hour per user (`AI_CHAT_LIMIT_PER_HOUR`).
- **Options:**
  1. **Recommended: Claude Haiku 5.5 as the main provider, Gemini free as the backup.** $0.10 per million input
     tokens and $0.50 per million output tokens: one answer (a few thousand tokens of guide and account context, a
     short reply) costs about $0.0005, so $5 buys about 10,000 answers. Owner steps: in the Claude Console
     (platform.claude.com), buy API credit (for example $5), make a workspace for the app with a $5 monthly spend
     limit, create the key there; then on Render set `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, and
     `AI_FALLBACK_PROVIDER=gemini`.
  2. **Gemini paid (Flash-Lite).** About the same price per token; turn on billing in Google AI Studio, no code change.
     Amharic answers were not compared.
  3. **Stay on Gemini free.** No cost; users see "The AI guide is having trouble" when the free quota is used up.
- **Before going live with option 1:** check what Anthropic answers when the monthly spend limit is reached, and that
  `lib/ai.ts` hands over to Gemini for it. A bad or missing key deliberately does not hand over today. If the limit
  answer is not handed over, add that case with a test.
  - *Done 22 Dec 2026:* a spend limit is a 429 `rate_limit_error` with `error_code: enforced_spend_limit_reached`,
    which already handed over; used-up credit is a 402 `billing_error`, which now hands over too
    (`FALLBACK_STATUSES` in `backend/lib/ai.ts`, two new cases in `aiProviderFallback.test.ts`). Each handover is
    still reported to Sentry, so an empty balance is noticed.
- **Free first:** options 1 and 2 cost money, so per the owner's rule (2026-12-09) this needs the owner's explicit
  choice, and the owner makes the account and the key; the key goes into Render's settings, never into Git or chat (Not needed while on option 3.)
- **How to reverse:** set `AI_PROVIDER=gemini` again (or remove the key).
- **Sources:** Anthropic model pricing (Claude API reference, as cached 2026-12-10); Google AI for Developers,
  "Gemini API pricing" and "Rate limits" (ai.google.dev/gemini-api/docs/pricing, /rate-limits).

### 2026-12-22 — One production deploy per merge: Vercel's Git deployments of main are off

- **Status:** Accepted (owner, 22 Dec 2026: "Stop duplicate deploys")
- **Decision owner:** Project owner
- **Context:** Every merge into `main` deployed the frontend to production twice: at once through Vercel's Git
  connection, and again through `deploy.yml` after CI (for example `cf8406c7`, `d1b32118` and `67071828` on 21 Dec).
  The first one skipped the CI gate and the database migrations, although the deployment docs said a push alone does
  not deploy. Together with the pull request previews it used up the free plan's 100 deployments a day, and on 21 and
  22 Dec the real deploy was refused.
- **Decision:** `frontend-next/vercel.json` sets `git.deploymentEnabled` to `{ "main": false }`. `deploy.yml` is the
  only production deploy. Pull request previews stay on.
- **Options rejected:** turning off all Git deployments (previews are useful); disconnecting the repository in the
  Vercel dashboard (also stops previews, and nothing in Git would show it); Vercel Pro (costs money).
- **Gap:** previews still count towards the 100 a day, so many small pull requests can still reach the limit. The paid
  option is Vercel Pro ($20 a month).
- **How to reverse:** delete `frontend-next/vercel.json` and `frontend-next/test/vercelConfig.test.ts`.
- **Source:** Vercel docs, "Git configuration" (`git.deploymentEnabled`).

### 2026-12-22 — "Get started" v3: the per-post switch, and the hand on the right screen

- **Status:** Accepted (owner, 22 Dec 2026: the plan "update the first video": add the switch, cut the like and
  comment scene, fix the hand in "Your business" and "The website", render a new version and keep the old one;
  the switch is the post's "…" menu, per the owner's screenshot). The eight new Amharic captions (`s3a`–`s3h`)
  were approved by Claude under the owner's standing instruction of 21 Dec 2026; the owner flags any defect.
- **Decision owner:** Project owner
- **Context:** In `start-v2` several taps were drawn on the wrong control (the business Name tap on the cover
  photo, Kind on the Name field, Phone on "Change", the website Name tap on the YouTube link field), because each
  tap was measured after a scroll the video had not shown yet. The like-and-comment scene was not needed, and the
  video did not show that any post can be flipped between the person and their business.
- **Decision:**
  1. New capture steps in `scripts/promo/real/capture-start.mjs`: `s-switch` (a post's "…" → Business Profile,
     the arrows open it big, back to Personal Profile, the photo full screen), `s2-biz` and `s2-site` (the
     website on the Live preview). `spot()` saves the still first and measures the tap on it.
  2. `scenes/startShots.js` gets `switcher`, `business2`, `site2`, `publish3`; `start.html` plays them in place
     of `like`, `business`, `site`, `publish` (kept, with their stills).
  3. Renders as `start-v3`, 3 min 34 s (was 3 min 22 s; 720p 5,087 KB, 480p 2,489 KB), en and am subtitles; `lib/promoAssets.ts` `guide` points at v3; v2 files stay.
- **Not changed:** the feed's Social and Business tabs (top of the feed) and what the feed shows; this is a video
  change only.
- **How to reverse:** point `PROMO.guide` at `v2` again; the v2 renders and stills are unchanged.

### 2026-12-22 — Landing hero: a video slider with four real-app previews

- **Status:** Accepted (owner, 22 Dec 2026, "Looks good build it", after four rounds of full-page screenshots).
  In steps: the owner found on the live site (320×774) that the hero's cut-off phone was followed at once by a second
  phone with another video ("only half of the video with another video, so this is bad view experience") and asked
  for research and for the video to extend into one phone; then asked for the list of videos to move up into a title
  with ◀ ▶ arrows, each arrow active only where there is a video in its direction; then for the title on the phone's
  screen and no lengths ("discourage users when they see the length of time"); then for Selling tools as a 4th video
  and the same slider on desktop with the title outside the phone. Recommendations accepted with each step: swipe on
  phones, dots, no automatic sliding, real-app previews instead of the drawn animation, More features hidden while
  empty, the desktop title under the phone, short phones unchanged. The new Amharic lines were approved by Claude
  under the owner's standing instruction of 21 Dec 2026.
- **Decision owner:** Project owner
- **Context:** The 2026-12-21 hero ended in a large phone cut by the hero's edge; right under it the section below
  started with another phone playing the 59 s animation. On desktop the hero showed that animation and a "Watch"
  list of three rows with lengths; "More features" held one clip, Selling tools.
- **Research (sources):**
  - A cut-off item invites the scroll, but the scroll must reveal its continuation, not something else
    ([NN/g, illusion of completeness](https://www.nngroup.com/articles/illusion-of-completeness/);
    [Liferay](https://liferay.design/articles/best-practices/illusion-of-completeness)); a large hero graphic can also
    look like the end of the page ([NN/g video](https://www.nngroup.com/videos/illusion-completeness/)).
  - A device frame showing the product suits an app ([dev.to checklist](https://dev.to/maverickframe/hero-section-ux-a-practical-checklist-for-choosing-the-right-product-visual-4m0f));
    overlaps must be deliberate and checked on real phones ([LogRocket](https://blog.logrocket.com/ux-design/hero-section-examples-best-practices/)).
  - Muted, inline, lazy video with a poster first ([web.dev](https://web.dev/articles/lazy-loading-video);
    [Chrome](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/lazy-load-video-and-audio)).
  - Video does not reliably raise sign-ups ([YouGov on Unbounce's 35,000 pages](https://yougov.com/articles/37776-video-not-conversion-boosting-genie-landing-pages-)),
    so the slider supports "Start free" and never competes with it.
  - Carousels: visible controls, the position shown, no automatic rotation, and the WAI-ARIA APG carousel pattern
    (region, slides as groups named "Video n of 4", a polite live region) ([W3C APG](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)).
- **Decision:**
  1. **One slider, four videos, in order:** Watch how it works, For business owners, For customers, Selling tools.
     Each slide plays a silent 18 s preview of the real app (`HERO_PREVIEWS`: feeds and shops; editing the website on
     the page; cart and paying the shop; scanning barcodes); its title opens the full video with sound and the
     "Start free" panel. No length is shown anywhere on the landing page.
  2. **Arrows:** ◀ ▶ (44 px), each active only where there is a video in its direction (video 1: only ▶; 2 and 3:
     both; 4: only ◀); a dimmed arrow cannot be pressed. Dots show the position. A swipe on the phone does the same.
     Nothing changes by itself.
     - *Amended 2026-12-22 (follow-up after review):* a dimmed arrow is `aria-disabled` rather than `disabled`, so a
       keyboard user who reaches the last (or first) video keeps focus on it (WCAG 2.4.3); it is announced as
       unavailable and pressing it does nothing. A swipe counts only when the finger moves more sideways than up or
       down, so a page scroll that starts on the phone never changes the video.
  3. **Phones and tablets at least 600 px tall:** the slider sits under "Or explore as a guest", the title on the
     phone's screen, the arrows overlapping its edges; the hero grows to hold the whole slider, so no phone is ever cut
     off and no second phone follows it. The small Watch link and the list under the hero are hidden there.
  4. **Desktop:** the slider replaces the phone animation and the "Watch" list beside the text; the arrows sit beside
     the phone and the title under it; the phone grows (60 % of the screen height, up to 560 px) and the hero still
     fits one screen.
  5. **Short phones (500–599 px tall) and phones held sideways:** unchanged, except the list under the hero adds
     Selling tools and drops the lengths.
  6. **More features** is hidden while its only clip is in the slider.
  7. **Data:** each preview loads only when shown (PromoVideo: poster first, none with reduced motion or Save-Data);
     the player picks 360×640 or 576×1024 by the frame's size in device pixels. A phone with a 3× screen loads at most
     the first preview with the page (651 KB at most; the old animation was 1.8 MB); a short phone loads none.
- **Options rejected:** the cut-off phone (above); a whole phone playing the drawn 59 s animation (not the real app,
  its caption ran under the pause button at 320 px); the title above the phone (the owner moved it onto the screen);
  showing lengths; automatic sliding (WCAG 2.2.2, and people lose their place); keeping "More features" with one clip
  that the slider also carries.
- **Measuring:** `e2e/landing-hero-fit.spec.ts` (15 device profiles, light and dark, English and Amharic, axe: the
  slider whole inside the hero, title on the screen, arrows and dots present, no small Watch link where the slider
  shows, desktop hero one screen; and the slider on an iPhone 14 and a laptop: arrows, titles, previews, swipe, the
  full video opens, no lengths), `e2e/performance-budget.spec.ts` (at most one preview under 700 KB with the page; a
  short phone none) and `test/landing/landingContent.test.tsx`. After launch, compare "Start free" taps by slide on
  the free tier of Vercel Web Analytics.
- **How to reverse:** in `components/landing/LandingContent.tsx` render `HeroMedia` in the desktop column instead of
  `<VideoSlider desktop />`, remove `<VideoSlider />` and the `max-lg:[@media(min-height:600px)]:…` classes on the hero
  and the list section, and remove `hidden` from "More features". The preview files can stay.
- **Consequences:** `components/landing/LandingContent.tsx` (`VideoSlider`, `SLIDES`), `lib/promoAssets.ts`
  (`HERO_PREVIEWS`; `HERO_SHOT` and `PROMO.teaser` unused and kept), `public/promo/hero-{start,owner,customer,selling}-*-v1.*`
  (new), `locales/en.json` and `am.json` (9 new landing lines), `language/*.xlsx` (re-exported); tests above; docs
  `docs/frontend/COMPONENTS.md` and the module notes of LandingContent, PromoGuide and promoAssets. Supersedes
  2026-12-21 "Landing hero on phones: a phone with the real app peeks from the bottom"; amends point 3 of the
  2026-11-14 landing page decision (lengths), the one-screen rule of the 2026-11-14 hero decision on tall phones, the
  2026-11-11 promo video decision (the hero plays previews) and point 1 of "Feature clips".

### 2026-12-22 — Deploy guard: an old deploy run cannot replace a newer live version

- **Status:** Accepted (owner, 22 Dec 2026: "Add the deploy guard"). The override and the "cannot tell" rule below were
  proposed, and confirmed by the owner's merge of PR 475 on 22 Dec 2026.
- **Decision owner:** Project owner
- **Context:** On 22 Dec at 13:57 UTC a deploy run from the night before was re-run. GitHub re-runs use the commit of
  the original run, so an older frontend replaced the live one from 14:00 to 14:43 UTC, with no warning.
- **Decision:** the first step of both deploy jobs asks Vercel and the backend which commit is live, and stops when it
  is newer than the one to publish (`.github/scripts/deploy-guard.mjs`). Free: about 10 seconds per job.
- **Cannot tell what is live:** the first attempt of a run still deploys, so a broken site can get its fix; a
  re-run deploys only main's newest commit.
- **Going back on purpose:** the repository variable `ALLOW_OLDER_DEPLOY` must hold the full SHA of the one
  older commit, frontend only. Render and Vercel rollbacks are not affected by the guard.
- **Options rejected:** checking in the `gate` job ("Re-run failed jobs" skips it); comparing with main's newest commit
  only (refuses a good deploy while a newer merge is still in CI, and would not notice what is really live); reading
  earlier workflow runs (does not see manual deploys or rollbacks); a yes/no override (would stay open if forgotten).
- **Limit:** runs created before this change use the old workflow file and are not guarded; GitHub allows re-runs for
  30 days.
- **How to reverse:** remove the two guard steps from `deploy.yml`, then the script and its test.
- **Sources:** GitHub docs, "Re-running workflows and jobs"; Vercel REST API, "Get a deployment by ID or URL".

### 2026-12-22 — Connected businesses: companies with an existing website join the feed through their own API

- **Status:** Writing the plan: Accepted (owner, 22 Dec 2026: "Yes, write the plan"). The idea is the owner's: Enterprise
  companies connect by our documentation, manage and publish without code, and pay by number of endpoints. The design
  below is **Proposed (owner to confirm)**. Nothing is built.
- **Owner answer (24 Dec 2026, "Keep it as a plan"):** the design is Accepted as the direction. Nothing is built until
  there is a pilot company.
- **Decision owner:** Project owner
- **Context:** Companies with a finished website or system will not rebuild it in Studio. Of the 600 reference sites, 486
  loaded, and 296 of those (61%) forbid being shown in a frame.
- **Proposed:** our server reads the company's read-only API on a schedule, keeps the last good copy, and shows it in the
  normal feed card, one tab per endpoint. Proven domain, proof of authority and admin approval before publishing.
  Orders stay on the company's site. Price: base + endpoints + refresh time. A pilot with one company comes first.
- **Found, needs the owner:** Premium lists "external API data sources", but only Studio's preview loads that data;
  published sites and feed cards do not. Decided the same day: see the next entry.
- **Options rejected:** live site in a frame; copying or scraping sites; browser calls to the company; push-only API;
  listing brands without their agreement. Reasons and sources: `docs/product/CONNECTED_BUSINESS_PLAN.md` §3 and §14.
- **How to reverse:** nothing to undo in code; mark the plan as withdrawn.

### 2026-12-22 — Premium's external API data is "coming soon" until visitors can see it

- **Status:** Accepted (owner, 22 Dec 2026: "Mark it coming soon"). **Partly replaced the same day:** the feature belongs
  to Enterprise, not Premium or Pro; see the next entry.
- **Owner answer (24 Dec 2026, "No action yet"):** the "Not decided" point below is answered: no notice and no
  compensation now. This is the pre-launch reference app with no real paying customers, and the production clone
  launches with the corrected plan text.
- **Decision owner:** Project owner
- **Context:** Premium listed "External API data sources" as included. An owner can connect and test a source in Studio,
  but no published site or feed card loads the data. Plans may list only what works (DECISIONS 2026-12-09 App batch,
  decision 6).
- **Decision:** the feature moves to "Coming soon, not included yet" on Premium and Pro. Studio's panel says that
  visitors do not see the data yet, and no longer tells owners to upgrade for it (that message also had an old price).
  Connecting and testing still work as before for Premium and Pro; saved sources are kept. Prices do not change.
- **Not decided:** whether to tell or compensate owners who chose Premium for this feature.
- **How to reverse:** when published sites show the data, move the line back to `features` in
  `backend/lib/subscriptionPlans.ts`, and remove `studio.source.comingSoon` and the Terms sentence.
- **Consequences:** `backend/lib/subscriptionPlans.ts`, `ExternalDataSourcePanel.tsx`, `locales/en.json`,
  `language/*.xlsx`, `docs/legal/TERMS_OF_SERVICE.md` §4.1; tests `businessSubscriptionPolicy.test.ts` and
  `studioAmharic.test.tsx`. A lawyer should review the Terms before the production clone launches.

### 2026-12-22 — Normal plan removed; external API data belongs to Enterprise

- **Status:** Accepted (owner, 22 Dec 2026: "there is four levels these are free, premium, pro and enterprise"; "Remove
  the Normal plan"). The proposal below for businesses already on Normal, and
  the "Effect" and "Not decided" lines about Free, are **replaced by the next entry** (same day).
- **Decision owner:** Project owner
- **Decision:** the levels are Free, Premium (ETB 500), Pro (ETB 1,000) and Enterprise (custom). Normal (ETB 100) is not
  sold to new businesses. This replaces the plan list of 2026-10-16. External API data is Enterprise only and coming
  soon; Premium and Pro no longer list it or can add a source.
- **Proposed, existing Normal businesses:** they keep Normal and may renew it until the owner sets an end date. Reason: a
  website is deleted 10 days after its plan ends, so stopping renewals now could delete sites whose owners cannot pay
  five times more, and the Terms promise 30 days' notice. This includes the free legacy periods given on Normal.
- **Options rejected:** deleting `normal` from the code and database (breaks receipts, active plans and payments in
  progress); moving everyone to Premium for free (a price decision for the owner); stopping renewals at once.
- **Effect:** the cheapest way for a new business to publish is now Premium, ETB 500. Free still cannot publish.
- **Not decided:** an end date for Normal; whether Free may publish a small site; a stored Enterprise level that an admin
  turns on (plan phase C0). Until then only an admin can add an external source; owners can turn off or delete theirs.
- **Known gap:** the published "Selling tools" promo video and its subtitles still say "Plans from 100 ETB a month". The
  text beside the video no longer does. The video must be made again.
- **How to reverse:** remove `closed` from `normal_monthly`; put
  `['premium', 'pro']` back in `FEATURE_MIN_TIER.external_data_sources`. No data was changed.
- **Consequences:** `backend/lib/subscriptionPlans.ts` (`isTierSold`),
  `subscriptionPayments.ts`, `routes/subscriptions.ts`, `routes/showrooms.ts`, draft reminder emails; the plan page, Studio,
  website banner, seller agreement; `docs/backend/SUBSCRIPTIONS.md`, `docs/legal/`, finance, investor and strategy docs.
  A lawyer should review the Terms before the production clone launches.

### 2026-12-22 — Free publishes one small website

- **Status:** Accepted (owner, 22 Dec 2026: "Free can publish small"). The owner confirmed the two
  rules below the same day.
- **Decision owner:** Project owner
- **Changed (23 Dec 2026):** the 5-section limit is gone; see "The type of a section decides the level".
- **Decision:** a business publishes one website for free: up to 5 basic sections and 50 products. This replaces "no free
  business tier" and "publishing requires an active subscription" (2026-10-16) for small websites.
- **Follows from it:** Normal gave exactly this for ETB 100, so it can no longer be renewed. Time already paid for runs to
  its end.
- **One Free business per account:** Accepted (owner, 22 Dec 2026: "Keep one per account"). Otherwise one person could publish many websites without paying.
- **Small websites are not deleted when a plan ends:** Accepted (owner, 22 Dec 2026: "Move them to Free"). A website that fits Free moves there and stays online.
  Hiding and removal after 10 days now apply only to bigger ones, and their notices explain how to fit Free.
- **Options rejected:** a fake endless paid period (it would count as money paid in upgrade prices); a check of the
  sections on every page view (slow, and a lapsed Premium site could stay online).
- **Risks:** more unpaid websites to host and moderate. Reports, takedown and "Before you publish" apply to Free too.
  Several accounts can still have one each. Paid websites are not ranked above free ones.
- **Not decided:** whether to refund businesses that paid for Normal shortly before this change (the 14-day refund rule
  applies). An active Normal card subscription in USD renews in Stripe until the owner of that business cancels it.
- **How to reverse:** make `freeSiteBlocker()` always return `'sections'`. Websites already on Free stay online until
  `free_site_since` is cleared; tell their owners first.
- **Consequences:** `backend/lib/freeSite.ts`, `liveBusinessSql.ts` (one rule for 16 queries), `migrate132.js`, publishing,
  product creation, the lifecycle job; plan page, Studio, website banner; Terms §4.1–4.2, seller agreement. Tests:
  `freePublishing.db.test.js`, `renewalLifecycle.db.test.js`, `subscriptionPayments.db.test.js`. A lawyer should review
  the Terms before the production clone launches.

### 2026-12-23 — Prices and limits for each level

- **Status:** Prices **Accepted** (23 Dec 2026: "implement your recommendation price", after first choosing "Survey sellers
  first"). Limits: replaced on 23 Dec 2026 by "The type of a section decides the level" (storage removed from the plans; a monthly AI number was built and removed the same day).
- **Decision owner:** Project owner
- **Context:** the owner asked for prices based on the cost of the paid production app, other platforms and the market.
  Research, model and sources: `docs/finance/PRICING_RESEARCH.md` (confidential).
- **Proposal:** Premium ETB 700, Pro ETB 1,500, first sellers keep 500 / 1,000 for 12 months; $9 / $19 outside Ethiopia;
  a yearly plan at the price of 10 months; Enterprise custom with a minimum; lower storage limits and a monthly AI limit.
- **Options rejected:** keeping 500 / 1,000 for everyone (earns too little to cover the bills soon); 900 / 2,000 (too near
  or above local prices for an unknown brand); commission on sales (against the 0% decision of 2026-10-16).
- **Before a final price:** a survey of 30-50 sellers (`docs/finance/PRICING_SURVEY.md`), and an accountant's answer on VAT.
- **Known gap:** storage limits are shown but not enforced, and the AI limit is per hour only, so one user can cost more
  than any plan earns. This matters before the production launch, whatever the price is.
- **Built:** Premium ETB 700 / USD 9, Pro ETB 1,500 / USD 19; 12 months cost 10 in both currencies. A business that already
  paid in ETB at an earlier price keeps 500 / 1,000 until the end of 23 Dec 2027, proved by its own receipt
  (`backend/lib/firstSellerPrice.ts`); USD subscriptions already running keep their price in Stripe.
- **Meaning of "first sellers" (owner to confirm):** sellers who paid before the change. A seller who joins now pays the new
  price. A launch offer for new sellers would be a separate choice.
- **Still open:** the survey, now to check the price; the accountant's answer on VAT; the lawyer's check of Terms 4.1.
- **How to reverse:** change `PLANS` and `YEARLY_PAID_MONTHS` in `backend/lib/subscriptionPlans.ts` and the two prices in
  `frontend-next/lib/sectionPlanRequirement.ts`. Payments keep the amount that was shown at checkout.

### 2026-12-23 — Every level gets what its plan says, checked by the server

- **Replaced in part (23 Dec 2026)** by "The type of a section decides the level": the limits and the storage and support points.
- **Status:** Accepted for enforcing what the plan page and Terms already promise (owner, 23 Dec 2026: "ensure those
  service are realy separated based on such level of subscriptions"). The points under "Chosen here" are
  **Proposed (owner to confirm)**.
- **Owner answer (24 Dec 2026, "Confirm all five"):** the points under "Chosen here" are Accepted.
- **Decision owner:** Project owner
- **Finding:** a test with one real account per level found 8 gaps. Premium could publish any number of websites and
  products; Premium could not publish the product catalogue its plan lists; Free visitors could book online through a
  service card; analytics was open to everyone; an owner of several businesses was checked against the wrong one; a live
  website could be moved to a business on a lower level; Pro sections stayed visible after moving down to Premium; and
  two screens named the wrong plan.
- **Decision:** the server refuses each of these. The table is in `docs/backend/SUBSCRIPTIONS.md`.
- **Chosen here:**
  - The product catalogue section moves from Pro to Premium, because the plan page and Terms 4.1 already promise it there.
  - On Free, analytics shows sales, orders, views and latest orders. Charts, saves and the CSV report need Premium.
  - On Free, booking can be prepared but visitors cannot use it. A Normal plan keeps booking until it ends.
  - A limit stops new additions only; nothing is deleted or hidden, except Pro sections after a move to Premium.
- **Still open for the owner:** storage limits (nothing measures uploads; 1 / 10 / 40 GB is recommended in place of
  5 / 50 / 500), a monthly AI limit (20 / 100 / 200 recommended), what "Priority support" means in practice, and what more
  Pro should offer for ETB 1,500.
- **How to reverse:** move `inventory_catalog` back in `builderSectionRequirements.js` and `builderSections.ts`; make
  `takesOnlineBookings()` return true; change `FEATURE_MIN_TIER.analytics` and `full` in `BusinessAnalytics.tsx`.
- **Consequences:** `businessSubscriptionPolicy.ts`, `freeSite.ts`, `tierLimit.ts`, products, showrooms, saves, booking
  routes; analytics, inventory, booking setup and plan pages. Tests: `planLevels.db.test.js`,
  `test/subscription/planLevels.test.tsx`.

### 2026-12-23 — The type of a section decides the level

- **Status:** Accepted (owner, 23 Dec 2026: "all subscriptions level build only one website", "classified by first) types of
  section", "don't mention the storage capacity and priority support", "Keep both, start levels"). The points under
  "Chosen here": Accepted (owner, 23 Dec 2026: "Rules are OK").
- **Decision owner:** Project owner
- **Decision:** every level has one published website per business. The section types on it decide the level, not how many:
  20 basic ones on Free, 25 more on Premium, 6 more on Pro (live dates, seats and tracking cost the most to run). Products
  and services count together: 50, 10,000, 20,000 (no limit only on Enterprise). Coupons, bulk import and choosing
  the feed card's sections come with Premium; staff, deposits, partner sales and the downloadable report with Pro. Storage
  and priority support are no longer named in any plan. Table: `docs/backend/SUBSCRIPTIONS.md`.
- **Chosen here:**
  - A website that already had a section that moved up keeps it, on that website only (`showrooms.kept_sections`).
  - Tools that now need a plan stay open to existing businesses for 30 days, or until their paid time ends if later. What
    they already set up (codes, staff, deposits, partners) keeps working after that; only adding more needs the plan.
  - Services are appointment services, rooms and rentals, tours, and classes that have not started. Gift cards are not
    counted.
  - Ready-made pages fit the level they are named after: a Starter page publishes on Free and a Premium page on Premium. A
    section above the level is replaced by a similar one, and the card names what a higher plan adds
    (`frontend-next/lib/sampleLevels.ts`).
- **Options rejected:** counting sections (it pushes owners to remove useful basic ones); taking moved sections away from
  live websites (it breaks what people already use); changing tools the same day (a paying customer would lose something
  they paid for); a separate limit for products and for services (two numbers for one idea).
- **Known limits:** websites that published several per business before stay online, but each new one is refused. A closed
  browser tab can still show an old plan text; the server decides.
- **How to reverse:** move the types in `builderSectionRequirements.js` and `builderSections.ts`; change `TIER_LIMITS` and
  `FEATURE_MIN_TIER` in `subscriptionPlans.ts`. Migration 133 only adds; its rollback is in the file header.
- **Consequences:** `migrate133.js`, `subscriptionPlans.ts`, `tierLimit.ts`, `freeSite.ts`, booking, coupon,
  partner and AI routes, plan page, Studio, analytics, Terms 4.1, seller agreement. Tests: `planLevels.db.test.js`,
  `keptSections.db.test.js`, `businessSubscriptionPolicy.test.ts`, `starterMerge.test.ts`, `planLevels.test.tsx`. A lawyer
  should review the Terms before the production clone launches.

### 2026-12-23 — AI is part of every plan, and only Enterprise has no limit

- **Status:** Accepted (owner, 23 Dec 2026: "remove AI requests per month count parts because its already part of the app",
  "in pro make Products and services together up to 20,000 and 'no-limit' only for enterprise level", and the Studio section
  list stays grouped by place on the page with a small Premium or Pro label). The points under "Chosen here":
  Accepted (owner, 23 Dec 2026: "Rules are OK"), except the last one, which is **Proposed (owner to confirm)**.
- **Owner answer (24 Dec 2026, "Confirm all five"):** the last point under "Chosen here" (the AI-written website report,
  `?narrate=1`, counts in the same hourly limit) is Accepted.
- **Decision owner:** Project owner
- **Decision:** no plan names or counts AI requests. The hourly limits stay the same for everyone (30 texts, 50 chat
  messages), because one person could otherwise use up the shared Gemini free quota. Pro has 20,000 products and services
  together. Enterprise has everything in Pro and no limit on them.
- **Chosen here:**
  - An admin puts a business on Enterprise in Admin → Enterprise, after the price is agreed and paid outside the app: the last
    day and a note are needed, and both go to the audit log.
  - It is stored as Pro with an end date (`business_subscriptions.enterprise_until`), not as a new level. After the last day
    the plan ends like Pro; ending it early keeps Pro until that day.
  - A Pro business that is already over 20,000 keeps everything and its website, and cannot add more.
  - The website report written by AI (`?narrate=1`) now counts in the same hourly limit; it had none.
- **Options rejected:** a new stored level "enterprise" (every Pro check in the app would need it, and a missed one would take
  something away from the biggest customers); online checkout for Enterprise (there is no fixed price).
- **How to reverse:** set `TIER_LIMITS.pro.maxItems` back in `subscriptionPlans.ts`. The column only adds.
- **Consequences:** `subscriptionPlans.ts`, `enterprise.ts`, `aiHourlyLimit.ts`, `freeSite.ts`, `businessSubscriptionPolicy.ts`,
  `routes/admin.ts`, `migrate133.js`, plan page, admin page, Terms 4.1. Tests: `enterprise.db.test.js`,
  `planLevels.db.test.js`, `enterprisePanel.test.tsx`.

### 2026-12-23 — Plan audit: closing the ways around the levels

- **Status:** Accepted (owner, 23 Dec 2026, "Fix the problems first"). Points 1 and 2 below: Accepted (owner, 23 Dec 2026: "Keep both").
- **Decision owner:** Project owner
- **Context:** Before new levels are built, the plan rules were tested on a real database. Ten problems were found; two
  of the payment ones are also on `main`.
- **Decision:** A payment buys what it paid for, limits are counted and written under one lock per account, and the
  server (not the page) leaves out charts below Premium. Rules: `docs/backend/SUBSCRIPTIONS.md`.
  1. When the plan changed after a checkout was opened, the money becomes days at the monthly price.
  2. A business with no published website goes to Free, offline, when its plan ends. Before, it was
     deleted after 10 days. Bigger published websites are still hidden and then removed, as decided earlier.
- **Options rejected:** refusing or refunding a late payment (Chapa has already taken the money, and a refund is manual
  work); cancelling other open checkouts (Chapa can still collect them); counting limits with a database trigger (the
  same rule would live in two places); a lock per server process (does not hold with two servers).
- **How to reverse:** revert the change. Point 2: make `moveLapsedToFree` return `false` when `fitsFree` is false.
- **Consequences:** `lib/planLock.ts`, `settlePayment()` in `lib/subscriptionBilling.ts`, `lib/freeSite.ts`,
  `services/salesSummary.ts`. The migration of the Free level is number 131, because 117 to 128 belong to an open branch.
  The Stripe endpoint must receive `invoice.paid`. Tests: `test/db/planLimitsAudit.db.test.js`.
- **Not confirmed:** the failed card renewal was tested with simulated Stripe events, not with a Stripe test account.
- **Sources:** the project's own code and tests; Stripe, "Using webhooks with subscriptions" (extend access after
  `invoice.paid` with an active subscription); OWASP API Security Top 10 2023, API6.

### 2026-12-22 — Website history: the last 10 published versions (Step 14)

- **Status:** Accepted (owner, 22 Dec 2026: "Start Step 14", keeping the last 10 published versions). The four points
  first marked Proposed are confirmed (owner, 23 Dec 2026: "Confirm all four").
- **Decision owner:** Project owner
- **Context:** `PUT /api/showrooms/:id` overwrites the website. Studio's Undo is lost on leaving, so an owner could not
  get back what an Update replaced.
- **Decision** (flag `website_history`, on): an Update that changes a published website keeps the version it replaces, in
  the same transaction, the last 10 per site (`showroom_versions`, `lib/showroomHistory.ts`). Restore opens a version in
  Studio as unsaved changes and never publishes; the owner's Update goes through every normal check.
- **Confirmed — owner only:** admins cannot open the history; moderation decides on the live site.
- **Confirmed — unpublishing keeps the live version too,** because later draft edits would overwrite it.
- **Confirmed — closed while a site is taken down** (423), like editing it.
- **Confirmed — privacy:** the history is in the account export, is deleted with the website or the account, and has its
  own line in the privacy notice. The web address and view counts are not copied. A lawyer
  should still review the wording before the production clone launches.
- **Delete** (owner, 22 Dec 2026: "Part 2 with Delete"): words or photos removed from the live site stay in the history
  until 10 newer versions replace them, so the owner can delete any version at once, for good, after a question.
- **Studio (part 2):** More → "Website history" lists the versions by date with a preview, side by side on computers and
  tablets, one after the other on phones. Restore is one Undo step and shows the usual "Not live yet" line.
- **Edge cases (part 3):** a version above the business's plan, or with photos that do not load, says so and can still be
  restored: Update refuses what the plan does not cover, and the page leaves out missing photos as it always has. A version
  that breaks a rule made later opens whole, and Update names the field. Deleting the website, the business or the account
  deletes the history.
- **Browser tests (part 4):** `frontend-next/e2e/studio-website-history.spec.ts` runs the whole path on the real API in
  Chromium and in Safari's engine (computer and iPhone projects). It found one fault, fixed: Esc pressed in the instant the
  delete question opened closed the whole history.
- **Open question for the owner, older than this step:** photo files uploaded for a website are never deleted from storage,
  neither when an Update or a deleted version stops using them nor when the account is deleted; and account deletion only
  archives the website, so its words (contact details included) stay in the database. Recommended before launch: on account
  deletion, erase the archived website's content and delete its photo files, keeping any that an order or a moderation case
  needs. Not changed here, because deletion cannot be undone and `lib/accountData.ts` is being reworked on another branch.
- **Options rejected:** keeping every version (no storage limit on the free plan); a restore that publishes at once
  (skips the plan, sample photo and "Before you publish" checks); keeping draft saves (Studio's Undo covers them).
- **How to reverse:** turn the flag off (kept versions stay), or drop `showroom_versions`.
- **Sources:** WordPress documentation, "Revisions"; OWASP API Security Top 10 2023, API1 (object level authorization);
  GDPR Art. 5(1)(e) (storage limitation) and Art. 17 (erasure).

### 2026-12-22 — Payment reports reach the seller by push and email

- **Status:** Accepted (owner, 22 Dec 2026, "Fix first"). **Proposed (owner to confirm):** one reminder, 24 hours before.
- **Owner answer (24 Dec 2026, "Keep as built"):** the one reminder 24 hours before is Accepted. The open question below
  is answered no: the order still closes after its window, and a reported payment does not hold it open, because a false
  report would hold the stock.
- **Decision owner:** Project owner
- **Context:** Only the seller can confirm a direct payment, and an unconfirmed order closes after its window
  (2026-10-16). "The buyer says they paid" was shown in the app only, so a seller who did not open the app in time
  could lose an order that was paid.
- **Decision:** `backend/lib/paymentReportAlerts.ts` adds push and email to the in-app notice when a payment is first
  reported (and again after "Not received"), once in the last 24 hours before the order closes, and when an order
  closes although the buyer had reported a payment. The buyer of such an order is told to contact the seller with the
  reference. Every message says to check the account first. The 7-day window is unchanged and nothing confirms a
  payment by itself.
- **Options rejected:** confirming on the buyer's word or a receipt (easy to fake); SMS (costs money); a push and email
  each time the buyer adds a reference (could be used to flood the seller).
- **Open question for the owner:** should an order with a reported payment stay open until the seller answers? It would
  protect paid orders, but one false report could then hold stock for as long as the seller is silent.
- **Limit:** a push needs the seller's permission in the browser, and a failed email is logged, not retried, until the
  stored email queue on the open readiness branch is merged.
- **How to reverse:** remove the three calls to `paymentReportAlerts.ts`; the column may stay.
- **Sources:** the project's own code and the 2026-10-16 decision; OWASP API Security Top 10 2023, API6 (sensitive
  business flows, for the repeat limit).

### 2026-12-22 — Business Analytics totals come from the server

- **Status:** Accepted (owner, 22 Dec 2026, "Fix first")
- **Decision owner:** Project owner
- **Context:** The page added up the orders it had loaded, and the API returns at most 100. Shops with more orders saw
  too little revenue. Choosing a business dropped its room, tour, menu and service orders, a failed load showed as
  zero sales, and every currency was labelled ETB.
- **Decision:** `GET /api/orders/sales-summary` counts over all the seller's orders in the database. An order belongs to
  its `business_id`, or to its product's business when it has none. Revenue follows the 2026-11-09 rule, one figure per
  currency. Days are Addis Ababa days. Conversion is paid product orders divided by product views. The page shows an
  error with Retry when the figures cannot be loaded.
- **Options rejected:** loading every page of orders in the browser (slow, and sends buyers' details that are not
  needed); converting currencies (needs a rate source and a rule for which day's rate).
- **How to reverse:** revert the change; no data was altered.
- **Consequences:** `backend/services/salesSummary.ts`, `backend/routes/orders.ts`, `frontend-next/views/BusinessAnalytics.tsx`,
  `lib/exportReport.ts` (one revenue row per currency). Tests: `test/db/salesSummary.db.test.js`,
  `test/exportReport.test.ts`, `e2e/business-analytics.spec.ts`.

### 2026-12-23 — Account deletion erases the shop too (plan in four parts, all built)

- **Status:** Accepted (owner, 23 Dec 2026: "Approve the plan with my recommended choices, starting with part 1").
  Counsel to confirm the legal reading before the production clone launches.
- **Decision owner:** Project owner
- **Context:** Deleting an account hid the website but kept its words, its subscribers' emails, the products, bank
  details and shop photos, and the business page stayed public. This closes the open question in "Website history"
  (2026-12-22).
- **Decision:**
  1. *When:* at once, as the privacy notice already says. The deletion window first offers a data download.
  2. *Deleted:* the website with its history and subscriber emails, bank details, API keys and other business
     connections, products never ordered, and photos the person uploaded that nobody else uses.
  3. *Emptied and hidden:* the business page, and products in past orders (orders keep their own title and price).
  4. *Kept:* orders and receipts for 10 years, with the business name visible only to the buyer and the team. Reported
     or removed content stays until its case ends. Backups expire within 14 days.
  5. *Unused gift cards:* the seller is warned first, and the card records stay as proof for customers.
  6. *Accounts deleted earlier:* a separate clean-up. The owner sees a count first and approves it separately.
- **Parts:** (1) upload ownership; (2) hide the business page, delete bank details, connections and subscriber emails;
  (3) erase the website, products and photos, with a retry for failed files and an on/off switch; (4) wording, privacy
  notice, docs and a browser test of the whole flow.
- **Part 1, built:** each upload records its uploader (`uploaded_files`, `migrate120.js`, taken unchanged from the open
  readiness branch, NB-576). Account deletion and the removed-content purge delete only the uploader's own files.
  Added here: account deletion keeps a file someone else still uses, including a forwarded chat photo, and
  `migrate131.js` covers earlier shop photos.
- **Part 2, built:** a business is hidden from everyone but admins when its owner's account is deleted
  (`ownerActiveSql` and `getBusinessSubscriptionAccess`), whatever its plan says. The rule reads `users.deleted_at`, so
  it also hides the businesses of accounts deleted earlier without changing their data. Deleting an account now deletes
  bank details, API keys, webhooks, connected data sources and newsletter sign-ups, and clears the pickup address and
  map position.
- **Part 3, built:** deleting an account erases its websites, never-ordered products and every photo the person
  uploaded that nobody else uses, and empties the business page and what past orders point at
  (`lib/shopErasure.ts`). Files are queued in the deletion's transaction (`migrate134.js`) and retried by the
  `account-erasure` job (`lib/accountErasure.ts`). Switch: `account_deletion_erase_shop`.
- **Stripe plan (part 3, owner 23 Dec 2026):** cancelled at once when the account is deleted, whatever the switch says;
  before, its card could still be charged. No automatic refund: the 14-day refund rule stays by request. Plans paid in
  birr do not renew by themselves.
- **Fixed in part 3:** ten days after the plan of a deleted account ended, the plan-expiry job deleted the business and
  all its products, and with them the name on buyers' orders, sold gift cards and reported products. It now skips
  deleted accounts.
- **Details of part 3 (Proposed, owner to confirm):** rooms, tours, classes and bookable services are treated like
  products; a product a customer reviewed is emptied instead of deleted, so the review stays; staff names and shop
  settings are deleted; a product photo in an old chat's product card stops showing. Reverse: change
  `lib/shopErasure.ts`; data already erased cannot come back.
- **Part 4, built:** the deletion window says what this account loses and keeps, offers the data download first, and
  warns a seller about customers' unused gift cards (`lib/accountDeletionSummary.ts`,
  `frontend-next/components/account/`). The download now also holds rooms, tours, classes, services, shop settings,
  payment accounts and gift cards sold, because deletion erases them. The `account-erasure` job also runs on a timer in
  the server: GitHub started its 15-minute workflow only every few hours on 23 and 24 December.
- **Details of part 4 (Proposed, owner to confirm):** unused gift cards warn and do not block, because the law gives the
  right to delete, and a block would hold a closed shop's account for up to three years (the longest a card is valid);
  the download leaves out newsletter subscribers' addresses, which are other people's data.
- **Privacy Policy corrected (24 Dec 2026):** it said removed content is kept "until the account is deleted"; the code
  keeps it 180 days after the decision (2026-12-09, decision 8). New rows cover the shop, bank details and gift cards.
  Counsel to review before the production clone launches.
- **Options rejected:** a 30-day wait (protects against mistakes and stolen accounts, but the privacy notice promises
  "at once"); deleting shared earlier files (anyone could then delete another person's photo).
- **Limit to know:** another person can keep a public photo in storage by using it in their own post. The
  uploader can still report that post.
- **How to reverse part 3:** turn the switch off, or revert. Erased data and cancelled plans cannot come back.
- **How to reverse part 2:** revert the change to show the pages again. Deleted details cannot come back.
- **How to reverse part 1:** revert the change; the `uploaded_files` table may stay. Files already deleted cannot come
  back.
- **Sources:** GDPR Art. 17 and 5(1)(e); Ethiopia's Proclamation No. 1321/2024 (erasure, except for legal duties; read
  in secondary summaries); ICO guidance on erasure and backups; Google Play account deletion rules; Shopify, Etsy, Wix
  and Facebook help pages; OWASP Top 10 2025 A01 (access control).
- **Related documentation:** `docs/decisions/account-deletion-decisions.md`, `docs/backend/API.md`,
  `docs/Production/backend/lib/storedFiles.md`, `uploadLedger.md` and `fileUses.md`.

### 2026-12-23 — The daily backup job fails when no permanent backup was stored

- **Status:** Confirmed by the owner (2026-12-23).
- **Decision:** `POST /api/internal/jobs/database-backup` answers `500` with a reason code unless a copy reached the
  private bucket (or a recent one exists, the schedule is off, or another run is going). Before, a dump kept only on the
  server's own disk, or a run skipped for a login or network problem, answered `200` and the workflow was green.
- **Consequence:** the daily workflow stays red until `BACKUP_R2_BUCKET_NAME` and its keys are set (`docs/operations/BACKUPS.md`).
- **How to reverse:** return the result instead of throwing at the end of `runScheduledBackup()`.

### 2026-12-23 — My business: one entry and one page for owners

- **Status:** Owner asked for it (23 Dec 2026: build business owner access and management). **Proposed (owner to
  confirm):** the details below.
- **Decision owner:** Project owner
- **Context:** Owners reached their business through a switch on their profile, which opens on the Personal view, so the
  business looked missing. The invitation to start one sat inside the About tab. Analytics showed to everyone. Nothing
  listed what needed an answer.
- **Decision:**
  1. One menu entry, always in the same place: **My business**, or **Start a business** without one. It opens `/business`.
  2. The page shows tasks first (payments to confirm at the top), then the last 7 days, then every tool.
  3. Each count opens exactly the orders it counted: `backend/lib/sellerTodo.ts` is the one definition for both.
  4. A card on the person's own profile, seen only by them. The invitation can be closed (remembered on that device).
  5. Analytics in Settings shows only to someone who owns a business.
  6. An owner whose plan ended still opens the page and sees that the website is hidden, with a link to renew.
  7. **Phones (Accepted, owner, 23 Dec 2026):** the bottom bar is More · Businesses · Marketplace · My business ("Start
     business" without one). Friends moves to More → Discover. Settings, with its popup, moves beside Log out at the bottom
     of the More menu; this replaces the 27 Nov placement on the bottom bar. The log-out icon leaves the profile, on
     every screen size. Businesses gets its own icon, so the shop icon means My business only.
     A visitor who is not signed in sees Friends in the last place.
- **Options rejected:** an Analytics icon in the top bar for owners (figures only; it does not lead to orders, payment
  accounts or the website, and the phone bar is full); a separate owner app or account mode (two sessions to keep
  secure, too large now); opening the profile on the Business view (hides the person's own page).
- **Limits:** orders of a deleted business count as orders without a business. The Orders list shows up to 100. New text
  is in English until its Amharic is approved in `language/amharic.xlsx`. One person per business: staff accounts are not built.
- **How to reverse:** turn off `my_business`: the menus and profile return to how they were. No data changed.
- **Sources:** Meta Business Suite, Shopify admin home, Etsy Shop Manager, Amazon Seller Central (tasks before figures, one
  owner entry); WCAG 2.2 3.2.3 Consistent Navigation; OWASP API Security Top 10 2023, API1 (only the owner's rows).
- **Related documentation:** `docs/backend/API.md`, `docs/product/SELLER_HANDBOOK.md`, `docs/product/FEATURE_FLAGS.md`.
  Tests: `backend/test/db/businessOverview.db.test.js`, `frontend-next/test/business/myBusiness.test.tsx`.

- **Update 2026-12-25 (owner):** where the bottom bar showed Friends (guests, `my_business` off) it now shows
  **Showrooms**; Friends stays in More. See "Stories on profile pictures…", 2026-12-25.

### 2026-12-24 — Twelve new website sections; the first nine are built

- **Status:** The list and the levels: Accepted by the owner (2026-12-23, "Keep all 12, start after the merge"). The
  privacy of Latest news: Accepted by the owner (2026-12-24, "Show to everyone"). The other choices under "Proposed"
  below: **Proposed (owner to confirm)**.
- **Decision:** nine sections that need no new tables. Free: Text & photo, Good to know, Latest news. Premium: Table or
  size guide, Downloads, Countdown, Compare, Our journey, Payment plan. That makes 23 on Free, 54 on Premium and 60 on
  Pro. Waiting list, Loyalty card and Memberships (Pro) follow one at a time.
- **Accepted, privacy of Latest news:** the recorded rule is that guests do not see personal posts (`docs/decisions/platform-model-decisions.md`
  §7.1), and a feed post belongs to a person, not to a business. Adding the section is the owner's choice to
  show their 3 newest posts on their own website to everyone; Studio says so in the section's purpose and in the preview.
  Only words, one photo and the date are sent. Left out: polls, removed posts, "website is live" announcements, likes,
  comments and every post while the owner's profile is not public. `GET /api/showrooms/:id/news` answers 404 for a site
  without the section, a draft or an expired site, and asks for sign-in on a private business.
  - *Rejected:* showing posts only to signed-in visitors (most website visitors have no account, so the section would look
    empty); a separate "share on my website" switch on each post (safer, but one more step for every post).
  - *How to reverse:* turn off the flag `latest_news`; the section then shows nothing, at once.
- **Proposed 2, Payment plan is an example, not credit:** the business sets the price, smallest deposit, longest time and one
  extra charge in %. The extra is added once to the amount left, and visitors see it and the total before they ask. The
  section says "An example, not an offer of credit". A lawyer should read this text before the production clone launches.
  - *Rejected:* a yearly interest rate (easy to misread, and closer to a regulated loan offer).
- **Proposed 3, Countdown cannot be faked:** it counts days to a real date in Ethiopian time, never restarts, and hides
  after the day unless the owner wrote words for after it.
- **Downloads:** PDF or photo, 10 MB at most, through the existing upload check. The form says that anyone can open the files.
- **Consequence:** the new sections are not offered for the feed card yet.
- **How to reverse:** remove a type from the catalogue; saved words stay in the website's data.
- **Sources** (from general knowledge, not read again for this entry; the lawyer should check them): GDPR Art. 5 and 25 (only the data needed, private by default); EU Consumer Credit Directive 2023/2225
  (show the total cost) and Unfair Commercial Practices Directive, Annex I point 7 (no false time limits), both as good
  practice, not as law in Ethiopia; WCAG 2.2 (1.3.1 tables, 1.4.10 reflow, 2.1.1 keyboard).
- **Related documentation:** `docs/backend/SUBSCRIPTIONS.md`, `docs/backend/API.md`, `docs/product/FEATURE_FLAGS.md`.

### 2026-12-24 — Waiting list section (Pro)

- **Status:** The section and its level: Accepted by the owner (2026-12-23, "Keep all 12"). How it works, below:
  Accepted by the owner (2026-12-24, "Rules OK").
- **Decision:**
  1. A visitor leaves a name and a phone number or email; no account is needed. A signed-in visitor needs only a name.
     The form says who sees it, why, and when it is deleted.
  2. Only the website's owner sees the list. "Tell them" sends one message to each person waiting for that item: a
     notification for people with an account, an email for the others. For a phone number the owner calls or uses
     WhatsApp and presses the tick. No text messages, because they cost money.
  3. The whole platform sends at most 30 waiting-list emails in 24 hours (`EMAILS_PER_DAY`). The free email service has a
     small daily allowance that sign-in codes also need. People over the limit stay on the list for the owner to contact.
  4. Contact details are deleted 30 days after the person was told, or 12 months after joining (daily job
     `waiting-list-cleanup`). The same browser can leave the list at any time.
  5. When Pro ends, the form and the button stop, but the owner still sees the list and can contact people.
- **Added after the QA pass (owner, 24 Dec 2026: "Apply both"; `note/2026-12-24-qa-pass/README.md`, Q-1 to Q-6):**
  6. One website uses at most 10 of the 30 daily emails (`SITE_EMAILS_PER_DAY`) and takes at most 200 new people in 24
     hours (`SITE_JOINS_PER_DAY`; then "takes no more people today"), so one owner or made-up numbers cannot take everything.
  7. Someone already waiting gets an id-shaped answer too, which removes nothing, so a join does not tell whether a
     person is listed (OWASP API3:2023). The browser's "on the list" note for that answer goes on its next visit.
  8. Leaving removes only people still waiting; those already told stay until the cleanup job, because they count toward
     the daily email limit. Sending needs a running paid plan. A phone number is at most 20 characters.
  - Reverse 6 by raising the two numbers in `backend/lib/waitingList.ts`; 7 by answering `id` instead of
    `id ?? randomUUID()` in `backend/routes/waitingList.ts`.
- **Options rejected:** telling people automatically when stock changes (services and places have no stock, and a wrong
  message cannot be taken back); SMS (paid); confirming each email first (safer against a stranger's address, but one more
  email from the small allowance, and each address gets one message at most).
- **Paid option, not bought:** a larger email plan would lift the limit in point 3.
- **How to reverse:** turn off the flag `waiting_list`; nobody can join and nothing is sent. The table may stay.
- **Related documentation:** `backend/lib/waitingList.ts`, `docs/legal/PRIVACY_POLICY.md` §9, `docs/backend/DATABASE.md`.

### 2026-12-24 — Loyalty card section (Pro)

- **Status:** The section, its level and "counted from confirmed orders": Accepted by the owner (2026-12-23, "Keep all
  12"). How it works, below: Accepted by the owner (2026-12-24, "Rules OK").
- **Decision:**
  1. A customer with an account presses "Get my card". Orders made after that count; earlier orders do not.
  2. One order is one stamp, whatever its size, when the seller confirmed the payment or the order was completed. The
     owner can set a smallest order. Cancelled, disputed and refunded orders lose their stamp, because stamps are counted
     from the orders and never stored. Buying a gift card or package gives no stamp.
  3. The customer gets one notification when the card is full. The owner presses "Give reward" when handing it over, and
     can undo that for 24 hours. Extra stamps stay for the next card; if they already fill it, the customer is told at once.
  4. The card keeps the number and the reward the customer saw until that reward is given, also when the owner changes
     the section.
  5. When Pro ends, nobody can take a new card, but earlier cards still count and the owner can still give rewards.
  6. The business sees the customer's name and number of stamps. Owners cannot collect stamps at their own business.
- **Options rejected:** stamps the owner adds by hand (easy to forget or misuse); a stamp for each item (a refund of part
  of an order cannot be followed); points with a money value (closer to stored money, and harder to explain); an automatic
  discount at checkout (the reward is often not something in the list).
- **Limit to know:** guest orders do not count, because nothing safe links them to a person. Cash sales at the counter
  count only when they are orders in the app.
- **How to reverse:** turn off the flag `loyalty_card`; no new cards. The tables may stay.
- **Related documentation:** `backend/lib/loyalty.ts`, `docs/legal/PRIVACY_POLICY.md` §9, `docs/backend/DATABASE.md`.

### 2026-12-24 — Memberships section (Pro)

- **Status:** The section, its level and "customers pay the business directly": Accepted by the owner (2026-12-23, "Keep
  all 12"). How it works, below: Accepted by the owner (2026-12-24, "Rules OK").
- **Decision:**
  1. The owner lists plans with a name, one price in birr and 1 to 12 months. A customer with an account orders one; it is
     an ordinary order (`product_type` `membership`), paid directly to the business.
  2. The time starts when the seller confirms the payment, never when the customer says it is paid.
  3. Nothing renews or is charged by itself. Paying early adds the next period after the current one, so no days are lost.
  4. The member gets one notification 3 days before the end, not when the next period is already paid. No email: the free
     email allowance is shared with sign-in codes.
  5. The owner sees the name, plan and end date, and for 30 days those who ended, also after taking the section off the
     website. "End" cancels the orders of all running and coming periods of that member and plan and tells the member
     once; the business gives money back itself, because the platform never holds it. An approved return also ends the
     period. While a customer's reported problem is open, "End" is refused until it is settled.
  6. When Pro ends, nobody can order a plan, but paid periods go on and their reminders are still sent.
  7. The customer sends the price and length they saw; a plan changed in between is refused, not sold at another price.
     A plan changed or removed later does not touch periods already paid.
  8. Buying a membership gives no loyalty stamp, as for gift cards and packages.
  9. The end date also shows on the order page and in Orders, so a member never depends on the website to see it.
  10. A paid membership does not stop a member from deleting their account (privacy: they cannot cancel a paid order). The
      membership goes with the account and its order is completed. The deletion window says how many running memberships
      and loyalty cards are lost, and that there is no automatic refund. It still blocks the seller's account.
- **Options rejected:** automatic monthly charges (needs stored cards or a wallet, and consent and cancellation rules; the
  platform does not hold customers' money); a start date chosen by the customer (more to explain, and disputes before the
  payment arrives); members without an account (no safe way to show the end date or renew).
- **Limit to know:** there is no code or gate at the door; the business checks the name in its list.
- **How to reverse:** turn off the flag `memberships`; no new orders for plans. The table may stay.
- **Related documentation:** `backend/lib/memberships.ts`, `docs/legal/PRIVACY_POLICY.md` §9, `docs/backend/DATABASE.md`.

### 2026-12-24 — Landing hero: the line under the headline says two everyday skills are enough

- **Superseded 2026-12-25:** the headline and the line under it changed (see 2026-12-25, "Landing page: …in the logo blue"); `landing.heroSkills` stays in the locale files.

- **Status:** Accepted (owner, 24 Dec 2026, "Build it as shown", after four rounds of wording and screenshots). The
  final words are the owner's.
- **Decision owner:** Project owner
- **Context:** The owner wants every visitor to feel that anyone who can read, write and post pictures on social media
  can build, update, edit and run their own business website, professionally and their own way, with no other
  knowledge, skill or AI. The hero's lead ("Share your moments, build your showroom, and buy or sell with anyone…")
  did not say that.
- **Iterations:** (1) "If you can post a photo, you can build a professional website for your business." plus "Add,
  change or remove anything right on the page. No code, no designer, no tech skills." The owner asked to name the two
  skills (a picture and some writing), running the business and sharing it in the network, and editing any part.
  (2) "Two skills you already have, posting photos and writing, are all you need to build your business website,
  change any part of it, and run your business through your network." The owner chose it, then found it too long on
  phones (4–5 lines at 320 px). (3) A 16-word line; the owner rewrote it to the final words.
- **Decision:** Under "Build it. Connect & share it. Buy or sell it." the hero shows one line in bold white, on every
  device: **"If you can post photos and write something, you can build your business website, update or edit it
  anytime and run it."** (key `landing.heroSkills`). It replaces the lead in the same place and size, so it is hidden
  only on screens under 420 px tall (a phone held sideways), as the lead was. Sharing in the network is left to the
  headline's "Connect & share it", so the line stays short.
- **Why no "no AI" claim:** the landing page has an assistant button, and Nodbusiness may add AI features; "no AI"
  would contradict it. "Post photos and write something" says the same thing without a negative claim.
- **Measured (preview, production build):** 4 lines at 320 px wide, 3 on an iPhone 14, 2 on a 1366×768 laptop. The
  hero still fits one screen on a 320×568 phone ("Or explore as a guest" ends at 508 of 568 px) and on the laptop
  (709 of 768 px). `e2e/landing-hero-fit.spec.ts` checks fit, clipping and contrast on 15 devices.
- **Language:** like the rest of the hero, the line shows in English in Amharic, French and Swahili until the hero is
  translated (F-062). A translation of this line alone would mix two languages in the hero.
- **Options rejected:** the three earlier wordings above; a shorter phone text with the full text on desktop (two
  texts to keep in step and translate); a line plus 📷 / ✍️ icons (taller, and the icons can look like buttons).
- **How to reverse:** in `components/landing/LandingContent.tsx` show `tr('heroLead', …)` again in the lead `<p>`
  instead of the `heroSkills` span. Both keys stay in `locales/en.json`.
- **Consequences:** `components/landing/LandingContent.tsx`, `locales/en.json` (`landing.heroSkills`),
  `language/*.xlsx` (re-exported), `test/landing/landingContent.test.tsx`, the LandingContent module note. Amends
  point 1 of the 2026-11-14 landing page decision.

### 2026-12-25 — Limits on free holds by guests (QA pass 2, D-1)

- **Status:** Accepted (owner, 25 Dec 2026: "3 holds, 10 places" and "Yes, 30-minute hold", both the recommended options).
- **Context:** A room, rental, tour, class or appointment booking holds its place before anything is paid. One guest
  could hold every room for 30 nights for 48 hours, or 50 tour seats, with only an IP rate limit of 10 requests per
  15 minutes. OWASP lists this as OAT-021 "Denial of Inventory". Booking and ticketing sites limit holds per customer
  (OpenTable per phone number, ticket sites per order and account) or take a card guarantee, which NodBusiness does not
  (DECISIONS 2026-10-16: no customer funds are held).
- **Decision:**
  1. One customer (the same email, the same phone by its last 9 digits, or the same account) has at most **3 open
     unpaid bookings and 10 places** in them at one business. A weekly series of appointments is one booking. Over
     the limit the booking is refused with 429 `HOLD_LIMIT`, and a larger group is told to contact the business.
  2. A guest who is not signed in confirms the booking by opening the link in the confirmation email that is
     already sent, so the check costs nothing. Until then the booking holds its place for **30 minutes** only, and
     the business is told only once it is confirmed. The code is only in the email. The page shown after booking does
     not confirm, and the page confirms with a POST, so mail scanners that open links do not confirm either.
  3. If the confirmation email cannot be sent (no provider, or the free allowance used up), the booking is held
     without the email check (fail open, logged), because the guest could never confirm it.
- **Rejected:** a looser 5 holds and 20 places (one person could block more); a limit each business sets (needs a
  settings screen and a database change for little gain now); limits without the email check (made-up addresses
  would still block places for 48 hours at a time); a card guarantee (not possible without holding funds).
- **Where:** `backend/lib/bookingHolds.ts` (`HOLD_LIMITS`, `UNCONFIRMED_HOLD_MINUTES`), `HOLDS_ROOMS_SQL` in
  `lib/roomAvailability.ts`, the four booking routes and `POST /api/direct-orders/link/:token/confirm-contact` in
  `routes/directOrders.ts`, `db/migrate138.js`, and the order page.
- **How to reverse:** set `HOLD_LIMITS` higher to loosen the limits. To turn off the email check, make
  `guestConfirmation()` return no code, so no new booking is unconfirmed. The columns can stay, or be dropped as the
  migration header says.
- **Sources:** OWASP Automated Threats to Web Applications, OAT-021 Denial of Inventory; OWASP API Security Top 10
  2023 API6 (unrestricted access to sensitive business flows); `note/2026-12-24-qa-pass/README.md` D-1.

### 2026-12-25 — Coupon uses are reserved when the order is placed (QA pass 2, D-2)

- **Status:** Accepted (owner, 25 Dec 2026, chose "Coupon reservation", the fix recommended in
  `note/2026-12-24-qa-pass/README.md` D-2).
- **Context:** A coupon's use was counted only when the seller confirmed the payment (audit F-005), and placing an
  order checked only `usage_count < usage_limit`. So many unpaid orders could all use a single-use code, and the
  seller then had to honour more discounts than the limit allowed.
- **Decision:** An open order holds one use of its coupon from the moment it is placed. Placing an order with a
  limited coupon locks the coupon row and counts `usage_count` plus the open, uncounted orders with that code. If
  that has reached the limit, the order is refused with 422 `COUPON_USED_UP`. A cancelled, refunded or expired
  order, or one whose payment window has passed, gives the use back. The use is still added to `usage_count` once,
  when the seller confirms the payment. This applies to direct product and cart orders and to menu orders. Cost:
  an unpaid order holds the code for up to its payment window (7 days for products, 6 hours after the ready time for
  menu orders).
- **Rejected:** counting the use at placement in `usage_count` (it would then have to be taken back by every cancel
  and expiry path, and a missed one would lose a use for good); keeping the old rule (a single-use code could be
  spent many times).
- **Where:** `reserveCouponUse` in `backend/lib/checkoutPricing.ts`, called inside the order transactions in
  `routes/directOrders.ts`. The legacy cash-on-delivery path in `routes/orders.ts` already counts the use when the
  order is placed.
- **How to reverse:** remove the two `reserveCouponUse` calls. No schema change.

### 2026-12-25 — Design options, step 1: a background for each section

- **Status:** The four design options and their levels were proposed to the owner on 2026-12-23 and started on their
  request ("Start design options"). The details below: Accepted by the owner (2026-12-25, "Rules OK, start layouts").
- **Decision:** under each section Studio offers a background: as designed (the default), white, grey, blue, violet,
  green, sand, rose, or a photo. Colours are on every level; a photo needs Premium or Pro.
- **Why named colours and no colour picker:** words must stay readable (WCAG 2.2, 1.4.3) in light and dark mode. The seven
  colours are existing design tokens with a dark version, checked with axe on 25 section types in both modes.
- **Photo:** the section's content sits on a plain panel over the photo, so any photo is safe to read on. Chosen but not
  uploaded yet counts as no choice.
- **Not offered** for the top of the page, the banner and the call to action: they already have their own colours or photo.
- **Plan ends:** a photo behind a section does not take the website offline. It moves to Free, visitors see the section
  without the photo, and the choice stays saved for when the owner upgrades.
- **Existing websites** do not change: "as designed" stores nothing.
- **Rejected:** a free colour code (unreadable text, no dark mode); a see-through layer over the photo (contrast depends on
  the photo); hiding the whole section on Free.
- **How to reverse:** turn off the flag `section_backgrounds`; choices stay saved. A Free website cannot have been
  published with a photo, so no plan needs correcting.
- **Next steps:** layouts, using a section more than once, more pages (Pro).

### 2026-12-25 — Gift terms are saved on the order (QA pass 2, D-3)

- **Status:** Accepted (owner, 25 Dec 2026, chose "Gift card terms", the fix recommended in
  `note/2026-12-24-qa-pass/README.md` D-3).
- **Context:** A gift order stored only its price and offer id. The code was issued, when the owner confirmed the
  payment, from the offer as it was then, so an edit in between (a lower value, fewer visits, a shorter validity,
  another name) changed what the buyer got after they had paid.
- **Decision:** `POST /api/direct-orders/gifts` saves the kind, value or visits, and days valid on the order
  (`migrate139`; the name and currency were already saved). `issueGiftCode` (`backend/lib/giftCodes.ts`) issues the
  code from those, even when the offer has been edited, hidden or removed. The validity still starts when the payment
  is confirmed. Older orders without saved terms fall back to their offer; the migration backfills open ones.
- **Rejected:** keeping the live offer (the buyer's terms could change after paying); blocking edits to an offer
  with open orders (it stops owners from correcting an offer for future buyers).
- **How to reverse:** issue from the offer again in `issueGiftCode`; the columns can stay or be dropped with the
  rollback in the `migrate139.js` header.

### 2026-12-25 — Admin actions are audited; admin deletions are soft removals (QA pass 2, D-4)

- **Status:** Accepted (owner, 25 Dec 2026, chose "Admin audit records", the fix recommended in
  `note/2026-12-24-qa-pass/README.md` D-4).
- **Context:** Several admin-only actions changed data without writing to `audit_logs`, so nobody could later tell
  who did what. These were verification approve and reject, review hide and show, and feature flag changes. When an
  admin deleted another person's post, comment or chat message through the ordinary delete routes, that was a hard
  delete, so the evidence was gone. An admin deleting a group they do not run was not recorded either.
- **Decision:**
  - Each of these actions writes one audit row with the admin's id, email, IP and user agent (`auditActor(req)` in
    `backend/lib/auditLogger.ts`): `verification.approve`/`reject`, `review.hide`/`show` (only on a real change),
    `flag.set` (only when saved), `post.remove`, `comment.remove`, `message.remove` and `conversation.delete`.
  - An admin deleting someone else's post, comment or message now soft-removes it with `removeContent`
    (`lib/moderation.ts`), the same as the admin panel and the report tools. The reason comes from `body.reason`, or
    "Removed by an admin" if none is given.
  - A person deleting their own content, and a post's author deleting a comment on their post, are unchanged: a hard
    delete with no audit row.
  - Verification approve now runs in one transaction.
- **Sources:** OWASP ASVS 5.0 V16 (security logging: log security-relevant and administrative actions with who, what
  and when); OWASP Top 10:2025 A09 (security logging and alerting failures); `docs/trust-safety/ABUSE_REPORTING.md`
  §3.3 (removed content is kept as evidence).
- **Rejected:** an audit row but keeping the hard deletes (the record would say content was removed, with no way to
  see what it was); requiring a reason on the ordinary delete routes (it would break the current admin UI calls; the
  admin panel's own route already requires one).
- **How to reverse:** remove the `auditLog` calls, and in `routes/posts.ts` and `routes/messages.ts` drop the admin
  branch so the hard delete runs again. No schema change.

### 2026-12-25 — Landing page: "Post a photo. Get a website.", for everyone, in the logo blue

- **Status:** Accepted (owner, 24–25 Dec 2026, in previews with screenshots: "make preview win … almost 10/10",
  "Preview stacked cards", the core concept audit against the KAMA application, "Preview option A", the four
  points on services, Ethiopia, "try free" and "shop near you", "only focus what this platform has and provides",
  "don't mention any institution", "social business network", "only consistent logo type blue color", "make the
  header the same as the footer", then "Build it properly"). Details marked *Proposed* below are Claude's wording
  inside the owner's direction: **Proposed (owner to confirm)**.
- **Decision owner:** Project owner
- **Context:** Audited against the KAMA Track 2 application, the page scored about 5/10 on saying what Nodbusiness
  is: the headline was abstract, the page spoke only to sellers of products, it compared itself with other
  platforms, and the hero was navy with a blue glow, which the owner felt looks AI-made.
- **Decision (the final page):**
  1. **Hero.** Label "Social business network". Headline **"Post a photo. Get a website."** Line: "Write a few
     words, and your website goes live in your followers' feed. Change it any time. Offer your products and
     services and find what you need: here everyone gives and gets." (`landing.heroLineC`, shown whole with a
     short blinking cursor). Three steps: Post photos and write · It's live for your followers · Offer and find
     (hidden under 700 px tall). Buttons **Try it free** (also in the header and the closing section) and
     **Discover near you** (opens `/nearby`); links **See a demo account** and "Or explore as a guest". Under the
     buttons: "Free to start · Paid straight to you". "Made in Addis Ababa" is not shown.
     The promise is real: the first publish of a website posts it in the owner's followers' feeds and notifies
     them (backend `routes/showrooms.ts`, `announceShowroomPublished`, tested).
  2. **One colour.** The hero and the closing section are the flat logo blue `#2563eb` (`bg-brand-blue`) in both
     themes: no navy, glow or gradient. The header is the footer's colour (`bg-inverse`) in each theme. On blue,
     all text is solid white (5.2:1), the main button is white with blue text, outlines have no see-through fill,
     and hover darkens the blue. Supersedes the "dark hero" of 2026-11-14 and the gradient exception in
     `docs/brand/COLOR_SYSTEM.md`.
  3. **Everything in one app** (*Proposed* wording): eight features that exist (a website from a post, live for
     your followers, change it any time, offer anything, two feeds, orders and bookings, paid straight to you,
     chat and reviews). It replaces "Selling in chats?", the three "How it works" steps and "In every account".
  4. **One app, two feeds:** stills of the real Personal and Business feeds with three lines (friends bring
     discovery, profiles and chats bring trust, the community brings you back).
  5. **Demo websites** (*Proposed* names and prices, labelled "Demo"): a café, a guesthouse and a hair salon,
     stacked on phones and three across from tablets, with local photos from the templates and an inline blurred
     copy while they load. "Looking for something?" covers shops, food, rooms, services and offices, ordered or
     booked without an account.
  6. **For every kind:** people and creators (a CV, a portfolio or a page of your work) first, then shops and
     restaurants, services and hotels, companies, government offices.
  7. **Questions** (*Proposed* wording): seven answers, each a documented fact (free level and prices, no
     commission, direct payment, no code, guests, Amharic, who is behind it).
  8. **No other names.** The page names no other platform, payment provider, bank or photo site, in English or
     Amharic; the photo credit names the photographers only (the Unsplash licence does not require naming it). A
     unit test fails if one appears.
  9. **Also on the page** (landing review 2026-12-24): proof placeholders shown only on preview builds; the
     clips in the sections they belong to; Noto Sans Ethiopic for Amharic; Organization and WebSite JSON-LD; the
     canonical `/landing`.
- **Measured (production build, 25 Dec 2026):** Lighthouse on a phone 79–81 performance, 100 accessibility, 100
  SEO; axe 0 problems in both themes; nothing wider than a 320 px screen; 688 words. The hero fits one screen on
  the 15 devices of `e2e/landing-hero-fit.spec.ts`, in both themes and languages.
- **Sources:** WCAG 2.2 1.4.3 and 1.4.11 (contrast), the KAMA Track 2 application, the core concept audit (Claude
  Docs report, tab "Core concept audit").
- **Options rejected:** keeping "Build it. Connect & share it. Buy or sell it." (abstract; kept in the
  translations); "Social commerce for Ethiopia" (draws a border); "Start selling free" and "Shop near you" (only
  sellers and shops); a before-and-after against chat apps (names other platforms); navy with a glow; a blue
  header (the owner chose the footer's colour).
- **Not changed, for the owner:** the video descriptions in `PromoGuide` name YouTube and WhatsApp because the
  videos show those contact fields; the "Offer anything" card still says "or simply your CV".
- **How to reverse:** each old text key stays in `locales/*.json` (`heroBuild`, `heroConnect`, `heroSell`,
  `heroLineA`, `heroLineB`, `startSelling`, `shopNear`, `tryDemoLink`, `chats.*`, `steps.*`, `modules.*`,
  `proofLocal`); swap the `tr()` key back in `components/landing/LandingContent.tsx`. For the colours, put back
  `bg-hero-navy` with its radial gradient on the hero and the closing section, and `bg-hero-ink/85` on the header.
- **Consequences:** `components/landing/LandingContent.tsx`, `LandingControls.tsx`, `components/promo/PromoGuide.tsx`
  (the link variant's text is solid white), `app/landing/page.tsx`, `app/globals.css`, `public/landing/demo-*`,
  `locales/en.json`, `locales/am.json`, `language/*.xlsx`, `test/landing/landingContent.test.tsx`,
  `e2e/landing-hero-fit.spec.ts`, the module notes, `docs/brand/COLOR_SYSTEM.md`. Amends the 2026-11-14 landing
  decisions and the 2026-12-24 hero line.

### 2026-12-25 — Guests open the feed; the landing shows the real feeds; one blue, sticky feed switch

- **Status:** Accepted (owner, 25 Dec 2026, "Build it properly" after three previews)
- **Decision owner:** Project owner
- **Decision:**
  1. **Opening the app goes to the feed for everyone.** `/` redirects to `/feed`; guests browse the public
     business feed with the "Browsing as a guest" banner (2026-10-16 rules unchanged). The landing page stays
     at `/landing`, linked as "Landing" in the guest top bar. Before, guests were sent to `/landing`.
  2. **"One app, two feeds" on the landing shows screens of the real app,** 360 × 844 like a phone, each with
     the Social | Business switch on top and its own tab selected. The Social screen shows a post with its
     "…" menu open on **Personal Profile · Active / Business Profile**, and a line under both screens reads
     "On every post, switch between the person and their business in one tap." The Business screen shows a
     clinic's contact strip, then a fashion house's products with Order buttons.
  3. **The Social | Business switch** is the brand blue (`bg-primary`) for whichever tab is selected, and
     sticks under the 56 px top bar (`sticky top-14`) so the feed can be switched from anywhere.
- **Why:** The owner wants people to explore before signing up, to see on the landing that one person is both a
  person and a business and can switch easily, and one consistent blue instead of purple for the Business tab.
- **How the screens were made:** from the app on the local stack with the Demo sample data, dark theme. For the
  picture only: the floating help and assistant buttons, post tickers on the Social screen and the local test
  shop were hidden, and the clinic card was placed above the fashion house as on the live site. All names and
  businesses are the fictional Demo samples; the faces are the Demo seed's stock photos.
- **Options rejected:** using the owner's screenshots as they were (open profile menus from another session,
  floating buttons over the content, not sharp at every size); purple kept for Business in the switch.
- **Not changed:** the business identity purple elsewhere (avatars, cards, badges); the captions "Personal feed"
  and "Business feed"; the switch labels have no Amharic translation yet and show in English.
- **Update 2026-12-25 (owner):** the left caption is now **"Social feed"** (`feeds.personal.label2`; Amharic
  "ማኅበራዊ ገጽ"), to match the Social tab; "Business feed" is unchanged. The old `feeds.personal.label` stays.
  The section's lead sentence still says "the Personal feed".
- **Update 2026-12-29 (owner, "Build the wording", after a preview):** the rest of the landing page says "Social feed"
  too: the section's lead (`feedsLead`), the "Two feeds" card (`features.feeds.desc`) and the hero animation's
  description for screen readers (`videoDescription`), in English and Amharic ("ማኅበራዊ ገጽ"). "Personal Profile" stays:
  it is a person's profile, not the feed. The unused texts `feeds.personal.label` and `.alt` and the replaced guide
  videos' subtitles keep the old name.
- **How to reverse:** `app/page.tsx` — put back the `access_token` cookie check and `redirect('/landing')` for
  guests. `components/feed/FeedModeTabs.tsx` — drop `sticky top-14 z-30` and set
  `style={{ background: IDENTITY[tab.value].css }}` on the selected tab. `components/landing/LandingContent.tsx` —
  the old stills (`/promo/hero-start-*-poster.webp`, `HERO_SHOT`) and texts (`feeds.*.alt`) are still there.
- **Consequences:** `frontend-next/app/page.tsx`, `components/feed/FeedModeTabs.tsx`,
  `components/landing/LandingContent.tsx`, `public/landing/feed-{social,business}-{360,576}.webp`,
  `locales/en.json`, `locales/am.json`, `language/*.xlsx`, `test/app/rootPage.test.ts`,
  `test/feed/feedModeTabs.test.tsx`, `test/landing/landingContent.test.tsx`, the module notes and
  `docs/Production/frontend-next/app-routes.md`. Amends 2026-10-16 (guests) and 2026-11-26 (navigation).

### 2026-12-25 — Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar

- **Status:** Accepted (owner, 25 Dec 2026: "Personal and business", then "Build it properly" after two previews)
- **Decision owner:** Project owner
- **Decision:**
  1. **No stories row in the feed.** Stories show on profile pictures, as in Telegram and Snapchat: a picture with
     live stories gets a blue ring and opens them; your own picture in the post box has a **"+"** to add one.
  2. **Personal and business stories.** In the Social feed the ring is on the person's picture and shows their
     personal stories; in the Business feed it is on the business logo (cards, and posts shown as the business)
     and shows that business's stories. "+" in the Business feed adds a story for your (first) business; without a
     business, or in the Social feed, it adds a personal story.
     - API: `stories.business_id` (`migrate142`, NULL = personal, deleted with the business).
       `GET /api/stories?kind=personal|business` (and on `/user/:userId`); without `kind` both, as before.
       `POST /api/stories` takes an optional `business_id`; only that business's owner may use it, anyone else
       (or a bad id) gets **404** and nothing is stored.
     - Guests may list **business** stories of businesses that are not private, like the rest of the business
       feed; personal stories still need a sign-in (401, 2026-10-16). Guests can watch but not like, reply or be
       counted as a view; the viewer offers "Sign in to like and reply".
  3. **"Try the demo" replaces "Join"** in the guest top bar, so a guest can see there is a demo; it starts the
     same demo as the landing page. "Join free" stays in the guest banner.
  4. **Showrooms replaces Friends** as the last bottom-bar tab wherever Friends showed (guests, and everyone with
     `my_business` off): a public page, where Friends sent guests to sign in. Owners with My business keep it.
     Friends stays in More → Discover and the sidebar.
- **Why:** The owner asked for stories "on the personal and business profile picture like Telegram and Snapchat",
  for guests to see that a demo exists, and for Showrooms in the bottom bar.
- **Patents (2026-11-24):** a business story is posted by the business's owner alone, so it is not a
  collaborative/shared story; no gallery, location or permanence features were added. The `stories` flag still
  switches everything off (no rings, no "+").
- **Accessibility:** the viewer is a modal dialog (focus moves to Close and back to the picture, Escape closes,
  arrow keys step through stories, the tap areas are labelled); rings and "+" are buttons with names
  ("View Tigist's story", "Add a story for your business").
- **Options rejected:** keeping the row next to the rings (the owner asked to remove it); personal stories only;
  choosing the business when an owner has several (added 2026-12-26, below); a Friends tab for signed-in people only.
- **Update 2026-12-26 (owner, "Build both properly" after a preview):**
  - **Business picker:** an owner of two or more live businesses who taps "+" in the Business feed first picks
    which business the story is for ("Post a story for…", a dialog listing each business with its logo); the
    file picker then opens. One business: straight to the file picker as before.
  - **Businesses without a live plan:** a business is listed to others only with a live plan (a paid plan, or
    the free plan with a published site; `lib/liveBusinessSql.ts`). Its stories now follow the same rule: hidden
    from everyone but its owner, back as soon as the plan is live again. Posting a story for it answers
    **403 `BUSINESS_NOT_LIVE`** ("Renew your plan to post stories for this business."), shown to the owner as a
    message. Rejected: keeping such stories visible, which let a lapsed business advertise through stories.
  - Reverse: drop `BusinessStoryPicker` from `StoriesProvider` (and post for `myBusinesses[0]`); remove
    `liveBusinessSql` from `businessVisibleSql` and the `BUSINESS_NOT_LIVE` check in `routes/stories.ts`.
    Tests: `backend/test/db/storiesBusiness.db.test.js`, `frontend-next/test/stories/businessStoryPicker.test.tsx`.
- **How to reverse:** `views/Home.tsx` — render `<Stories />` from `@/views/Stories` again (kept, also used by
  `/stories`) and drop `StoriesProvider`; the rings then show nothing. `components/layout/AppLayout.tsx` — put
  back the `/register` Join link and the two `/friends` bottom-bar links. Backend: stories without `kind` behave
  as before; migrate142's rollback is in its header.
- **Consequences:** `backend/db/migrate142.js`, `backend/routes/stories.ts`,
  `frontend-next/components/stories/{StoryViewer,StoriesProvider,StoryRing}.tsx`, `views/Stories.tsx` (uses the
  shared viewer), `views/Home.tsx`, `components/feed/{PostCard,BusinessShowroomFeed,CreatePostForm}.tsx`,
  `components/layout/AppLayout.tsx`, `locales/{en,am}.json`, `language/*.xlsx`. Tests:
  `backend/test/db/storiesBusiness.db.test.js`, `frontend-next/test/stories/{storyViewer,storyRings}.test.tsx`,
  `test/layout/guestBar.test.tsx`, `test/layout/navigationV2.test.tsx`. Amends 2026-11-24 (stories),
  2026-12-23 (My business: Friends tab) and 2026-10-16 (guests).

### 2026-12-26 — Floating help and assistant buttons say the words they show

- **Status:** Accepted (owner, 26 Dec 2026, "Build it properly" after a preview)
- **Decision owner:** Project owner
- **Problem:** axe reported `label-content-name-mismatch` (WCAG 2.2 SC 2.5.3 Label in Name, Level A) on the two
  floating buttons on every page: the Page guide coin's words "Page" and "Guide" sat in separate elements with no
  space ("PageGuide"), and the assistant button was named "Nodbusiness AI" while its coin shows "AI Assistant".
  People using voice control say what they see, so "click AI Assistant" did nothing.
- **Decision:** the assistant button is named **"AI Assistant"** (`ai.launcher`; Amharic "AI Assistant (የAI
  ረዳት)", which keeps the English words on the coin and adds their meaning); the coin faces keep a space between
  their two words; the assistant button keeps one name when open and says its state with `aria-expanded` and
  `aria-controls`. Nothing changes on screen.
- **Options rejected:** translating the coin words into Amharic (they are 7–10 px on a 56 px coin; the brand
  coin stays English); hiding the coin text from the accessibility check (it is visible, so 2.5.3 applies);
  changing the name to "Close" when open (a toggle keeps one name, WAI-ARIA Authoring Practices).
- **How to reverse:** `components/AiAssistant.tsx` — `aria-label={t('ai.title')}`, drop `aria-expanded` and
  `aria-controls`, and the two `{' '}`.
- **Consequences:** `frontend-next/components/AiAssistant.tsx`, `locales/{en,am}.json`, `language/*.xlsx`,
  `test/AiAssistant.{responsive,streaming}.test.tsx`, `components/AiAssistant.test.tsx` and their notes,
  `docs/frontend/COMPONENTS.md` (accessibility checklist), and `e2e/signed-in-a11y.spec.ts`, which now checks the two
  buttons with axe instead of leaving them out. Their endless coin animation (re-audit F-061, SC 2.2.2) is still open. The other existing axe finding (post-header name links under 24 px, SC 2.5.8) is open. *(Update 2026-12-27: fixed, see "Names in posts are big enough to tap".)*

### 2026-12-27 — The feed banner becomes a video slider the admin manages

- **Status:** Accepted (owner, 27 Dec 2026, "Build it properly" after previews of the banner and the admin page, with
  "all the videos from the landing page" in the banner).
- **Decision owner:** Project owner
- **Problem:** the feed's top banner played one built-in clip with "Join free" (guests) or "Get started", a text
  slider and two round buttons (pause, play the guide). The owner wanted the app's videos, and videos the team adds
  later, to slide in the banner, posted either as YouTube links (so large videos do not load from the app) or as
  small uploads.
- **Decision:**
  - **Slider.** The banner slides to the next video every **6 s** (`SLIDE_MS`) and loops. People move it with
    arrows, dots (a "3 / 12" counter above 10 slides) or a swipe; once they do, or open a video, it stops sliding
    by itself. It also waits while a pointer or the focus is on it, and while it is off screen. A **title pill**
    ("▶ title | ⏸") replaces "Join free", the text slider and the two round buttons; its pause button meets WCAG
    2.2 SC 2.2.2 (Pause, Stop, Hide). Signed-in people keep "Get started". With reduced motion or data saving it
    shows thumbnails only and does not slide.
  - **Two kinds of slide.** An uploaded **MP4** (at most 10 MB, the upload limit) plays silently in the banner while
    its slide is shown, with a thumbnail while it loads. A **YouTube link** shows its thumbnail and plays only when
    tapped, in a player window from `youtube-nocookie.com`, so YouTube loads nothing until then. A tap on any slide
    opens the player window with sound.
  - **Built-in slides.** Nine come with the app and are added once, all on, by `backend/db/migrate143.js`: "Build
    your mini website" (the banner clip) and the landing page's eight videos (Watch how it works, For business
    owners, For customers, Selling tools, Try it first, Track an order, More kinds of business, Safe and private).
    Their 8:3 banner clips (`public/promo/banner-*-960x360-v1.mp4`, 42–312 KB each, made by
    `scripts/promo/banner-clips.sh`) are cut from the landing previews and videos; the player plays the full landing
    video with English and Amharic captions. The admin can reorder, retitle and switch them off, but not remove them
    or change their video (`409 BUILT_IN`). The feed shows them while the list loads and if the request fails, and
    the first one if every slide is off.
  - **Admin → Banner slides.** Admins add any number of YouTube links and uploads (each with an English and an
    optional Amharic title, and a thumbnail for uploads), reorder them by dragging or with up and down buttons,
    switch them on and off, and remove their own. At most **20** are on at once and 200 saved. Every change is in
    the audit log (`banner_slide.create|update|reorder|delete`).
- **Sources:** WCAG 2.2 SC 2.2.2, 2.5.7 (Dragging Movements: the arrows and buttons are the alternative), 2.5.8,
  1.2.2 (captions: the built-in videos have them; an admin's upload or YouTube video is the admin's to caption);
  W3C WAI ARIA Authoring Practices "Carousel" (`aria-roledescription`, live region off while sliding); how Instagram
  and YouTube treat home-feed video (silent autoplay, sound on tap).
- **Options rejected:** *(Changed 2026-12-30: see "YouTube slides play by themselves in the feed banner".)* YouTube videos autoplaying in the banner (loads YouTube's player and its cookies for every
  visitor, about 1 MB each, before anyone asks); built-in videos only from code (the admin could not reorder or
  switch them off); deleting the built-in clips' old files (kept, as the standing rules say); the dots on the banner
  itself (they covered "Get started" on phones).
- **Privacy:** a YouTube slide sends the visitor's IP address to YouTube only when they play it
  (`docs/legal/PRIVACY_POLICY.md` §4, lawyer to review). The CSP allows `media-src` from the API and Supabase Storage
  for uploads.
- **How to reverse:** `views/Home.tsx` renders `<FeedPromoBanner />` again (kept, unused); the table and routes can
  stay unused, or `DROP TABLE banner_slides` and unmount `/api/banner-slides`.
- **Consequences:** `backend/db/migrate143.js`, `backend/routes/bannerSlides.ts` (mounted in `backend/index.ts`),
  `frontend-next/components/feed/{BannerSlider,FeedBanner}.tsx`, `components/admin/BannerSlidesPanel.tsx`,
  `views/{Home,Admin}.tsx`, `lib/{bannerSlides,youtube,csp}.ts`, `lib/api/bannerSlides.ts`, `locales/` and
  `language/*.xlsx` (`banner.*`), `public/promo/banner-*-960x360-v1*`, tests (`backend/test/db/bannerSlides.db.test.js`,
  `test/feed/bannerSlider.test.tsx`, `test/admin/bannerSlidesPanel.test.tsx`, `e2e/feed-banner.spec.ts`), and
  `docs/backend/{API,DATABASE,API_REFERENCE}.md`, `docs/frontend/COMPONENTS.md`, `docs/legal/PRIVACY_POLICY.md`.
  `public/promo/samples/` (preview pictures from 27 Dec) is unused and kept.
- **Update 2026-12-27 (owner, "Fix both in a new PR", after checking the live site):**
  - The floating Page guide and AI buttons sat above the player window and covered its full-screen button. The
    shared `Dialog`, `Sheet` and `AlertDialog` (`components/ui/`) now say `aria-modal="true"`, so the existing rule in
    `app/globals.css` (`body:has([aria-modal="true"]) [data-floating-launcher]`) hides them while any of these is open,
    across the app. Radix sets `aria-hidden` on the page behind but not `aria-modal`, so the rule had never applied to
    them. `Drawer` (vaul, which can be non-modal) is unchanged.
  - The title pill covered the phone in the first slide's clip, which has the phone in the middle. Its new clip,
    `banner-website-960x360-v1.mp4` (57 KB), has the phone on the right like the other eight; `migrate144` moves the
    built-in row to it only while it still has the old clip. The card that slid in beside the phone is not in the new
    clip. The old files are kept.
  - Reverse: remove `aria-modal="true"` from the three components; set the row back (see the `migrate144` header).
- **Update 2026-12-28 (owner, "Fix the pause button overlap in a follow-up PR"):**
  - At 375 px the end of the title pill still touched the phone on two slides. Measuring every slide showed more: at
    320 px 7 of 9 slides overlapped for guests, and on phones all 9 did for signed-in people, whose Get Started button
    shares the row, with some titles cut off.
  - The banner's right side now stays free for the phone: 29% of the width, at least 102 px (the phone starts 27.5%, or
    97 px, from the right edge). On narrow screens the pill is a little tighter and a long title takes two lines; below
    640 px Get Started sits above the title instead of beside it. The computer layout is the same.
  - New built-in clips must keep the phone inside that area (`scripts/promo/banner-clips.sh`).
  - Reverse: restore the row's classes in `components/feed/BannerSlider.tsx`.

### 2026-12-27 — A language button for guests

- **Status:** Accepted (owner, 27 Dec 2026, "replace the icon in the top bar with the language icon when the page is in
  guest mode").
- **Decision owner:** Project owner
- **Decision:** in the guest top bar, the person icon (it only said "guest") is a **language button** showing the
  current language ("EN", "አማ"). It opens the language picker (or switches English and Amharic while the
  `language-picker` flag is off), named "EN, Change language". From 360 px wide; the Landing link shows its words from
  420 px so the row still fits a 375 px phone (WCAG 1.4.10 Reflow).
- **Options rejected:** a globe icon alone (the language code tells a guest which language is on).
- **How to reverse:** `components/layout/AppLayout.tsx`, the `guest-language-toggle` button back to the icon.
- **Consequences:** `components/layout/AppLayout.tsx`, `test/layout/guestBar.test.tsx`, `e2e/feed-banner.spec.ts`.

### 2026-12-27 — Names in posts are big enough to tap

- **Status:** Accepted (owner, 27 Dec 2026, "Build it properly" after a preview).
- **Decision owner:** Project owner
- **Problem:** axe `target-size` (WCAG 2.2 SC 2.5.8 Target Size (Minimum), Level AA) found 22 name links in post
  headers under 24 px (20 px and 15 px tall).
- **Decision:** the author's name and business name links in a post header are at least 24 × 24 px (`min-h-6
  min-w-6`, author name with a 24 px line). The text does not change size. axe now finds none.
- **How to reverse:** `components/feed/PostCard.tsx`, remove `min-h-6 min-w-6` (and `inline-block`, `leading-6`).
- **Consequences:** `components/feed/PostCard.tsx`, `test/feed/PostCardOwnerActions.test.tsx`.

### 2026-12-25 — Appeal reversals undo only their own decision (QA pass 2, D-5)

- **Status:** Accepted (owner, 25 Dec 2026, chose "Appeal reversals", the fix recommended in
  `note/2026-12-24-qa-pass/README.md` D-5).
- **Context:**
  - A reversed appeal against a suspension lifted the ban unless another moderation decision still banned the
    person. That lifted an admin's separate direct ban, or the under-age restriction, too.
  - A warning or suspension on content hidden for review also removed that content, but reversing it did not give
    the content back.
  - The moderation purge deleted a stored file when no chat message or post used it, even if an active evidence hold
    or a product or website still did.
- **Decision:**
  - `users.ban_decision_id` (`migrate140`) records which decision caused a ban. It is set by `actOnReport`, and is
    NULL for an admin's direct ban and the under-age restriction.
  - `liftBan` (`backend/lib/appeals.ts`) unbans only when the reversed decision is that source. When another
    suspension decision still stands, the ban stays and is recorded as coming from it.
  - A reversed `warn` or `ban` that removed content (its `purge_after` is set only then) restores it, like
    `remove_content`.
  - `purgeRemovedContent` (`lib/moderationRetention.ts`) keeps a file that an active evidence hold, a product or a
    website still uses.
  - Existing bans are backfilled conservatively. One with no matching decision stays NULL, so a reversal never lifts
    it; an admin can unban by hand.
- **Sources:** `docs/trust-safety/ABUSE_REPORTING.md` (appeals and retention); EU Digital Services Act Art. 20(4)
  (decisions found unfounded are reversed "without undue delay", which covers restoring content); the platform's
  2026-12-09 decision 8 (evidence holds override purges).
- **Rejected:** lifting every ban on a reversal (it undoes unrelated sanctions); never lifting bans automatically
  (a person who wins an appeal would stay locked out until an admin acts).
- **How to reverse:** restore the old `liftBan` query and the `remove_content`-only restore in `decideAppeal`, and drop
  the extra still-used checks in `purgeRemovedContent`. The column can stay, or be dropped with the rollback in the
  `migrate140.js` header.

### 2026-12-25 — QA pass 2 smaller fixes (D-6)

- **Status:** Accepted (owner, 25 Dec 2026, "Start the smaller fixes", the D-6 items in
  `note/2026-12-24-qa-pass/README.md`). The two product choices inside it, the 7-day cash-on-delivery window and the
  seller not editing the buyer's contact details, were confirmed by the owner on 25 Dec 2026 ("Confirm the 2
  choices"). Earlier status of those two: Proposed (owner to confirm).
- **Decision:**
  1. **Gift redemptions take an optional `Idempotency-Key`.** A repeat with the same key for the same code takes
     nothing again and answers with the code as it is now (`gift_redemptions.idempotency_key`, unique per code,
     migrate141). The owner screen sends one key per use and reuses it on a retry.
  2. **One coupon-guessing limit.** `POST /api/coupons/validate` and quotes that carry a `coupon_code`
     (`/api/direct-orders/quote`, `/menu/quote`) share 30 per 15 minutes (`lib/couponGuessLimit.ts`). Quotes without
     a code keep only their own 120 per 15 minutes.
  3. **Cash-on-delivery orders** (`POST /api/orders`) refuse a product with options (422 `OPTION_REQUIRED`; the
     direct checkout takes the option and its price) and a product of a business hidden from the public (404). They
     expire after 7 days unless the seller confirms them; the expiry job frees the stock and tells both sides.
     *Confirmed by the owner, 25 Dec 2026:* 7 days.
  4. **Only the buyer (or an admin) changes the buyer's contact details** on an order (`buyer_name`, `buyer_email`,
     `buyer_phone`, `delivery_address`); the seller gets 403 and can still write `notes`. *Confirmed by the owner, 25 Dec 2026.*
  5. **Each Stripe webhook keeps its own event record** (`webhook_events.endpoint`, primary key `(id, endpoint)`,
     migrate141), so an event sent to both endpoints is handled by both. Rows from before are `legacy` and count as
     handled for either, so nothing already processed runs again.
  6. **Appeal-code tries are counted before the code is compared**, in one `UPDATE ... WHERE attempts < 5 RETURNING`,
     so tries sent together can never compare more than 5 times against one code; the hourly counter answers 429 as
     soon as it passes 10.
- **Sources:** IETF draft "The Idempotency-Key HTTP Header Field" (httpapi WG); Stripe API docs on idempotent
  requests and on webhook best practices (record processed event ids; one endpoint per purpose); OWASP ASVS 5.0 V2.4
  and V6.3 (anti-automation, attempt limits applied before verification); OWASP API Security Top 10:2023 API4
  (unrestricted resource consumption) and API6 (unrestricted access to sensitive business flows); OWASP Top 10:2025 A01
  (access control: the counterparty must not change the other party's data); GDPR Art. 5(1)(d) (accuracy: the buyer
  keeps their own details right). The two Proposed choices follow the common marketplace pattern (the buyer, not the
  seller, changes where an order goes; an order nobody confirms is closed after a few days). The exact windows other
  platforms use were not checked for this entry; 7 days was chosen to leave room for a phone call before delivery and
  can be changed with one constant.
- **Rejected:** a required key on redemption (would break older app versions); a lower limit on all quotes (quotes
  without a code are needed for every basket change); keeping COD for products with options and pricing the option
  there (a second checkout to keep in step with the direct one); letting the seller fix a typo in the address (a
  seller could redirect an order; they can message the buyer instead); one shared event table with a check on event
  type (types overlap: `checkout.session.completed` arrives at both); counting the try after the check (the race).
- **How to reverse:** (1) stop sending the header and drop the column (rollback in migrate141); (2) restore the old
  `app.use('/api/coupons/validate', ...)` line in `index.ts`; (3) remove the two checks and `payment_expires_at` in
  `routes/orders.ts` POST `/` and the `cod` clause in `expireStaleDirectOrders`; change `COD_PENDING_DAYS` to change the
  window; (4) remove the `BUYER_CONTACT_FIELDS` check in PUT `/:id`; (5) the migrate141 rollback (keeps one row per
  event id); (6) the old `verifyCode` in `lib/appeals.ts`. Tests: `backend/test/db/qaPass2SmallFixes.db.test.js`,
  `backend/__tests__/couponGuessLimit.test.ts`, `frontend-next/test/gifts/giftCards.test.tsx`.

### 2026-12-25 — Design options, step 2: a layout for a section's cards

- **Status:** The option and its levels ("2 layouts Free, all Premium"): proposed 2026-12-23, started on the owner's
  request (2026-12-25, "Rules OK, start layouts"). The details below: Accepted by the owner (2026-12-30, "Rules OK, start step 3").
- **Decision:** under a section with cards Studio offers a layout: as designed (the default), grid, list, or slides. Grid and
  list are on every level; slides need Premium or Pro.
- **Where:** the 18 types drawn as simple cards (things you sell, services, photos, price list, team, why choose us, how it
  works, numbers, our work, branches, success stories, partners, awards, customers, certificates, brands, good to know,
  latest news). Not for forms, the menu, questions, opening hours, tables, timelines and live bookings: their shape
  carries meaning.
- **Slides never move by themselves** (WCAG 2.2, 2.2.2). Visitors swipe, use the arrow keys, or press the two buttons
  (2.5.7, 2.1.1), and part of the next card shows that there is more where the screen allows it.
- **Grid** picks its columns from the space available: two on a normal phone, one on a very small screen or with large text.
- **Plan ends:** as for a photo background: the website stays online on Free, the cards show as designed, the choice stays saved.
- **Stored as `look`,** because old template data already uses `layout` with another meaning.
- **Rejected:** automatic slides (people miss them and they distract); a number-of-columns setting (breaks on phones).
- **How to reverse:** turn off the flag `section_layouts`; choices stay saved.

### 2026-12-30 — Design options, step 4: several pages on one website

- **Status:** The option and its level ("more pages: Pro"): proposed 2026-12-23, started on the owner's request (2026-12-30,
  "Rules OK, start step 4"). The details below: Accepted by the owner (2026-12-30, "Rules OK, open PR").
- **Decision:** with Pro a website can have Home and up to six more pages: Shop, Menu, Services, Our work, About, Contact. It
  is still one website: one business, one link, one design, and the same number of products.
- **How:** in Studio each section except the top has a "Page" choice. "Split into pages" does it for the owner in one tap, and
  "Back to one page" undoes it. A page exists while it has a section. New sections go to the page that is open.
- **Ready names, not free text:** visitors see them in their language, and each address stays the same
  (`/showroom/<site>/menu`), so links and QR codes keep working. The QR code opens Home.
- **Page links are always in view** at the top, on phones too, on two lines when needed. NN/g measured that hiding them behind a
  menu button cuts how often people find them almost in half. Seven pages at most keeps that possible.
- **Every page** has its own title and address for search engines. Buttons lead to the right page. Reviews are on Home.
  Moving between pages is not a new visit. When a site has no contact section, the short contact block is on every page.
- **Plan ends, or the owner moves to Premium:** everything is on one page again, in the same order; nothing disappears. The pages
  stay saved. The old page addresses then show Home.
- **Stored** as `page` on the section; no migration.
- **Sources:** NN/g, "Hamburger Menus and Hidden Navigation Hurt UX Metrics" (nngroup.com/articles/hamburger-menus), read
  as a search summary. What Wix, Squarespace and GoDaddy do with pages after a downgrade was not found.
- **Rejected:** page names the owner types (no translation, changing addresses, one more text to moderate); a menu button; pages
  as separate websites (the owner decided one website per business); a contact section on every page.
- **How to reverse:** turn off the flag `site_pages`: Studio offers no pages; websites that have them keep them. Code:
  `frontend-next/lib/sitePages.ts`, `backend/lib/builderSectionRequirements.js`.

### 2026-12-30 — Design options, step 3: use a section more than once

- **Status:** The option and its level ("use a section more than once: Premium"): proposed 2026-12-23, started on the owner's
  request (2026-12-30, "Rules OK, start step 3"). The details below: Accepted by the owner (2026-12-30, "Rules OK, start step 4").
- **Decision:** from Premium, a website can use the same section again, for example two photo sections or two price lists.
  At most 5 of one type; the limit of 40 sections on a website stays.
- **Which 23 types:** free text, things you sell, services, photos, price list, team, questions, why choose us, how it works,
  numbers, our work, before and after, video, call to action, good to know, files, comparison, timeline, brands, partners,
  success stories, awards, event schedule. The others stay once: the top, About, contact, hours, the map and the menu belong to a page
  once, and bookings, forms, stamps, memberships and the waiting list work with one set of details on the server.
- **In Studio** the second one is offered as soon as the first is on the page, named with a number ("Photos 2") and marked
  Premium. It starts empty and has its own words, photos, background, layout and place. The number is only for the owner: visitors see
  the heading the owner writes. On Free it can be tried, not published.
- **Removing the first one:** the second takes its place, so a page never needs Premium for a section that is there once.
- **Plan ends:** the website stays online on Free, visitors see the first of each type, the others stay saved for the owner.
- **A connected data source** stays with the first one (the table holds one source per type).
- **Stored** as an ordinary section with `copy: 2` to `5`; no migration.
- **Rejected:** repeating every type (two contact or booking sections would split one set of data); no maximum (very long
  pages load slowly on a phone); copying the first section's words into the second (visitors would see the same text twice).
- **How to reverse:** turn off the flag `section_copies`: Studio offers no more; the ones on a page stay. Code:
  `frontend-next/lib/sectionCopies.ts`, `backend/lib/builderSectionRequirements.js`.

### 2026-12-27 — QA pass 3 fixes (T-1 to T-9)

**Status:** Accepted. The owner chose "High and medium" for the QA pass 3 findings on 27 Dec 2026
(`note/2026-12-24-qa-pass/README.md`, "Pass 3"). These are bug fixes to rules already decided; no new product
choice.

**Decision:**
1. **Sign-up codes (T-1).** `/verify-otp` and `/resend-otp` act only on accounts that are not verified yet. A
   verified or unknown email gets no code and the same answer as a wrong code. Resends are capped at 5 an hour per
   address, the same as sign-in codes. Signing in with an emailed code goes only through `/login-code`.
2. **Counted before compared (T-4).** Each try of a sign-in code or a two-factor code is counted, atomically, before
   the code is compared, as appeal codes have been since D-6.
3. **One rule for who sees a post (T-2, T-3, T-9).** Hashtag pages, search and trending use the feed's filter
   (`feedFilterSql`, or `guestPostSql` for guests). Trending is one cached list for all members, so it holds only
   posts by authors whose posts are public.
4. **People lists (T-7, T-8, T-9).** Suggestions never show an email as a name and leave out unverified, banned,
   deleted and blocked people, people with no name, and people who turned off "appear in search" (the owner
   accepted leaving those out). Trending's people leave out "not in search" accounts. `GET /api/profiles` needs
   `user_id` or `user_ids`; only an admin may list everyone.
5. **Removed chat members (T-5).** Removing someone from a chat also takes the chat's room out of their saved
   Socket.IO sessions, so a reconnect within 2 minutes does not rejoin it.
6. **Moderated comments (T-6)** cannot be edited or reacted to, as moderated posts.

**Sources:** OWASP ASVS 5.0 V6.3.1, V6.6.3 (authentication), V8.2 and V8.3.1 (authorization); OWASP API Security
Top 10:2023 API1, API2, API3, API4; OWASP Top 10:2025 A01, A07; GDPR Art. 5(1)(c) and 25.

**Rejected:**
- Turning off Socket.IO connection state recovery for T-5. It would also close the leak, but members would miss
  messages sent during a short drop.
- Showing "Member" in place of a missing name in suggestions. It is an English word in every language; leaving
  unnamed accounts out is simpler.

**How to reverse:** each part is a small, separate change.
- (1) the `is_verified = FALSE` conditions and the `otp_issued:` cap in `routes/auth.ts`;
- (2) the counter order in `/login-code/verify` and `/mfa/verify`;
- (3) `tagPostVisibleSql` in `routes/hashtags.ts`, the `vis` clause in `routes/search.ts`, the `authorVisibleSql`
  clause in `routes/trending.ts`;
- (4) `SUGGESTABLE_SQL` in `routes/suggestions.ts`, the `isAdminBrowse` check in `routes/profiles.ts`;
- (5) `dropRoomFromSavedSessions` in `socket.ts`;
- (6) the `removed_at IS NULL` lookups in `routes/posts.ts`.

Tests: `backend/test/db/qaPass3Fixes.db.test.js`, `backend/test/db/mfa.db.test.js` (counted first),
`backend/__tests__/socketSavedSessions.test.ts`.

### 2026-12-27 — QA pass 3 owner choices (T-21 to T-24)

**Status:** Confirmed by the owner ("Accept all four", 27 Dec 2026). Recorded in
`note/2026-12-24-qa-pass/README.md`, Pass 3, "Needs the owner".

**T-21: blocks hide profiles both ways.** When either person has blocked the other, each one's profile answers
"not found" (`/profiles/by-user/:id`, `/profiles/:id`) and drops out of profile lookups. The blocker undoes it in
Privacy and Security, and in a chat. Sources: Instagram, Facebook and X hide a blocker's profile; OWASP API1:2023
(object-level access). Rejected: showing a reduced profile (still confirms the account and shows the photo).

**T-22: the owner can remove a follower.** `DELETE /api/social/followers/:userId`, and a "Followers" list with
"Remove" in Privacy and Security. The person is not told and may follow again; blocking stops that. Follow requests
for "followers only" profiles are the next step and are not built yet (they need a new table, inbox and notices).
Sources: Instagram "Remove follower", X "Remove this follower". Rejected for now: follow requests (bigger change).

**T-23: pins.** In groups and channels only chat admins (and site admins) pin and unpin; in a direct chat both
people do. The 3-pin cap is enforced on the server too (T-14, same handler; 409 `PIN_LIMIT`). Sources: Telegram and
WhatsApp let admins restrict pinning in groups; channels only admins post. Rejected: any member pinning (one
member can change what everyone sees).

**T-24: two-factor for accounts with no password.** Turning it on or off asks for a 6-digit code emailed to the
account (10 minutes, 5 tries, works once, 5 an hour, stored only as a salted hash in `auth_security_state`; no
migration). Turning it off and new recovery codes count every try first, 5 in 15 minutes. Sources: OWASP ASVS 5.0
V6 (re-authentication before changing authentication factors), NIST SP 800-63B. Rejected: a fresh Google
sign-in (needs the Google button in the settings screen and a second OAuth flow; it can be added later beside the
email code); no check (a stolen session could lock the owner out).

**How to reverse:** each is in one handler: `hiddenByBlock` in `routes/profiles.ts`; the followers route and
`followers` kind in `routes/social.ts`; `mayPin` and `MAX_PINS_PER_CHAT` in `routes/messages.ts`;
`identityConfirmed`, `manageTryAllowed` and `/email-code` in `routes/mfa.ts`. Tests:
`backend/test/db/qaPass3Choices.db.test.js`.

### 2026-12-28 — QA pass 3 low items: messages (T-11, T-12, T-13, T-15, T-20)

**Status:** Confirmed. T-11, T-13 and T-20 by the approved plan for the low items (28 Dec 2026); T-12 and T-15 by the
owner ("Confirm both choices", 28 Dec 2026). Findings: `note/2026-12-24-qa-pass/README.md`, Pass 3.

- **T-11, deleted for me.** Search, the pins list, reactions and pinning use the same rule as the message list
  (`visibleToSql`). The other person still sees the message.
- **T-12, Saved.** The Save button left the app with Messages M5, but the endpoints stay, because nothing is
  removed without the owner asking. Saving and listing now need you to be in the chat and to still see the message.
  Rejected: retiring the endpoints (older app versions may call them).
- **T-13, blocks.** In a direct chat, a block either way refuses new reactions, pins and unpins (403), as it already
  refuses messages. Removing your own reaction stays possible. Groups and channels are unchanged: a channel
  subscriber may still react. Source: OWASP API1:2023 (object-level access).
- **T-15, requests without a business.** They wait in the receiver's Requests unless the receiver follows
  the sender, as any other first message does. Requests linked to a business are unchanged. Sources: Instagram and
  Messenger message requests. Rejected: keeping them in the main inbox (a way around Requests for spam).
- **T-20, chat list by business.** `?business_id=` works again (a `$` was missing in the SQL).

**How to reverse:** `loadVisibleMessage`, `dmBlockRefusal` and the `visibleToSql` clauses in `routes/messages.ts`; the
`accepted` argument in `/inquiry`. No migration. Tests: `backend/test/db/qaPass3Low.db.test.js`.

### 2026-12-28 — QA pass 3 low items: feed, stories, uploads, websites (T-10, T-16 to T-20, T-25)

**Status:** Confirmed (the owner approved the plan for the low items, 28 Dec 2026). Findings:
`note/2026-12-24-qa-pass/README.md`, Pass 3.

- **T-10, people lists.** Blocks always apply. "Not in search" people are left out, except when both already follow each
  other (they know each other, and the list is how they find that person again). The query reads at most 500 follows
  and 200 followers of each. Measured with 20,000 followers per account: 264 ms before, 19 ms after.
- **T-16, polls.** `poll_votes` is the truth and the post keeps a copy of the counts for the feed. A row lock per poll
  makes votes wait for each other. Rejected: counting on every feed read (slower for every reader).
- **T-17, stories.** One view per person. Old view counts are not corrected. The app shows the newest 100 replies; the
  API can page back, and a button for it can follow if stories get that many.
- **T-18, upload forms.** 4 text fields and 1 KB each, on every form that takes a file. Source: OWASP API4:2023.
- **T-19, websites.** Database errors are logged, not shown. Source: OWASP API8:2023.
- **T-20, comments.** Still a plain list, so older app versions keep working; they show the first 100. The cursor is a
  date and an id, not an offset, so new or deleted comments do not shift pages. The date is compared in milliseconds,
  the precision the app receives.
- **T-25, found while planning.** After a vote the app read `options` while the API answers `poll_options`, and the
  post card broke. A refused vote now shows why.

**How to reverse:** each part is in one handler; no migration. `lib/commentCursor.ts` holds the cursor and
`FORM_FIELD_LIMITS` in `middleware/upload.ts` the form limits. Tests: `backend/test/db/qaPass3LowFeed.db.test.js`,
`backend/__tests__/uploadMultipleRoute.test.ts`, `frontend-next/test/feed/PostInteractions.test.tsx`.

### 2026-12-28 — The QR button on business feed cards is a 32 px icon

- **Status:** Accepted (owner, 28 Dec 2026, "Use 32px QR button").
- **Decision owner:** Project owner
- **Decision:** the QR button on each Business feed card is a 32 × 32 px round button with a QR icon, the same size and
  shape as the bookmark beside it (it was a 56 px live QR code). Tapping it opens the same large 220 px QR code.
- **Options rejected:** 24 px as first marked (the bare minimum of WCAG 2.2 SC 2.5.8 Target Size, easy to miss with a
  thumb); a live QR code at the small size (its squares are under one pixel, so a camera cannot read it).
- **How to reverse:** `components/feed/BusinessShowroomFeed.tsx`, the button back to `w-14 h-14` with the 46 px
  `QRCodeSVG`.
- **Consequences:** `components/feed/BusinessShowroomFeed.tsx`, `test/feed/businessFeed.test.tsx`.

### 2026-12-28 — Nothing floats over the business QR popup

- **Status:** Accepted (owner, 28 Dec 2026, "fix the help button covering the QR popup").
- **Decision owner:** Project owner
- **Problem:** on phones the floating help button covered the right end of "Visit Business Profile" in the QR popup of a
  Business feed card. The popup was not marked as a modal, so the rule in `app/globals.css` that hides the floating
  buttons while a modal is open did not apply.
- **Decision:** the popup is a real modal dialog (Radix, like the app's other dialogs). The floating buttons hide while it
  is open, Escape closes it, and keyboard focus stays inside it and returns to the QR button (WCAG 2.2 SC 2.4.3, 2.4.11).
- **Options rejected:** raising only the popup's layer above the floating buttons (it would also cover the page guide and
  leave the keyboard problems).
- **How to reverse:** `components/feed/BusinessShowroomFeed.tsx`, the `Dialog.Root` block back to plain elements.
- **Consequences:** `components/feed/BusinessShowroomFeed.tsx`, `test/feed/businessFeed.test.tsx`.

### 2026-12-28 — A stuck deploy stops before the migrations, within 10 minutes

- **Status:** Accepted (owner, 28 Dec 2026, "add the time limit and merge when checks pass").
- **Decision owner:** Project owner
- **Problem:** on 28 Dec 2026 the checkout step of the deploy's migration job hung for 66 minutes (it takes about 10
  seconds). Only one deploy runs at a time, so every later release would have waited too.
- **Decision:** the steps before the migrations have time limits (checkout 3 minutes, Node setup 2, install 3, certificate
  1, connection check 1: 10 in total). A stuck step fails the deploy before the database is touched, nothing is released,
  and the run can be started again with "Re-run failed jobs".
- **Options rejected:** one 10-minute limit on the whole job (it could stop a migration partway and leave its changes
  half-applied); no limit (GitHub's own limit is 6 hours).
- **How to reverse:** `.github/workflows/deploy.yml`, remove `timeout-minutes` from the steps of the `migrate` job.
- **Consequences:** `.github/workflows/deploy.yml`, `docs/infrastructure/CI_CD_PIPELINE.md`,
  `frontend-next/test/deployGuard.test.ts`.

### 2026-12-28 — The check for shared photos runs without JIT compilation

- **Status:** Accepted (technical fix; found by a failed CI run on the deploy time limit change).
- **Decision owner:** Project owner
- **Problem:** when an account is deleted, one long query checks whether other content still uses its photos
  (`backend/lib/fileUses.ts`). With tens of thousands of products, Postgres compiled it first (JIT): over 2 seconds of
  compiling, measured locally by running the tests in CI's order, for a query that runs in about 0.03 seconds. In CI the
  query passed the 10-second statement limit, so the photos were kept and queued for a retry. Photos were never deleted wrongly, but their deletion could be delayed.
- **Decision:** that query runs in its own short read-only transaction with `SET LOCAL jit = off`.
- **Options rejected:** a longer statement limit (hides the cost); running CI again (the cause stays, also in
  production); JIT off for the whole database (affects queries that were not measured).
- **How to reverse:** `backend/lib/fileUses.ts`, back to one `pool.query`.
- **Consequences:** `backend/lib/fileUses.ts`, `backend/test/db/uploadOwnership.db.test.js`,
  `docs/Production/backend/lib/fileUses.md`.

### 2026-12-28 — The business logo stays in its box on the profile's website bar

- **Status:** Accepted (owner, 28 Dec 2026, "Fix the logo bar").
- **Decision owner:** Project owner
- **Problem:** on a business profile the logo covered the whole header bar of the mini website, hiding the business name
  and sitting behind the Edit button. `SafeImage` fills its nearest positioned parent by default, and the logo had no
  box of its own. The logo and product photos of partner storefronts had the same mistake.
- **Decision:** each of these pictures sits in its own box (`relative`, a fixed size, `overflow-hidden`): logo 28 × 28 px
  on the bar and 40 × 40 px on a partner storefront, square product photos.
- **Options rejected:** `fill={false}` (it skips the image optimizer, so a small logo would load at full size).
- **How to reverse:** remove the boxes in `components/profile/BusinessProfile.tsx` and
  `components/profile/ProfilePartnerships.tsx`.
- **Consequences:** those two files, `test/profile/BusinessProfile.site.test.tsx`,
  `test/profile/ProfilePartnerships.images.test.tsx`.

### 2026-12-28 — My business leaves the profile; its button shows what is waiting

- **Status:** Accepted (owner, 28 Dec 2026, "Remove card & add count"). Replaces point 4 of "My business: one entry and
  one page for owners", 2026-12-23.
- **Decision owner:** Project owner
- **Problem:** the profile had a My business card, a repeat of the button in the bottom bar and the side menu. The card
  was also the only place outside `/business` that said how many orders wait for the owner.
- **Decision:**
  1. The card leaves the profile, in both views. The invitation to start a business in the same place goes too: the
     button says "Start business" for someone without one.
  2. The My business button shows a number, in the bottom bar and the side menu: payments to confirm, requests and
     orders to finish, "9+" above nine. Bookings to come are not in it. No number when nothing waits.
  3. `GET /api/businesses/mine/waiting-count` answers only that number, because every page asks for it. It uses the
     rules of the page (`backend/lib/sellerTodo.ts`), so the two agree. The number follows notifications and changes on
     Orders at once, with a check every 5 minutes as a fallback.
- **Options rejected:** only removing the card (an owner could miss a payment to confirm); loading the whole overview on
  every page (its website and plan queries are not needed for a number).
- **Limits:** someone who sells without a business sees no number, as before. The old card's texts `cardInvite` and
  `cardMore` stay in `locales/en.json` and the translation workbook, unused.
- **How to reverse:** revert the change; no data changed. Turning off `my_business` hides the button and its number.
- **Related documentation:** `docs/backend/API.md`, `docs/product/SELLER_HANDBOOK.md`, `docs/product/FEATURE_FLAGS.md`.
  Tests: `backend/test/db/businessOverview.db.test.js`, `frontend-next/test/business/businessWaiting.test.tsx`,
  `frontend-next/test/layout/navigationV2.test.tsx`.

### 2026-12-28 — Follow requests (QA pass 3, T-22)

**Status:** Accepted (the owner asked for it with "Plan follow requests" and approved the plan, 28 Dec 2026).

**Problem:** "Who can see my posts: My followers" protected little, because anyone could follow at once. Personal stories
ignored the setting, so any signed-in person could open them.

**Decision:**

1. Following someone whose setting is "My followers" or "Only me" sends a request; the follow starts when they accept.
   "Only me" is included, or people could follow in advance and see posts when the setting changes.
2. **Existing followers stay.** The owner of the profile can remove anyone in Privacy and Security. Rejected: turning
   them all into requests (sudden loss of followers, a long list to answer).
3. **Going back to "Everyone" accepts nobody silently.** Requests stay until answered; a person who asked can follow
   directly, which closes the request. Rejected: accepting all (people never approved would see later "My followers" posts).
4. **Personal stories follow the same setting.** Business stories do not: they are for customers.
5. Declining is silent, and the person may ask again. Asking again within 7 days sends no second notice. One person can
   have 200 requests waiting. Blocking deletes requests both ways.
6. Waiting requests stay until answered or cancelled; closed ones are deleted after 30 days.

**Sources:** X Help (search extract: requests left pending when posts become public are not accepted automatically);
Mastodon follow-request API; OWASP API1:2023. The X and Instagram help pages could not be opened during the research, so
"existing followers stay" rests on a secondary source.

**Limits:** no bulk accept and no "close friends" list. "My followers" for comments or messages on a profile that is open
to everyone still means anyone who follows, at once.

**How to reverse:** in `toggleFollow` (`backend/lib/follows.ts`) treat every setting as public, and remove
`personalStorySql` from `routes/stories.ts`. The table can stay; dropping it is in the header of `db/migrate145.js`.

**Related documentation:** `docs/backend/API.md`, `docs/backend/DATABASE.md`, `docs/legal/PRIVACY_POLICY.md` §9.
Screens: `frontend-next/components/friends/FollowButton.tsx`, `FollowRequests.tsx`, `components/profile/NoPosts.tsx`.

### 2026-12-28 — Profile and business buttons lead where they say

- **Status:** Accepted (owner, 28 Dec 2026, "Fix misleading first"). First step of the Profile / My business split.
- **Decision owner:** Project owner
- **Problem:** ten controls on the profile, the business form and Orders led to the wrong place or showed the wrong
  business (`note/2026-12-28-profile-my-business-audit/README.md`).
- **Decision:**
  1. A business is edited in one place, its own form. The Business tab of Edit Profile links there. The older form stays
     only for people who have the older business details and no business record.
  2. Edit on the Business view opens the selected business. Saving opens that business in My business.
  3. A business page and My business show that business's orders only. A mixed list says whose each order is.
  4. The owner of a hidden website can open it, with a notice and Renew plan. `GET /api/showrooms/slug/:slug` answers
     its owner with `hidden_from_customers`; everyone else still gets "not found".
  5. A link to a hidden business says so. Payment accounts opens at its section. Network opens Friends. Analytics goes
     back to My business. Order states show in words.
- **Options rejected:** copying the older details into the business records (they may be out of date; the owner decides).
- **Limits:** details kept only in the older copy (team size, awards, registration number and others) stay stored but
  have no form for people with a business record. The older copy still fills a business's empty description, logo or cover.
- **How to reverse:** revert the change; no data changed.
- **Related documentation:** `docs/Production/frontend-next/views/Profile.md`, `ProfileEdit.md`, `Orders.md`,
  `BusinessCreate.md`. Tests: `frontend-next/test/profile/profileBusinessPaths.test.tsx`,
  `frontend-next/test/business/myBusiness.test.tsx`, `backend/test/db/freePublishing.db.test.js`.

### 2026-12-29 — Profile is what people see; My business is where you run it

- **Changed 31 Dec 2026:** the owner button in point 1 is now Edit, see "The business profile has its own Edit button".
- **Status:** Accepted for the split (owner, "Build the clear split"; point 3 confirmed 29 Dec 2026, "Keep the business name").
- **Decision owner:** Project owner
- **Problem:** business tools were spread over the profile, Edit Profile and My business, so owners could not tell where
  to change what (`note/2026-12-28-profile-my-business-audit/README.md`).
- **Decision:**
  1. Profile, Personal is the person. Profile, Business is the shop as customers see it, with one owner button, Manage
     business. Orders, figures, Rooms, Tours, Classes, Deliveries and the Add tiles leave the profile.
  2. My business groups every tool: Sell, How customers see you, Money, Talk. New there: Add a product, products that open
     to edit, and Website texts (`/business/website`, moved out of Edit Profile). Edit Profile is about the person.
  3. The business name wins everywhere outside the website itself; also its description, pictures and
     contact. The website fills what is empty and keeps its own headline.
  4. People without an account can open the page of a public business, never the personal view. The owner decided this
     on 16 Oct 2026 ([platform model](../docs/decisions/platform-model-decisions.md) §7.1, §7.5) and the API followed it;
     the page did not.
  5. The business form asks before unsaved details are lost, never adds sample sections on a plain save, and does not
     open someone else's business.
- **Options rejected:** two separate menu entries for the shop page and My business (more to learn); keeping tools in both
  places (the cause of the confusion); syncing the website title to the business name (it would overwrite headlines).
- **Limits:** the browser's Back button does not ask about unsaved changes. The Business tab of Edit Profile stays for
  people without a business record. The "Activity" tab, which only said "coming soon", is gone until it has content.
- **How to reverse:** revert the change; no data changed. Point 3: `withSite` in `views/Profile.tsx`. Point 4: the
  signed-out branch in the same file.
- **Related documentation:** `docs/product/SELLER_HANDBOOK.md`, `docs/Production/frontend-next/views/`. Tests:
  `frontend-next/test/profile/`, `frontend-next/test/business/myBusiness.test.tsx`.

### 2027-01-01 — The floating buttons have a bold white ring, like the emblem

- **Status:** Accepted (owner, 1 Jan 2027, with pictures of the emblem and of the + and AI Assistant buttons)
- **Decision owner:** Project owner
- **Decision:** the + and AI Assistant buttons, and the + menu's ✕, have a solid white ring (4 px) outside the blue and a
  soft blue glow, instead of a thin half-transparent line. The Page guide button, which visitors have in the place of +, matches.
- **Details chosen while building:** the blue keeps its size, so "Assistant" keeps its room. On a light page the glow is
  what shows the ring. The upper button stands 72 px above the lower one everywhere (it was 64 px on wide screens and
  after dragging), so the rings do not touch.
- **How to reverse:** change `LAUNCHER_RING` in `frontend-next/lib/launcherStyle.ts`.

### 2027-01-01 — Selling tools only for owners; the + menu goes from the shortest words to the longest

- **Status:** Accepted (owner, 1 Jan 2027, after the plan was read back: "Shortest on top"). It changes two points of
  "Quick actions for owners" (2026-12-31, below): the order of the menu, and Orders in the top bar for everyone.
- **Decision owner:** Project owner
- **Decision:**
  1. An **owner** has at least one business (`has_business`); everyone else signed in uses the app socially. Only owners
     see the Orders icon, Orders and Coupons in the account menu, the "Promote now" box beside the page, and "List
     product" in Marketplace (the server refuses it without a business).
  2. Ways to start stay for everyone: **Create Showroom**, **Showroom Studio** (publishing a first website creates the
     business) and **Start a business**. So do the cart and Marketplace. What they bought is **My Purchases**
     in the account menu: Orders without the My Sales tab.
  3. The personal and the business profile are separate. Edit Profile is only about the person, and there is no empty
     business view of someone without a business. Products, Scan, Coupons, Analytics and Plan and billing say how to
     start a business instead of opening empty (owner, 1 Jan 2027: "Build the full plan").
  4. Both + menus go from the **shortest words at the top to the longest at the bottom**.
- **Details chosen while building:** the words are measured as they show, so the order is right in every language and for
  Products, Services or both. The order is set when the menu opens and stays while it is open. A list of businesses keeps
  its own order. Someone who deleted their business and has sales left still sees My Sales. Products and Coupons
  also open while a deleted business left something there, or when that could not be checked, and Plan and billing keeps
  the receipts of deleted businesses. Someone whose older business details are only on their profile keeps the Business
  tab of Edit Profile. Visitors see what they saw before. This changes what is shown; the server's own checks are unchanged.
- **Options rejected:** hiding Create Showroom and Studio without a business (the first version of this change did; nobody
  could then start from the menu, and it never went live); removing Orders completely for people without a business (they could not find their purchases).
- **How to reverse:** revert the change.
- **Consequences:** `components/layout/AppLayout.tsx`, `components/QuickActions.tsx`, `views/Orders.tsx`,
  `views/Marketplace.tsx`, `views/Profile.tsx`, `views/ProfileEdit.tsx`, `components/business/OwnerPage.tsx`, `docs/product/SELLER_HANDBOOK.md`, `docs/frontend/COMPONENTS.md`.

### 2026-12-31 — Quick actions for owners: product, messages, story, products/services, site; Orders in the top bar

- **Update (1 Jan 2027):** the order of the menu changed, and the Orders icon is only for owners (entry above).
- **Status:** Accepted (owner, 31 Dec 2026: "Yes, build it", after the plan was read back). It changes the owner's list in
  "Quick actions button" (2026-12-30, below); the button, its Page guide and its flag stay.
- **Decision owner:** Project owner
- **Decision:** an owner's menu has, from top to bottom: **Add a product**; **Messages** (the inbox, with the unread
  chats); **Add business story** (posted as the business); **Products**, **Services** or **Products & services**, named
  after what the owner has; and **View site**. With several businesses, the story and View site ask which one. **Orders**
  is an icon in the top bar, between the cart and the bell, for everyone signed in, and carries the number waiting that
  was on the + button. Create a post, Edit website and Analytics left the menu; they stay on the feed and in My business.
  People without a business keep their menu.
- **Details chosen while building:** View site opens the website with `?view=visitor`: the owner sees what visitors see,
  with a line that brings the owner tools back (it hides tools on the screen only; the server's rules do not change).
  Without a website the entry makes one, a draft opens in Studio, and a taken-down site opens the page that says why.
  A business without a live plan offers its plan, because the server refuses its stories. Services are kept on the
  website, so Services opens that section in Studio (`?section=services`). Until the businesses are loaded, the entries
  that need them say so, and offer Retry on failure: a business story is never posted as the person by mistake.
- **How to reverse:** revert the change; `quick_actions` off still brings the Page guide button back.
- **Consequences:** `components/QuickActions.tsx`, `components/layout/AppLayout.tsx`, `views/ShowroomView.tsx`,
  `views/ShowroomCreate.tsx`, `lib/useMessagesBadge.ts`, `backend/services/businessOverview.ts` (`live`, `products`),
  `docs/backend/API.md`, `docs/product/SELLER_HANDBOOK.md`. The new words are English until their Amharic is approved.

### 2026-12-30 — Quick actions button: a round + above the AI Assistant, with the Page guide inside

- **Update (31 Dec 2026):** the owner's list changed, and Orders moved to the top bar (entry above).
- **Status:** Accepted (owner, 30 Dec 2026, after two previews: "Build B, guide only"). It changes "The floating help
  buttons stay, stand still and show only their words" for signed-in people; for guests that decision stands.
- **Decision owner:** Project owner
- **Problem:** the actions people use most were several taps away, and the owner wanted them in one place, like the
  floating menus of messaging apps, without a third floating button.
- **Decision:** signed-in people get a round **+** in the Page guide's place. The AI Assistant keeps its own button.
  Owners get Orders (with the number waiting), Add a product, Create a post, Edit website and Analytics. People without a
  business get Create a post, Add a story, New message and Start a business. **Page guide** is in the menu beside ✕.
  Icons are the app's blue. Guests keep the two buttons they had.
- **Details chosen while building:** the landing page and Studio keep the Page guide button (in Studio a link out of the
  menu would lose unsaved changes). With orders waiting, Orders opens exactly the orders the number counts
  (`GET /api/orders?todo=waiting`). With several businesses, only Edit website asks which one: the product form and
  Analytics have their own choice, and Orders shows them all.
- **Options rejected:** both help buttons inside the menu (version A, which was the recommendation; the owner prefers the
  assistant in view); a third floating button (more of the page covered on phones).
- **How to reverse:** turn `quick_actions` off; the Page guide button comes back without a deploy.
- **Consequences:** `components/QuickActions.tsx`, `components/AiAssistant.tsx`, `lib/quickActions.ts`,
  `lib/usePageAction.ts`, `lib/postStory.ts`, `lib/useBusinessWaiting.ts`, `backend/lib/sellerTodo.ts`,
  `backend/routes/orders.ts`, `docs/product/FEATURE_FLAGS.md`. The new words are English until their Amharic is approved.

### 2026-12-29 — The floating help buttons stay, stand still and show only their words

- **Update (30 Dec 2026):** for signed-in people the Page guide is now inside the quick actions button (entry above).
- **Status:** Accepted (owner, 29 Dec 2026: keep them floating and movable, no flipping, only "Page Guide" and
  "AI Assistant"; "Yes, build it").
- **Decision owner:** Project owner
- **Problem:** the two buttons turned over every 4.8 s without end (audit F-061, WCAG 2.2 SC 2.2.2), and their words
  showed only part of the time, in 7 to 10 px letters. On computers the buttons overlapped each other by 16 px.
- **Decision:** both buttons keep their place, can be dragged, and the place is remembered. They stand still and always
  show **Page Guide** and **AI Assistant** (10 to 13 px), without the "?" and the logo, on the
  app's plain blue (`primary`). Blue is the colour of the app's main buttons; purple is kept for Business in the
  Personal/Business switch, so the blue-to-purple mix is gone (owner left the choice of blue or purple to Claude). On computers they are 8 px apart.
  The chat now stays fully on screen wherever the button was dragged (its typing box could end up below the edge).
  In Website texts the first field is called **Website headline**, because it changes the website and not the business.
- **Options rejected:** moving both into the phone More menu (built and shown to the owner the same day, not merged; the
  owner prefers the buttons in view); flipping once and stopping (the words would still be hidden at first).
- **Trade-off (PB-21):** in their starting place on phones the buttons can sit over content, such as stock numbers in
  Products. The owner accepts this because people can move them.
- **How to reverse:** `LauncherWords` in `components/AiAssistant.tsx`; the earlier coins are in Git history.
- **Consequences:** `components/AiAssistant.tsx`, `app/globals.css` (flip styles removed), `components/AiAssistant.test.tsx`,
  `components/showroom/BuilderForm.tsx` (`heroTitleLabel`), `components/profile/WebsiteSectionsPanel.tsx`.

### 2026-12-30 — Every page guide step points at one exact control

- **Status:** Accepted (owner, 30 Dec 2026: "Do page by page"). It finishes the entry of 29 Dec 2026 below.
- **Decision owner:** Project owner
- **Decision:** each step has its marker on one field, button or heading, not on the page's container, and its text says only
  what that control does, with the name on the button. Steps for things the app does not have (streaks, categories in
  Explore, following a hashtag, drafts, request price, bulk actions, theme and language in Settings) are no longer in any
  guide. Pages that said nothing have guides of their own. A test compares the steps with the pages. Every page of
  the app has its own guide, also when the person has no business yet; a new page without one fails the test.
  Screens that show only a message share two steps (`page-notice`).
- **Never opened by itself:** on a business's own website, the Studio, Track, the rules and legal pages, Appeal, Offline,
  Choose account, order links and the payment result pages, in addition to the sign-in pages and the landing page. The first two never did in practice.
- **Texts no step uses** stay in `locales/en.json` (nothing is deleted without the owner); they are never shown.
- **Languages:** changed texts show in English in the Amharic app until the translator approves them.
- **Options rejected:** changing the pages to fit the old texts (new features nobody asked for); one general card for the
  small pages.
- **How to reverse:** `buildSteps` in `frontend-next/components/PageGuide.tsx`; the markers themselves do nothing.
- **Open (owner):** PG-12 to PG-15, PG-22 and PG-23 in `note/2026-12-29-page-guide-audit/README.md`.

### 2026-12-29 — The page guide shows only what is on the page

- **Status:** Accepted (owner, 29 Dec 2026: "Fix guide basics first", after the page guide audit).
- **Decision owner:** Project owner
- **Problem:** 95 of the guide's 223 texts described controls it could not find. Each one was waited for 2 seconds, on some
  pages over a dark screen with no card (10 seconds on Plan and billing), and Back could not get past them. Some texts
  were false, such as "Add funds" in a wallet that takes no money (`note/2026-12-29-page-guide-audit/README.md`).
- **Decision:** the guide lists and counts only controls that are on the page now. A page without any of its own steps gets
  the general ones; without those, one card says there is no guide yet. Opened by itself, it first waits, unseen, for the
  page. False texts people could see are corrected; the steps "Trending now" (Explore) and "Switch tabs" (Friends) are left out because
  they pointed at a title. Editing a business or product has its own last step. The Amharic of changed texts shows in
  English until the translator approves it.
- **Options rejected:** removing the steps that cannot show yet (their texts are the starting point for the next part);
  keeping the wait but showing a loading card.
- **Open (owner):** none; markers on the exact fields and buttons, and the test, were done on 30 Dec 2026 (entry above).
- **How to reverse:** `viewOf` and `findTarget` in `frontend-next/components/PageGuide.tsx`.
- **Consequences:** `components/PageGuide.tsx`, `views/Marketplace.tsx`, `views/Search.tsx`, `locales/en.json`, `language/`,
  `test/PageGuide.steps.test.tsx`, `docs/product/PAGE_GUIDED_TOURS.md`.

### 2026-12-29 — On phones the landing page's floating buttons tuck aside while you scroll down

- **Status:** Accepted (owner, 29 Dec 2026, "Build the tucking", after a preview in English and Amharic). It narrows the
  trade-off of "The floating help buttons stay, stand still and show only their words" for the landing page on phones;
  the rest of that decision stands.
- **Decision owner:** Project owner
- **Problem:** at 320, 375 and 414 px the two buttons covered some text at 43 to 64% of the scroll positions below the
  hero, and new visitors do not know that the buttons can be moved.
- **Decision:** on the landing page below 768 px, both buttons slide into the page's empty side margin while the visitor
  scrolls down (18 px stay in view) and come back whole on scrolling up. They first appear whole, for 160 px of
  scrolling, so their words are seen. A tap on the edge brings them back and the next tap opens. Keyboard focus shows a
  button whole. A button someone dragged elsewhere never tucks. With reduced motion they change place without sliding.
- **Measured:** tucked, they cover no text and no control at any scroll position, in both languages at all three widths.
- **Options rejected (measured):** moving them lower (29 to 63%) or side by side at the bottom (38 to 60%), which hardly
  helps; hiding them, because the owner wants them in view.
- **Limits:** whole buttons can still cover text after scrolling up, and for the first 160 px. Computers and the other
  pages are unchanged.
- **How to reverse:** remove `useTuckedWhileScrollingDown`, `TUCKED_CLASS` and their uses in `components/AiAssistant.tsx`.
- **Consequences:** `frontend-next/components/AiAssistant.tsx`, `test/AiAssistant.tuck.test.tsx`,
  `e2e/landing-hero-fit.spec.ts`, `docs/Production/frontend-next/components/AiAssistant.md`.

### 2026-12-30 — One investor model at the live prices; investor documents rebuilt from it

- **Status:** Accepted for the funding plan (owner, 30 Dec 2026, "Confirm the plan"): amounts, order, conditions for the
  seed round and valuation ranges. The growth cases and team cost are still the agent's assumptions.
- **Decision owner:** Project owner
- **Problem:** the investor and finance documents used retired prices and income that does not exist, disagreed on the
  amount to raise ($500K and $1M), and held claims that were not true (invented traction in a sample email, WhatsApp
  notifications, a launch boost).
- **Decision:**
  - `docs/finance/investor-model.mjs` is the only source of figures. It uses the live prices and the costs in
    `docs/finance/PRICING_RESEARCH.md`, with bad, normal and good cases.
  - Raise $100K pre-seed at $500K–$1.5M pre-money. A $500K seed at $2M–$5M only after 10,000 monthly users, 500 published
    websites and a second source of income. No Series A in the plan.
  - Board advice in both legal guides: two founder seats and one investor seat.
- **Result:** subscriptions alone lose money in all three cases. $100K lasts about 24 months in the normal case.
- **Sources:** `PRICING_RESEARCH.md` section 9; Chambers and Mondaq guides on foreign investment and company form (read as
  search summaries, a lawyer must confirm); the published post-money SAFE form.
- **Options rejected:** keeping $500K as the first round (no users or revenue to support it); showing paid boosts or
  Enterprise contracts as income (not built or not sold).
- **Open (owner):** the growth cases, team cost, exact price, company country, and which second source of income to test.
- **How to reverse:** restore `docs/investor/`, `docs/finance/FINANCIAL_MODEL.md` and `docs/README.md` from commit `549ea6c`
  and remove the model file.
- **Update 2026-12-30 (audit of the rebuilt documents, asked for by the owner):** the funding plan and the model's totals did
  not change. Three claims were too positive and are corrected: 1,850 payers was called enough to cover the team, but the model
  has no break-even up to 100,000 businesses; a payer is worth about $30 (1.9 to 1) after the cost of free websites, not $54
  (3.3 to 1); and marketing costs about $351 for each new payer in year 1 of the normal case, not $16. Startup Proclamation
  1396/2025 was added from a law firm's article, not the law itself; a lawyer must say whether it covers a single foreign
  investor. **Open (owner):** lower the $16 limit to about $10, and apply for the startup certificate. To reverse: revert the
  change.

### 2026-12-30 — New scripts are TypeScript or JavaScript; the sample photo scripts move from Python

- **Status:** Accepted (owner, 30 Dec 2026: "yes, add the rule and convert the 12 photo scripts").
- **Decision owner:** Project owner
- **Problem:** the app is TypeScript and JavaScript, but 17 helper scripts were written in Python with no recorded reason.
  Twelve of them write or feed the sample photo files the frontend uses, so the team needed a second language to change them.
- **Decision:** all new code, scripts included, is TypeScript or JavaScript; another language needs the owner's approval
  first (`AGENTS.md`). SQL migrations and short shell scripts stay as they are. The 12 sample photo scripts now have
  `.mjs` versions, which are the ones to use and edit. No new package: contact sheets use `sharp`, already in `frontend-next/`.
- **Kept:** the 12 Python files stay beside the new ones, marked superseded. The other five Python scripts (three from the
  audit of 5 Nov, `brief.py`, `budget.py`) stay in Python: they are finished work or rarely used, and the app does not use them.
- **Checked:** the photo lists hold the same values in the same order; both versions wrote identical library files on the
  same input. `gen.mjs` was compared on a stand-in search cache, because the real one is not in Git.
- **Options rejected:** converting all 17 (no gain for finished work); keeping both versions in use (two lists to keep equal).
- **How to reverse:** copy later changes from the `picks*.mjs` lists back to the `.py` ones, then remove the superseded notes.
- **Consequences:** `AGENTS.md`, `note/2026-12-11-sample-photos/` (scripts and README), comments in
  `frontend-next/lib/samplePhotoLibrary.ts`, `samplePhotoCredits.ts` and `sampleCommonsPhotos.ts`.

### 2026-12-30 — YouTube slides play by themselves in the feed banner

- **Status:** Accepted (owner, 30 Dec 2026: "make it auto play the added youtube link on the banner", then "Build a taller
  banner" once told of YouTube's embed rules). It replaces the "plays only when tapped" part of "The feed banner becomes
  a video slider the admin manages" (2026-12-27).
- **Decision owner:** Project owner
- **Decision:**
  - A YouTube slide plays muted while it is shown. The player (`youtube-nocookie.com`) loads over the thumbnail only while
    at least half the picture is on screen, never with reduced motion or data saving. The pause button removes it (WCAG
    2.2 SC 2.2.2), also when there is one slide. The slide moves on after 6 s, unless someone uses the player.
  - With a YouTube slide in the list, **every** slide uses a taller 16:9 frame, at least 200 px high, with the title, pause
    and Get Started below it. One height for all slides keeps the feed from jumping. Uploaded clips are shown whole on
    blue. Without a YouTube slide the banner is unchanged.
  - The player hides YouTube's control buttons (`controls=0`; on phones they covered the video) but keeps its own taps. The title opens the player window with sound.
- **Sources:** YouTube's [Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality):
  nothing in front of the player, at least 200 by 200 px, autoplay only when more than half is visible, one autoplaying
  player at a time, and a `Referer`.
- **Privacy (open, lawyer):** YouTube now receives the IP address of feed visitors when a YouTube slide comes up, before
  they tap. The published privacy text and `docs/legal/PRIVACY_POLICY.md` §4 say so. Whether this needs consent first is
  for the lawyer's review.
- **Options rejected:** the title over the video (first version, same day; against YouTube's rules); a taller frame only on
  YouTube slides (the feed would jump at every change). An uploaded MP4 stays the choice without YouTube.
- **Limits:** the banner grows once, when the slide list arrives. A swipe that starts on the YouTube player does not change
  the slide; the arrows and dots do.
- **How to reverse:** remove `youtubeSrc` and `tall` in `components/feed/BannerSlider.tsx`; restore the two privacy texts.
- **Consequences:** `frontend-next/components/feed/BannerSlider.tsx`, `lib/{youtube,bannerSlides}.ts`,
  `components/admin/BannerSlidesPanel.tsx` (hint), `views/ServiceAgreement.tsx`, `test/feed/bannerSlider.test.tsx`,
  `docs/frontend/COMPONENTS.md`, `docs/legal/PRIVACY_POLICY.md`.

### 2026-12-30 — The feed banner's pause button is easy to see, stops everything and is remembered

> *Changed the same day: the button stops only the slides. See "Click the banner's video to stop it, double-click for
> full screen".*

- **Status:** Accepted (owner, 30 Dec 2026: the banner slides by default, "but if user need let pause the slide";
  "Improve the pause button" after the three changes were described).
- **Decision owner:** Project owner
- **Problem:** the pause was a small part of the title pill, uploaded clips went on playing after a pause (WCAG 2.2 SC
  2.2.2), and the banner slid again on the next visit.
- **Decision:** the banner still slides by default. A blue round button beside the arrows pauses the slides and the video
  shown, and starts both again. The choice is kept on the device (`localStorage`, `nodbusiness_banner_paused`) until play
  is pressed. Moving a slide by hand still only stops the sliding for that visit.
- **Dots:** below 640 px, more than six slides show "3 / 10" instead of dots; ten dots, two arrows and the pause do not
  fit a phone.
- **Options rejected:** a tap on the banner to pause (a tap opens the video); saving the choice to the account (guests
  have none, and it is a small choice per device).
- **How to reverse:** `togglePause` and `PAUSED_KEY` in `components/feed/BannerSlider.tsx`.
- **Consequences:** `frontend-next/components/feed/BannerSlider.tsx`, `test/feed/bannerSlider.test.tsx`,
  `e2e/feed-banner.spec.ts`, `views/ServiceAgreement.tsx` (Cookie Policy, storage on your device),
  `docs/frontend/COMPONENTS.md`, `docs/legal/{COOKIE,PRIVACY}_POLICY.md`.

### 2026-12-30 — Click the banner's video to stop it, double-click for full screen

- **Status:** Accepted (owner, 30 Dec 2026: one click on the video stops it, a double click shows it full screen, and the
  button "stops the slide and stays on that state"; then no play sign on the video and ▶ beside the title for full screen:
  "Build it this way" after the details below were described).
- **Decision owner:** Project owner
- **Problem:** the button beside the arrows stopped the video together with the slides, so nobody could stay on one slide
  and keep watching it.
- **Decision:**
  - **Button beside the arrows:** stops only the sliding. The slide stays and its video plays on. Remembered on the device.
  - **One click or tap on an uploaded video:** stops it on its picture, with nothing drawn on it, and the slide stays. Another
    plays it again. Not remembered. It is a real button with a name, so the keyboard and screen readers have it (WCAG 2.1.1).
  - **Double click or tap (within 0.4 s):** the full video with sound on the whole screen; leaving it returns to the slide.
    Where a browser refuses full screen, the player window stays open.
  - **▶ with the title:** the same full screen, for uploaded and YouTube videos, also from the keyboard. It is the only play
    sign on the banner. With reduced motion or data saving a click on the picture does the same.
  - **YouTube slides:** clicks belong to YouTube's player; its rules do not allow us to catch them. Measured in Chromium: on
    a computer a click pauses; on a phone the first tap turns the sound on; a double click does not open full screen with
    any player setting tried. ▶ with the title opens it full screen.
  - In the taller layout the space above and below an uploaded clip takes the clip's own corner colour, because some
    screens show a video's blue lighter than the same blue in CSS (owner's screenshot).
- **Options rejected:** a large play sign on a stopped video (built first; the owner prefers the picture clear); waiting
  0.4 s after every click to tell one from two (the stop would feel slow; the video stops at
  once and the second click undoes it).
- **How to reverse:** `tapVideo`, `toggleSlides` and `cornerColour` in `components/feed/BannerSlider.tsx`.
- **Consequences:** `frontend-next/components/feed/BannerSlider.tsx`, `locales/en.json` and `language/*.xlsx`
  (`banner.pauseVideo`, `banner.playVideo`; English until the translations are approved), `test/feed/bannerSlider.test.tsx`,
  `docs/frontend/COMPONENTS.md`.

### 2026-12-30 — The feed's distance sits inside the Near you button

- **Status:** Accepted (owner, 30 Dec 2026: the distance control "takes too much space in the feed", put it beside Near you;
  "Build option E" after five clickable mockups).
- **Decision owner:** Project owner
- **Problem:** "How far to look" was a card of three rows (about 120 px) between the sort buttons and the first business.
  With "Anywhere" on, which is how the feed starts, − and + were locked until the checkbox was cleared.
- **Decision:** on the Business feed the "Near you" pill holds − , the distance and +. Tapping the distance opens a popup with
  the slider and "Anywhere". + at 100 km goes to "Anywhere"; − leaves "Anywhere" for 10 km. The steps, the 1–100 km range,
  the start at "Anywhere" and the API stay as decided on 13 Nov 2026.
- **Not changed:** Search, the Home map and Nearby keep the full-width `DistanceRange`.
- **Options rejected:** a separate control on the right (its − and + do not fit a phone's row); the distance as text in the
  button (every change needs the popup); a slim slider in the row (an extra line on phones); quick choices with a number field
  (always two taps).
- **Limits:** the parts of the pill are 32 px wide or more and 36 px high (WCAG 2.2 SC 2.5.8 asks 24). At 320 px wide,
  "Newest" goes to a second line while the distance reads "Anywhere". The floating buttons hide while the popup is open.
- **How to reverse:** in `FeedSortSwitch` (`components/feed/BusinessShowroomFeed.tsx`) use `DistanceRange` below the buttons again.
- **Consequences:** `frontend-next/components/ui/{DistanceStepper,DistanceRange}.tsx`,
  `components/feed/BusinessShowroomFeed.tsx`, `app/globals.css`, `test/distanceStepper.test.tsx`,
  `test/feed/businessFeed.test.tsx`, `docs/frontend/COMPONENTS.md`.

### 2026-12-31 — Personal location: private, friends or selected friends, on a full-screen map

- **Status:** Accepted (owner, 31 Dec 2026: "for user location 1, private by default. 2, friends only. 3, user only selected
  friends only", kept apart from the business address; "Yes, build it"). The privacy text needs a lawyer's review before the
  production clone launches.
- **Decision owner:** Project owner
- **Problem:** the maps were small, and friends could not find each other. The server had no "off by default" rule: any
  signed-in person could get the distance to anyone with a saved position (no screen saved one).
- **Decision:**
  1. Personal location has three choices: **Private** (default), **Friends only**, **Selected friends only**. There is no
     "Everyone". Friends are people who follow each other. Sharing is one way: seeing someone does not share yours.
  2. Friends see an area of about 1 km. The place is rounded before it is saved, so the exact one is never stored, and only
     the latest is kept. It updates only while the app is open, on the device where sharing was turned on. It is hidden
     after 24 hours without an update, then erased.
  3. Private erases the place at once. Unfollowing or blocking, by either person, ends it at once and forgets the pick.
  4. A business's address and pin stay a separate setting, even at the same place: changing one never changes the other. A
     friend's pin does not name their business. The business form says who sees the address and warns people who live there.
  5. The maps on Nearby and Home open full screen with one icon: All, Businesses and Friends. It says who can
     see you now and links to the setting in Privacy & Security.
  6. The browser's location permission only centres your own map. It never shares you.
- **How others do it:** Instagram Map and Snap Map are off until the person chooses who sees them (friends or picked friends)
  and update when the app is opened. Snap Map also hides people after 24 hours. Ethiopia's Proclamation 1321/2024 and GDPR
  Art. 6 and 7 ask for consent that is as easy to withdraw as to give.
- **Options rejected:** exact pins (they show homes); updates in the background (tracking, battery); "Everyone" (strangers);
  one setting for the person and the business; the browser's own full-screen mode (Safari on iPhone does not have it).
- **Limits:** a browser that asks for location every time gets no update by itself; "Update now" in the setting does it. A
  friend can still guess a home from a 1 km area they know.
- **Also fixed:** every map pin was drawn about 47 pixels left of its true place.
- **Code:** `backend/lib/locationSharing.ts`, `backend/routes/locationSharing.ts`, `backend/db/migrate146.js`,
  `backend/routes/maps.ts`, `backend/routes/search.ts`; `frontend-next/lib/locationSharing.ts`,
  `components/map/FullScreenMap.tsx`, `components/map/SharedPlaceUpdater.tsx`, `components/settings/LocationSharingSettings.tsx`.
  **Tests:** `backend/test/db/locationSharing.db.test.js`, `frontend-next/test/map/fullScreenMap.test.tsx`,
  `frontend-next/test/map/locationSharing.test.tsx`.
- **How to reverse:** set every row to private (`UPDATE location_sharing SET audience='private', latitude=NULL,
  longitude=NULL, located_at=NULL`) and remove the setting; the maps then show no people.

### 2026-12-31 — Finance documents: Ethiopian tax first, company country still open

- **Status:** Corrections accepted (owner, 31 Dec 2026: "Fix finance docs"). The company's country is **open (owner)**.
- **Decision owner:** Project owner
- **Problem:** `TAX_STRUCTURE.md` had no section on Ethiopian company tax and told the reader to open a Delaware company before the first
  investor, while the investor documents say the country is undecided. The survey described 3 websites on Premium. The controls page
  assumed a finance team and billing that the app does not do.
- **Decision:** describe Ethiopian tax first and treat Delaware as one option; use a short set of controls while the founder works
  alone; keep the team rules for later. Two people approve transfers over $10,000 (it was also written as $5,000).
- **Sources:** PwC tax summaries (December 2026), EY and Chambers on Proclamation 1395/2025. An accountant must confirm.
- **Options rejected:** deleting the global tax sections (owner's rule: docs are kept).
- **Open (owner):** company country; monthly AI limits of 20, 100 and 200 requests (`PRICING_RESEARCH.md` section 5), a code change that is
  not made here.
- **How to reverse:** revert the change; no code or data depends on it.

### 2026-12-31 — The feed banner: title on the video, Get Started and the arrows in one row

- **Status:** Accepted (owner, 31 Dec 2026: Get Started only for guests and people who have not made a business, the title on
  the video's top right corner, the arrows beside or in place of Get Started, and a YouTube title below; "Build this layout"
  after a clickable mockup).
- **Decision owner:** Project owner
- **Problem:** three rows of controls under the video on a phone, and Get Started for owners, who have it in the + button.
- **Decision:**
  - **Get Started:** guests (opens sign-up) and signed-in people with `has_business` false (opens the website builder). Before,
    every signed-in person saw it and guests did not.
  - **Title:** on an uploaded video, top right, in the blue space above the clip. Under the row on a YouTube slide, or in the
    row when the card is 512 px or wider, because YouTube allows nothing in front of its player.
  - **Arrows, counter and pause:** in the Get Started row, inside the card.
  - **One height:** every slide is as high as a YouTube slide with its title, also when no slide is from YouTube. This replaces
    the compact 8:3 banner, where a title at the top right would cover the phone in the clips.
  - **Counter:** "9 / 10" instead of dots for more than 6 slides, or with a YouTube slide in the list, on computers
    too; dots left no room for the title.
- **Options rejected:** a full-screen icon without the title on YouTube slides (first mockup; the owner wants the title); the
  title over the YouTube player (against YouTube's rules).
- **How to reverse:** revert the change to `components/feed/BannerSlider.tsx`; no data changed.
- **Consequences:** `frontend-next/components/feed/{BannerSlider,FeedBanner}.tsx`, `views/Home.tsx`, `locales/en.json` and
  `language/*.xlsx` (the page guide's banner text, English until the translation is approved), `test/feed/bannerSlider.test.tsx`,
  `test/admin/bannerSlidesPanel.test.tsx`, `e2e/feed-banner.spec.ts`, `docs/frontend/COMPONENTS.md`.

### 2026-12-31 — Search the full-screen map for a product or service

- **Status:** Accepted (owner, 31 Dec 2026: "Yes, build it" after a written description with an example).
- **Decision owner:** Project owner
- **Problem:** people looking for "coffee" or "haircut" want to see who near them has it, the way a ride app shows cars. The
  map showed separate product pins, and its search did not know services, rooms, classes, tours or business names.
- **Decision:**
  1. Before a search the full-screen map shows the businesses nearby. A search leaves only those that offer it.
  2. One marker per business, whatever number of products match: a small picture of its type, its name and the lowest price.
  3. The same businesses are in a list below, nearest first, linked to the markers. From there: order or book, open the
     business, get directions.
  4. Nothing nearby: say so and offer to look further, up to 100 km.
  5. A business that hides its address is shown within about 1 km and gets no directions. One without a place is listed as
     "no map location". Friends are never in the results.
  6. Markers stand still: they are places. Live markers for businesses that travel would be a separate decision.
- **Options rejected:** one marker per product (five coffees would be five markers on one spot); widening the search without
  asking (people would not notice the result is far away); a search engine or paid places service (Postgres is fast enough).
- **Limits:** words must match; it does not translate, so "coffee" does not find a product named only "ቡና". Booking opens
  the business's website, not the exact service.
- **Code:** `backend/lib/nearbyOffers.ts`, `backend/routes/maps.ts`; `frontend-next/lib/nearbyOffers.ts`,
  `components/map/{FullScreenMap,BusinessMarker,MapResultCard}.tsx`. **Tests:** `backend/test/db/nearbyOffers.db.test.js`,
  `frontend-next/test/map/fullScreenMap.test.tsx`.
- **How to reverse:** revert the change; no data changed.

### 2027-01-01 — The Home map searches the same way as the full-screen map

- **Status:** Accepted (owner, 1 Jan 2027: "Fix the Home map search"). Extends "Search the full-screen map for a product or
  service" (31 Dec 2026) to the small map on Home.
- **Decision owner:** Project owner
- **Problem:** the Home map kept the older search, which knows only products. "Haircut" or "hotel room" found nothing there and
  something full screen. It also said "No results nearby" while a product pin was on the map.
- **Decision:** both maps use one search, one marker and one card. Two details chosen while building, easy to change: the
  kinds of business (shop, restaurant and so on) are one-tap searches, because as a filter they compared the kind of
  business with the product's category and found almost nothing; and a search brings the map into view on a phone.
- **Consequence:** a product sold by someone without a business no longer gets a pin in this search. It stays on the Nearby
  page and in Search. `GET /api/maps/nearby/product-search` still answers but no screen uses it.
- **Code:** `frontend-next/components/map/HomeMapTab.tsx`. **Tests:** `frontend-next/test/map/homeMapSearch.test.tsx`.
- **How to reverse:** revert the change; no data changed.

### 2027-01-01 — One message to owners who are not on the map

- **Status:** Accepted (owner, 1 Jan 2027: "Build the notification"). The wording and the 24-hour wait are Proposed (owner to confirm).
- **Decision owner:** Project owner
- **Problem:** none of the 7 public businesses on the live site had a map location, so the map was empty. The card on My
  business (31 Dec 2026) is seen only by owners who open that page.
- **Decision:** one notification in the app per business that customers can see and that has no location. Never repeated, also
  not after it is deleted. Tapping it opens the map in the business's details.
- **Changes the earlier choice** "no notification, too much for a one-time task" (31 Dec 2026) for the message inside the app
  only. Still no phone push, email or Telegram.
- **Limits:** the text is in English, like the other notifications saved by the server (since 2027-01-01 in Amharic too, see
  "Notifications in English and Amharic"). "I sell online only" is kept on the
  owner's device, so someone who chose it still gets the message once; the text says it can be ignored.
- **Options rejected:** repeating it (nagging); a switch per owner (one message does not need one).
- **How to reverse:** set `FF_MAP_LOCATION_NOTICES=false`, or revert; `business_notices` can stay or be dropped. Messages
  already sent stay with their owners.
- **Code:** `backend/lib/mapLocationNotices.ts`, `backend/db/migrate149.js`. **Tests:** `backend/test/db/mapLocationNotices.db.test.js`.

### 2026-12-31 — The business profile has its own Edit button

- **Status:** Accepted (owner, 31 Dec 2026: "Build the Edit button"). Changes the owner button in point 1 of "Profile is what
  people see; My business is where you run it" (29 Dec 2026); the rest of that decision stands.
- **Decision owner:** Project owner
- **Problem:** Personal had Edit, but Business had Manage business, which opened the dashboard instead of the business's details.
- **Decision:** on the Business view the owner button is **Edit**, with the same pencil. It opens the form of the selected
  business (`/business/edit?id=…&from=profile`). Saving there returns to that business on the profile; from anywhere else it
  still opens My business. A website without a business record keeps **Edit website**.
- **Consequences:** My business is reached from the menu, no longer from this button.
- **How to reverse:** revert the change; no data changed.
- **Related documentation:** `docs/product/SELLER_HANDBOOK.md`, `docs/Production/frontend-next/views/{Profile,BusinessCreate}.md`.
  Tests: `frontend-next/test/profile/profileBusinessPaths.test.tsx`.

### 2026-12-31 — Privacy & Security states that there is no marketing or tracking, instead of two switches

- **Status:** Accepted (owner, 31 Dec 2026: "Replace with a note")
- **Decision owner:** Project owner
- **Problem:** "Usage Analytics" and "Marketing Emails" were not connected to anything. They offered a privacy choice that had no
  effect, and suggested tracking and emails that the published policies say do not exist.
- **Decision:** one sentence replaces both: "We don't send marketing emails, and we don't use analytics or advertising cookies."
- **Checked:** no analytics package or script in the frontend; emails are only about orders, bookings, payments, appeals, alerts
  and signing in; the Privacy and Cookie Policies say the same.
- **Options rejected:** keep the switches (misleading); build them (there is nothing to switch).
- **Consequences:** whoever adds analytics or marketing emails changes this sentence and both policies in the same change, and
  adds an opt-in choice that is saved on the server. This includes Vercel Web Analytics, named in earlier decisions for after launch.
- **How to reverse:** revert the change; no data changed.
- **Related documentation:** `docs/legal/{PRIVACY_POLICY,COOKIE_POLICY}.md`, `docs/Production/frontend-next/views/PrivacyAndSecurity.md`.
  Tests: `frontend-next/test/privacy/privacyLanguage.test.tsx`.

### 2026-12-31 — My business reminds owners who are not on the map

- **Status:** Accepted (owner, 31 Dec 2026: "Build the reminder"). The "I sell online only" button is an addition: Proposed
  (owner to confirm).
- **Decision owner:** Project owner
- **Problem:** the live map was empty: the public businesses had no map location, and nothing told their owners.
- **Decision:** a card on My business for each business customers can see that has no location. It opens the map in the
  business's details. "I sell online only" hides it for that business on that device, so it does not nag shops without a place.
- **Also fixed:** "Use my location" put the pin in central Addis Ababa when the browser refused. It now sets nothing and says so.
- **Options rejected:** a required location (online shops have none); setting it from the address text (guesses are often
  wrong); a push notification (too much for a one-time task).
- **How to reverse:** remove `MapReminder` from `frontend-next/views/MyBusiness.tsx`; no data changed.
- **Tests:** `frontend-next/test/business/myBusiness.test.tsx`, `frontend-next/test/map/locationPinPicker.test.tsx`,
  `backend/test/db/businessOverview.db.test.js`.

### 2026-12-31 — Emails go through the Gmail API

- **Status:** Accepted (owner, 31 Dec 2026: "Build Gmail sending"). Trying Gmail before Resend, and the separate Google project,
  are Proposed (owner to confirm).
- **Decision owner:** Project owner
- **Problem:** Render's free plan blocks SMTP ports 25, 465 and 587, so sign-up codes, password resets and order emails are
  expected to fail (TD-031).
- **Decision:** send over HTTPS with the Gmail API and the `gmail.send` scope, which can send but not read the mailbox. A separate
  Google Cloud project keeps this permission away from "Sign in with Google". No new package.
- **Limits:** about 500 emails a day; a password change on that Gmail account stops sending until a new permission is created.
- **Options rejected:** Resend, Brevo and similar (need an own domain to reach other people reliably); a paid Render plan (costs money).
- **Paid option later:** an own domain with Resend, for more emails and a professional sender address.
- **How to reverse:** remove the `GMAIL_*` variables in Render; the earlier providers are used again.
- **Sources:** https://render.com/docs/free, https://developers.google.com/identity/protocols/oauth2,
  https://developers.google.com/workspace/gmail/api/auth/scopes, https://support.google.com/mail/answer/22839
- **Tests:** `backend/__tests__/gmail.test.ts`, `backend/__tests__/mailer.test.ts`.

### 2026-12-31 — My business reminds owners to choose their type

- **Status:** Accepted (owner, 31 Dec 2026: "remind owners to choose their business type"). The form it takes is Proposed
  (owner to confirm): a card inside the app, no message.
- **Decision owner:** Project owner
- **Problem:** Search finds businesses by type, but none of the public businesses found on the live site had one. Only the edit form asked.
- **Decision:** a card on My business for each business customers can see that has no type. It opens the type picker and goes
  away once a type is saved. It has no hide button, because every owner can choose: a type that is not listed can be typed in.
- **Options rejected:** a push notification or email (too much for a one-time task, as for the map reminder); setting the type
  from the category or the name (a guess can be wrong, and the owner's words are public).
- **How to reverse:** remove `TypeReminder` from `frontend-next/views/MyBusiness.tsx`; no data changed.
- **Tests:** `frontend-next/test/business/myBusiness.test.tsx`.

### 2027-01-01 — Gift card emails in the buyer's language

- **Status:** Accepted (owner, 1 Jan 2027: "translate the gift card emails to Amharic"). Keeping the language with the order is
  Proposed (owner to confirm).
- **Decision owner:** Project owner
- **Problem:** The server did not know which language a buyer uses. The code is emailed later, when the business confirms the
  payment, so the buyer's browser is no longer there to ask.
- **Decision:** the buying window sends the language in use; `en` or `am` is kept in `orders.buyer_language` (migrate148) and all
  four emails about a gift order are written in it. Without one (older orders) they are in English. The language is
  not sent to the seller's app with the order and is cleared when the buyer deletes their account. The texts are in
  `backend/lib/giftEmails.ts`, not in the translation workbook, which only feeds the website.
- **Options rejected:** both languages in every email (long, and the code is harder to find); the browser's `Accept-Language`
  (many people use the app in Amharic on an English phone); a language setting on the account (guests have no account).
- **How to reverse:** pass `'en'` in `emailGiftBuyer` (`backend/routes/directOrders.ts`); the column can stay or be dropped.
- **Tests:** `backend/__tests__/giftEmails.test.ts`, `backend/test/db/giftCards.db.test.js`, `frontend-next/test/gifts/giftLanguage.test.tsx`.

### 2027-01-01 — All customer order emails in the customer's language

- **Status:** Accepted (owner, 1 Jan 2027: "translate the other order emails to Amharic"). How the language reaches the server is
  Proposed (owner to confirm). Extends "Gift card emails in the buyer's language" above.
- **Decision owner:** Project owner
- **Problem:** The other 30 or so customer emails were English only, and only gift orders kept a language.
- **Decision:** the app sends `X-App-Language` with every order, booking and request, from the language on screen; all of them keep it in
  `orders.buyer_language`. Dates stay in the Gregorian calendar on the 24-hour clock in Addis Ababa time, as on the website.
- **Not included:** emails to sellers. A seller has no order language, so their account would have to remember one.
- **Options rejected:** a language field in each of the 18 order forms (easy to forget in the next one); the browser's `Accept-Language`
  (many people use the app in Amharic on an English phone).
- **How to reverse:** return `'en'` in `inBuyerLanguage` (`backend/routes/directOrders.ts`) and in the reminder; nothing stored needs to change.
- **Tests:** `backend/__tests__/orderEmails.test.ts`, `backend/test/db/orderEmailLanguage.db.test.js`, `frontend-next/test/orderLanguageHeader.test.ts`.

### 2027-01-01 — Seller emails in the seller's language

- **Status:** Accepted (owner, 1 Jan 2027: "translate the seller emails to Amharic"). Keeping the language with the account is
  Proposed (owner to confirm). Extends "All customer order emails in the customer's language" above.
- **Decision owner:** Project owner
- **Problem:** A seller is away when an order arrives, and nothing said which language they use. The buyer's language is not theirs.
- **Decision:** the account keeps `en` or `am` in `users.language` (migrate151). The app saves it (`PUT /api/auth/language`) when a
  signed-in person has chosen a language on that device, or when the screen is already in Amharic and the account has none. English by
  default on another computer does not replace Amharic. With a choice on two devices, the one used last counts. It is shown only to the
  person, is in their data download and is cleared when the account is deleted. NULL means English.
- **Not included:** notifications in the app and push messages (done the same day, see the next entry), sign-in codes and other
  account emails.
- **Options rejected:** the language of the buyer's order (the seller may not read it); both languages in every email (long); the
  language with the business (an owner with two businesses would set it twice); the browser's `Accept-Language` (many people use the
  app in Amharic on an English phone).
- **How to reverse:** return `'en'` in `memberEmail` (`backend/lib/memberEmail.ts`); the column can stay or be dropped.
- **Tests:** `backend/__tests__/sellerEmails.test.ts`, `backend/test/db/sellerEmailLanguage.db.test.js`,
  `frontend-next/test/languages/accountLanguage.test.tsx`.

### 2027-01-01 — Notifications in English and Amharic

- **Status:** Accepted (owner, 1 Jan 2027: "translate the in-app notifications to Amharic"). Saving both texts, and the language of
  phone messages, are Proposed (owner to confirm).
- **Decision owner:** Project owner
- **Problem:** the server saved each notification as finished English text, so the app could not translate it.
- **Decision:** a notification is saved in both languages: `title`, `body` (English) and `title_am`, `body_am` (migrate153). The app
  shows the one its screen is in. The phone message that goes with one is in Amharic when `users.language` is `am`, because a phone
  message is written before anyone opens a screen. What people typed is not translated.
- **Limits:** notifications saved before this have English only. An announcement the owner of a closing business wrote has only their text.
- **Not included:** Telegram messages, sign-in codes and other account emails.
- **Options rejected:** only the recipient's language (the list would not switch with the app, and would be mixed after a change);
  a key with its values, put into words by the app (every place that saves one and every older app would change together); translating
  the English by pattern when it is read (breaks when a text changes).
- **How to reverse:** show `title` and `body` in `notificationText` (`frontend-next/lib/notifications.ts`) and ignore `am` in
  `sendPushToUser` (`backend/routes/push.ts`). The columns can stay or be dropped.
- **Tests:** `backend/__tests__/notices.test.ts`, `backend/test/db/noticeLanguage.db.test.js`,
  `frontend-next/test/languages/notificationText.test.ts`.

### 2027-01-01 — Phone sign-up with Telegram and WhatsApp

- **Status:** Accepted (owner, 1 Jan 2027: "Build both channels"): both channels, email optional, off until the owner has
  tested them. **Proposed (owner to confirm):** everything under "How it works".
- **Decision owner:** Project owner
- **Problem:** many people in Ethiopia have a phone number, Telegram or WhatsApp but no email they use.
- **How it works:**
  - **Telegram:** "Log in with Telegram" shares the verified number. Free, no message sent.
  - **WhatsApp:** the person sends us a ready-made message, we answer with three numbers, and they tap the one on their screen.
    The owner was first told a code would be sent. Meta allows codes only in its paid authentication template, so no code is sent.
  - A number opens an account only through the app that made it. Date of birth, Terms, bans and two-factor sign-in apply as usual.
  - The sign-in number is private and separate from the public contact phone. An email can be added later as a way back in.
  - WhatsApp stops at 950 replies a month, below Meta's free 1,000; one phone is asked at most 3 times an hour, 6 a day
    and 12 a month; the last 30% is kept for numbers that have an account. When all are used, nobody can sign in with WhatsApp
    until the next month.
- **Known limits:** turning a flag off also stops sign-in for accounts made that way without an email. A person who hides their
  number behind a WhatsApp username cannot use WhatsApp. Buying a membership needs an email. A recycled number could open the
  earlier owner's WhatsApp account: asking again after 180 days without use is **not built** (`user_phones.last_used_at` is kept
  for it). On WhatsApp, a scammer who talks someone into sending
  the message and tells them which number to tap gets into that account (as with any code read out over the phone); someone who
  taps blindly lets them in 1 time in 3. Typing the number would stop only the second. Telegram does not have this weakness, so
  turn it on first.
- **Options rejected:** SMS codes (Firebase charges about $0.33 each for Ethiopia; local SMS about $0.03); WhatsApp codes (paid
  template); sending a code in a free WhatsApp reply (against Meta's rules); signing in on the message alone (a scammer's message
  sent by a victim would let the scammer in).
- **Paid option later:** WhatsApp replies beyond 1,000 a month (a payment card at Meta), or local SMS for people with neither app.
- **Before launch:** a lawyer reads the privacy text (new data, and Meta and Telegram as providers outside Ethiopia).
- **How to reverse:** turn both flags off. The header of `backend/db/migrate150.js` has the database steps.
- **Sources (read 1 Jan 2027):** https://core.telegram.org/bots/telegram-login, https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing.md,
  https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/authentication-templates/authentication-templates.md,
  https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids.md, https://cloud.google.com/identity-platform/pricing
- **Set-up:** `docs/operations/PHONE_SIGN_IN.md`. **Tests:** `backend/test/db/phoneAuth.db.test.js`,
  `backend/__tests__/phoneNumber.test.ts`, `frontend-next/test/phoneSignIn.test.tsx`.

### 2027-01-01 — Posts and About on the Business view of a profile

- **Status:** Accepted (owner, 1 Jan 2027: the idea for both buttons, then "Build step 1"). Points marked *Proposed* are for the owner to confirm.
- **Decision owner:** Project owner
- **Problem:** Personal had Posts and About; Business was one long page that showed one business at a time.
- **Decision:**
  1. **Posts** shows every business as its card in the Business feed: the same component and data (`ownerFeedCards` in `lib/feedBusiness.ts`),
     so it is what visitors see. The card opens the website, or the business's full page on the profile when it has none.
  2. A full page has its own address, `/profile/<person>?view=business&business=<id>`. Without `business` the cards show. Links from feed cards, the
     Businesses page, Search and post headers now name the business; before, they opened the owner's first one. "See full page" under About
     opens it under Posts.
  3. The cover and name on a feed card are links too, everywhere the card is used.
  4. **About** has two parts. About me: what the person wrote on Personal, and what the identity check covered. My Businesses: each business with its
     own contact, hours, legal details, return policy and reviews, one open at a time.
  5. *Proposed:* without an account only the businesses show, never the person (platform model decisions §7).
  6. *Proposed:* the owner sees a note on a business that others cannot see, or that only signed-in people can see.
- **Not included (next steps, not approved yet):** certificates and awards, a readiness checklist for the owner, checked certificates and earned
  rewards. The audit of 31 Dec 2026 advised against awards because they cannot be checked; the owner decides at the next step.
- **How to reverse:** revert the change; no data changed.
- **Related documentation:** `docs/product/SELLER_HANDBOOK.md`. Tests: `frontend-next/test/profile/businessTabs.test.tsx`.

### 2027-01-01 — Certificates, awards and a readiness checklist

- **Status:** Accepted (owner, 1 Jan 2027: the idea for About, then "start step 2"). Points 4 to 7 were proposed and the owner
  accepted them the same day ("Accept all four").
- **Decision owner:** Project owner
- **Problem:** the owner wanted About to show a person's certificates and awards, and how ready they are, legally and professionally. Certificates
  could be typed only on the older business form, and no page showed them.
- **Decision:**
  1. A person adds certificates and awards under About, on Personal and on Business. A table of its own, `owner_credentials`, because the older text
     columns are written whole by the browser: a later "checked" mark could not be trusted there.
  2. Every list says that Nodbusiness has not checked it. The issuer is required, for awards too. An expired certificate says so.
  3. A readiness checklist, for the owner only, says what each business still misses and links to the field. An individual seller is not asked
     for a legal name, trade license or tax number. The server sends only whether a value is there, never the value.
  4. Only people with an account see certificates and awards, and not after a block (platform model decisions §7).
  5. No photo of the certificate. Papers often show ID numbers, a face or an address. The certificate number and a link do the job.
  6. Visitors never see how ready a business is: a low score could read as a warning from Nodbusiness.
  7. The list warns 30 days before the last day of the trade license.
- **Rejected:** showing the older certificates and awards again without asking. They were written for a business page that no longer shows them, and
  may be hidden because its plan ended. They stay stored.
- **Sources:** LinkedIn licenses and certifications (name, issuer, dates, number, link). Proclamation 980/2016, amended by 1150/2019: a valid business
  license is needed to trade. Which work needs its own permit was not confirmed from an official text, so the list only says to ask the
  trade office. A lawyer should read the wording.
- **Also fixed:** About showed empty lines for education and no company for experience, because it read other field names than the form saves.
- **Known gap:** an admin can remove a false certificate only through the API; there is no button for it yet. (Closed 2 Jan 2027, next entry.)
- **Not included (step 3, not approved):** certificates checked by Nodbusiness, and earned rewards.
- **How to reverse:** revert the change; `DROP TABLE owner_credentials` once nobody needs the entries.
- **Related documentation:** `docs/product/SELLER_HANDBOOK.md`, `docs/backend/API.md`, `docs/legal/PRIVACY_POLICY.md`. Tests:
  `backend/test/db/credentials.db.test.js`, `frontend-next/test/profile/credentials.test.tsx`.

### 2027-01-02 — Rewards a business earns

- **Status:** Accepted (owner, 2 Jan 2027: the plan with the rules below, then "Build step 3A"). Points marked *Proposed* are for the owner to confirm.
- **Decision owner:** Project owner
- **Problem:** certificates and awards are the person's own word. The owner wanted rewards that Nodbusiness itself can stand behind.
- **Decision:**
  1. A business, not a person, earns: **First 10 customers**, **50 customers**, **100 customers** (that many different customers with a completed
     order), and **Highly rated** (average of 4.8 or more, from at least 10 reviews).
  2. Nobody can type them in, buy them or ask for them. They are counted once a day (job `business-rewards`) and go away when the numbers drop.
  3. Each customer counts once. The owner, seed and demo accounts, and orders that are not completed now (refunded, cancelled) do not count.
  4. They show on the business card and under About, My Businesses, with the rule. Only the owner and admins see the numbers and the progress.
  5. An admin can take a reward away or give it back, and remove a false certificate. A reason is required and the owner gets it.
  6. *Proposed:* guests do not count, because nothing tells two guests apart.
  7. *Proposed:* the card shows one short text (the customer level, or else Highly rated) in the row of the stars, so every card keeps one height.
- **Known limits:** friends can still place fake orders; an admin can only remove the reward afterwards. A class, school place or gift card that stays
  "paid" and never becomes "completed" does not count, the same as for reviews.
- **Rejected for now:** rewards for fast replies and on-time delivery (Airbnb and Etsy have them): we do not record who cancelled an order, and have no
  reliable record of on-time delivery. A "Verified business" badge: it would say more than we checked.
- **Sources (read 2 Jan 2027):** https://www.airbnb.com/help/article/829 (4.8), https://help.etsy.com/hc/en-us/articles/4403058372503 (4.8, a minimum of orders).
- **Not included (step 3B, not approved):** certificates and licenses checked by Nodbusiness; a lawyer first (DECISIONS 2026-12-31).
- **How to reverse:** revert the change; the header of `backend/db/migrate154.js` has the database steps. Counts can be made again from the orders.
- **Related documentation:** `docs/product/SELLER_HANDBOOK.md`, `docs/backend/API.md`. Tests: `backend/test/db/businessRewards.db.test.js`,
  `frontend-next/test/profile/rewards.test.tsx`.

### 2027-01-02 — No Vercel previews for automated branches

- **Status:** Accepted (owner, 2 Jan 2027: "Open & merge when green")
- **Decision owner:** Project owner
- **Context:** the free plan allows 100 deployments in 24 hours, previews included. On 1 Jan 2027 about 55 previews were built
  and Vercel refused the live website's update three times. Almost every pull request comes from a `claude/` branch.
- **Decision:** `frontend-next/vercel.json` turns off Git deployments for `claude/**`, `ccr-*` and `dependabot/**`. A branch whose
  name ends in `-preview` still gets one, and so does any other branch. This changes "Pull request previews stay on" in the
  entry of 2026-12-22; `main` stays as decided there.
- **What is lost:** no clickable preview for most pull requests. CI still builds the website and runs the browser tests.
- **Options rejected:** Vercel's "Ignored Build Step", for example to build only when website files change (Vercel counts a
  cancelled build as a full deployment); all previews off; Vercel Pro (costs money).
- **How to reverse:** remove those lines from `frontend-next/vercel.json` and `frontend-next/test/vercelConfig.test.ts`.
- **Source (read 2 Jan 2027):** Vercel docs, "Git configuration" (`git.deploymentEnabled`) and "Project settings" (Ignored Build Step).
