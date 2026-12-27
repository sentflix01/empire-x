/**
 * migrate143.js — Feed banner slides (owner, 27 Dec 2026). PREVIEW.
 *
 * An admin adds the feed banner's slides: an uploaded short video (`file`, plays silently in the
 * banner) or a YouTube link (`youtube`, a thumbnail until tapped), each with a thumbnail, English
 * and Amharic titles, a position and an on/off switch. routes/bannerSlides.ts serves the active
 * ones in order (at most 20) and lets admins change them. New table only. Idempotent.
 * Rollback: DROP TABLE IF EXISTS banner_slides;
 */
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
    CREATE INDEX IF NOT EXISTS idx_banner_slides_active_position ON banner_slides (position) WHERE active;
  `);
  console.log('✅ migrate143: feed banner slides');
};
