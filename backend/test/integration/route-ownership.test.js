'use strict';

const request = require('supertest');
const express = require('express');
const pool = require('../helpers/mockPool');

jest.mock('../../middleware/auth', () => ({
  requireAuth: (_req, _res, next) => next(),
  optionalAuth: (_req, _res, next) => next(),
}));
jest.mock('../../middleware/cache', () => ({
  cacheMiddleware: () => (_req, _res, next) => next(),
  invalidateCache: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../utils/crud', () => ({
  getRecord: jest.fn(),
  listRecords: jest.fn(),
  createRecord: jest.fn(),
  updateRecord: jest.fn(),
  deleteRecord: jest.fn(),
  withoutProtectedFields: (data, ownerColumn) => {
    const safe = { ...data };
    for (const field of ['id', 'created_at', 'updated_at', ownerColumn]) delete safe[field];
    return safe;
  },
}));
jest.mock('../../routes/hashtags', () => ({
  syncHashtags: jest.fn().mockResolvedValue(undefined),
  resyncHashtags: jest.fn().mockResolvedValue(undefined),
  unlinkHashtags: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../socket', () => ({
  emitNewMessage: jest.fn(), emitMessageEdited: jest.fn(), emitMessageDeleted: jest.fn(),
  emitNotification: jest.fn(), emitPresenceUpdated: jest.fn(), emitNewPost: jest.fn(), removeUserFromConversationRoom: jest.fn(), emitToUser: jest.fn(),
}));

const crud = require('../../utils/crud');
const posts = require('../../routes/posts');
const profiles = require('../../routes/profiles');
const messages = require('../../routes/messages');
const notifications = require('../../routes/notifications');
const businesses = require('../../routes/businesses');
const friends = require('../../routes/friends');

function buildApp(router, base, user = { id: 'user-1', role: 'user' }) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = user;
    req.realOnly = req.headers['x-real-only'] === '1';
    next();
  });
  app.use(base, router);
  return app;
}

beforeEach(() => {
  jest.clearAllMocks();
  pool.query.mockReset();
});

