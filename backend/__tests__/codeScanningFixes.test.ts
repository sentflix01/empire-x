/**
 * Regression tests for the CodeQL alerts of 2026-12-22
 * (note/2026-12-22-code-scanning/README.md).
 */
import path from 'path';
import express from 'express';
import request from 'supertest';
import pool from '../db/pool';
import { cookieValue } from '../lib/cookies';
import { originMatcher, refuseCrossSiteCookieWrites } from '../lib/corsOrigins';
import { parseIntent } from '../lib/copilot';
import { importProductImage } from '../lib/productLookup';
import { queryStrings } from '../lib/queryStrings';
import { slugBase } from '../lib/showroomInput';
import { ownUploadPath } from '../middleware/upload';
import { listRecords, parseSort } from '../utils/crud';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { stripPgbouncerParam, pgDumpEnv, getBackupConnectionString, failureReason } = require('../scripts/backup-database');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const reviews = require('../routes/reviews');

const query = pool.query as jest.Mock;
beforeEach(() => query.mockReset().mockResolvedValue({ rows: [] }));

describe('query parameters', () => {
  it('keeps text and drops repeated or nested values', () => {
    expect(queryStrings({ search: 'abc', sort: ['a', 'b'], x: { y: '1' }, z: undefined })).toEqual({ search: 'abc' });
  });
});

describe('sorting never uses the caller\'s text as SQL', () => {
  it.each(['owner_id', '-contact_phone', 'id; DROP TABLE users', 'constructor', '', ['created_at', 'x']])('%p falls back to created_at', async (sort) => {
    expect(parseSort(sort).col).toBe('created_at');
    await listRecords('businesses', { sort: sort as string });
    expect(query.mock.calls[0][0]).toMatch(/ORDER BY created_at (ASC|DESC) LIMIT/);
  });

  it('still sorts by the columns the app uses', () => {
    expect(parseSort('-updated_at')).toEqual({ col: 'updated_at', dir: 'DESC' });
    expect(parseSort('updated_date')).toEqual({ col: 'updated_at', dir: 'ASC' });
    expect(parseSort()).toEqual({ col: 'created_at', dir: 'DESC' });
  });

  it.each([['-rating', 'r.rating DESC'], ['reviewer_id', 'r.created_at ASC'], ['nope', 'r.created_at ASC']])('reviews sort=%s', async (sort, order) => {
    const res = await request(express().use('/r', reviews)).get('/r').query({ sort });
    expect(res.status).toBe(200);
    expect(query.mock.calls[0][0]).toContain(`ORDER BY ${order}`);
  });

  it('reviews with a repeated sort parameter answer normally', async () => {
    expect((await request(express().use('/r', reviews)).get('/r?sort=a&sort=b')).status).toBe(200);
  });
});

