import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth, requireAdmin, optionalAuth } from '../middleware/auth';
import { isEnabled, getAllFlags, setFlag } from '../lib/featureFlags';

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
const PUBLIC_FLAG_ROUTES: Record<string, Parameters<typeof isEnabled>[0]> = {
  'commerce-starter-content': 'commerce_starter_content',
  'checkout-coupons': 'checkout_coupons',
  'product-variants': 'product_variants',
  'checkout-delivery': 'checkout_delivery',
  'multi-item-checkout': 'multi_item_checkout',
  'health-starter-content': 'health_starter_content',
  'health-service-reviews': 'health_service_reviews',
  'appointment-booking': 'appointment_booking',
  'beauty-starter-content': 'beauty_starter_content',
  'appointment-staff': 'appointment_staff',
  'appointment-deposits': 'appointment_deposits',
  'gift-cards': 'gift_cards',
  'food-starter-content': 'food_starter_content',
  'menu-ordering': 'menu_ordering',
  'order-times': 'order_times',
  'catering-requests': 'catering_requests',
  'publish-acknowledgements': 'publish_acknowledgements',
  'hospitality-starter-content': 'hospitality_starter_content',
  'tour-departures': 'tour_departures',
  'fixed-start-times': 'fixed_start_times',
  'date-requests': 'date_requests',
  'rentals-by-day': 'rentals_by_day',
  'professional-starter-content': 'professional_starter_content',
  'quote-requests': 'quote_requests',
  'job-applications': 'job_applications',
  'meeting-modes': 'meeting_modes',
  'education-starter-content': 'education_starter_content',
  'class-enrolment': 'class_enrolment',
  'school-applications': 'school_applications',
  'learner-details': 'learner_details',
  'weekly-lessons': 'weekly_lessons',
  'transport-starter-content': 'transport_starter_content',
  'transport-details': 'transport_details',
  'parcel-tracking': 'parcel_tracking',
  'rental-options': 'rental_options',
  'vehicle-enquiries': 'vehicle_enquiries',
  'construction-starter-content': 'construction_starter_content',
  'job-details': 'job_details',
  'equipment-hire': 'equipment_hire',
  'unit-enquiries': 'unit_enquiries',
  'agriculture-starter-content': 'agriculture_starter_content',
  'farm-units': 'farm_units',
  'repeat-orders': 'repeat_orders',
  'export-lots': 'export_lots',
  'animal-enquiries': 'animal_enquiries',
  'farm-details': 'farm_details',
  'item-choices': 'item_choices',
  'appointment-reminders': 'appointment_reminders',
};
for (const [route, name] of Object.entries(PUBLIC_FLAG_ROUTES)) {
  router.get(`/${route}`, optionalAuth, async (req: Request, res: Response) => {
    try {
      res.json({ name, enabled_for_user: await isEnabled(name, req.user?.id ?? null) });
    } catch { res.status(500).json({ error: 'Failed to fetch flag' }); }
  });
}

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

router.put('/:name', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { enabled, rollout } = req.body as { enabled?: boolean; rollout?: number };
  if (typeof enabled !== 'boolean') { res.status(400).json({ error: 'enabled (boolean) is required' }); return; }
  try {
    const ok = await setFlag(req.params.name, enabled, rollout ?? null);
    if (!ok) { res.status(503).json({ error: 'Redis not configured — flags can only be updated via env vars' }); return; }
    res.json({ success: true, name: req.params.name, enabled, rollout });
  } catch { res.status(500).json({ error: 'Failed to update flag' }); }
});

module.exports = router;
