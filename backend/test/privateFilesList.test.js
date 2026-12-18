'use strict';

/**
 * listPrivateFiles on Supabase Storage (audit NB-472): pages through
 * POST /storage/v1/object/list/{bucket}, reports folders (null id) and files
 * with their age, skips the folder placeholder, and fails loudly on an error.
 */
jest.mock('../db/pool', () => ({ __esModule: true, default: {}, getCurrentDatabaseEnvironment: () => 'real' }));

const ENV = { ...process.env };
let fetchMock;

beforeEach(() => {
  process.env.SUPABASE_URL = 'https://abcdefgh.supabase.co';
  process.env.SUPABASE_STORAGE_KEY = 'test-key';
  process.env.PRIVATE_SUPABASE_BUCKET = 'private-test';
  process.env.SUPABASE_BUCKET = 'public-test';
  fetchMock = jest.fn();
  global.fetch = fetchMock;
});
afterEach(() => { process.env = { ...ENV }; jest.resetModules(); });

const ok = (body) => ({ ok: true, status: 200, json: async () => body });

test('lists files and folders across pages', async () => {
  const { listPrivateFiles } = require('../lib/privateFiles');
  const page1 = Array.from({ length: 1000 }, (_, i) => ({ name: `f${i}.jpg`, id: `id-${i}`, created_at: '2026-12-01T00:00:00Z' }));
  fetchMock
    .mockResolvedValueOnce(ok(page1))
    .mockResolvedValueOnce(ok([
      { name: 'sub', id: null, created_at: null },
      { name: '.emptyFolderPlaceholder', id: 'p', created_at: '2026-12-01T00:00:00Z' },
    ]));
  const entries = await listPrivateFiles('verification/abc');
  expect(entries).toHaveLength(1001);
  expect(entries[0]).toEqual({ name: 'f0.jpg', ref: 'private:verification/abc/f0.jpg', createdAt: new Date('2026-12-01T00:00:00Z') });
  expect(entries[1000]).toEqual({ name: 'sub', ref: null, createdAt: null });

  const [url, init] = fetchMock.mock.calls[1];
  expect(url).toBe('https://abcdefgh.supabase.co/storage/v1/object/list/private-test');
  expect(init.method).toBe('POST');
  expect(JSON.parse(init.body)).toMatchObject({ prefix: 'verification/abc', limit: 1000, offset: 1000 });
});

test('throws when storage refuses the list', async () => {
  const { listPrivateFiles } = require('../lib/privateFiles');
  fetchMock.mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({}) });
  await expect(listPrivateFiles('verification')).rejects.toThrow('Private file list failed [403]');
});

test('refuses folder names outside the safe pattern', async () => {
  const { listPrivateFiles } = require('../lib/privateFiles');
  await expect(listPrivateFiles('../etc')).rejects.toThrow('Invalid private folder');
  expect(fetchMock).not.toHaveBeenCalled();
});
