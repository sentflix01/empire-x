/**
 * Personal location sharing (lib/locationSharing.ts): my own setting and place, and GET /friends, the places friends
 * share with me now. GET /api/maps/nearby (type=people) lists the same friends within a distance.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { AUDIENCES, getSharing, MAX_FRIENDS, placesSharedWith, savePosition, setSharing, type LocationAudience } from '../lib/locationSharing';
import { isUuid } from '../lib/uuidParams';

const router = Router();

router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try { res.json(await getSharing(req.user!.id, req.realOnly)); }
  catch { res.status(500).json({ error: 'Failed to load location sharing' }); }
});

router.get('/friends', requireAuth, async (req: Request, res: Response) => {
  try { res.json(await placesSharedWith(req.user!.id, req.realOnly)); }
  catch { res.status(500).json({ error: "Failed to load friends' locations" }); }
});

router.put('/', requireAuth, async (req: Request, res: Response) => {
  const { audience, friend_ids: friendIds } = (req.body ?? {}) as { audience?: unknown; friend_ids?: unknown };
  if (!AUDIENCES.includes(audience as LocationAudience)) { res.status(422).json({ error: `audience must be one of: ${AUDIENCES.join(', ')}` }); return; }
  if (friendIds !== undefined && (!Array.isArray(friendIds) || friendIds.length > MAX_FRIENDS || !friendIds.every(isUuid))) {
    res.status(422).json({ error: `friend_ids must be a list of at most ${MAX_FRIENDS} user ids` }); return;
  }
  try {
    const result = await setSharing(req.user!.id, audience as LocationAudience, (friendIds as string[] | undefined)?.map((id) => id.toLowerCase()));
    if (result === 'none_selected') { res.status(422).json({ error: 'Choose at least one friend', code: result }); return; }
    if (result === 'not_friends') { res.status(422).json({ error: 'You can choose only people who follow you and whom you follow', code: result }); return; }
    res.json(await getSharing(req.user!.id, req.realOnly));
  } catch { res.status(500).json({ error: 'Failed to save location sharing' }); }
});

router.put('/position', requireAuth, async (req: Request, res: Response) => {
  const { lat, lon } = (req.body ?? {}) as { lat?: unknown; lon?: unknown };
  if (typeof lat !== 'number' || typeof lon !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) {
    res.status(422).json({ error: 'lat and lon must be numbers inside their valid range' }); return;
  }
  try {
    if (!await savePosition(req.user!.id, lat, lon)) { res.status(409).json({ error: 'Location sharing is off', code: 'sharing_off' }); return; }
    res.status(204).end();
  } catch { res.status(500).json({ error: 'Failed to save your location' }); }
});

module.exports = router;
