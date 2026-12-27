/**
 * migrate143.js — Feed banner slides (owner, 27 Dec 2026; DECISIONS 2026-12-27 "The feed banner
 * becomes a video slider the admin manages").
 *
 * The feed's top banner slides through these. Two kinds:
 * - `file`: a short MP4 that plays silently in the banner (an admin upload, or one of the app's own
 *   videos), with a thumbnail; a tap plays `video_url` (or the clip) with sound.
 * - `youtube`: a YouTube link, shown as its thumbnail until tapped.
 * `builtin_key` marks the nine built-in slides (today's banner clip and the landing page's eight
 * videos, files in frontend-next/public/promo). They are added once, all on, in the order below; an
 * admin may reorder them or switch them off but not remove them or change their video
 * (routes/bannerSlides.ts). Captions are WebVTT files, set only for built-in slides.
 *
 * New table and seed rows; every statement is safe to run again (ON CONFLICT DO NOTHING keeps an
 * admin's order and on/off choices). Keep BUILT_IN in step with BUILT_IN_SLIDES in
 * frontend-next/lib/bannerSlides.ts (test/db/bannerSlides.db.test.js checks the files exist).
 * Rollback: DROP TABLE IF EXISTS banner_slides;
 */
const BUILT_IN = [
  // [id, key, title_en, title_am, clip, thumbnail, video, captions basename]
  ['b5a1d000-0000-4000-8000-000000000001', 'website', 'Build your mini website', 'ሚኒ ድህረ ገጽህን ፍጠር',
    '/promo/banner-1280x480-v2.mp4', '/promo/banner-1280x480-v2-poster.webp', '/promo/owner-480x854-v3.mp4', 'owner-v3'],
  ['b5a1d000-0000-4000-8000-000000000002', 'start', 'Watch how it works', 'እንዴት እንደሚሰራ ይመልከቱ',
    '/promo/banner-start-960x360-v1.mp4', '/promo/banner-start-960x360-v1-poster.webp', '/promo/start-480x854-v3.mp4', 'start-v3'],
  ['b5a1d000-0000-4000-8000-000000000003', 'owner', 'For business owners', 'ለቢዝነስ ባለቤቶች',
    '/promo/banner-owner-960x360-v1.mp4', '/promo/banner-owner-960x360-v1-poster.webp', '/promo/owner-480x854-v3.mp4', 'owner-v3'],
  ['b5a1d000-0000-4000-8000-000000000004', 'customer', 'For customers', 'ለደንበኞች',
    '/promo/banner-customer-960x360-v1.mp4', '/promo/banner-customer-960x360-v1-poster.webp', '/promo/customer-480x854-v2.mp4', 'customer-v2'],
  ['b5a1d000-0000-4000-8000-000000000005', 'selling', 'Selling tools', 'የመሸጫ መሣሪያዎች',
    '/promo/banner-selling-960x360-v1.mp4', '/promo/banner-selling-960x360-v1-poster.webp', '/promo/selling-480x854-v1.mp4', 'selling-v1'],
  ['b5a1d000-0000-4000-8000-000000000006', 'try', 'Try it first', 'መጀመሪያ ይሞክሩት',
    '/promo/banner-try-960x360-v1.mp4', '/promo/banner-try-960x360-v1-poster.webp', '/promo/try-480x854-v1.mp4', 'try-v1'],
  ['b5a1d000-0000-4000-8000-000000000007', 'track', 'Track an order', 'ትዕዛዝ ይከታተሉ',
    '/promo/banner-track-960x360-v1.mp4', '/promo/banner-track-960x360-v1-poster.webp', '/promo/track-480x854-v1.mp4', 'track-v1'],
  ['b5a1d000-0000-4000-8000-000000000008', 'kinds', 'More kinds of business', 'ተጨማሪ የንግድ ዓይነቶች',
    '/promo/banner-kinds-960x360-v1.mp4', '/promo/banner-kinds-960x360-v1-poster.webp', '/promo/kinds-480x854-v1.mp4', 'kinds-v1'],
  ['b5a1d000-0000-4000-8000-000000000009', 'safe', 'Safe and private', 'ደህንነቱ የተጠበቀ እና ግላዊ',
    '/promo/banner-safe-960x360-v1.mp4', '/promo/banner-safe-960x360-v1-poster.webp', '/promo/safe-480x854-v1.mp4', 'safe-v1'],
];

module.exports = async function migrate143(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS banner_slides (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      kind          TEXT NOT NULL CHECK (kind IN ('file', 'youtube')),
      title_en      TEXT NOT NULL CHECK (char_length(title_en) BETWEEN 1 AND 80),
      title_am      TEXT NOT NULL DEFAULT '' CHECK (char_length(title_am) <= 80),
      thumbnail_url TEXT,
      clip_url      TEXT,
      video_url     TEXT,
      youtube_url   TEXT,
      position      INTEGER NOT NULL DEFAULT 0,
      active        BOOLEAN NOT NULL DEFAULT TRUE,
      created_by    UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT banner_slides_source CHECK (
        (kind = 'file' AND clip_url IS NOT NULL) OR (kind = 'youtube' AND youtube_url IS NOT NULL)
      ),
      CONSTRAINT banner_slides_thumbnail CHECK (kind = 'youtube' OR thumbnail_url IS NOT NULL)
    );
    ALTER TABLE banner_slides ADD COLUMN IF NOT EXISTS builtin_key TEXT UNIQUE;
    ALTER TABLE banner_slides ADD COLUMN IF NOT EXISTS captions_en TEXT;
    ALTER TABLE banner_slides ADD COLUMN IF NOT EXISTS captions_am TEXT;
    CREATE INDEX IF NOT EXISTS idx_banner_slides_active_position ON banner_slides (position) WHERE active;
  `);
  for (const [index, [id, key, titleEn, titleAm, clip, thumbnail, video, captions]] of BUILT_IN.entries()) {
    await pool.query(
      `INSERT INTO banner_slides (id, builtin_key, kind, title_en, title_am, clip_url, thumbnail_url, video_url, captions_en, captions_am, position)
       VALUES ($1, $2, 'file', $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT DO NOTHING`,
      [id, key, titleEn, titleAm, clip, thumbnail, video, `/promo/${captions}.en.vtt`, `/promo/${captions}.am.vtt`, index],
    );
  }
  console.log('✅ migrate143: feed banner slides (9 built-in)');
};

module.exports.BUILT_IN = BUILT_IN;
