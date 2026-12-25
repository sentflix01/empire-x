/**
 * Wordless "how it works" promo videos (decision "Promo videos load when
 * visible", project-brain/DECISIONS.md). Rendered from
 * scripts/promo/scenes by scripts/promo/render.mjs.
 *
 * Each clip has a small and a large rendition, each an H.264 MP4 (plays in
 * every browser) with a WebP poster. The guide, builder, story and landing clips carry English
 * text drawn into the picture (scripts/promo/copy.js). When a clip changes, bump the -vN suffix
 * here and in the render script: browsers and the service worker keep the old
 * file under its old name.
 */
export type PromoRendition = {
  width: number;
  height: number;
  mp4: string;
  poster: string;
};

export type PromoClip = {
  small: PromoRendition;
  large: PromoRendition;
  /** English subtitles (WebVTT), the same text that is drawn into the picture. */
  captions?: string;
  /** Amharic subtitles (WebVTT), same cues and timings; shown by default when the app is in Amharic. */
  captionsAm?: string;
};

const rendition = (name: string, width: number, height: number, version: string): PromoRendition => {
  const base = `/promo/${name}-${width}x${height}-${version}`;
  return { width, height, mp4: `${base}.mp4`, poster: `${base}-poster.webp` };
};

/**
 * Unused since 22 Dec 2026, kept (the hero now plays HERO_PREVIEWS). It was the landing hero's
 * product shot on phones and tablets (decision 2026-12-21, "Landing hero on phones: a phone with
 * the real app peeks from the bottom"): a still of the real Business feed
 * (Bole Fresh Market: cover, distance, rating, catalogue, prices, Order) from the "Get started"
 * video v2 at 50.9 s, cropped to the app screen (576×1024 at 72,24). A still, so nothing moves and
 * no video loads with the page. Re-take it if that video is re-recorded:
 *   ffmpeg -ss 50.9 -i public/promo/start-720x1280-v2.mp4 -frames:v 1 -vf crop=576:1024:72:24 …
 */
export const HERO_SHOT = {
  small: { src: '/promo/hero-shop-360x640-v1.webp', width: 360, height: 640 },
  large: { src: '/promo/hero-shop-576x1024-v1.webp', width: 576, height: 1024 },
} as const;

/**
 * The landing hero's video slider (decision 2026-12-22, "Landing hero: a video slider with four
 * real-app previews"): one silent 18 s preview per video, in the slider's order, cut from the real
 * app part of each full video and cropped to the app screen (576×1024 at 72,24 of the 720×1280
 * file), H.264 at 24 fps without sound, in two sizes that PromoVideo picks by the frame's size in
 * device pixels (so a phone with a 3× screen gets the larger one): 360×640 (CRF 33: 410, 180,
 * 158 and 133 KB) and 576×1024 (CRF 31, CRF 34 for the scrolling start preview: 651, 389, 319
 * and 262 KB). Each loads only when it is shown. Re-cut one when its full video is re-recorded:
 *   ffmpeg -ss 40 -t 18 -i public/promo/start-720x1280-v3.mp4 -an \
 *     -vf "crop=576:1024:72:24,scale=360:640:flags=lanczos,fps=24" -c:v libx264 -crf 33 \
 *     -preset veryslow -pix_fmt yuv420p -movflags +faststart public/promo/hero-start-360x640-v1.mp4
 * and take the poster from its first frame (WebP, quality 82). Sources: `start` v3 at 40 s (the
 * Social feed, then the Business feed and shops near you), `owner` v3 at 23.2 s (changing words,
 * prices and photos on the website), `customer` v2 at 133 s (a cart, then paying the shop),
 * `selling` v1 at 6.5 s (scanning barcodes, adding products, saving).
 */
export const HERO_PREVIEWS = {
  guide: { small: rendition('hero-start', 360, 640, 'v1'), large: rendition('hero-start', 576, 1024, 'v1') },
  builder: { small: rendition('hero-owner', 360, 640, 'v1'), large: rendition('hero-owner', 576, 1024, 'v1') },
  story: { small: rendition('hero-customer', 360, 640, 'v1'), large: rendition('hero-customer', 576, 1024, 'v1') },
  selling: { small: rendition('hero-selling', 360, 640, 'v1'), large: rendition('hero-selling', 576, 1024, 'v1') },
} as const;

