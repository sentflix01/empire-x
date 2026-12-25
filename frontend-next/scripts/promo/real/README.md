# Real app screens for the promo videos

The landing videos show the **real Nodbusiness app**. Since 14 Dec 2026 the
landing page plays three audience videos: `scenes/start.html` ("Get started",
anyone), `scenes/owner.html` ("For business owners") and
`scenes/customer.html` ("For customers"). The earlier `guide`, `builder` and
`story` videos stay in the repository and are no longer on the landing page. The motion is still the
engine's (`scenes/engine.js`): eased zooms, the gliding hand with tap ripples
and callouts, title cards and subtitles. Only the app screen is a picture: a
still of the real app, cross-faded or slid at the moment it changes
(`scenes/real.js`, `realShot()`).

Decisions: `project-brain/DECISIONS.md`, 2026-12-11 "Promo videos show the real app"
and 2026-12-14 "Three audience videos".

## Files

| File | What it does |
|---|---|
| `lib.mjs` | Phone (360 × 640 at 2x, so a still is the app screen 1:1 in scene units), sign-in, `capture()` with `snap` (PNG → WebP) and `mark` (where a tap lands, and the page's scroll position for slides). |
| `seed.mjs` | Demo data in the **local** database only (`@example.com` users, removed again at the end): Hanna and her friends, Dawit Fashion, Sara Bakery, three hotels near Bole with rooms, Abebe Store with products, Tana Guest House (rooms, no website yet). |
| `images.mjs` | Simple demo pictures (emoji on a gradient) in `backend/uploads/promo-real/`. |
| `capture-guide.mjs` | Steps `g-*` (guide) and `b-*` (builder). |
| `capture-story.mjs` | Steps `st-*` (the Selam Café story; data from `note/2026-12-10-promo-ai-people/tools/seed.mjs`). |
| `capture-start.mjs` | Video 1, steps `s-*`: Liya signs up for real (the 6-digit code is read from the local backend log), scrolls the feeds, likes, follows, fills her profile with a YouTube link, creates a business and a website with a Video part, and finds it in the Business feed. The sign-up step always runs; Liya is deleted at the end. |
| `capture-owner.mjs` | Video 2, steps `o-*`: templates, Abebe Store's site from scratch, live changes (edit, add, move, delete, Update), a second business (Abebe Café) with a menu, switching, an order. Since 21 Dec 2026 the builder steps are `o2-tpl`, `o2-build` and `o2-edit`: the owner works **on the Live preview** (tap a heading and type, item Settings → Sold out, Delete item, the section toolbar's Add below / Move / Remove, the Video part's link, his own contact details, Publish and Update). The v1 stills in `o-tpl`, `o-build` and `o-edit` stay for the v1 render. Step `o2-cafe` (owner v3) builds the second business, Abebe Café, the same way: the Coffee Shop template, name and line, prices (Croissant becomes Sambusa), Add dish, his own photos (dishes, top photo, gallery), Opening hours ("Use these hours"), contact, a demo Premium plan, Publish, and a visitor's view. The v2 still set `o-cafe` stays. |
| `capture-try.mjs` | Feature clip "Try it first", steps `t-*` (22 Dec 2026): a guest explores from the landing page, scrolls the businesses, taps Visit and Continue as guest; Abebe switches the app to Amharic in the bottom-bar Settings, Language; the Page guide button (shown again for this step only) and three of its steps. Left out: Try demo (the backend refuses Demo without a private Demo storage project), Install as an app (the browser's own menu), the AI chat (no AI provider; answers are not faked), and the landing page's EN ⇄ አማ switch (its words have no Amharic yet). |
| `capture-safe.mjs` | Feature clip "Safe and private", steps `s-*` (24 Dec 2026): Hanna reports a spam post by her friend Yonas (⋯, Report post, Spam, Send report); Meron appeals a moderation decision about her removed post (Privacy & Security, Account standing, Appeal this decision, Send appeal); Abebe turns on two-factor sign-in (the code is worked out from the secret the app returns, as an authenticator app would); Kebede taps Export My Data. The spam post and the decision are added by the script and deleted again. |
| `capture-kinds.mjs` | Feature clip "More kinds of business", steps `k-*` (24 Dec 2026): Kebede, as a customer, uses six businesses' own websites: Book seats on Simien Trek Tours' trek, Enrol at Bole Language School, Check dates for Addis Car Hire's Land Cruiser, Buy a gift card from Sara Bakery for Hanna, ask Tsehay Architects for a quote, and Apply for Dawit Fashion's sales-assistant job. The four new businesses, the gift card and the job are added by the script; each step checks the request was saved as an order. |
| `capture-track.mjs` | Feature clip "Track an order", steps `t2-*` (24 Dec 2026): Ruth's courier Bole Express makes a tracking number on Deliveries and moves it to Picked up and On the way; a guest types the number into the courier website's "Track your delivery" and sees `/track/NUMBER`; a guest books Simien Trek Tours' trek with no account and opens View my booking (`/order/<token>`); Meron confirms the price, the guest types a telebirr reference and taps I've paid, Meron confirms the payment and the guest's page says confirmed. Each step checks the database (the delivery's status, the order paid). |
| `capture-selling.mjs` | Feature clip "Selling tools", steps `f-*` (22 Dec 2026): Abebe adds products on Scan many products (types the barcode: the capture computer has no camera), Honey's stock to 4 and the low-stock notification, Inventory, a coupon (TEFF10) that Kebede applies at checkout, and Business Analytics over a week of demo orders and views added by the script. The AI description is left out: its button only shows when an AI provider is configured. |
| `capture-customer.mjs` | Video 3, steps `c-*`: Kebede as a customer (feeds, Nearby, search and sort, a supermarket, reviews, hotels, food, a salon booking, helpers). |
| `shots/film/` | 6 s of *Big Buck Bunny* (© 2008 Blender Foundation, www.bigbuckbunny.org, licensed under CC BY 3.0, creativecommons.org/licenses/by/3.0/), 24 pictures a second. From v2 (21 Dec 2026) the start video shows the credit on screen while the film is visible (copy `credit.film`), and the video descriptions name it; see DECISIONS 2026-12-21, which a lawyer should review before launch. YouTube does not play videos to the cloud computer that captures the screens, so the scenes lay these pictures into the real player's box (`play:box` in `taps.json`). On a real phone the YouTube player plays the film itself. |
| `shots/<step>/<still>.webp` | The stills, committed so renders repeat exactly. |
| `shots/taps.json`, `shots/taps.js` | Tap points and scroll positions, read by the scenes (`tap()`, `scrolled()`). |

The scene files that use them: `scenes/guideReal.js`, `scenes/builderReal.js`,
`scenes/storyShots.js`, and for the audience videos `scenes/startShots.js`,
`scenes/ownerShots.js` and `scenes/customerShots.js`. The guide's shots keep each drawn shot's duration, title, step and
subtitle timing (`scenes/shots.js`, `scenes/builderShots.js`). The landing
hero loop (`landing.html`) and the banner keep their drawn screens.

## Re-capture after the app changes

From `frontend-next/`, with the local stack up (`bash note/2026-11-05-international-audit/scripts/local-stack.sh up`):

```bash
source ~/.nodbusiness-local/env.sh
export PROMO_CHROMIUM=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux64/chrome | head -1)
export PROMO_DEBUG=/tmp/promo-debug   # optional: a screenshot of any step that fails, and the lines of any hydration error
node scripts/promo/real/capture-guide.mjs              # every g-* and b-* step
node scripts/promo/real/capture-story.mjs
node scripts/promo/real/capture-start.mjs              # video 1 (s-*)
node scripts/promo/real/capture-owner.mjs              # video 2 (o-*)
node scripts/promo/real/capture-customer.mjs           # video 3 (c-*)
node scripts/promo/real/capture-selling.mjs            # feature clip Selling tools (f-*)
node scripts/promo/real/capture-try.mjs                # feature clip Try it first (t-*)
node scripts/promo/real/capture-safe.mjs               # feature clip Safe and private (s-*)
node scripts/promo/real/capture-kinds.mjs              # feature clip More kinds of business (k-*)
node scripts/promo/real/capture-track.mjs              # feature clip Track an order (t2-*)
```

- Run `capture-guide.mjs` with **all** steps for a final capture: each run seeds
  afresh, and later steps use what earlier ones made (the published Abebe
  Store site, Tana's new room). One step (`... g-hotel`) is fine while
  working on it; its taps are merged into `taps.json`.
- Then look at the stills, check the scenes with
  `node scripts/promo/render.mjs guide --preview 20,40,60 --out /tmp/p`, bump
  the scene's version in `render.mjs`, render, and point `lib/promoAssets.ts`
  at the new files.
- A still is never edited by hand: if the app looks wrong in it, fix the app
  or the demo data and capture again. Nothing in a still may be faked UI.

## Landing videos v2 (21 Dec 2026)

`start`, `owner` and `customer` render as `v2` (`render.mjs`). What changed,
all in the scenes and the engine, never in a still:

- **The promise first.** Each clip opens with a 3 s `hook` shot: the logo and
  one line (copy `hook.*`) over a result still. The poster is that frame
  (`poster: 1.5`).
- **"Start free".** A chip ("Free to start. Takes a minute.", copy `cta`) at
  65 % of the clip (`run(..., { cta })`), and a closing `endCard` shot (logo,
  copy `end.*`, a "Start free" button picture, copy `freeLine`). No web
  address is drawn. The player under the video carries the real link
  (`components/promo/PromoGuide.tsx`, `cta`).
- **The film credit** (`credit: [from, to]` on a shot), a small pill at the
  top of the screen.
- **Captions** fade in with their band, so the band is never up empty.
- **The hotel booking** sheet rises from the dialog's own top edge (`sheet: 48`),
  so the room list no longer shows through it.
- **The shared link** in the customer video: the capture copies the post's
  link from the real Share button, then shows it on the public site's address
  (`https://nodbusiness.vercel.app`, the default in `postLink()`,
  `lib/socialApi.ts`) instead of the local test server's `localhost`. The
  post id stays the real one. This is demo data, like the `@example.com`
  users, not faked UI.
- **Amharic** subtitles come from `copy.js` (`am`), keyed like the English
  ones, and `render.mjs` writes `<name>-v2.am.vtt` with the same timings
  (`node scripts/promo/render.mjs customer --subs` for the tracks alone). The
  translated track also carries the words drawn on the picture (the promise,
  the chip, the closing card), which stay English in the frame. The approved
  v1 lines are kept; the new v2 lines were approved by the owner on 21 Dec
  2026. Mark any new line `// draft` until the owner approves it.

## "Get started" v3 (22 Dec 2026)

`start` renders as `v3`. Asked by the owner before the next feature clip:

- **The per-post switch.** New step `s-switch`: on Dawit's post in the Social
  feed, "…" ("Switch personal or business view") → Business Profile flips that
  card to his shop, the arrows (Quick profile peek) open it big, "…" →
  Personal Profile flips it back, and the post's photo opens full screen.
  Scene `switcher` (step 3, "Two sides of everyone") takes the place of the
  like-and-comment scene (`like`, `s-react`; both kept, not played).
- **One tap per still.** `s2-biz` (her business) and `s2-site` (her website)
  are re-recorded with `spot()` / `spotTap()`: the target is scrolled into
  view, the still is saved, and only then is the tap measured and made, so
  the hand is always on the screen it is drawn over. In v2 several taps were
  measured after a scroll the video had not shown yet (the Name tap landed on
  the cover photo, the Phone tap on "Change", the website Name tap on the
  YouTube link field).
- **The website on the Live preview**, as in the owner video: Start from
  scratch, tap the words and type the name and the line, "+" (Add a section
  below) → Video, the pencil → the YouTube link, then Feed Spotlight, Publish
  and the checklist. Scenes `business2`, `site2`, `publish3`; the v2 scenes
  `business`, `site`, `publish` and their `s-biz` / `s-site` stills stay.
- To check the hand before rendering, draw every tap of a step on the still
  it is shown over (each tap belongs to the last `name:y` still recorded
  before it in `taps.json`).

## Notes

- Sign-in is fresh for every page: refresh tokens rotate, so a saved session
  cannot be reused.
- Clicks that the bottom menu covers at 360 px use `dispatchEvent('click')`.
- The computer, tablet and phone still (`devices.webp`) is three real
  screenshots of the live demo site, put side by side with ffmpeg.
- A website part above the free plan (Video, Map) needs a plan to publish.
  The seed gives every demo shop one; the capture gives Liya's and Abebe
  Café's new businesses a Premium plan in the database before Publish, so the
  videos do not stop on the payment page.
- The new frame options in `scenes/real.js` (`pan`, `push`, `sheet`, `seq`)
  and `mark(..., { box: true })` in `lib.mjs` were added for the audience
  videos (14 Dec 2026).
- Kebede's "I've paid" is set in the database (`payment_reported`) between
  the seller's two screens; the screens themselves are the real Orders page.
