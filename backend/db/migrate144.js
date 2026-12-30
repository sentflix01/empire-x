/**
 * migrate144.js — The first built-in banner slide gets a clip with the phone on the right (owner, 27 Dec 2026;
 * DECISIONS 2026-12-27 "The feed banner becomes a video slider the admin manages", update of 27 Dec).
 *
 * On the live site the title pill covered the phone in "Build your mini website", whose clip (banner-1280x480-v2)
 * has the phone in the middle. banner-website-960x360-v1 puts it on the right, like the other eight built-in clips
 * (frontend-next/scripts/promo/banner-clips.sh). Updates the built-in row only while it still has the old clip,
 * so it is safe to run again. Rollback: set clip_url and thumbnail_url back to /promo/banner-1280x480-v2.mp4 and
 * /promo/banner-1280x480-v2-poster.webp for builtin_key 'website' (the old files are kept).
 */
const OLD_CLIP = '/promo/banner-1280x480-v2.mp4';
const NEW_CLIP = '/promo/banner-website-960x360-v1.mp4';
const NEW_THUMBNAIL = '/promo/banner-website-960x360-v1-poster.webp';

module.exports = async function migrate144(pool) {
  const { rowCount } = await pool.query(
    `UPDATE banner_slides SET clip_url = $1, thumbnail_url = $2, updated_at = NOW()
     WHERE builtin_key = 'website' AND clip_url = $3`,
    [NEW_CLIP, NEW_THUMBNAIL, OLD_CLIP],
  );
  console.log(`✅ migrate144: first banner slide clip with the phone on the right (${rowCount} updated)`);
};

module.exports.NEW_CLIP = NEW_CLIP;
module.exports.NEW_THUMBNAIL = NEW_THUMBNAIL;
