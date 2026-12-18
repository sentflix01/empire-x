import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import pool from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { loadWebPush, type WebPushApi } from '../lib/webPush';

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

export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  url = '/notifications',
): Promise<void> {
  if (!webpush) return;
  try {
    const { rows } = await pool.query('SELECT * FROM push_subscriptions WHERE user_id=$1', [userId]);
    for (const sub of rows) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({ title, body, url, icon: '/icons/icon-192-v3.png' }),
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
  try {
    // A browser's endpoint belongs to whoever subscribed last on it, so a shared
    // device stops receiving the previous account's notifications (NB-528).
    await pool.query(
      `INSERT INTO push_subscriptions (user_id,endpoint,p256dh,auth) VALUES ($1,$2,$3,$4)
       ON CONFLICT (endpoint) DO UPDATE SET user_id=EXCLUDED.user_id, p256dh=$3, auth=$4, updated_at=NOW()`,
      [req.user!.id, endpoint, keys.p256dh, keys.auth],
    );
    res.status(201).json({ subscribed: true });
  } catch { res.status(500).json({ error: 'Failed to save subscription' }); }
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
// Older app versions called DELETE /subscribe, which did not exist, so turning
// push off always failed (NB-527). Kept as an alias for clients already deployed.
router.delete('/subscribe', requireAuth, unsubscribe);

module.exports = router;
module.exports.sendPushToUser = sendPushToUser;
