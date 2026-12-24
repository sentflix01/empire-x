// Public availability checks for the Business & Commerce features
// (note/2026-11-27-business-commerce-audit). Each answers only on/off for the
// caller and never exposes the flag registry.
jest.mock('../middleware/auth', () => ({
  requireAuth: (_req, res) => res.status(401).json({ error: 'auth' }),
  optionalAuth: (req, _res, next) => { if (req.user === undefined) req.user = null; next(); },
  requireAdmin: (_req, _res, next) => next(),
}));
jest.mock('../lib/featureFlags', () => ({ isEnabled: jest.fn(), getAllFlags: jest.fn(), setFlag: jest.fn() }));

const express = require('express');
const request = require('supertest');
const { isEnabled } = require('../lib/featureFlags');
const flagsRouter = require('../routes/flags');

const ROUTES = {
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
  'latest-news': 'latest_news',
  'waiting-list': 'waiting_list',
  'loyalty-card': 'loyalty_card',
  memberships: 'memberships',
  'job-applications': 'job_applications',
  'meeting-modes': 'meeting_modes',
  'appointment-reminders': 'appointment_reminders',
};

describe('Business & Commerce public flag checks', () => {
  const app = express();
  app.use('/api/flags', flagsRouter);
  beforeEach(() => jest.clearAllMocks());

  it.each(Object.entries(ROUTES))('GET /api/flags/%s answers for a guest', async (route, name) => {
    isEnabled.mockResolvedValue(true);
    const res = await request(app).get(`/api/flags/${route}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ name, enabled_for_user: true });
    expect(isEnabled).toHaveBeenCalledWith(name, null);
  });

  it('answers 500 without details when the flag store fails', async () => {
    isEnabled.mockRejectedValue(new Error('redis down'));
    const res = await request(app).get('/api/flags/commerce-starter-content');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toMatch(/redis/);
  });
});
