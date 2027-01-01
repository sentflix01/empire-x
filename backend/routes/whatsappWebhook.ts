/**
 * routes/whatsappWebhook.ts — messages from WhatsApp (Meta Cloud API), for phone sign-in (lib/whatsappLogin.ts).
 * index.ts gives this path the raw body: the signature covers the exact bytes.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import { handleWebhook, isFromMeta, webhookChallenge } from '../lib/whatsappLogin';

const router = Router();

/** Meta checks the address once, when it is set up. */
router.get('/', (req: Request, res: Response) => {
  const challenge = webhookChallenge(req.query as Record<string, unknown>);
  if (challenge === null) { res.sendStatus(403); return; }
  res.type('text/plain').send(challenge);
});

router.post('/', async (req: Request, res: Response) => {
  if (!isFromMeta(req.body, req.get('x-hub-signature-256'))) { res.sendStatus(401); return; }
  let payload: unknown;
  try { payload = JSON.parse((req.body as Buffer).toString('utf8')); } catch { res.sendStatus(400); return; }
  try {
    await handleWebhook(payload);
    res.sendStatus(200);
  } catch (err) {
    // Not 200: Meta sends it again. Handling a message twice changes nothing.
    logger.error({ err: (err as Error).message }, 'WhatsApp webhook failed');
    res.sendStatus(500);
  }
});

module.exports = router;