describe('writes that carry the Demo cookie', () => {
  const app = express();
  app.use(refuseCrossSiteCookieWrites('demo_session', originMatcher(['https://shop.example'])));
  app.all('/x', (_req, res) => { res.json({ ok: true }); });
  const call = (method: 'get' | 'post', origin?: string, cookie = 'demo_session=t') => {
    const r = request(app)[method]('/x').set('Host', 'api.example');
    if (cookie) r.set('Cookie', cookie);
    return origin ? r.set('Origin', origin) : r;
  };

  it('are refused from another site', async () => {
    const res = await call('post', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ORIGIN_NOT_ALLOWED');
    expect((await call('post', 'null')).status).toBe(403);
  });

  it('are allowed from our own frontend, the API itself and callers without an Origin', async () => {
    expect((await call('post', 'https://shop.example')).status).toBe(200);
    expect((await call('post', 'http://api.example')).status).toBe(200);
    expect((await call('post')).status).toBe(200);
  });

  it('reads and requests without the cookie are not affected', async () => {
    expect((await call('get', 'https://evil.example')).status).toBe(200);
    expect((await call('post', 'https://evil.example', '')).status).toBe(200);
  });
});

describe('reading one cookie by name', () => {
  it.each([
    [undefined, undefined], ['', undefined], ['other=1', undefined], ['xdemo_session=1', undefined],
    ['a=1; demo_session=t.o.k=; b=2', 't.o.k='], ['demo_session=a%20b', 'a b'],
    ['demo_session=first; demo_session=second', 'first'],
    ['demo_session=%E0%A4%A', '%E0%A4%A'], // broken encoding is still a cookie, so it is refused, not ignored
  ])('%p gives %p', (header, value) => { expect(cookieValue(header, 'demo_session')).toBe(value); });
});

describe('importing a product photo', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });

  it.each([
    'https://images.openfoodfacts.org:8443/a.jpg', 'http://images.openfoodfacts.org/a.jpg',
    'https://images.openfoodfacts.org.evil.example/a.jpg', 'https://169.254.169.254/latest', 'https://images.openfoodfacts.org@evil.example/a.jpg',
  ])('refuses %s without a request', async (url) => {
    global.fetch = jest.fn();
    await expect(importProductImage(url)).rejects.toMatchObject({ status: 422 });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('drops a user name from the link and refuses redirects', async () => {
    const fetchMock = jest.fn().mockResolvedValue(new Response('no', { status: 404 }));
    global.fetch = fetchMock;
    await expect(importProductImage('https://user:pw@images.openfoodfacts.org/images/a.jpg')).rejects.toMatchObject({ status: 422 });
    expect(fetchMock.mock.calls[0][0]).toBe('https://images.openfoodfacts.org/images/a.jpg');
    expect(fetchMock.mock.calls[0][1].redirect).toBe('error');
  });

  it('stops reading a photo that passes 5 MB', async () => {
    let sent = 0;
    const body = new ReadableStream({ pull(c) { sent += 1; if (sent > 50) c.close(); else c.enqueue(new Uint8Array(1024 * 1024)); } });
    global.fetch = jest.fn().mockResolvedValue(new Response(body, { headers: { 'content-type': 'image/jpeg' } }));
    await expect(importProductImage('https://images.openfoodfacts.org/a.jpg')).rejects.toMatchObject({ status: 422, message: 'That photo is too large.' });
    expect(sent).toBeLessThan(10);
  });
});

describe('uploaded file paths', () => {
  const root = path.join(process.cwd(), process.env.UPLOAD_DIR ?? 'uploads');
  it('stay inside the upload folder', () => {
    expect(ownUploadPath(path.join(root, 'a.png'))).toBe(path.join(root, 'a.png'));
    expect(ownUploadPath(path.join(root, '..', 'package.json'))).toBeNull();
    expect(ownUploadPath('/etc/passwd')).toBeNull();
    expect(ownUploadPath(`${root}-other/a.png`)).toBeNull();
  });
});

describe('long input is read quickly', () => {
  it.each([`errors last ${'0'.repeat(200_000)}`, `mark ${' '.repeat(200_000)}`, `bug a${' '.repeat(200_000)}b`])('copilot message %#', (message) => {
    const start = Date.now();
    parseIntent(message);
    expect(Date.now() - start).toBeLessThan(500);
  });

  it('copilot still understands the commands', () => {
    expect(parseIntent('errors in the last 6 h')).toEqual({ intent: 'errors', hours: 6 });
    expect(parseIntent('Mark login bug  fixed.')).toEqual({ intent: 'done_item', query: 'login bug' });
    expect(parseIntent('/bug Title | more | extra')).toEqual({ intent: 'add_item', kind: 'bug', title: 'Title', description: 'more' });
  });

  it('website slugs are unchanged', () => {
    expect(slugBase('--My  Shop!--')).toBe('my-shop');
    expect(slugBase(`${'a'.repeat(59)} b`)).toBe('a'.repeat(59));
  });
});

