/**
 * routes/tracking.ts — public parcel tracking (Transport & Logistics audit F-003;
 * flag parcel_tracking). Builder A.
 *
 * GET /api/track/:ref — anyone with the reference number sees the business's
 * name and the delivery's status with times. Nothing else: not the owner's
 * label, the order, the sender or the receiver. Rate-limited so numbers cannot
 * be guessed in bulk (10 characters from 32 → about 10^15 numbers).
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import pool from '../db/pool';
import * as apiError from '../lib/apiError';
import { isEnabled } from '../lib/featureFlags';
import { REF_RE, TRACKING_LABELS, normaliseRef, type TrackingStatus } from '../lib/transport';

const router = Router();
const isDev = process.env.NODE_ENV === 'development';
const trackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 60, skip: () => isDev, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many lookups. Please try again later.' },
});

router.get('/:ref', trackLimiter, async (req: Request, res: Response) => {
  const ref = normaliseRef(req.params.ref);
  res.set('Cache-Control', 'no-store');
  if (!REF_RE.test(ref)) { apiError.notFound(res, 'No delivery has this number. Check it and try again.'); return; }
  try {
    if (!(await isEnabled('parcel_tracking', null))) {
      res.status(503).json({ error: 'Parcel tracking is not available right now', code: 'FEATURE_OFF' }); return;
    }
    const { rows: [d] } = await pool.query(
      `SELECT t.ref, t.status, t.events, t.updated_at, b.business_name, b.business_contact_phone
         FROM parcel_trackings t JOIN businesses b ON b.id = t.business_id
        WHERE t.ref = $1`, [ref]);
    if (!d) { apiError.notFound(res, 'No delivery has this number. Check it and try again.'); return; }
    const events = (Array.isArray(d.events) ? d.events as Array<{ status?: string; at?: string }> : [])
      .filter((e) => e && typeof e.status === 'string' && e.status in TRACKING_LABELS)
      .map((e) => ({ status: e.status, label: TRACKING_LABELS[e.status as TrackingStatus], at: e.at }));
    res.json({
      tracking: {
        ref: d.ref, status: d.status, label: TRACKING_LABELS[d.status as TrackingStatus], events, updated_at: d.updated_at,
        business: { name: d.business_name, phone: d.business_contact_phone ?? null },
      },
    });
  } catch {
    apiError.serverError(res, 'Could not look up the delivery');
  }
});

module.exports = router;
