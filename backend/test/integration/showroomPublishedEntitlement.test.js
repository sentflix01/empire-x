'use strict';

const request = require('supertest');
const express = require('express');
const pool = require('../helpers/mockPool');

jest.mock('../../middleware/auth', () => ({
  requireAuth: (req, _res, next) => { req.user = { id: 'owner-1', role: 'user', is_demo: false }; next(); },
  optionalAuth: (_req, _res, next) => next(),
}));
jest.mock('../../middleware/cache', () => ({
  cacheMiddleware: () => (_req, _res, next) => next(),
  invalidateCache: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../utils/crud', () => ({
  listRecords: jest.fn(), getRecord: jest.fn(), createRecord: jest.fn(), deleteRecord: jest.fn(),
  updateRecord: jest.fn(async (_t, id, data) => ({ id, ...data })),
  withoutProtectedFields: (data) => ({ ...data }),
}));
// This file checks plan limits; "Before you publish" acknowledgements have their own DB tests (showroomLifecycle).
jest.mock('../../lib/publishAcknowledgements', () => ({
  publishCheck: jest.fn().mockResolvedValue({ topics: [], missing: [], phrases: [], required: true }),
}));
jest.mock('../../lib/businessSubscriptionPolicy', () => ({
  getBusinessSubscriptionAccess: jest.fn().mockResolvedValue({ hiddenFromPublic: false }),
  getRequiredBusinessTier: jest.fn(() => 'pro'),
  canPublishBusinessSite: jest.fn().mockResolvedValue(false),
  publishRefusal: jest.fn(async (businessId, _ownerId, draftId) => ({ status: 402, body: { error: 'subscription_required', businessId, draftId, requiredTier: 'pro' } })),
  isBusinessOwnerBlocked: jest.fn().mockResolvedValue(false),
}));

// Website history has its own tests against real Postgres (test/db/showroomHistory.db.test.js).
process.env.FF_WEBSITE_HISTORY = 'false';
afterAll(() => { delete process.env.FF_WEBSITE_HISTORY; });

const crud = require('../../utils/crud');
const policy = require('../../lib/businessSubscriptionPolicy');
const showrooms = require('../../routes/showrooms');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/showrooms', showrooms);
  return app;
}

function publishedShowroom() {
  pool.query.mockImplementation(async (sql) => {
    if (/SELECT owner_id, status, expires_at, business_id, sections(, cover_image, logo_url)?(, removed_at)? FROM showrooms/.test(sql)) {
      return { rows: [{ owner_id: 'owner-1', status: 'published', expires_at: null, business_id: 'biz-1', sections: '[]' }] };
    }
    if (/SELECT id FROM businesses WHERE id=\$1 AND owner_id=\$2/.test(sql)) return { rows: [{ id: 'biz-1' }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  pool.query.mockReset();
});

describe('editing a published showroom re-checks section entitlements', () => {
  it('rejects adding sections above the plan without sending status', async () => {
    publishedShowroom();
    const res = await request(buildApp()).put('/api/showrooms/4a811d8f-8886-4844-824b-84f15dacebe9').send({ sections: JSON.stringify([{ type: 'hero' }, { type: 'live_location_tracking' }]) });
    expect(res.status).toBe(402);
    expect(res.body.error).toBe('subscription_required');
    expect(policy.canPublishBusinessSite).toHaveBeenCalledWith('biz-1', 'owner-1', JSON.stringify([{ type: 'hero' }, { type: 'live_location_tracking' }]), '4a811d8f-8886-4844-824b-84f15dacebe9');
    expect(crud.updateRecord).not.toHaveBeenCalled();
  });

  it('still allows text edits that do not touch sections', async () => {
    publishedShowroom();
    const res = await request(buildApp()).put('/api/showrooms/4a811d8f-8886-4844-824b-84f15dacebe9').send({ title: 'New title' });
    expect(res.status).toBe(200);
    expect(policy.canPublishBusinessSite).not.toHaveBeenCalled();
  });

  it('allows section edits the plan covers', async () => {
    publishedShowroom();
    policy.canPublishBusinessSite.mockResolvedValueOnce(true);
    const res = await request(buildApp()).put('/api/showrooms/4a811d8f-8886-4844-824b-84f15dacebe9').send({ sections: JSON.stringify([{ type: 'hero' }]) });
    expect(res.status).toBe(200);
    expect(crud.updateRecord).toHaveBeenCalled();
  });
});
