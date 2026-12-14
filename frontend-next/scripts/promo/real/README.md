# Real app screens for the promo videos

The three landing videos (`scenes/guide.html`, `scenes/builder.html`,
`scenes/story.html`) show the **real Nodbusiness app**. The motion is still the
engine's (`scenes/engine.js`): eased zooms, the gliding hand with tap ripples
and callouts, title cards and subtitles. Only the app screen is a picture: a
still of the real app, cross-faded or slid at the moment it changes
(`scenes/real.js`, `realShot()`).

Decision: `project-brain/DECISIONS.md`, 2026-12-11 "Promo videos show the real app".

## Files

| File | What it does |
|---|---|
| `lib.mjs` | Phone (360 × 640 at 2x, so a still is the app screen 1:1 in scene units), sign-in, `capture()` with `snap` (PNG → WebP) and `mark` (where a tap lands, and the page's scroll position for slides). |
| `seed.mjs` | Demo data in the **local** database only (`@example.com` users, removed again at the end): Hanna and her friends, Dawit Fashion, Sara Bakery, three hotels near Bole with rooms, Abebe Store with products, Tana Guest House (rooms, no website yet). |
| `images.mjs` | Simple demo pictures (emoji on a gradient) in `backend/uploads/promo-real/`. |
| `capture-guide.mjs` | Steps `g-*` (guide) and `b-*` (builder). |
| `capture-story.mjs` | Steps `st-*` (the Selam Café story; data from `note/2026-12-10-promo-ai-people/tools/seed.mjs`). |
| `shots/<step>/<still>.webp` | The stills, committed so renders repeat exactly. |
| `shots/taps.json`, `shots/taps.js` | Tap points and scroll positions, read by the scenes (`tap()`, `scrolled()`). |

The scene files that use them: `scenes/guideReal.js`, `scenes/builderReal.js`,
`scenes/storyShots.js`. They keep each drawn shot's duration, title, step and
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
- Kebede's "I've paid" is set in the database (`payment_reported`) between
  the seller's two screens; the screens themselves are the real Orders page.
