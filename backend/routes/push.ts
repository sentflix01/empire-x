import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import pool from '../db/pool';
import { requireAuth } from '../middleware/auth';
import {
  MAX_SUBSCRIPTIONS_PER_USER, PUSH_SEND_TIMEOUT_MS, arePushKeysValid, isAllowedPushEndpoint,
} from '../lib/pushEndpoint';
import { VAPID_PUBLIC_KEY, sendPushToUser } from '../lib/push';

const router = Router();

router.get('/vapid-public-key', (_req: Request, res: Response) => {
  if (!VAPID_PUBLIC_KEY) { res.status(503).json({ error: 'Push notifications not configured' }); return; }
  res.json({ publicKey: VAPID_PUBLIC_KEY });
});

router.post('/subscribe', requireAuth, async (req: Request, res: Response) => {
  const { endpoint, keys } = req.body as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    res.status(400).json({ error: 'endpoint and keys (p256dh, auth) are required' }); return;
  }
  // Only a browser push service, never an address of the member's choosing (NB-529).
  if (!isAllowedPushEndpoint(endpoint)) {
    res.status(400).json({ error: 'This push address is not from a supported browser push service.', code: 'PUSH_ENDPOINT_NOT_ALLOWED' }); return;
  }
  if (!arePushKeysValid(keys)) {
    res.status(400).json({ error: 'The push subscription keys are not valid.', code: 'PUSH_KEYS_INVALID' }); return;
  }
  try {
    // A browser's endpoint belongs to whoever subscribed last on it, so a shared
    // device stops receiving the previous account's notifications (NB-528).
    await pool.query(
      `INSERT INTO push_subscriptions (user_id,endpoint,p256dh,auth) VALUES ($1,$2,$3,$4)
       ON CONFLICT (endpoint) DO UPDATE SET user_id=EXCLUDED.user_id, p256dh=$3, auth=$4, updated_at=NOW()`,
      [req.user!.id, endpoint, keys.p256dh, keys.auth],
    );
    // At most MAX_SUBSCRIPTIONS_PER_USER browsers per account: the oldest go.
    await pool.query(
      `DELETE FROM push_subscriptions WHERE user_id=$1 AND id IN (
         SELECT id FROM push_subscriptions WHERE user_id=$1
          ORDER BY updated_at DESC, created_at DESC OFFSET $2)`,
      [req.user!.id, MAX_SUBSCRIPTIONS_PER_USER],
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