describe('backup connection string', () => {
  it('matches the pooler by host, not anywhere in the address', () => {
    expect(stripPgbouncerParam('postgresql://postgres.abc:pw@aws-0-eu.pooler.supabase.com:6543/postgres?pgbouncer=true'))
      .toBe('postgresql://postgres.abc:pw@aws-0-eu.pooler.supabase.com:5432/postgres');
    const other = 'postgresql://postgres.abc:pw@db.example.com:5432/x?note=pooler.supabase.com';
    expect(stripPgbouncerParam(other)).toBe(other);
  });

  it('keeps the other parameters when pgbouncer=true comes first', () => {
    expect(stripPgbouncerParam('postgresql://postgres.abc:pw@aws-0-eu.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require'))
      .toBe('postgresql://postgres.abc:pw@aws-0-eu.pooler.supabase.com:5432/postgres?sslmode=require');
  });

  it('leaves session-mode and direct addresses alone', () => {
    for (const url of ['postgresql://postgres.abc:pw@aws-0-eu.pooler.supabase.com:5432/postgres', 'postgresql://postgres:pw@db.abc.supabase.co:5432/postgres?sslmode=require']) {
      expect(stripPgbouncerParam(url)).toBe(url);
    }
  });
});

describe('pg_dump connection settings', () => {
  const host = 'aws-0-eu.pooler.supabase.com';

  it.each(['p%ss', 'p ss', 'p@ss', 'p%40ss', 'plain'])('accepts the password "%s" exactly as the app does', (password) => {
    const env = pgDumpEnv(`postgresql://postgres.abc:${password}@${host}:5432/postgres`, {});
    expect(env).toMatchObject({
      PGHOST: host, PGPORT: '5432', PGUSER: 'postgres.abc', PGDATABASE: 'postgres',
      PGPASSWORD: password === 'p%40ss' ? 'p@ss' : password,
    });
  });

  it('drops driver-only parameters and never goes below TLS for a hosted database', () => {
    const mode = (query: string, env = {}) => pgDumpEnv(`postgresql://u:p@${host}:5432/postgres${query}`, env).PGSSLMODE;
    expect(mode('?connection_limit=5&uselibpqcompat=true')).toBe('require');
    expect(mode('?sslmode=no-verify')).toBe('require');
    expect(mode('?sslmode=disable')).toBe('require');
    expect(mode('?sslmode=verify-full')).toBe('verify-full');
    expect(pgDumpEnv('postgresql://u:p@localhost:5432/x', {}).PGSSLMODE).toBe('prefer');
    expect(pgDumpEnv('postgresql://u:p@db.example.com:5432/x', { NODE_ENV: 'production' }).PGSSLMODE).toBe('require');
  });
});

describe('backup database address', () => {
  const DATABASE_URL = 'postgresql://postgres.abc:pw@aws-0-eu.pooler.supabase.com:6543/postgres';
  const session = DATABASE_URL.replace(':6543', ':5432');

  it.each([undefined, '', '  ', '<pooler url>', 'postgresql://u:p#w@h:5432/d', '"postgresql://u:p@h:5432/d"', 'https://example.com'])(
    'uses DATABASE_URL when BACKUP_DATABASE_URL is %j', (BACKUP_DATABASE_URL) => {
      expect(getBackupConnectionString({ DATABASE_URL, BACKUP_DATABASE_URL })).toBe(session);
    });

  it('uses a valid BACKUP_DATABASE_URL', () => {
    expect(getBackupConnectionString({ DATABASE_URL, BACKUP_DATABASE_URL: 'postgresql://u:p@db.example.com:5432/d' }))
      .toBe('postgresql://u:p@db.example.com:5432/d');
  });
});

describe('backup failure reason', () => {
  it('keeps the reason set where the failure happened', () => {
    expect(failureReason(Object.assign(new Error('Invalid URL'), { publicReason: 'r2_upload' }))).toBe('r2_upload');
  });

  it.each([
    ['pg_dump exited 1: pg_dump: error: aborting because of server version mismatch', 'version_mismatch'],
    ['pg_dump exited 1: pg_dump: error: query failed: ERROR:  permission denied for schema vault', 'permission_denied'],
    ['pg_dump exited 1: connection to server at "1.2.3.4", port 5432 failed: FATAL:  Tenant or user not found', 'unknown_tenant_or_user'],
    ['pg_dump exited 1: connection to server failed: FATAL:  MaxClientsInSessionMode: max clients reached', 'too_many_connections'],
    ['pg_dump exited 1: connection to server failed: Connection refused', 'connection'],
    ['something else with hunter2', 'unknown'],
  ])('%s', (message, reason) => {
    expect(failureReason(new Error(message))).toBe(reason);
  });
});
