/**
 * lib/push.ts — Web Push sending (moved from routes/push.ts, audit NB-052, so
 * routes and lib modules no longer import a route file to send a push).
 * routes/push.ts keeps the subscribe endpoints and re-exports sendPushToUser.
 */
import logger from './logger';
import pool from '../db/pool';
import { loadWebPush, type WebPushApi } from './webPush';
import { PUSH_SEND_TIMEOUT_MS, isAllowedPushEndpoint } from './pushEndpoint';

// ── VAPID setup ───────────────────────────────────────────────────────────────
export const VAPID_PUBLIC_KEY  = process.env.VAPID_PUBLIC_KEY;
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
      // Rows stored before the endpoint check (NB-529) are dropped, not sent to.
      if (!isAllowedPushEndpoint(sub.endpoint)) {
        await pool.query('DELETE FROM push_subscriptions WHERE id=$1', [sub.id]);
        continue;
      }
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
