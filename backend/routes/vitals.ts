import { Router } from 'express';
import type { Request, Response } from 'express';
import { parseVitals, recordVitals } from '../lib/webVitals';

const router = Router();

/**
 * POST /api/vitals — Core Web Vitals from a sample of real page loads (audit NB-334).
 * No sign-in (guests' pages count too). Same-origin only and rate-limited in
 * index.ts. Body: `{ metrics: [{ name, value, rating, route, navigationType? }] }`
 * (at most 10). Answers 204 whatever was kept, so the browser never retries;
 * malformed metrics are dropped. Nothing is stored in the database.
 */
router.post('/', (req: Request, res: Response) => {
  recordVitals(parseVitals(req.body));
  res.status(204).end();
});

module.exports = router;
