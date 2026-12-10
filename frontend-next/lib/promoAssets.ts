/**
 * Wordless "how it works" promo videos (decision "Promo videos load when
 * visible", project-brain/DECISIONS.md). Rendered from
 * scripts/promo/scenes by scripts/promo/render.mjs.
 *
 * Each clip has a small and a large rendition, each an H.264 MP4 (plays in
 * every browser) with a WebP poster. The guide, builder and landing clips carry English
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

export type PromoClip = { small: PromoRendition; large: PromoRendition; captions?: string };

const rendition = (name: string, width: number, height: number, version: string): PromoRendition => {
  const base = `/promo/${name}-${width}x${height}-${version}`;
  return { width, height, mp4: `${base}.mp4`, poster: `${base}-poster.webp` };
};

export const PROMO = {
  /** 12 s, 8:3, wordless: the feed's "Build Your Mini Website" banner (loops). */
  banner: { small: rendition('banner', 640, 240, 'v2'), large: rendition('banner', 1280, 480, 'v2') },
  /** 59 s, 9:16, English subtitles: the phone on the landing hero (loops). */
  landing: { small: rendition('landing', 480, 854, 'v4'), large: rendition('landing', 720, 1280, 'v4') },
  /** 170 s, 9:16, English titles and subtitles: the full guide; loads only when opened. */
  guide: {
    small: rendition('guide', 480, 854, 'v4'),
    large: rendition('guide', 720, 1280, 'v4'),
    /** The same subtitles as a WebVTT track, for caption tools (CC). */
    captions: '/promo/guide-v4.en.vtt',
  },
  /**
   * 114 s, 9:16, English titles and subtitles: how anyone builds a website from
   * pieces, edits, moves, deletes or adds any piece later with no code, then
   * publishes and sells. The landing page's second video; loads only when opened.
   */
  builder: {
    small: rendition('builder', 480, 854, 'v2'),
    large: rendition('builder', 720, 1280, 'v2'),
    captions: '/promo/builder-v2.en.vtt',
  },
  /**
   * 41 s, 9:16, Amharic and English captions drawn in: a short story with
   * illustrated characters (Selam, a café owner; Abel, a customer) using the
   * real app, recorded from a local copy with demo data. Built by
   * note/2026-12-10-promo-ai-people/tools/compose.mjs, not render.mjs. The
   * landing page's third video; loads only when opened.
   */
  story: {
    small: rendition('story', 480, 854, 'v1'),
    large: rendition('story', 720, 1280, 'v1'),
    captions: '/promo/story-v1.en.vtt',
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
