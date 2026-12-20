import { Router } from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { buildRateLimitStore } from '../lib/rateLimitStore';
import logger from '../lib/logger';
import pool from '../db/pool';
import { requireAuth } from '../middleware/auth';

const router = Router();

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const BASE_URL  = BOT_TOKEN ? `https://api.telegram.org/bot${BOT_TOKEN}` : null;
/** The bot's public username (without @), for the t.me link. */
const BOT_USERNAME = (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, '').trim();
/** Telegram sends this back in X-Telegram-Bot-Api-Secret-Token (setWebhook secret_token). */
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET || '';
/** Linking works only with all three: the bot, its username and the webhook secret. */
const LINKING_READY = Boolean(BOT_TOKEN && /^[A-Za-z0-9_]{5,32}$/.test(BOT_USERNAME) && WEBHOOK_SECRET.length >= 16);
const LINK_TTL_SECONDS = 15 * 60;
/** Telegram's own API answers in well under a second; never hold a request open longer than this. */
const SEND_TIMEOUT_MS = 10_000;

const perUser = (name: string, windowMs: number, max: number, error: string) => rateLimit({
  // Shared through Redis when configured (NB-085).
  store: buildRateLimitStore(`rl:telegram:${name}:`, 'sensitive'),
  windowMs, max, skip: () => process.env.NODE_ENV === 'test',
  keyGenerator: (req) => `user:${(req as Request).user?.id ?? 'anon'}`,
  standardHeaders: true, legacyHeaders: false,
  message: { error, code: 'RATE_LIMITED' },
});
const linkLimiter = perUser('link', 15 * 60 * 1000, 5, 'Too many Telegram links. Try again in a few minutes.');
const testLimiter = perUser('test', 10 * 60 * 1000, 3, 'Too many test messages. Try again in a few minutes.');

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

