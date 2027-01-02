/**
 * migrate153.js — Notifications in Amharic (owner, 1 Jan 2027; DECISIONS 2027-01-01 "Notifications in English and Amharic").
 *
 * `title` and `body` stay English. The app shows `title_am` and `body_am` when the screen is in Amharic. NULL (older
 * notifications, and texts a person typed) means there is only the one text.
 *
 * Additive; safe to run again. Rollback: ALTER TABLE notifications DROP COLUMN IF EXISTS title_am, DROP COLUMN IF EXISTS body_am;
 */
module.exports = async function migrate153(pool) {
  await pool.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS title_am TEXT, ADD COLUMN IF NOT EXISTS body_am TEXT');
  console.log('✅ migrate153: notifications.title_am, body_am');
};
