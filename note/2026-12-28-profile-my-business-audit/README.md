# Profile and My business audit, 28 Dec 2026

> Last reviewed: 2026-12-28

The owner asked for a page by page, section by section review before the split between **Profile** and **My business**
is built. No app code was changed. Everything ran on the local stack
(`note/2026-11-05-international-audit/scripts/local-stack.sh`) with made-up data: one owner with two businesses (one
with a published website and no plan), one buyer, three products, four orders. The database was restored afterwards.

## What was run

- 31 page states at phone width (375 px), as owner, as another signed-in user, and as someone without a business.
- Click-through tests of each edit path, plus a signed-out visitor, desktop width (1280 px) and Amharic.
- axe-core (WCAG 2.2 A and AA) on 8 pages.
- The cause of each finding was looked up in the code.

Not covered: production data, Safari, a screen reader, and rooms, tours, classes and deliveries with records in them.

## Findings

All were reproduced on the local stack unless the row says otherwise. Paths are under `frontend-next/`.

| # | Severity | Finding | Standard |
|---|---|---|---|
| PB-1 | High | **The Business tab in Edit Profile edits an old copy.** For an owner with two businesses it opens empty and its button says "Create Business Profile". A new name and description were saved with "Business profile saved ✓": the name appeared nowhere, the description appeared on the business page. The old copy fills any gap in a business (`views/Profile.tsx` `bizLogoUrl`, `bizCoverUrl`). `views/ProfileEdit.tsx`, `handleSaveBusiness`. | Nielsen heuristic 1 |
| PB-2 | High | **Edit on the Business view opens the personal form** (`views/Profile.tsx`, link to `/profile/edit`). The same page has a second Edit and a "Business settings" link that go elsewhere. | Nielsen heuristic 4 |
| PB-3 | High | **Products cannot be edited or added by form from the product list.** Clicking a product does nothing; the only links are Scan products and Bulk Import. Edit exists only on the public product page (`views/ProductDetail.tsx:177`), and the add form is linked from the personal profile. `views/BusinessInventory.tsx`. | ISO/IEC 25010:2023 functional suitability |
| PB-4 | High | **Orders of all businesses are mixed.** Second Cafe had no orders, but its page listed the four orders of E2E Seller Shop (`components/profile/BusinessProfile.tsx:72` filters by seller only). My business → Orders opens `/orders?tab=selling` without the business, and no order says which business it is for. Only the owner sees this. | Nielsen heuristic 1 |
| PB-5 | Medium | **Saving a business opens a different one.** After saving E2E Seller Shop the app opened `/profile?view=business`, which showed Second Cafe. `views/BusinessCreate.tsx`. | Nielsen heuristic 1 |
| PB-6 | Medium | **Payment accounts opens the top of a very long form.** The section was at 1,123 px on an 812 px screen after the link, 3,079 px after a direct load. | Nielsen heuristic 7 |
| PB-7 | Medium | **Leaving Edit Business loses changes without a warning.** The form is about 7,400 px long and has separate save buttons for details, delivery, booking hours and more. | Nielsen heuristic 5 |
| PB-8 | Medium | **A business has two names.** After renaming Second Cafe, My business showed the new name and the profile kept the website's name. The same applies to description, logo, cover and colour (`views/Profile.tsx`, `businessFields`). | Nielsen heuristic 4 |
| PB-9 | Medium | **Saving with no change adds sample sections** ("Shop our collection", "Featured Products") to a business that had none. Businesses made with the current form already have sections, so older records are the likely ones. `lib/businessSectionsOnSave.ts`. | Nielsen heuristic 5 |
| PB-10 | Medium | **View site on a hidden website says it "doesn't exist or has been removed"**, even to its owner, right after My business says the content is kept. | Nielsen heuristic 9 |
| PB-11 | Medium | **A link to a hidden business shows visitors another business of the same owner** without saying so (`views/Profile.tsx`, `linked ?? mergedBusinesses[0]`). | Nielsen heuristic 1 |
| PB-12 | Medium | **A Public business page asks visitors to sign in.** The form says anyone can open a public business "from a QR code or link … without an account". `/profile/<id>?view=business` shows "Sign in to view profiles", although `lib/publicPaths.ts` lists it as public. **Conflict for the owner to decide.** | Nielsen heuristic 2 |
| PB-13 | Medium | **Network opens Edit Profile**, not Friends (`components/profile/PersonalProfile.tsx`). | Nielsen heuristic 4 |
| PB-14 | Medium | **Coupons do not say they belong to every business.** They are stored per seller (`backend/routes/coupons.ts`) but opened from one business. | Nielsen heuristic 1 |
| PB-15 | Medium | **Low contrast in 3 places on the business page**, one of them the Personal / Business switch (axe `color-contrast`, serious). The other 7 pages had no axe findings. | WCAG 2.2 SC 1.4.3 |
| PB-16 | Medium | **One thing has many names:** Showroom / website / site; Products / Inventory; Plan and billing / Subscription; Business profile / Business details / Business settings. | ISO 9241-110 conformity with user expectations |
| PB-17 | Low | **Visitors read "My businesses"** above someone else's businesses. | Nielsen heuristic 2 |
| PB-18 | Low | **Analytics → Back goes to the personal profile**, also when opened from My business. | Nielsen heuristic 3 |
| PB-19 | Low | **The Activity tab holds only "Activity feed coming soon"**, for the owner and for visitors. | Nielsen heuristic 8 |
| PB-20 | Low | **Recent Orders shows the raw word `payment_reported`.** The Orders page shows proper labels. | Nielsen heuristic 2 |
| PB-21 | Low | **The two floating buttons cover content**, for example "Open analytics" and product status, until the page is scrolled. | Nielsen heuristic 8 |
| PB-22 | Info | **These pages are mostly English in Amharic** (My business 60 of 60 texts, Edit Profile 100 of 100, business form 99 of 99). Known: translations wait for the owner's translator. | ISO/IEC 25010:2023 inclusivity |