async function sendToChat(chatId: string | number, text: string): Promise<boolean> {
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

/**
 * Typing a chat id is no longer accepted (audit NB-530): nothing proved the
 * chat was the caller's, so anyone could have another person's chat sent
 * their alerts. Kept so older clients get a clear answer instead of a 404.
 */
router.post('/connect', requireAuth, (_req: Request, res: Response) => {
  res.status(410).json({
    error: 'Connect Telegram with the link in Settings. Typing a chat id is no longer supported.',
    code: 'TELEGRAM_LINK_REQUIRED',
  });
});

/**
 * A one-time link to the bot. Pressing Start in Telegram sends the token to
 * POST /webhook, which links the chat Telegram itself names. Only a hash of
 * the token is stored; earlier open links of the same person stop working.
 */
router.post('/link', requireAuth, linkLimiter, async (req: Request, res: Response) => {
  if (!LINKING_READY) { res.status(503).json({ error: 'Telegram is not available yet.', code: 'TELEGRAM_NOT_CONFIGURED' }); return; }
  const token = crypto.randomBytes(24).toString('base64url');
  try {
    await pool.query('DELETE FROM telegram_link_tokens WHERE user_id=$1 OR expires_at < NOW()', [req.user!.id]);
    await pool.query(
      `INSERT INTO telegram_link_tokens (token_hash, user_id, expires_at)
       VALUES ($1, $2, NOW() + make_interval(secs => $3))`, [hashToken(token), req.user!.id, LINK_TTL_SECONDS],
    );
    res.set('Cache-Control', 'no-store');
    res.json({ url: `https://t.me/${BOT_USERNAME}?start=${token}`, expires_in: LINK_TTL_SECONDS });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Telegram link error');
    res.status(500).json({ error: 'Failed to create a Telegram link' });
  }
});

function secretMatches(sent: string | undefined): boolean {
  if (!WEBHOOK_SECRET || typeof sent !== 'string') return false;
  const a = Buffer.from(sent); const b = Buffer.from(WEBHOOK_SECRET);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

interface TelegramUpdate { message?: { text?: unknown; chat?: { id?: unknown; type?: unknown } } }
const START = /^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{16,64})$/;
const STOP = /^\/stop(?:@\w+)?$/;

/**
 * Telegram's webhook (setWebhook with secret_token). Answers 200 to every
 * update it accepts so Telegram does not resend it; refuses anything without
 * the shared secret. Only private chats are linked: a group would send one
 * person's alerts to everyone in it.
 */
router.post('/webhook', async (req: Request, res: Response) => {
  if (!LINKING_READY || !secretMatches(req.get('x-telegram-bot-api-secret-token'))) { res.sendStatus(401); return; }
  const message = (req.body as TelegramUpdate | undefined)?.message;
  const text = typeof message?.text === 'string' ? message.text.trim() : '';
  const chatId = message?.chat?.id;
  const privateChat = message?.chat?.type === 'private' && Number.isSafeInteger(chatId);
  res.sendStatus(200);
  if (!text || !privateChat) return;
  try {
    const start = START.exec(text);
    if (start) {
      const { rows } = await pool.query<{ user_id: string }>(
        'DELETE FROM telegram_link_tokens WHERE token_hash=$1 AND expires_at > NOW() RETURNING user_id', [hashToken(start[1])],
      );
      if (!rows.length) { await sendToChat(chatId as number, 'This link has expired. Open Settings in Nodbusiness and connect Telegram again.'); return; }
      await pool.query(
        `UPDATE users SET telegram_chat_id=$1, telegram_notifications=TRUE, telegram_verified_at=NOW() WHERE id=$2`,
        [String(chatId), rows[0].user_id],
      );
      await sendToChat(chatId as number, '✅ Telegram is connected to your Nodbusiness account. Send /stop to turn alerts off.');
      return;
    }
    if (STOP.test(text)) {
      await pool.query('UPDATE users SET telegram_notifications=FALSE WHERE telegram_chat_id=$1', [String(chatId)]);
      await sendToChat(chatId as number, 'Alerts are off. Turn them on again in Nodbusiness Settings.');
    }
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Telegram webhook error');
  }
});

async function disconnect(req: Request, res: Response): Promise<void> {
  try {
    await pool.query('UPDATE users SET telegram_chat_id=NULL, telegram_notifications=FALSE, telegram_verified_at=NULL WHERE id=$1', [req.user!.id]);
    await pool.query('DELETE FROM telegram_link_tokens WHERE user_id=$1', [req.user!.id]);
    res.json({ connected: false, notifications_enabled: false });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Telegram disconnect error');
    res.status(500).json({ error: 'Failed to disconnect Telegram' });
  }
}
// The settings screen sends DELETE; POST is kept for older clients.
router.post('/disconnect', requireAuth, disconnect);
router.delete('/disconnect', requireAuth, disconnect);

router.get('/status', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query<{ telegram_chat_id: string | null; telegram_notifications: boolean; telegram_verified_at: Date | null }>(
      'SELECT telegram_chat_id, telegram_notifications, telegram_verified_at FROM users WHERE id=$1', [req.user!.id],
    );
    const connected = Boolean(rows[0]?.telegram_chat_id && rows[0]?.telegram_verified_at);
    res.json({
      connected,
      notifications_enabled: connected && Boolean(rows[0]?.telegram_notifications),
      bot_configured: !!BOT_TOKEN,
      linking_available: LINKING_READY,
      bot_username: LINKING_READY ? BOT_USERNAME : null,
      // A chat typed in before NB-530: kept, but never sent to until linked through the bot.
      needs_relink: Boolean(rows[0]?.telegram_chat_id && !rows[0]?.telegram_verified_at),
    });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Telegram status error');
    res.status(500).json({ error: 'Failed to get Telegram status' });
  }
});

// Turns Telegram notifications on or off (audit F-005: the settings toggle called this, which did not exist).
router.put('/notifications', requireAuth, async (req: Request, res: Response) => {
  const enabled = (req.body as { enabled?: unknown }).enabled;
  if (typeof enabled !== 'boolean') { res.status(400).json({ error: 'enabled must be true or false' }); return; }
  try {
    const { rows } = await pool.query<{ telegram_notifications: boolean }>(
      `UPDATE users SET telegram_notifications=$2 WHERE id=$1 AND ((telegram_chat_id IS NOT NULL AND telegram_verified_at IS NOT NULL) OR $2 = FALSE)
       RETURNING telegram_notifications`, [req.user!.id, enabled],
    );
    if (!rows.length) { res.status(409).json({ error: 'Connect Telegram first.', code: 'TELEGRAM_NOT_CONNECTED' }); return; }
    res.json({ enabled: rows[0].telegram_notifications });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Telegram notifications toggle error');
    res.status(500).json({ error: 'Failed to update Telegram notifications' });
  }
});

router.post('/test', requireAuth, testLimiter, async (req: Request, res: Response) => {
  if (!BOT_TOKEN) { res.status(503).json({ error: 'Telegram bot not configured' }); return; }
  try {
    await notifyUser(req.user!.id, '👋 <b>Test notification from Nodbusiness!</b>\nYour Telegram integration is working correctly.');
    res.json({ sent: true });
  } catch { res.status(500).json({ error: 'Failed to send test notification' }); }
});

module.exports = router;
module.exports.notifyUser = notifyUser;
