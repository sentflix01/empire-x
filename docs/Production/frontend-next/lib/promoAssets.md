# frontend-next/lib/promoAssets

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Shared frontend library.** Newly added module — narrative pending curation.

Size: roughly 65 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

`PROMO` names each promo clip's files (small and large MP4, WebP posters,
English WebVTT captions). Since 14 Dec 2026 the landing page's three video
slots play the audience videos: `guide` → `start-v1` ("Get started", for
anyone), `builder` → `owner-v1` ("For business owners"), `story` →
`customer-v1` ("For customers"); see `project-brain/DECISIONS.md`
(2026-12-14). The older `guide-v5`, `builder-v3` and `story-v2` files stay in
`public/promo/`. `pickRendition` picks the smaller file that still covers
the frame; `posterSrcSet` lists both posters.

Since 21 Dec 2026 the three slots play `start-v2`, `owner-v2` and
`customer-v2` (DECISIONS 2026-12-21, Landing videos v2, Proposed): each opens
on a one-line promise (the poster is that frame), shows a "Start free" chip
at 65 % and ends on a "Start free" card; the owner video's builder part is
recorded on the Live preview. The `v1` files stay in `public/promo/`; to go
back, point the three entries at `v1` again. The `v2` Amharic tracks come
from `scripts/promo/copy.js` (`am`) with the English timings.

Later on 21 Dec 2026 the `builder` slot moved to `owner-v3` (DECISIONS
2026-12-21, "Owner video v3: the café part on the Live preview"): the second
business, Abebe Café, is also built on the Live preview from the Coffee Shop
template (name, prices, Add dish, own photos, opening hours, contact, publish),
about 4 min 43 s. The `owner-v2` files stay; to go back, point `builder` at
`v2` again.

`HERO_SHOT` (21 Dec 2026, DECISIONS "Landing hero on phones: a phone with the
real app peeks from the bottom") names the landing hero's still for phones and
tablets: the real Business feed (Bole Fresh Market) from `start-v2` at 50.9 s,
cropped to the app screen, as `hero-shop-360x640-v1.webp` (26 KB) and
`hero-shop-576x1024-v1.webp` (43 KB). The comment in the source gives the
ffmpeg command to re-take it if that video is re-recorded. `PROMO.teaser`
(a 15 s wordless loop, `scripts/promo/scenes/teaser.html`) was tried in the
hero on the same day and replaced by the still; its files stay, unused.

On 22 Dec 2026 the `guide` slot moved to `start-v3` (DECISIONS 2026-12-22,
"Get started v3"): the like-and-comment scene is replaced by a post's "…"
switch between the personal and business view (with the arrows that open it
big and a photo full screen), and the business and website parts are
re-recorded one tap per still, the website on the Live preview. The `start-v2`
files stay; to go back, point `guide` at `v2` again.

Since 22 Dec 2026 `PROMO.selling` is the first feature clip, "Selling tools"
(`selling-v1`, about 1 min, en and am subtitles): products added by barcode,
a low-stock alert, a coupon used at checkout, the week's numbers. It plays
from the landing page's "More features" section.

`PROMO.tryFirst` (22 Dec 2026) is the second feature clip, "Try it first"
(`try-v1`, about 50 s, en and am subtitles): explore as a guest and open a
shop, switch the app to Amharic in Settings, and the Page guide. It plays from
"More features" (the hero slider does not carry it).

`PROMO.safe` (24 Dec 2026) is the third feature clip, "Safe and private"
(`safe-v1`, about 1 min, en and am subtitles): report a post, appeal a
moderation decision in Account standing, turn on two-factor sign-in, and
Export My Data. It also plays from "More features".

`PROMO.kinds` (24 Dec 2026) is the fourth feature clip, "More kinds of
business" (`kinds-v1`, about 1 min 15 s, en and am subtitles): on six
businesses' own websites a customer books seats on a tour, enrols in a class,
hires a car by the day, buys a gift card, asks for a quote and applies for a
job. It also plays from "More features".

`PROMO.track` (24 Dec 2026) is the fifth feature clip, "Track an order"
(`track-v1`, about 1 min, en and am subtitles): a courier makes a tracking
number and moves it on, a customer follows it on the courier's website with no
account, and a guest follows a booking from its private link (`/order/<token>`)
while the owner confirms the price and the payment. It also plays from "More
features".

The three audience videos also name Amharic subtitles (`captionsAm`,
`public/promo/<name>-v1.am.vtt`, added 14 Dec 2026). They have the same cues and
timings as the English file. The English words drawn into the picture are unchanged;
changing them needs a new render.

Extracted facts (auto):
- Lines: ~65

## 4. What does it touch?

**Source:** `frontend-next/lib/promoAssets.ts`

`HERO_PREVIEWS` (22 Dec 2026, DECISIONS "Landing hero: a video slider with four
real-app previews") names the landing hero slider's four silent 18 s previews,
one per video: `hero-start` (Get started v3 at 40 s: the feeds and shops near
you), `hero-owner` (owner v3 at 23.2 s: editing the website on the page),
`hero-customer` (customer v2 at 133 s: cart, then pay the shop) and
`hero-selling` (selling v1 at 6.5 s: scanning barcodes, adding products). Each
comes in 360×640 (133–410 KB) and 576×1024 (262–651 KB); the source comment has
the ffmpeg command to re-cut one. Since then `HERO_SHOT` (the still) and
`PROMO.teaser` are unused and kept, and `PROMO.landing` (the 59 s animation)
plays only under the hero on short phones.