Works well and should stay: the "Waiting for you" list opens each task already filtered to its business, the badge
count, the business picker, and the "hidden from customers" explanation on My business.

## Status

**Fixed on 28 Dec 2026** (owner, "Fix misleading first"): PB-1, PB-2, PB-4, PB-5, PB-6, PB-10, PB-11, PB-13, PB-18,
PB-20. See `project-brain/DECISIONS.md`, "Profile and business buttons lead where they say". One part of PB-1 stays: the
older copy on the profile still fills a business's empty description, logo or cover. The other findings are open.

### Second pass, 28 Dec 2026

The owner asked for another full review before the pull request. The same 31 page states were captured again, with
clicks through every fixed path, 6 desktop pages, axe on 9 pages, the keyboard, and a stranger trying to read or change
someone else's business (refused; no private address, bank account or order was shown). Found and fixed:

| # | Severity | Finding | Standard |
|---|---|---|---|
| PB-23 | Medium | Edit on the Business view still opened the personal form for someone with only the older business details. Now `/profile/edit?tab=business`. | Nielsen heuristic 4 |
| PB-24 | Medium | The new Business tab hid the website editor from someone with a website but no business record. | ISO/IEC 25010:2023 functional suitability |
| PB-25 | Low | Three more "add a payment method" links opened the top of the long form (`views/ProductCreate.tsx`, `components/orders/RequestPricing.tsx`, `components/checkout/PurchaseModal.tsx`). | Nielsen heuristic 7 |
| PB-26 | Medium | When a business's details failed to load, its blank form could be saved over them. Save now waits for them. | Nielsen heuristic 5 |

Open: PB-27, Low: the edit form of someone else's business opens, and only saving is refused. Nielsen heuristic 5.

### The split, 29 Dec 2026

Built after "Build the clear split": PB-3, PB-7, PB-8, PB-9, PB-12, PB-14, PB-15, PB-17, PB-19 and PB-27 are fixed; PB-16
for Products, Plan and billing and My Coupons ("showroom", "site" and "website" still mix). PB-8 uses the
recommended answer, confirmed by the owner on 29 Dec 2026. PB-12 was already decided (platform model decisions §7.1 and §7.5). New, found on the way and fixed:

| # | Severity | Finding | Standard |
|---|---|---|---|
| PB-28 | High | On a phone the owner's Personal / Business switch wrapped behind the cover picture, so it could not be seen or tapped. `views/Profile.tsx`. Checked at 320, 360, 375, 430 and 1280 px. | WCAG 2.2 SC 1.4.10 |
| PB-29 | Medium | On a phone the product list cut names to one letter. `views/BusinessInventory.tsx`. | WCAG 2.2 SC 1.4.10 |

PB-21 is accepted by the owner (29 Dec 2026): the buttons stay and can be moved; they no longer flip. In Website texts the first field is now called
"Website headline". Open: PB-22 (translations).

## Where each thing should live (proposed, owner to confirm)

| Place | Purpose | Holds |
|---|---|---|
| Profile, Personal | You, as others see you | Photo, cover, name, headline, about, skills, posts, friends |
| Profile, Business | Your shop, as customers see it | Name, products, reviews, contact, one **Manage business** button (owner only) |
| Edit Profile | Change your own details | Personal details only |
| My business → Sell | Daily work | Orders, products, bookings, coupons |
| My business → How customers see you | Your public face | Business details, website |
| My business → Money | Getting paid and paying | Payment accounts, plan, analytics |
| My business → Talk | Customers | Messages |
| Account, Privacy | Sign-in and safety | Password, two-factor sign-in, visibility, data download |

## Proposed order of work

1. **Fix what misleads:** PB-1, PB-2, PB-4, PB-5, PB-6, PB-10, PB-11, PB-13, PB-18, PB-20.
2. **Fill the gaps:** PB-3, PB-7, PB-9.
3. **Build the split** in the table above: PB-14 to PB-17, PB-19, PB-21.

Nothing is deleted: details held only in the old copy (team size, awards, registration number and others) stay stored.

## Questions for the owner

- **PB-12:** may people without an account see a public business page? Recommended: yes for the business view of a
  business set to Public, still no for personal profiles.
- **PB-8:** which name wins when the business and its website differ? Recommended: the business name everywhere, with
  the website keeping its own headline.