describe('route ownership and mass assignment boundaries', () => {
  it('does not let a post author replace author identity or engagement counters', async () => {
    crud.getRecord.mockResolvedValue({ author_id: 'user-1' });
    crud.updateRecord.mockResolvedValue({ id: '114b54f4-c76e-4f72-80e1-88e76ce10e56', content: 'Updated' });

    const response = await request(buildApp(posts, '/api/posts')).put('/api/posts/114b54f4-c76e-4f72-80e1-88e76ce10e56').send({
      content: 'Updated', author_id: 'victim', like_count: 999, created_at: '2000-01-01',
    });

    expect(response.status).toBe(200);
    expect(crud.updateRecord).toHaveBeenCalledWith('posts', '114b54f4-c76e-4f72-80e1-88e76ce10e56', { content: 'Updated', edited_at: expect.any(String) });
  });




  it('does not let users choose business ids or timestamps when creating a business', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ blocked: false }] }) // creation block
      .mockResolvedValueOnce({ rows: [] });                   // no duplicate just created
    crud.createRecord.mockResolvedValue({ id: 'business-new', owner_id: 'user-1' });

    const response = await request(buildApp(businesses, '/api/businesses')).post('/api/businesses').send({
      id: 'victim-business', owner_id: 'victim', created_at: '2000-01-01', updated_at: '2000-01-01',
      business_name: 'My business', business_category: 'Retail',
    });

    expect(response.status).toBe(201);
    expect(pool.query).toHaveBeenCalledWith(expect.stringContaining('FROM business_creation_blocks'), ['user-1']);
    expect(crud.createRecord).toHaveBeenCalledWith('businesses', {
      business_name: 'My business', business_category: 'Retail', owner_id: 'user-1',
    });
    // The owner's profile must see the new business at once (it was cached for 30 s).
    expect(require('../../middleware/cache').invalidateCache).toHaveBeenCalledWith('businesses:list');
  });

  it('rejects server-managed business fields such as ratings on create (NB-038)', async () => {
    pool.query.mockResolvedValue({ rows: [{ blocked: false }] });

    const response = await request(buildApp(businesses, '/api/businesses')).post('/api/businesses').send({
      business_name: 'My business', business_category: 'Retail', average_rating: 5, review_count: 999,
    });

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(response.body.fields.map((f) => f.field).sort()).toEqual(['average_rating', 'review_count']);
    expect(crud.createRecord).not.toHaveBeenCalled();
  });

  it('rejects server-managed business fields on edit and writes only owner-editable ones (NB-038)', async () => {
    const id = '7e83ca2a-65d6-490a-809c-8570c6c905a9';
    crud.getRecord.mockResolvedValue({ owner_id: 'user-1' });
    crud.updateRecord.mockResolvedValue({ id });
    const app = buildApp(businesses, '/api/businesses');

    for (const field of ['average_rating', 'review_count', 'legacy_migrated_at', 'is_verified']) {
      const rejected = await request(app).put(`/api/businesses/${id}`).send({ business_name: 'Renamed', [field]: 5 });
      expect(rejected.status).toBe(422);
      expect(rejected.body.fields).toEqual([{ field, message: 'Unknown or read-only field' }]);
    }
    expect(crud.updateRecord).not.toHaveBeenCalled();

    // The web form sends the whole form plus owner_id; owner_id is ignored.
    const hours = JSON.stringify(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => ({ day, open: true, from: '09:00', to: '17:00' })));
    const ok = await request(app).put(`/api/businesses/${id}`).send({
      business_name: 'Renamed', business_description: 'New text', business_hours: hours, owner_id: 'victim', id,
    });
    expect(ok.status).toBe(200);
    expect(crud.updateRecord).toHaveBeenCalledWith('businesses', id, {
      business_name: 'Renamed', business_description: 'New text', business_hours: hours,
    });
  });

  it('answers a repeated create with the business it just made, not a duplicate', async () => {
    const existing = { id: 'business-1', owner_id: 'user-1', business_name: 'My business' };
    pool.query
      .mockResolvedValueOnce({ rows: [{ blocked: false }] })
      .mockResolvedValueOnce({ rows: [existing] });

    const response = await request(buildApp(businesses, '/api/businesses')).post('/api/businesses').send({
      business_name: ' my business ', business_category: 'Retail',
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(existing);
    expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining("INTERVAL '2 minutes'"), ['user-1', ' my business ']);
    expect(crud.createRecord).not.toHaveBeenCalled();
  });

  it('blocks business creation during the subscription restriction period', async () => {
    pool.query.mockResolvedValue({ rows: [{ blocked: true }] });

    const response = await request(buildApp(businesses, '/api/businesses')).post('/api/businesses').send({
      business_name: 'My business', business_category: 'Retail',
    });

    expect(response.status).toBe(423);
    expect(response.body.error).toBe('business_creation_blocked');
    expect(crud.createRecord).not.toHaveBeenCalled();
  });


  it('filters demo users out of Real-mode mutual friend results', async () => {
    pool.query.mockResolvedValue({ rows: [] });

    const response = await request(buildApp(friends, '/api/friends'))
      .get('/api/friends/mutual').set('x-real-only', '1');

    expect(response.status).toBe(200);
    // One filter over every candidate (shared follows and follow-backs); the behaviour is in qaPass3LowFeed.db.test.js.
    expect(pool.query.mock.calls[0][0].match(/u\.is_seed=FALSE AND u\.is_demo=FALSE/g)).toHaveLength(1);
  });

  it('does not let profile owners self-verify or change counters and identity', async () => {
    crud.getRecord.mockResolvedValue({ id: '259a1c56-43a1-43c3-80c3-ca7962bcd7fd', user_id: 'user-1' });

    const response = await request(buildApp(profiles, '/api/profiles')).put('/api/profiles/259a1c56-43a1-43c3-80c3-ca7962bcd7fd').send({
      user_id: 'victim', is_verified: true, follower_count: 10000, points: 999999,
    });

    expect(response.status).toBe(400);
    expect(crud.updateRecord).not.toHaveBeenCalled();
  });

  it('returns a public profile projection without personal phone, coordinates, or private JSON buckets', async () => {
    // No block between the two (QA pass 3, T-21 checks blocks before showing a profile).
    pool.query.mockImplementation(async (sql) => (/FROM blocks/.test(sql)
      ? { rows: [] }
      : { rows: [{ id: 'profile-2', user_id: 'cdea1179-dc24-420e-8d60-3e195283eb44', display_name: 'Public name' }] }));

    const response = await request(buildApp(profiles, '/api/profiles')).get('/api/profiles/by-user/cdea1179-dc24-420e-8d60-3e195283eb44');

    expect(response.status).toBe(200);
    expect(pool.query.mock.calls[0][0]).not.toContain('up.*');
    expect(pool.query.mock.calls[0][0]).not.toContain('up.phone');
    expect(pool.query.mock.calls[0][0]).not.toContain('up.latitude');
    expect(pool.query.mock.calls[0][0]).not.toContain('up.extra_json');
  });

  it('filters server-owned fields when a user creates their own profile', async () => {
    pool.query.mockResolvedValue({ rows: [] });
    crud.createRecord.mockResolvedValue({ id: 'profile-new', user_id: 'user-1', display_name: 'New name' });

    const response = await request(buildApp(profiles, '/api/profiles')).post('/api/profiles').send({
      user_id: 'victim', display_name: ' New name ', is_verified: true, follower_count: 999, points: 9999,
    });

    expect(response.status).toBe(201);
    expect(crud.createRecord).toHaveBeenCalledWith('user_profiles', {
      display_name: 'New name', user_id: 'user-1',
    });
  });

  it('does not let conversation admins rewrite participant or admin identity through metadata updates', async () => {
    const CONV = '11111111-1111-4111-8111-111111111111';
    pool.query.mockImplementation((sql) => {
      if (sql.startsWith('SELECT * FROM conversations')) return Promise.resolve({ rows: [{ id: CONV, type: 'group', participant_ids: '[]', admin_id: 'admin-1' }] });
      if (sql.startsWith('SELECT role FROM conversation_participants')) return Promise.resolve({ rows: [{ role: 'admin' }] });
      if (sql.startsWith('SELECT user_id FROM conversation_participants')) return Promise.resolve({ rows: [{ user_id: 'admin-1' }] });
      return Promise.resolve({ rows: [] });
    });

    const response = await request(buildApp(messages, '/api/messages', { id: 'admin-1', role: 'user' }))
      .put(`/api/messages/conversations/${CONV}`)
      .send({ admin_id: 'victim', participant_ids: '["victim"]', last_message: 'spoofed' });

    expect(response.status).toBe(422);
    expect(pool.query.mock.calls.some(([sql]) => sql.startsWith('UPDATE conversations'))).toBe(false);
  });

  it('prevents users from sending fabricated notifications to other accounts', async () => {
    const response = await request(buildApp(notifications, '/api/notifications')).post('/api/notifications').send({
      user_id: 'victim', type: 'order', title: 'Click my link', link: 'https://example.invalid',
    });

    expect(response.status).toBe(403);
    expect(crud.createRecord).not.toHaveBeenCalled();
  });


});
