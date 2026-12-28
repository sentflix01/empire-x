/**
 * The feed banner's slides (owner, 27 Dec 2026; DECISIONS 2026-12-27 "The feed banner becomes a
 * video slider the admin manages").
 *
 * Two kinds of slide:
 * - `file`: an uploaded short MP4. It plays silently in the banner while its slide is shown.
 * - `youtube`: a YouTube link. The banner shows only its thumbnail; YouTube's player loads after
 *   a tap, in the player window, so the feed never loads YouTube by itself.
 *
 * The feed reads the slides that are on from GET /api/banner-slides (Admin → Banner slides). Nine
 * are built in (BUILT_IN_SLIDES: the banner clip and the landing page's eight videos, added by
 * backend/db/migrate143.js); the feed shows them when the request fails, and the first when every
 * slide is off. SAMPLE_SLIDES (public/promo/samples) are unused since the admin page exists: kept,
 * see DECISIONS 2026-12-27.
 */
export type BannerSlide = {
  id: string;
  /** English and Amharic titles; the title pill and the player window show the one for the app's language. */
  title: { en: string; am: string };
  /** Shown while a file slide loads, with reduced motion or data saving, and always for a YouTube slide. */
  thumbnail: string;
  /** WebVTT captions for the player window (built-in slides); the app's language is shown by default. */
  captions?: { en: string; am?: string };
  /** The built-in slide's key (backend/db/migrate143.js); absent for an admin's own slides. */
  builtIn?: string;
} & (
  | { kind: 'file'; /** The silent clip played in the banner. */ clip: string; /** Played with sound in the player window; the clip when absent. */ video?: string }
  | { kind: 'youtube'; url: string }
);

/** Each slide stays this long when the banner slides by itself (WCAG 2.2.2: it has a pause). */
export const SLIDE_MS = 6000;

const builtIn = (n: string, key: string, en: string, am: string, clip: string, thumbnail: string, video: string, captions: string): BannerSlide => ({
  id: `b5a1d000-0000-4000-8000-00000000000${n}`,
  builtIn: key,
  kind: 'file',
  title: { en, am },
  thumbnail,
  clip,
  video,
  captions: { en: `/promo/${captions}.en.vtt`, am: `/promo/${captions}.am.vtt` },
});

/**
 * The nine built-in slides, in their first order (owner, 27 Dec 2026: "all the videos from the
 * landing page"). Same ids, files and titles as BUILT_IN in backend/db/migrate143.js (the first
 * slide's clip as updated by migrate144). Clips are
 * 8:3 cuts of the landing videos (scripts/promo/banner-clips.sh); a tap plays the full video
 * (the 480×854 rendition, with English and Amharic captions).
 */
export const BUILT_IN_SLIDES: BannerSlide[] = [
  builtIn('1', 'website', 'Build your mini website', 'ሚኒ ድህረ ገጽህን ፍጠር', '/promo/banner-website-960x360-v1.mp4', '/promo/banner-website-960x360-v1-poster.webp', '/promo/owner-480x854-v3.mp4', 'owner-v3'),
  builtIn('2', 'start', 'Watch how it works', 'እንዴት እንደሚሰራ ይመልከቱ', '/promo/banner-start-960x360-v1.mp4', '/promo/banner-start-960x360-v1-poster.webp', '/promo/start-480x854-v3.mp4', 'start-v3'),
  builtIn('3', 'owner', 'For business owners', 'ለቢዝነስ ባለቤቶች', '/promo/banner-owner-960x360-v1.mp4', '/promo/banner-owner-960x360-v1-poster.webp', '/promo/owner-480x854-v3.mp4', 'owner-v3'),
  builtIn('4', 'customer', 'For customers', 'ለደንበኞች', '/promo/banner-customer-960x360-v1.mp4', '/promo/banner-customer-960x360-v1-poster.webp', '/promo/customer-480x854-v2.mp4', 'customer-v2'),
  builtIn('5', 'selling', 'Selling tools', 'የመሸጫ መሣሪያዎች', '/promo/banner-selling-960x360-v1.mp4', '/promo/banner-selling-960x360-v1-poster.webp', '/promo/selling-480x854-v1.mp4', 'selling-v1'),
  builtIn('6', 'try', 'Try it first', 'መጀመሪያ ይሞክሩት', '/promo/banner-try-960x360-v1.mp4', '/promo/banner-try-960x360-v1-poster.webp', '/promo/try-480x854-v1.mp4', 'try-v1'),
  builtIn('7', 'track', 'Track an order', 'ትዕዛዝ ይከታተሉ', '/promo/banner-track-960x360-v1.mp4', '/promo/banner-track-960x360-v1-poster.webp', '/promo/track-480x854-v1.mp4', 'track-v1'),
  builtIn('8', 'kinds', 'More kinds of business', 'ተጨማሪ የንግድ ዓይነቶች', '/promo/banner-kinds-960x360-v1.mp4', '/promo/banner-kinds-960x360-v1-poster.webp', '/promo/kinds-480x854-v1.mp4', 'kinds-v1'),
  builtIn('9', 'safe', 'Safe and private', 'ደህንነቱ የተጠበቀ እና ግላዊ', '/promo/banner-safe-960x360-v1.mp4', '/promo/banner-safe-960x360-v1-poster.webp', '/promo/safe-480x854-v1.mp4', 'safe-v1'),
];

/** @deprecated Since the built-in slides (27 Dec 2026): the first of BUILT_IN_SLIDES. Kept for older imports. */
export const DEFAULT_SLIDES: BannerSlide[] = BUILT_IN_SLIDES.slice(0, 1);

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
