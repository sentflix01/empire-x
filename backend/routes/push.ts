import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import pool from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { loadWebPush, type WebPushApi } from '../lib/webPush';
import type { NoticeText } from '../lib/notices';
import { MAX_SUBSCRIPTIONS_PER_USER, PUSH_SEND_TIMEOUT_MS, arePushKeysValid, isAllowedPushEndpoint } from '../lib/pushEndpoint';

const router = Router();

// ── VAPID setup ───────────────────────────────────────────────────────────────
const VAPID_PUBLIC_KEY  = process.env.VAPID_PUBLIC_KEY;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;
const VAPID_SUBJECT     = process.env.VAPID_SUBJECT ?? 'mailto:support@nodbusiness.app';

let webpush: WebPushApi | null = null;
if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush = loadWebPush();
  try {
    webpush?.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  } catch (err) {
    // Invalid VAPID keys: say so loudly instead of sending nothing quietly.
    logger.error({ err: (err as Error).message }, 'VAPID keys rejected: push notifications are off');
    webpush = null;
  }
}

/** `am`: the same message in Amharic, sent instead when the person's account uses Amharic (users.language, migrate151). */
export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  url = '/notifications',
  am?: NoticeText | null,
): Promise<void> {
  if (!webpush) return;
  try {
    const { rows } = await pool.query('SELECT * FROM push_subscriptions WHERE user_id=$1', [userId]);
    if (!rows.length) return;
    if (am && (await pool.query('SELECT language FROM users WHERE id=$1', [userId])).rows[0]?.language === 'am') ({ title, body } = am);
    for (const sub of rows) {
      // Never send to an address that is not a browser push service (audit NB-529).
      if (!isAllowedPushEndpoint(sub.endpoint)) continue;
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({ title, body, url, icon: '/icons/icon-192-v3.png' }),
          { timeout: PUSH_SEND_TIMEOUT_MS, TTL: 24 * 60 * 60 },
        );
      } catch (err: unknown) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await pool.query('DELETE FROM push_subscriptions WHERE id=$1', [sub.id]);
        }
      }
    }
  } catch (err) {
    logger.error({ err: (err as Error).message, userId }, 'Push notification error');
  }
}

router.get('/vapid-public-key', (_req: Request, res: Response) => {
  if (!VAPID_PUBLIC_KEY) { res.status(503).json({ error: 'Push notifications not configured' }); return; }
  res.json({ publicKey: VAPID_PUBLIC_KEY });
});

router.post('/subscribe', requireAuth, async (req: Request, res: Response) => {
  const { endpoint, keys } = req.body as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    res.status(400).json({ error: 'endpoint and keys (p256dh, auth) are required' }); return;
  }
  if (!isAllowedPushEndpoint(endpoint)) {
    // The host only (never the full address, which is a secret), so a new browser service is noticed.
    let host = 'invalid';
    try { host = new URL(String(endpoint)).hostname.slice(0, 200); } catch { /* not a URL */ }
    logger.warn({ host }, 'Push subscription refused: not a known browser push service');
    res.status(400).json({ error: 'This push address is not from a supported browser push service.', code: 'PUSH_ENDPOINT_NOT_ALLOWED' }); return;
  }
  if (!arePushKeysValid(keys)) {
    res.status(400).json({ error: 'The push subscription keys are not valid.', code: 'PUSH_KEYS_INVALID' }); return;
  }
  try {
    // The address belongs to one browser, so it moves to whoever turned push on last:
    // on a shared device the previous account's notifications stop (audit NB-528).
    await pool.query(
      `INSERT INTO push_subscriptions (user_id,endpoint,p256dh,auth) VALUES ($1,$2,$3,$4)
       ON CONFLICT (endpoint) DO UPDATE SET user_id=EXCLUDED.user_id, p256dh=$3, auth=$4, updated_at=NOW()`,
      [req.user!.id, endpoint, keys.p256dh, keys.auth],
    );
    await pool.query(
      `DELETE FROM push_subscriptions WHERE id IN (
         SELECT id FROM push_subscriptions WHERE user_id=$1 ORDER BY updated_at DESC, created_at DESC OFFSET $2)`,
      [req.user!.id, MAX_SUBSCRIPTIONS_PER_USER],
    );
    res.status(201).json({ subscribed: true });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Push subscription could not be saved');
    res.status(500).json({ error: 'Failed to save subscription' });
  }
});

async function unsubscribe(req: Request, res: Response): Promise<void> {
  const { endpoint } = (req.body ?? {}) as { endpoint?: string };
  if (!endpoint) { res.status(400).json({ error: 'endpoint is required' }); return; }
  try {
    await pool.query('DELETE FROM push_subscriptions WHERE user_id=$1 AND endpoint=$2', [req.user!.id, endpoint]);
    res.json({ unsubscribed: true });
  } catch { res.status(500).json({ error: 'Failed to remove subscription' }); }
}
router.delete('/unsubscribe', requireAuth, unsubscribe);
// The app called this path, which did not exist, so turning push off always failed (audit NB-527).
// Kept for app versions already open in a browser.
router.delete('/subscribe', requireAuth, unsubscribe);

module.exports = router;
module.exports.sendPushToUser = sendPushToUser;
