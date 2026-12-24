import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth, requireAdmin, optionalAuth } from '../middleware/auth';
import { isEnabled, getAllFlags, setFlag, clearFlag } from '../lib/featureFlags';
import { auditLog } from '../lib/auditLogger';

const router = Router();

// A single non-sensitive availability check lets public pages decide whether
// to render the optional onboarding guide without exposing the flag registry.
router.get('/page-guided-tours', optionalAuth, async (req: Request, res: Response) => {
  try {
    res.json({ name: 'page_guided_tours', enabled_for_user: await isEnabled('page_guided_tours', req.user?.id ?? null) });
  } catch { res.status(500).json({ error: 'Failed to fetch flag' }); }
});

// Same kind of check for stories: the app hides the stories bar when it is off.
router.get('/stories', optionalAuth, async (req: Request, res: Response) => {
  try {
    res.json({ name: 'stories', enabled_for_user: await isEnabled('stories', req.user?.id ?? null) });
  } catch { res.status(500).json({ error: 'Failed to fetch flag' }); }
});

// Same kind of check for the business type picker on Create/Edit Business and in Studio.
router.get('/business-type-picker', optionalAuth, async (req: Request, res: Response) => {
  try {
    res.json({ name: 'business_type_picker', enabled_for_user: await isEnabled('business_type_picker', req.user?.id ?? null) });
  } catch { res.status(500).json({ error: 'Failed to fetch flag' }); }
});

// Business & Commerce (audit 2026-11-27) and Health & Medical (2026-11-28) features: public availability checks
// only, so checkout and Studio know what to show. The server still enforces
// each flag on the routes that change data.
// The flag name is the path with '-' read as '_' (e.g. /gift-cards → gift_cards).
router.get([
  '/commerce-starter-content',
  '/checkout-coupons',
  '/product-variants',
  '/checkout-delivery',
  '/multi-item-checkout',
  '/health-starter-content',
  '/health-service-reviews',
  '/appointment-booking',
  '/beauty-starter-content',
  '/appointment-staff',
  '/appointment-deposits',
  '/gift-cards',
  '/food-starter-content',
  '/menu-ordering',
  '/order-times',
  '/catering-requests',
  '/publish-acknowledgements',
  '/hospitality-starter-content',
  '/tour-departures',
  '/fixed-start-times',
  '/date-requests',
  '/rentals-by-day',
  '/professional-starter-content',
  '/quote-requests',
  '/job-applications',
  '/meeting-modes',
  '/education-starter-content',
  '/class-enrolment',
  '/school-applications',
  '/learner-details',
  '/weekly-lessons',
  '/transport-starter-content',
  '/transport-details',
  '/parcel-tracking',
  '/rental-options',
  '/vehicle-enquiries',
  '/construction-starter-content',
  '/job-details',
  '/equipment-hire',
  '/unit-enquiries',
  '/agriculture-starter-content',
  '/farm-units',
  '/repeat-orders',
  '/export-lots',
  '/animal-enquiries',
  '/farm-details',
  '/item-choices',
  '/appointment-reminders',
  '/studio-preview-editing',
  '/studio-inline-text',
  '/studio-inline-photos',
  '/studio-inline-items',
  '/studio-inline-list-items',
  '/studio-section-drag',
  '/studio-add-missing-words',
  '/studio-inline-details',
  '/studio-words-menu',
  '/studio-item-drag',
  '/studio-inline-settings',
  '/studio-page-words',
  '/studio-settings-beside',
  '/studio-form-hidden-default',
  '/studio-show-problems',
  '/website-history',
  '/my-business',
], optionalAuth, async (req: Request, res: Response) => {
  const name = req.path.slice(1).replace(/-/g, '_') as Parameters<typeof isEnabled>[0];
  try {
    res.json({ name, enabled_for_user: await isEnabled(name, req.user?.id ?? null) });
  } catch { res.status(500).json({ error: 'Failed to fetch flag' }); }
});
// Same kind of check for the navigation layout (sidebar, bottom bar, feed tabs).
router.get('/navigation-v2', optionalAuth, async (req: Request, res: Response) => {
  try {
    res.json({ name: 'navigation_v2', enabled_for_user: await isEnabled('navigation_v2', req.user?.id ?? null) });
  } catch { res.status(500).json({ error: 'Failed to fetch flag' }); }
});

// Same kind of check for the top-bar language picker.
router.get('/language-picker', optionalAuth, async (req: Request, res: Response) => {
  try {
    res.json({ name: 'language_picker', enabled_for_user: await isEnabled('language_picker', req.user?.id ?? null) });
  } catch { res.status(500).json({ error: 'Failed to fetch flag' }); }
});

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const all = await getAllFlags();
    const result: Record<string, unknown> = {};
    for (const [name, flag] of Object.entries(all)) {
      result[name] = {
        ...flag,
        enabled_for_user: await isEnabled(name, req.user!.id),
      };
    }
    res.json(result);
  } catch { res.status(500).json({ error: 'Failed to fetch flags' }); }
});

router.get('/:name', requireAuth, async (req: Request, res: Response) => {
  try {
    const enabled = await isEnabled(req.params.name, req.user!.id);
    res.json({ name: req.params.name, enabled_for_user: enabled });
  } catch { res.status(500).json({ error: 'Failed to fetch flag' }); }
});

// An admin override is kept until it is changed or cleared (audit NB-310); it
// reaches every instance within a minute. An FF_<NAME> env var still wins.
router.put('/:name', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { enabled, rollout } = req.body as { enabled?: boolean; rollout?: number };
  if (typeof enabled !== 'boolean') { res.status(400).json({ error: 'enabled (boolean) is required' }); return; }
  if (rollout !== undefined && rollout !== null && (typeof rollout !== 'number' || !Number.isInteger(rollout) || rollout < 0 || rollout > 100)) {
    res.status(400).json({ error: 'rollout must be a whole number from 0 to 100' }); return;
  }
  try {
    const ok = await setFlag(req.params.name, enabled, rollout ?? null);
    if (!ok) { res.status(404).json({ error: 'Unknown feature flag' }); return; }
    await auditLog({
      actor_id: req.user!.id, actor_email: req.user!.email ?? null, action: 'feature_flag.set', entity_type: 'feature_flag',
      metadata: { flag: req.params.name, enabled, rollout: rollout ?? null }, ip_address: req.ip ?? null, user_agent: req.get('user-agent') ?? null,
    });
    res.json({ success: true, name: req.params.name, enabled, rollout });
  } catch { res.status(500).json({ error: 'Failed to update flag' }); }
});

// Clears the admin override, so the flag follows its default again.
router.delete('/:name', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const ok = await clearFlag(req.params.name);
    if (!ok) { res.status(404).json({ error: 'Unknown feature flag' }); return; }
    await auditLog({
      actor_id: req.user!.id, actor_email: req.user!.email ?? null, action: 'feature_flag.cleared', entity_type: 'feature_flag',
      metadata: { flag: req.params.name }, ip_address: req.ip ?? null, user_agent: req.get('user-agent') ?? null,
    });
    res.json({ success: true, name: req.params.name });
  } catch { res.status(500).json({ error: 'Failed to clear flag' }); }
});

module.exports = router;
