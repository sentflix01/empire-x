# Nodbusiness — Frontend Component Conventions

> Standards for building components in `frontend-next/`.
> Follow these so any developer can read, contribute, and extend without asking questions.
> Last updated: 2026-12-30

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| UI | User Interface |
| UX | User Experience |
| API | Application Programming Interface |
| SSR | Server-Side Rendering |
| CSR | Client-Side Rendering |
| JSDoc | JavaScript Documentation — inline code documentation standard |
| ARIA | Accessible Rich Internet Applications — HTML accessibility attributes |
| JWT | JSON Web Token |
| URL | Uniform Resource Locator |
| CSS | Cascading Style Sheets |
| DRY | Don't Repeat Yourself |
| PR | Pull Request |
| A11y | Accessibility (short form) |
| WCAG | Web Content Accessibility Guidelines |

---

## Component Standard

Every component should satisfy all of these:

- [ ] **TypeScript** — no `any`, no `@ts-nocheck` unless absolutely unavoidable and documented
- [ ] **Accessible** — keyboard navigable, ARIA labels on interactive elements, color contrast AA minimum
- [ ] **Responsive** — works on mobile (375px) and desktop (1440px)
- [ ] **Server/Client aware** — Server Component by default; add `'use client'` only when needed
- [ ] **Documented** — a JSDoc comment on complex props or non-obvious behavior

---

## File Structure

Grouping rule: one folder per feature area; `ui/` holds shadcn/ui primitives;
app-wide pieces sit at the top level. Folders as of 2026-12-05 (re-list with
`ls frontend-next/components`):

| Folder | Holds |
|---|---|
| `layout/` | `AppLayout.tsx` (sidebar, header, socket) and navigation |
| `feed/`, `suggestions/`, `friends/` | Posts, stories, feed lists, follow suggestions, friends |
| `product/`, `products/`, `marketplace/` | Product forms, barcode scanner, marketplace product cards |
| `checkout/`, `orders/`, `rooms/` | Cart and checkout, request pricing and business rating prompts, room booking |
| `business/`, `showroom/`, `subscription/` | Business type picker, showroom builder/sections, tier gates and upgrade prompts |
| `profile/`, `settings/`, `auth/` | Profile header/avatar/ticker, settings, MFA challenge and sign-in prompts |
| `messaging/` | Conversations and message bubbles |
| `map/` | Leaflet map, clusters, ProfilePeek |
| `analytics/`, `devops/` | Seller charts and stats; DevOps Ops Copilot |
| `ai/` | AI assistant markdown rendering |
| `landing/`, `brand/`, `promo/`, `seo/` | Landing page and demo button, logo and brand videos, promo videos and guide (`lib/promoAssets.ts`), JSON-LD |
| `i18n/`, `pwa/` | Language picker; service-worker registration |
| `ui/` | shadcn/ui components (Button, Input, Dialog…) |
| top level | `AiAssistant`, `ProtectedRoute`, `PushPermissionBanner`, `ErrorBoundary`, `PageGuide`, … |

There is no `tasks/` folder (tasks and gigs are not built).

---

## When to Use `'use client'`

Add `'use client'` at the top only when the component:
- Uses React hooks (`useState`, `useEffect`, `useContext`, etc.)
- Uses browser APIs (`window`, `document`, `localStorage`)
- Handles user events (`onClick`, `onChange`)
- Uses third-party client-only libraries (Leaflet, Recharts, Socket.IO)

If a component only renders static markup or fetches data via server functions — keep it a Server Component.

---

## State Management Patterns

| State type | Where it lives | How to access |
|---|---|---|
| Auth (user, isAuthenticated) | `AuthContext` | `useAuth()` |
| Cart | `CartContext` | `useCart()` |
| Server data (products, posts, etc.) | TanStack Query | `useQuery`, `useMutation` |
| UI state (modal open, tab active) | Local `useState` | Keep it local |
| Theme | `next-themes` | `useTheme()` |
| URL state (search, filters) | Next.js `useSearchParams` | `useSearchParams()` |

Never put server data in React context. Use TanStack Query for anything fetched from the API.

---

## Data Fetching Pattern

