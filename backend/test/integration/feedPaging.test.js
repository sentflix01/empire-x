'use strict';

/**
 * The ranked home feed orders by score, so it pages by position within a fixed
 * snapshot ("<ISO>|<offset>"), not by created_at. Before this, the app sent
 * `offset` (ignored by the API) and scrolling re-fetched page 1.
 */
const request = require('supertest');
const express = require('express');
const pool = require('../helpers/mockPool');

jest.mock('../../middleware/auth', () => ({
  requireAuth: (req, _res, next) => next(),
  optionalAuth: (req, _res, next) => { req.user = { id: 'u1', role: 'user' }; next(); },
}));
jest.mock('../../middleware/cache', () => ({ cacheMiddleware: () => (_req, _res, next) => next(), invalidateCache: jest.fn() }));
jest.mock('../../socket', () => ({ emitNotification: jest.fn() }));

const posts = require('../../routes/posts');
const { parseFeedCursor } = posts;

function app() {
  const a = express();
  a.use('/api/posts', posts);
  return a;
}

beforeEach(() => { pool.query.mockReset(); pool.query.mockResolvedValue({ rows: [] }); });

describe('parseFeedCursor', () => {
  it('starts a snapshot at now with no cursor', () => {
    const now = new Date('2026-10-16T10:00:00Z');
    expect(parseFeedCursor(undefined, now)).toEqual({ snapshot: now, offset: 0 });
  });

  it('reads snapshot and offset, and accepts an old timestamp-only cursor', () => {
    expect(parseFeedCursor('2026-10-16T10:00:00.000Z|30')).toEqual({ snapshot: new Date('2026-10-16T10:00:00Z'), offset: 30 });
    expect(parseFeedCursor('2026-10-16T10:00:00.000Z')).toEqual({ snapshot: new Date('2026-10-16T10:00:00Z'), offset: 0 });
  });

  it('reads a keyset cursor for posts after the ranked window', () => {
    expect(parseFeedCursor('k|1700000000000000|00000000-0000-4000-8000-000000000000'))
      .toEqual({ after: { us: '1700000000000000', id: '00000000-0000-4000-8000-000000000000' } });
  });

  it('rejects bad cursors', () => {
    for (const bad of ['nonsense', '2026-10-16T10:00:00Z|-1', '2026-10-16T10:00:00Z|1.5', '2026-10-16T10:00:00Z|999999', 'k|12a|00000000-0000-4000-8000-000000000000', 'k|1|nope']) {
      expect(parseFeedCursor(bad)).toBeNull();
    }
  });
});

describe('GET /api/posts?feed=true', () => {
  it('scores against the snapshot and pages with OFFSET', async () => {
    const rows = Array.from({ length: 15 }, (_, i) => ({ id: `p${i}`, created_at: new Date() }));
    pool.query.mockImplementation(async (sql) => (/LIMIT \$1 OFFSET \$4/.test(sql) ? { rows } : { rows: [] }));
    const res = await request(app()).get('/api/posts?feed=true&limit=15&cursor=' + encodeURIComponent('2026-10-16T10:00:00.000Z|15'));
    expect(res.status).toBe(200);
    const [sql, params] = pool.query.mock.calls.find(([q]) => /LIMIT \$1 OFFSET \$4/.test(q));
    expect(sql).toMatch(/\$2::timestamptz-p\.created_at/);
    expect(sql).toMatch(/LIMIT \$1 OFFSET \$4/);
    // Only a bounded window of recent posts is scored (audit NB-013).
    expect(sql).toMatch(/p\.created_at >= \$2::timestamptz - interval '168 hours'/);
    expect(sql).toMatch(/ORDER BY p\.created_at DESC, p\.id DESC LIMIT 500\)/);
    expect(params[1]).toEqual(new Date('2026-10-16T10:00:00Z'));
    expect(params[3]).toBe(15);
    expect(res.body.next_cursor).toBe('2026-10-16T10:00:00.000Z|30');
  });

  it('ends paging on a short page when no older posts are left', async () => {
    pool.query.mockImplementation(async (sql) => (/LIMIT \$1 OFFSET \$4/.test(sql) ? { rows: [{ id: 'p1', created_at: new Date() }] } : { rows: [] }));
    const res = await request(app()).get('/api/posts?feed=true&limit=15');
    expect(res.body.next_cursor).toBeNull();
  });

  it('fills a short ranked page with older posts and continues by keyset', async () => {
    const older = Array.from({ length: 14 }, (_, i) => ({ id: `00000000-0000-4000-8000-0000000000${String(i).padStart(2, '0')}`, feed_cursor_us: String(1_700_000_000_000_000 - i) }));
    pool.query.mockImplementation(async (sql) => {
      if (/LIMIT \$1 OFFSET \$4/.test(sql)) return { rows: [{ id: 'ranked1' }] };
      if (/ORDER BY p\.created_at ASC, p\.id ASC LIMIT 1/.test(sql)) return { rows: [{ us: '1700000000000001', id: '11111111-1111-4111-8111-111111111111' }] };
      if (/\(p\.created_at, p\.id\) </.test(sql)) return { rows: older };
      return { rows: [] };
    });
    const res = await request(app()).get('/api/posts?feed=true&limit=15');
    expect(res.body.posts.map((p) => p.id)).toEqual(['ranked1', ...older.map((p) => p.id)]);
    expect(res.body.posts.every((p) => !('feed_cursor_us' in p))).toBe(true);
    expect(res.body.next_cursor).toBe(`k|1699999999999987|${older[13].id}`);
    const [, params] = pool.query.mock.calls.find(([q]) => /\(p\.created_at, p\.id\) </.test(q));
    expect(params.slice(0, 3)).toEqual([14, '1700000000000001', '11111111-1111-4111-8111-111111111111']);
  });

  it('rejects a malformed cursor', async () => {
    expect((await request(app()).get('/api/posts?feed=true&cursor=nonsense')).status).toBe(400);
  });
});
