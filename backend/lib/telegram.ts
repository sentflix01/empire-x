/**
 * lib/telegram.ts — sending Telegram messages (moved from routes/telegram.ts,
 * audit NB-052). routes/telegram.ts keeps linking and the webhook, and
 * re-exports notifyUser for older imports.
 */
import logger from './logger';
import pool from '../db/pool';

export const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const BASE_URL = BOT_TOKEN ? `https://api.telegram.org/bot${BOT_TOKEN}` : null;
/** Telegram's own API answers in well under a second; never hold a request open longer than this. */
const SEND_TIMEOUT_MS = 10_000;

export async function sendToChat(chatId: string | number, text: string): Promise<boolean> {
  if (!BASE_URL) return false;
  const res = await fetch(`${BASE_URL}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
  return res.ok;
}

// The Telegram columns live on users (migrate3.js): telegram_chat_id and
// telegram_notifications. These routes used to query user_profiles, which has
// neither, so every route failed and no notification was ever sent (audit F-005).

/**
 * Sends only to a chat the bot confirmed (audit NB-530) while the person has
 * notifications on. A chat id typed in before linking went through the bot is
 * never sent to: it may be someone else's chat.
 */
export async function notifyUser(userId: string, message: string): Promise<void> {
  if (!BASE_URL) return;
  try {
    const { rows } = await pool.query<{ telegram_chat_id: string | null; telegram_notifications: boolean }>(
      `SELECT telegram_chat_id, telegram_notifications FROM users
        WHERE id=$1 AND telegram_verified_at IS NOT NULL`, [userId],
    );
    const chatId = rows[0]?.telegram_chat_id;
    if (!chatId || !rows[0]?.telegram_notifications) return;
    if (!(await sendToChat(chatId, message))) logger.warn({ userId }, 'Telegram sendMessage failed');
  } catch (err) {
    logger.error({ err: (err as Error).message, userId }, 'Telegram notification error');
  }
}