```tsx
// In a Server Component — preferred for initial page data
// Next.js 16: params is a Promise
import { notFound } from 'next/navigation';

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/api/products/${id}`);
  if (!res.ok) notFound();
  const product = await res.json();
  return <ProductDetail product={product} />;
}

// In a Client Component — for dynamic/user-specific data
'use client'
function MyOrders() {
  const { data: orders, isLoading } = useQuery({
    queryKey: ['orders'],
    // import { entities } from '@/lib/api/entities';
    queryFn: () => entities.Order.filter({ buyer_id: user.id }),
  })
  if (isLoading) return <Skeleton />
  return <OrderList orders={orders} />
}
```

---

## Naming Conventions

| Thing | Convention | Example |
|---|---|---|
| Component files | PascalCase | `ProductCard.tsx` |
| Page files | `page.tsx` (App Router) | `app/(app)/marketplace/page.tsx` |
| Hook files | camelCase `useX` | `useCollapse.ts` (`use-debounce.ts`, `use-mobile.tsx` are shadcn/ui generator output; don't add new kebab-case hooks) |
| Context files | PascalCase + Context suffix | `AuthContext.tsx` |
| Utility files | camelCase | `generateInvoice.ts` |
| CSS classes | Tailwind utilities only | No custom CSS unless truly necessary |
| Theme colours | Semantic tokens (`bg-card`, `text-muted-foreground`, `bg-primary`) | Define new tokens in `app/globals.css` `@theme`; see [Engineering Standards](../ENGINEERING_STANDARDS.md#theme-tokens-and-tailwind-v4) |

---

## Accessibility Checklist

Before marking a component done:

- [ ] Buttons have descriptive `aria-label` if icon-only (e.g., `aria-label="Open cart"`)
- [ ] Images have meaningful `alt` text (or `alt=""` for decorative images)
- [ ] Form inputs have associated `<label>` elements
- [ ] Error messages are associated with their input via `aria-describedby`
- [ ] Modals/dialogs trap focus and close on Escape key (shadcn/ui Dialog handles this)
- [ ] Color is not the only indicator of state (also use text or icon)
- [ ] Interactive elements are reachable by Tab key
- [ ] A button with visible words has a name that contains them (WCAG 2.5.3 Label in Name): if it has an
      `aria-label`, start it with the visible words, and keep a `{' '}` between words in separate elements so
      they don't run together (the floating "Page Guide" and "AI Assistant" buttons, DECISIONS 2026-12-26, "Floating help and assistant buttons say the words they show")
- [ ] A button that opens and closes a panel keeps one name and says its state with `aria-expanded`

---

## Common Patterns

### Loading state
```tsx
if (isLoading) return (
  <div className="space-y-3">
    {[1,2,3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}
  </div>
)
```

### Empty state
```tsx
if (!items?.length) return (
  <div className="text-center py-16 text-muted-foreground">
    <Package className="w-12 h-12 mx-auto mb-3 opacity-30" />
    <p className="font-medium">No products yet</p>
    <p className="text-sm">Be the first to list a product</p>
  </div>
)
```

### Error state
```tsx
if (error) return (
  <div className="text-center py-8 text-destructive">
    <p>Failed to load. <button onClick={() => refetch()}>Try again</button></p>
  </div>
)
```

### Toast notifications
```tsx
import { toast } from 'sonner'

// Success
toast.success('Product created!')

// Error
toast.error('Failed to save. Please try again.')

// With action
toast('Order placed', {
  action: { label: 'View', onClick: () => router.push('/orders') }
})
```

### Promo video
```tsx
import PromoVideo from '@/components/promo/PromoVideo'
import { PROMO } from '@/lib/promoAssets'

// The frame needs a size; the clip fills it (object-fit: cover).
<PromoVideo clip={PROMO.landing} className="aspect-[9/16] w-full" description="What the clip shows" />
```
The poster paints first. The video loads only when the frame is a quarter
visible and never with reduced motion or Save-Data; a pause button is built in.

`<PromoGuide />` (or `variant="icon"`) is the "Watch how it works" button: it
opens the full guide in a modal player and downloads nothing until pressed.
`<PromoGuide video="builder" />` opens the builder video instead ("Build, edit &
sell your way": build a website from pieces, change any piece later with no
code, publish and sell). `variant="row"` is the full-width row; `meta` adds a
second line such as a length, but the landing page shows no lengths (owner,
22 Dec 2026). `variant="pill"` with `video` is the title of the landing hero's
video slider (`VideoSlider` in `components/landing/LandingContent.tsx`): four
silent real-app previews (`HERO_PREVIEWS` in `lib/promoAssets.ts`), ◀ ▶ arrows
active only where there is a video in that direction (a dimmed arrow is
`aria-disabled`, not `disabled`, so it keeps keyboard focus), swipe on phones
(only when the finger moves more sideways than up or down, so a page scroll
never changes the video), dots, and the WAI-ARIA carousel pattern (decision
2026-12-22).
Re-render clips with `node scripts/promo/render.mjs` after editing
`scripts/promo/scenes/` (decision 2026-11-11 in `project-brain/DECISIONS.md`).

### Distance controls
`components/ui/DistanceRange.tsx` is the full-width control (Search, Home map,
Nearby). `components/ui/DistanceStepper.tsx` is the compact one for a toolbar:
−, the distance, +, with the slider and "Anywhere" in a popup behind the
distance. It takes its colours from its parent, so it can sit inside a pill (the
Business feed's "Near you"). + at 100 km goes to "Anywhere"; − leaves it for
`defaultKm`. Both report a change 400 ms after the last one. A non-modal popup
that the floating buttons would cover sets `data-hides-launchers`.

### Feed banner slider
```tsx
import FeedBanner from '@/components/feed/FeedBanner'

<FeedBanner getStartedHref={isGuest ? '/register' : user?.has_business === false ? '/showroom/create' : null} />
```
`FeedBanner` loads the slides that are on (`GET /api/banner-slides`) and shows
`BUILT_IN_SLIDES` (`lib/bannerSlides.ts`) while they load or if the request
fails. `BannerSlider` moves to the next slide every `SLIDE_MS` (6 s) and loops;
it waits while a pointer or the focus is on it and while it is off screen, and
stops for good once a person uses the arrows, a dot or a swipe, or opens a video.
The button beside the arrows (WCAG 2.2.2) stops only the slides: the slide shown
stays and its video plays on. It is remembered on the device
(`nodbusiness_banner_paused`) until play is pressed. A tap on an uploaded video
stops it, and the slides with it, or plays it again. A double tap, or ▶ with the
title (also for YouTube), plays the full video with sound on the whole screen; the
player window shows it where the browser refuses. An
uploaded clip plays muted in the banner, and so does a YouTube slide: a muted
`youtube-nocookie.com` player loads over its thumbnail while the slide is shown and
at least half the banner is on screen; its taps are YouTube's own (decision
2026-12-30). YouTube's player can
also be used in place, which stops the sliding. Reduced motion
or Save-Data: thumbnails only, no sliding.
One card for every slide (decision 2026-12-31): the video in a 16:9 frame (at least
200 px tall), then one row with Get Started and the arrows, counter and pause.
Get Started is for guests and people without a business (`getStartedHref`; null
hides it). The title is on an uploaded video, top right, in the blue space above
the clip. YouTube allows nothing in front of its player, so there the title is
under the row, or in the row when the card is 512 px or wider. On narrower cards
an uploaded video is 42 px higher, so every slide has the same height. Dots for up
to 6 slides on the wider card when none is from YouTube, otherwise a counter. `e2e/feed-banner.spec.ts` checks
this on every slide.
The built-in clips are 960×360 cuts of the landing videos: remake them with
`bash scripts/promo/banner-clips.sh` and bump the version in their names
(decision 2026-12-27). Admins manage the slides in Admin → Banner slides
(`components/admin/BannerSlidesPanel.tsx`): drag or ↑ ↓ to reorder, a switch per
slide, Remove for their own slides only. Uploaded videos need `media-src` in
`lib/csp.ts` (the API and Supabase Storage).

The shared `Dialog`, `Sheet` and `AlertDialog` are `aria-modal="true"`: while
one is open, `app/globals.css` hides the floating Page guide and AI buttons, so
nothing covers the dialog's controls. A custom modal should set it too.

### Quick actions button
`QuickActions` (rendered by `AiAssistant`) is the round **+** button for signed-in people and its menu: a modal
dialog with links, and the Page guide. An action that finishes on another page leaves a request with
`requestPageAction()` (`lib/quickActions.ts`) and the page takes it with `usePageAction()`: the post box on the feed,
New message in Messages. Entries are links, so `useUnsavedWarning` still asks before unsaved changes are lost.
Entries that depend on the owner's businesses (story, products/services, site) read
`GET /api/businesses/mine/overview` when the menu opens and ask which business when there are several. Links it uses:
`/showroom/<site>?view=visitor` (`ShowroomView` without the owner tools) and `/showroom/create?edit=<id>&section=<type>`
(`ShowroomCreate` opens that section once). Orders is in `AppLayout`'s top bar.
Both lists are sorted by the measured width of their words when the menu opens (`byWidth`), shortest first.
`AppLayout` shows selling tools only with `ownerTools` (signed in, `has_business` not false). A page that needs a
business is wrapped in `components/business/OwnerPage.tsx`, which shows `StartBusiness` to anyone without one.
Decisions 2026-12-30, 2026-12-31 and 2027-01-01.

The floating buttons (+, Page guide, AI Assistant) and the menu's ✕ share `LAUNCHER_RING` (`lib/launcherStyle.ts`): a
4 px white ring outside the blue and a soft blue glow. They stand 72 px apart, so the rings never touch.

### Studio: Feed Spotlight and colours
`FeedSpotlightPanel` (settings) and `FeedSpotlightPreview` (live card) open
together as a dialog from Studio's More menu: side by side from 768 px, preview
pinned on top on phones. The owner chooses any section the strip can draw
(`SPOTLIGHT_TILE_TYPES` in `lib/spotlight.ts`) and orders the tabs with ↑ / ↓;
`chosenSlides()` says which choices show and which are still empty. Nothing is
saved until **Save** (fixed footer with Cancel); Esc or ✕ with unsaved changes
asks Save / Discard / Keep editing. Without a saved site the choice is kept in
Studio and sent with the next draft or publish. The strip (`BusinessSpotlight`) draws only
sections that produce cards: a section "has content" exactly when
`spotlightTiles` returns a card. It keeps the active tab by section and
reports what it drew (`onShownChange`), so the preview header always agrees.
On Studio's template step every template card's strip shows every section the
sample uses as a tab, once, except what the card already shows
(`ON_CARD_TYPES`: top section, contact, social links, map); a sample section
still to fill is a dashed tab (`templateSpotlightTabs` in
`lib/templateFeedPreview.ts`, DECISIONS 2026-12-15). Every such tab type can
also be chosen for a real card. On those template cards only the tab row and
the strip's arrows and dots work (`displayOnly`); the rest of the card is
`inert`, and a click there selects the template.
When a live site is edited, Studio keeps unpublished changes per site
(`…:edit:<id>`) with the live version they started from. On return it shows
"Not live yet" (Discard) or "Updated elsewhere" (Use my older changes / Keep
live version).
`StyleMenu` has the colour presets plus **Your colours**: two colour pickers
with hex fields and "Use one colour"; the site's current colours always show as
selected (a preset or the Custom swatch). Light colours stay readable: the site
darkens them behind white text with `fillForWhiteText` (`lib/contrast.ts`).

`WebsiteHistoryDialog.tsx` (flag `website_history`, Step 14) opens from Studio's More menu for a saved website: the kept
versions, a view-only `BuilderPreview` of the chosen one, Restore and Delete. It never changes the live site: Restore hands
the version to `ShowroomCreate`, read by `lib/websiteHistory.ts` as the live site is, as one Undo step.
A note above Restore says when the business's plan does not cover the version (`planShort`), and how many of its photos did
not load. Neither stops Restore; Update checks the plan.

### Studio: editing from the Live preview
With the flag `studio_preview_editing` (DECISIONS 2026-12-17), `ShowroomCreate`
passes `editing` to `BuilderPreview`, which wraps each section in
`PreviewSectionFrame`: an outline on hover, focus or when chosen, and a
`role="toolbar"` with Edit, Move up, Move down, Add a section below (a popover
of the sections not on the page, grouped as in `SectionsPanel`) and Delete,
which asks first with `ConfirmDialog`. The added contact block and the footer
have no frame; without `editing` (full-screen preview) there are no toolbars.
Choosing a section in the preview outlines it in `SectionsPanel`
(`selectedKey`) and scrolls the form to it; choosing a row name in the list
(`onSelect`) scrolls the preview to it. "Hide form" in the preview header
(computer and tablet, remembered in `nb_studio_form_hidden`) hides only the
form; Edit then opens that one section's `BuilderForm` beside the preview
("Edit: …", Esc or ✕ closes it and focus returns to Edit). On a phone Edit
switches to the Edit tab at that section. With `studio_form_hidden_default`
(Step 13, DECISIONS 2026-12-21) the form starts hidden until the owner chooses:
`readFormChoice` gives their saved choice or null, read before the first draw.
Never scroll to `builder-section-<key>` directly: the form may not be on screen.
Open a section through `previewEditHandlers.onEdit`. `PageHint` is the one-time
strip above the preview for owners who start that way (`nb_studio_page_hint_seen`):
"Got it", "Show form" or a first change on the page counts as seen.
With `studio_show_problems`, `publishStops` and `emptyFields`
(`lib/studioTodo.ts`) say which field is left: `openPlace` puts the focus in it
when Publish stops, and `LeftToDo` ("% filled" in `SectionsPanel`) lists them.
A new rule that stops publishing needs a kind there too, or owners only get the message.

With the flag `studio_inline_text` (DECISIONS 2026-12-18) the frame also
lets owners type on the page. The page is still drawn by `SectionRenderer`,
unchanged: after each render `markInlineFields` (`lib/inlineTextFields.ts`)
finds the element that shows each plain text field's words
(`inlineTextFields`: text and multi-line fields whose rule is text, with words
in them) and marks it `data-inline-field`. A click there (caught before the
page's own action, so a button's words do not act) opens
`InlineTextEditor`: a textarea placed over the element with its computed
lettering, size, colour and padding, while the text underneath is hidden
(`data-inline-editing`, `app/globals.css`). Each change calls `updateField`,
the same as the form, so the form, the preview and Undo follow. Enter (Ctrl+
Enter for multi-line), blur or a click elsewhere keeps it; Esc puts the old
words back and Undo where it stood when the box opened (`onTypingStart`,
`onFieldRevert`), so no empty or cancelled Undo step is left. Words the page shows differently from the field (shortened or
joined with other text) are not marked and change in the form.

With the flag `studio_inline_photos` (DECISIONS 2026-12-18, part 2) each
photo of the chosen or pointed-at section gets `InlinePhotoControls`: Change
photo and Remove in the photo's top-left corner, moved down below the
section's toolbar or an item's toolbar when one covers that corner (a phone,
a narrow card); on a photo narrower than 220 px (`COMPACT_PHOTO_WIDTH`) Change
photo shows its icon only, keeping its name as `aria-label` and `title`. `photoSlots`
(`lib/inlinePhotos.ts`) lists the section's own image fields and the image
fields of its list entries; `findPhotoElements` finds the `<img>` showing each
(also through the image optimizer's `/_next/image?url=` address). Change
photo uses `photoFileProblem` (shared with `PhotoField`) and `uploadFile`;
Remove asks first with `ConfirmDialog`. A list photo is saved by replacing
only that entry (`slotValue`). Using either button chooses the section, so the
buttons stay while the file picker or the question is open. Keyboard: choose
the section by its name in the Sections list, then Tab to the buttons.

With the flag `studio_inline_items` (part 3) `inlineTextFields(…, true)`
also lists the words of each list entry (`items.0.price`: list, entry, field;
plain text sub-fields only). `markInlineFields` gives entries with the same
words (two items at 500 ETB) their own elements, in page order, and a change
is saved by replacing only that entry (`slotValue` in `lib/inlinePhotos.ts`).
The typing box is named after the entry, for example "Price (Scarf)".

With the flag `studio_inline_list_items` (Step 3) each list item on the page
gets a small toolbar, `components/showroom/studio/InlineItemControls.tsx`:
Move earlier, Move later, Copy and Delete (a `ConfirmDialog` first). The frame
finds each item with `findItemElements` (`lib/inlineListItems.ts`): the
elements that show the item's words and photo, widened to the largest box that
holds nothing of another item or of the section's heading. Items with nothing on
the page are left out. `moveItem`, `copyItem` and `removeItem` build the new
list, which Studio saves through `PreviewEditing.onListChange` as its own Undo
step. A toolbar shows on the item pointed at or tapped and on keyboard focus,
the focus follows the item after a move, and a `role="status"` line says what
changed. Studio passes `lockedLists` (sections whose list comes from an enabled
data source) so those get no buttons. The photo buttons of a narrow card move
below the item toolbar.

"Add item" (part 2) sits under the last item found (`data-item-add`). It adds
`emptyItem(sectionKey)` and calls `PreviewEditing.onOpenItem`, which opens the
section where it is filled in (the form, the one-section panel when the form is
hidden, or the Edit tab on a phone) and focuses the new item's first field
(`[data-item-card="n"]`); while that is pending the form's and the panel's own
first-field focus step aside. In `BuilderForm`, each list item card has Move up,
Move down and Copy under its remove button (same flag); they save through the
optional `onListChange` prop (Studio: its own Undo step), else `onChange`.
Checked in part 3 on a phone (tap shows the toolbar, 32 px buttons, toolbars
stay on screen) and with the keyboard only (Tab reaches each item toolbar, a
focused toolbar is fully shown, focus stays with the moved item, moves are
announced in the status line).

With the flag `studio_item_drag` (Step 8, DECISIONS 2026-12-20) the toolbar of a
list with two or more items starts with a grip (`data-item-grip`, hidden from
screen readers, which use the move buttons). `startItemDrag` in
`lib/previewItemDrag.ts` follows the pointer: the item is dimmed, a drop line
(`data-item-drop-line`) shows before or after the nearest item (`itemGapAt`:
side by side in a row, above or below between rows), and the preview scrolls
near its edges. Letting go saves `moveItemBefore(list, from, before)` as one Undo
step and the status line says the new place; Esc cancels. On a touch screen
(part 2) the item lifts only after the finger rests on the grip for
`ITEM_HOLD_MS` (300 ms) within `ITEM_HOLD_SLOP` (8 px); a finger that moves
first scrolls the page and nothing happens. Once lifted, a non-passive
`touchmove` on the window stops the page scrolling under the finger; this only
works because each grip keeps its own non-passive `touchmove` listener from the
start (browsers decide at touch start whether a touch can block scrolling). The
long-press menu and text selection are held back, the edges scroll the preview
only after the pointer has moved `ITEM_SCROLL_AFTER` (16 px), and the phone
layout, whose preview has its own scroll box, gets the grip too.

With the flag `studio_inline_settings` (Step 9, DECISIONS 2026-12-20) a section
with settings, fields with nothing to click on the page (`settingsFields` in
`lib/inlineSettings.ts`: switches, dates and opening hours), gets a Settings
button in its toolbar: `components/showroom/studio/SectionSettings.tsx`. It
renders the form's own `FieldControl` (exported from `BuilderForm`), so a field
looks, works and is checked as in the form, in a popover on computers and
tablets and in a bottom `Sheet` on the phone layout (`PreviewEditing.settingsSheet`).
A change goes through `PreviewEditing.onSettingChange`, which Studio saves like
a form change (quick repeats of the same field share one Undo step). The
toolbar drops the section's name on a section narrower than 448 px
(`@max-md:hidden`), so the extra button still fits on a phone.
Part 2: `InlineItemControls` takes `settings`, which the frame fills with a
`SettingsPanel` (exported from `SectionSettings.tsx`) holding the form's
`ItemField` for each of the item's settings (`itemSettingsFields`: the
catalogue product it sells with `ProductPicker` (part 3), choices, dates,
switches and labels; the "sell" and "lot" groups follow the
`farm-units` and `export-lots` flags as in the form). The fields get their own
ids (`preview-<list>-<n>-<field>`) so they never clash with the form's. A change
saves the whole new list through `onListChange` (one Undo step). An item toolbar
that is not shown takes no pointer events (`pointer-events-none` unless it is
the active item or has keyboard focus): two items' toolbars can sit in the same
place on a narrow grid. After a touch, the frame ignores the "mouse leave" the
browser sends for the finger, so the tapped item keeps its buttons, and the
first tap on an item of a section not chosen yet shows that item's buttons.

With the flag `studio_page_words` (Step 10, DECISIONS 2026-12-21) facts drawn
inside a longer line ("2019 · 85,000 km · Diesel", "Licence no. 4512") can be
typed over. Section renderers draw such lines with `FactsLine` and `ValueIn`
(`components/showroom/ValueText.tsx`) instead of joining strings. Inside
`BuilderPreview` with `PreviewEditing.pageWords`, `FactSpansProvider` makes them
draw each value in its own `<span data-fact>`, so the usual search
(`findTextElement`) finds it. Everywhere else, the published site included,
they draw the same single piece of text as before, so screen readers read the
line as one. Use them for any new line that joins an item's facts.
Part 2: words the page never shows are listed in `OFF_PAGE_WORDS` (by section)
and `OFF_PAGE_ITEM_WORDS` (by list) in `lib/inlineSettings.ts`; add a field there
when its section does not draw it. `pageWordFields` and `itemPageWordFields` put
those, and any filled words the page is not showing (the frame reads the marked
words after each render), in the section's or the item's Settings panel, where
the Words menu opens them (`SettingsPanel` takes `open`, `onOpenChange` and
`focusId`). Phones, emails and links of a section keep their own box on the page.
Typed words in a panel are wrapped in `HeldValue`: the preview's data arrives a
moment after the form's (`useDeferredValue`), so a controlled field fed by it
would lose quick keys. Item words save through `onSettingChange`, so quick typing
is one Undo step. An item's price for each choice (`choicePrices`) is in its
Settings too. `test/showroom/pageWordsGuard.test.tsx` keeps the lists true: it
draws every section and fails on a field with no way to change it on the page.

With the flag `studio_settings_beside` (Step 11, DECISIONS 2026-12-21) a
`SettingsPanel` given `beside` (`PreviewEditing.settingsBeside`, computers and
tablets) opens beside its section rather than below its button: on the left,
over the form column or the Sections list, level with the button. It is placed
against a virtual `PopoverAnchor` at the section's left edge, whose
`contextElement` is the button, so the panel moves when the preview scrolls in
its own box. `besidePlace` decides each time it opens and when the window
changes size: beside only when a whole panel (352 px, narrower on a narrow
window) fits between the window's edge and the section, otherwise below the
button as before. The panel carries `data-placement="beside"` or `"below"`.

### Studio: fields, save status and touch targets
`BuilderForm` text fields use `lib/builderFieldRules.ts` (the server's limits):
phone/email/link keyboards, a message under a wrong value once the owner leaves
the field, `https://` added to bare links, and counters for the name (120) and
description (1000). Fields are 16 px on phones (no iOS zoom). The top bar shows
one save status and a **Save draft** button (More menu on phones); Publish is
disabled with a spinner while working. `SectionsPanel` has a search box.
Buttons that add a section are named with `addSectionName(t, section)`, which
includes a Premium or Pro badge ("Add Big button Premium") so the name holds
the button's visible text (WCAG 2.5.3); keep a `{' '}` between the name and
the `TierBadge` so the text reads with a space.
With the flag `studio_section_drag` (DECISIONS 2026-12-18, Step 4) each row
of "On your page" also has a ⋮⋮ grip (`data-section-grip`, `aria-hidden`, not
in the tab order: the arrows are the keyboard way). `SectionsPanel` takes an
optional `onReorder(key, to)`; a pointer drag (mouse, pen or touch) shows a
drop line (`data-drop-line`), scrolls the list near its edges, cancels on Esc
and announces the new place. `lib/sectionOrder.ts` holds the order helpers.
On computers and tablets the same grip (`data-preview-grip`) starts each
section's toolbar on the Live preview (`PreviewEditing.onReorder(key, before)`);
`lib/previewSectionDrag.ts` runs that drag on the DOM: a fixed drop line
(`data-preview-drop-line`), scrolling of the preview's own scroll box near its
edges, Esc to cancel, and `data-dragging` on the moved frame. Studio passes no
`onReorder` to the preview on phones.
With `studio_add_missing_words` (Step 5) the chosen frame lists its empty
plain-word fields (`emptyTextFields`) as "Add …" chips (`data-add-word`). A tap
calls `PreviewEditing.onFieldStandIn` with `standInFor(label)` (the label plus
U+2060), then opens `InlineTextEditor` with `fresh` over the drawn stand-in:
empty, with the label as placeholder; Esc or an empty close calls
`onFieldRevert(key, '')`. Studio's draft autosave and publish payload run
`withoutStandIns` so a stand-in is never stored.
With `studio_inline_details` (Step 5 part 2) the frame marks each phone, email,
WhatsApp and social link it finds by address (`lib/inlineDetails.ts`:
`detailFields`, `findDetailElement`) with `data-inline-detail`. A click on one
is caught (the link is not followed) and opens `InlineDetailEditor`, a small
labelled dialog under it with the field rule's keyboard and `checkField`
message; a save calls `PreviewEditing.onDetailChange(key, value)` (Studio: its
own Undo step). Fields not on the page as a link (empty ones, the video link)
get "Add …" or "Change …" chips (`data-add-detail`). The chips sit in a row
(`data-add-chips`) below the section's content, in the page flow, so they never
cover it. The box is a modal dialog: Tab stays inside it. When a box closes,
focus waits for the page to redraw (Studio's preview data is deferred) and then
goes to the link, its chip, the first chip or the section's tools.
With `studio_words_menu` (Step 6) the section toolbar has a "Words" menu button
(`data-words-menu`, a Radix `DropdownMenu`). It is built when it opens, from
the section's localized fields in order: words marked on the page
(`data-inline-field`) open `InlineTextEditor` over them, empty words call the
"Add …" path, details open `InlineDetailEditor`, and words not drawn on their
own call `onEdit`. A box opened from the menu returns focus to its button. The
chosen entry's box opens in `onCloseAutoFocus`, once the menu has finished
closing: opened sooner, a quick Enter lost the box's focus to the closing menu
(Step 7).
The menu is `components/showroom/studio/WordsMenu.tsx`; `InlineItemControls`
takes an optional `words(index)` and puts one in each entry's toolbar, listing
that entry's words (`InlineField`s with its `index`). Each section frame is a
CSS container (`@container`): below 24rem the toolbar hides its visual section
name so it fits a 320 px screen, and an entry's toolbar never starts left of
the section.
Typing speed (Step 7, DECISIONS 2026-12-20): `BuilderForm` redraws a section's
fields only when one of its own values changes (`SectionFields` is memoised;
Studio passes handlers that never change). `BuilderPreview` keeps an unchanged
section's data object and memoises `SectionRenderer`. Each frame looks for its
words and links again only when its page was redrawn (a `MutationObserver` on
`[data-preview-content]`, a `display: contents` wrapper) or what it looks for
changed. Studio hands the chosen section over in `editing.selection`
(`lib/selectionStore.ts`), read with `useSyncExternalStore`, so choosing a
section redraws only two frames; `selectedKey` is used when no store is given.
Keep these props steady when adding to the preview: a new object or function
on every render redraws every section.
Browser tests: `e2e/studio-preview-editing.spec.ts` (on-page editing,
dragging list items with a mouse and a finger, section and item settings,
including the first tap on a phone and the bottom sheet, and Step 10's facts in a
line and words opened in Settings from the Words menu) and
`e2e/studio-typing-speed.spec.ts` (the speed guard), sharing `e2e/studio.ts`;
`e2e/studio-website-history.spec.ts` covers the history screen.
Small controls keep their size and get a 44 px invisible hit area with the
`.tap-target` utility (built into Switch, Checkbox, Radio, Slider and the
small/icon Button); never add `min-height` to every button.