export const PROMO = {
  /** 12 s, 8:3, wordless: the feed's "Build Your Mini Website" banner (loops). */
  banner: { small: rendition('banner', 640, 240, 'v2'), large: rendition('banner', 1280, 480, 'v2') },
  /**
   * 59 s, 9:16, English subtitles, an animation (loops). Since 22 Dec 2026 it plays only under
   * the hero on short phones (500–599 px tall); the hero plays HERO_PREVIEWS.
   */
  landing: { small: rendition('landing', 480, 854, 'v4'), large: rendition('landing', 720, 1280, 'v4') },
  /**
   * 15 s, 9:16, wordless: post, build, publish, sell (loops). Unused, kept: it was tried in
   * the landing hero on 21 Dec 2026 and replaced the same day (decision 2026-12-21,
   * "Landing hero on phones: a phone with the real app peeks from the bottom").
   */
  teaser: { small: rendition('teaser', 480, 854, 'v1'), large: rendition('teaser', 720, 1280, 'v1') },
  /**
   * 214 s (v3), 9:16, English titles and subtitles: "Get started", for anyone. A
   * new person signs up, scrolls the For You and Business feeds, likes,
   * follows, sets up a profile and a business, and publishes a website with a
   * video. Real app screens (scripts/promo/real/capture-start.mjs); loads
   * only when opened. Replaced guide-v5 on 14 Dec 2026 (the old files stay).
   * v2 (21 Dec 2026): opens on its promise, "Start free" chip and closing
   * card, the film credited; v1 files stay (DECISIONS 2026-12-21).
   * v3 (22 Dec 2026): a post's "…" switch between the personal and business
   * view in place of likes; business and website re-recorded one tap per
   * still, the website on the Live preview; v2 files stay (DECISIONS 2026-12-22).
   */
  guide: {
    small: rendition('start', 480, 854, 'v3'),
    large: rendition('start', 720, 1280, 'v3'),
    /** The same subtitles as a WebVTT track, for caption tools (CC). */
    captions: '/promo/start-v3.en.vtt',
    captionsAm: '/promo/start-v3.am.vtt',
  },
  /**
   * 264 s, 9:16, English titles and subtitles: "For business owners". v2
   * (21 Dec 2026): a template changed right on the Live preview (words,
   * prices, photos, a Video part, contact details, a part removed), published,
   * then changed again (price, Sold out, Today's offer, move, Update); a
   * second business with a menu, switching between them, and selling. Real
   * app screens (capture-owner.mjs); loads only when opened. v1 files stay.
   * v3 (21 Dec 2026, about 283 s): the café is also built on the Live
   * preview (step o2-cafe); v2 files stay.
   */
  builder: {
    small: rendition('owner', 480, 854, 'v3'),
    large: rendition('owner', 720, 1280, 'v3'),
    captions: '/promo/owner-v3.en.vtt',
    captionsAm: '/promo/owner-v3.am.vtt',
  },
  /**
   * About 4 min, 9:16, English titles and subtitles: "For customers". The
   * feeds, the Nearby map, search by price and distance, a supermarket order
   * from home (tracking, a review), a hotel room, food, a salon booking and
   * the helpers. Real app screens (capture-customer.mjs); loads only when
   * opened. Replaced story-v2. v2 (21 Dec 2026): opens on its promise, the
   * shared link shows the public address, captions and the hotel sheet fixed.
   */
  story: {
    small: rendition('customer', 480, 854, 'v2'),
    large: rendition('customer', 720, 1280, 'v2'),
    captions: '/promo/customer-v2.en.vtt',
    captionsAm: '/promo/customer-v2.am.vtt',
  },
  /**
   * Feature clip (22 Dec 2026), about 1 min, 9:16, English titles and
   * subtitles (Amharic track too): "Selling tools". Add products by barcode,
   * a low-stock alert, a coupon used at checkout, the week's numbers. Real
   * app screens (capture-selling.mjs); loads only when opened. Shown in the
   * landing page's "More features" row.
   */
  selling: {
    small: rendition('selling', 480, 854, 'v1'),
    large: rendition('selling', 720, 1280, 'v1'),
    captions: '/promo/selling-v1.en.vtt',
    captionsAm: '/promo/selling-v1.am.vtt',
  },
  /**
   * Feature clip (22 Dec 2026), about 50 s, 9:16, English titles and
   * subtitles (Amharic track too): "Try it first". Explore as a guest and
   * open a shop, switch the app to Amharic in Settings, and the Page guide.
   * Real app screens (capture-try.mjs); loads only when opened. Shown in the
   * landing page's "More features" row (the hero slider does not carry it).
   */
  tryFirst: {
    small: rendition('try', 480, 854, 'v1'),
    large: rendition('try', 720, 1280, 'v1'),
    captions: '/promo/try-v1.en.vtt',
    captionsAm: '/promo/try-v1.am.vtt',
  },
  // Feature clip "Safe and private" (24 Dec 2026): report, appeal, two-factor sign-in, your data.
  safe: {
    small: rendition('safe', 480, 854, 'v1'),
    large: rendition('safe', 720, 1280, 'v1'),
    captions: '/promo/safe-v1.en.vtt',
    captionsAm: '/promo/safe-v1.am.vtt',
  },
  // Feature clip "More kinds of business" (24 Dec 2026): tours, classes, rentals, gift cards, quotes, jobs.
  kinds: {
    small: rendition('kinds', 480, 854, 'v1'),
    large: rendition('kinds', 720, 1280, 'v1'),
    captions: '/promo/kinds-v1.en.vtt',
    captionsAm: '/promo/kinds-v1.am.vtt',
  },
  // Feature clip "Track an order" (24 Dec 2026): a tracking number, and a guest's private order link.
  track: {
    small: rendition('track', 480, 854, 'v1'),
    large: rendition('track', 720, 1280, 'v1'),
    captions: '/promo/track-v1.en.vtt',
    captionsAm: '/promo/track-v1.am.vtt',
  },
} as const satisfies Record<string, PromoClip>;

/**
 * The smaller rendition that still covers the frame at this pixel density.
 * The frame is filled edge to edge (object-fit: cover), so the video must be
 * at least as wide as the frame, and as tall.
 */
export function pickRendition(clip: PromoClip, frameWidth: number, frameHeight: number, dpr = 1): PromoRendition {
  const ratio = clip.small.width / clip.small.height;
  const needed = Math.max(frameWidth, frameHeight * ratio) * dpr;
  return needed > clip.small.width ? clip.large : clip.small;
}

/** srcSet for the poster image, smallest first. */
export function posterSrcSet(clip: PromoClip): string {
  return `${clip.small.poster} ${clip.small.width}w, ${clip.large.poster} ${clip.large.width}w`;
}
