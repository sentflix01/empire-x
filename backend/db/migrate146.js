/**
 * migrate146.js — Personal location sharing with friends (owner, 31 Dec 2026; DECISIONS 2026-12-31 "Personal location").
 *
 * - `location_sharing`: one row per person who opened the setting. No row, or `audience = 'private'`, means nobody sees
 *   them. The position is already rounded to about 1 km (lib/locationSharing.ts), only the latest one is kept, and a
 *   private row never holds one (the CHECK).
 * - `location_sharing_friends`: the friends a person picked for "Selected friends only".
 * Separate from `businesses.latitude/longitude` on purpose: a person and their business never share a location.
 *
 * New tables; every statement is safe to run again.
 * Rollback: DROP TABLE IF EXISTS location_sharing_friends; DROP TABLE IF EXISTS location_sharing;
 */
module.exports = async function migrate146(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS location_sharing (
      user_id    UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      audience   TEXT NOT NULL DEFAULT 'private' CHECK (audience IN ('private', 'friends', 'selected')),
      latitude   NUMERIC(4,2) CHECK (latitude BETWEEN -90 AND 90),
      longitude  NUMERIC(5,2) CHECK (longitude BETWEEN -180 AND 180),
      located_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK ((latitude IS NULL) = (longitude IS NULL) AND (latitude IS NULL) = (located_at IS NULL)),
      CHECK (audience <> 'private' OR latitude IS NULL)
    );
    CREATE INDEX IF NOT EXISTS idx_location_sharing_located ON location_sharing (located_at) WHERE located_at IS NOT NULL;
    CREATE TABLE IF NOT EXISTS location_sharing_friends (
      user_id   UUID NOT NULL REFERENCES location_sharing(user_id) ON DELETE CASCADE,
      friend_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, friend_id),
      CHECK (user_id <> friend_id)
    );
    CREATE INDEX IF NOT EXISTS idx_location_sharing_friends_friend ON location_sharing_friends (friend_id);
  `);
  console.log('✅ migrate146: location_sharing, location_sharing_friends');
};
