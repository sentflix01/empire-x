/**
 * migrate121.js — Telegram chats are linked through the bot (audit NB-530).
 *
 * POST /api/telegram/connect stored any chat id the person typed. Someone
 * could enter another person's chat id (or a group's) and the app would send
 * that chat their order, message and appointment alerts. Telegram has no way
 * to check a typed id, so the link now goes through the bot: the app gives a
 * one-time link (t.me/<bot>?start=<token>), the person presses Start, and the
 * bot's webhook reads the chat id from Telegram itself.
 *
 * 1. telegram_link_tokens: one row per open link. Only a SHA-256 of the token
 *    is stored; a row is used once and expires after 15 minutes.
 * 2. users.telegram_verified_at: when the bot confirmed the chat. Chats typed
 *    in before this migration keep their row (nothing is deleted) but stay
 *    unverified, so no alert is sent to them until the person links again.
 *
 * Idempotent (IF NOT EXISTS). Rollback:
 *   DROP TABLE IF EXISTS telegram_link_tokens;
 *   ALTER TABLE users DROP COLUMN IF EXISTS telegram_verified_at;
 * Then routes/telegram.ts must go back to sending to unverified chats.
 */
module.exports = async function migrate121(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      CREATE TABLE IF NOT EXISTS telegram_link_tokens (
        token_hash  TEXT PRIMARY KEY,
        user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at  TIMESTAMPTZ NOT NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await client.query('CREATE INDEX IF NOT EXISTS idx_telegram_link_tokens_user ON telegram_link_tokens (user_id)');
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_verified_at TIMESTAMPTZ');
    await client.query('COMMIT');
    console.log('✅ migrate121: Telegram link tokens and verified chats');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
