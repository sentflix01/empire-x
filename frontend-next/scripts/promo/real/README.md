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
| `capture-owner.mjs` | Video 2, steps `o-*`: templates, Abebe Store's site from scratch, live changes (edit, add, move, delete, Update), a second business (Abebe Café) with a menu, switching, an order. |
| `capture-customer.mjs` | Video 3, steps `c-*`: Kebede as a customer (feeds, Nearby, search and sort, a supermarket, reviews, hotels, food, a salon booking, helpers). |
| `shots/film/` | 6 s of *Big Buck Bunny* (© Blender Foundation, CC BY 3.0, peach.blender.org), 24 pictures a second. YouTube does not play videos to the cloud computer that captures the screens, so the scenes lay these pictures into the real player's box (`play:box` in `taps.json`). On a real phone the YouTube player plays the film itself. |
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
export PROMO_DEBUG=/tmp/promo-debug   # optional: a screenshot of any step that fails
node scripts/promo/real/capture-guide.mjs              # every g-* and b-* step
node scripts/promo/real/capture-story.mjs
node scripts/promo/real/capture-start.mjs              # video 1 (s-*)
node scripts/promo/real/capture-owner.mjs              # video 2 (o-*)
node scripts/promo/real/capture-customer.mjs           # video 3 (c-*)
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
