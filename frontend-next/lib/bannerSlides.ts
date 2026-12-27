/**
 * The feed banner's slides (owner, 27 Dec 2026: "an admin adds uploaded videos and YouTube links,
 * orders them, and the banner slides through them").
 *
 * Two kinds of slide:
 * - `file`: an uploaded short MP4. It plays silently in the banner while its slide is shown.
 * - `youtube`: a YouTube link. The banner shows only its thumbnail; YouTube's player loads after
 *   a tap, in the player window, so the feed never loads YouTube by itself.
 *
 * The feed reads the admin's slides from GET /api/banner-slides (Admin → Banner slides) and shows
 * DEFAULT_SLIDES when none is on. SAMPLE_SLIDES (cut from the app's own promo videos,
 * public/promo/samples) are unused since the admin page exists; kept for tests and demos.
 */
export type BannerSlide = {
  id: string;
  /** English and Amharic titles; the title pill and the player window show the one for the app's language. */
  title: { en: string; am: string };
  /** Shown while a file slide loads, with reduced motion or data saving, and always for a YouTube slide. */
  thumbnail: string;
} & (
  | { kind: 'file'; /** The silent clip played in the banner. */ clip: string; /** Played with sound in the player window; the clip when absent. */ video?: string }
  | { kind: 'youtube'; url: string }
);

/** Each slide stays this long when the banner slides by itself (WCAG 2.2.2: it has a pause). */
export const SLIDE_MS = 6000;

/**
 * The banner when no slide is on (Admin → Banner slides): the built-in "Build your mini website"
 * clip, which the feed has shown since 13 Nov 2026.
 */
export const DEFAULT_SLIDES: BannerSlide[] = [
  {
    id: 'built-in-website',
    kind: 'file',
    title: { en: 'Build your mini website', am: 'ሚኒ ድረ-ገጽዎን ይገንቡ' },
    thumbnail: '/promo/banner-1280x480-v2-poster.webp',
    clip: '/promo/banner-640x240-v2.mp4',
    video: '/promo/start-720x1280-v3.mp4',
  },
];

/** A placeholder YouTube link: the admin's real links replace it. */
const SAMPLE_YOUTUBE = 'https://www.youtube.com/watch?v=SAMPLE00000';

export const SAMPLE_SLIDES: BannerSlide[] = [
  {
    id: 'sample-website',
    kind: 'file',
    title: { en: 'Build your mini website', am: 'ሚኒ ድረ-ገጽዎን ይገንቡ' },
    thumbnail: '/promo/banner-1280x480-v2-poster.webp',
    clip: '/promo/banner-640x240-v2.mp4',
    video: '/promo/start-720x1280-v3.mp4',
  },
  {
    id: 'sample-order',
    kind: 'youtube',
    title: { en: 'Order and pay the shop', am: 'ይዘዙ እና ለሱቁ ይክፈሉ' },
    thumbnail: '/promo/samples/sample-customer-960x360-v1.webp',
    url: SAMPLE_YOUTUBE,
  },
  {
    id: 'sample-edit',
    kind: 'file',
    title: { en: 'Change your website', am: 'ድረ-ገጽዎን ይቀይሩ' },
    thumbnail: '/promo/samples/sample-owner-960x360-v1-poster.webp',
    clip: '/promo/samples/sample-owner-960x360-v1.mp4',
    video: '/promo/owner-720x1280-v3.mp4',
  },
  {
    id: 'sample-scan',
    kind: 'youtube',
    title: { en: 'Add products by scanning', am: 'በመቃኘት ምርቶችን ያክሉ' },
    thumbnail: '/promo/samples/sample-selling-960x360-v1.webp',
    url: SAMPLE_YOUTUBE,
  },
];
