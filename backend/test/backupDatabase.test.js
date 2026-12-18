'use strict';

/**
 * Database backups (scripts/backup-database.js, TD-022).
 * Backups must go to a private bucket of their own, never the public uploads
 * bucket; a dump left on local disk is "not durable"; retention keeps the
 * newest few; uploads are verified by size.
 */

jest.mock('../lib/logger', () => ({ warn: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() }));
jest.mock('../db/poolJsShim.cjs', () => ({ query: jest.fn().mockResolvedValue({ rows: [] }) }));

const fs = require('fs');
const os = require('os');
const path = require('path');
const { backupTarget, selectExpired, pruneR2, uploadToR2 } = require('../scripts/backup-database');

const creds = { R2_ACCOUNT_ID: 'acct', R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'secret' };
const DAY = 24 * 60 * 60 * 1000;

describe('backupTarget', () => {
  test('needs a dedicated backup bucket', () => {
    expect(backupTarget({ ...creds, R2_BUCKET_NAME: 'uploads' })).toEqual({ ok: false, reason: 'no_backup_bucket' });
  });

  test('refuses the public uploads bucket', () => {
    expect(backupTarget({ ...creds, R2_BUCKET_NAME: 'uploads', BACKUP_R2_BUCKET_NAME: ' uploads ' }))
      .toEqual({ ok: false, reason: 'backup_bucket_is_public_uploads_bucket' });
  });

  test('uses the uploads credentials by default', () => {
    expect(backupTarget({ ...creds, R2_BUCKET_NAME: 'uploads', BACKUP_R2_BUCKET_NAME: 'backups-private' }))
      .toEqual({ ok: true, bucket: 'backups-private', accountId: 'acct', accessKeyId: 'id', secretAccessKey: 'secret' });
  });

  test('prefers credentials limited to the backup bucket', () => {
    const t = backupTarget({
      ...creds, BACKUP_R2_BUCKET_NAME: 'backups-private',
      BACKUP_R2_ACCESS_KEY_ID: 'bid', BACKUP_R2_SECRET_ACCESS_KEY: 'bsecret',
    });
    expect(t.accessKeyId).toBe('bid');
    expect(t.secretAccessKey).toBe('bsecret');
  });

  test('reports missing credentials', () => {
    expect(backupTarget({ BACKUP_R2_BUCKET_NAME: 'backups-private' })).toEqual({ ok: false, reason: 'no_backup_credentials' });
  });
});

describe('selectExpired', () => {
  const now = Date.parse('2026-12-04T00:00:00Z');
  const obj = (daysAgo, name = `nodbusiness-${daysAgo}.sql.gz`) => ({ Key: `backups/${name}`, LastModified: new Date(now - daysAgo * DAY) });

  test('deletes only backups past retention', () => {
    const objects = [obj(1), obj(2), obj(3), obj(10), obj(15), obj(30)];
    expect(selectExpired(objects, 14, now).sort()).toEqual(['backups/nodbusiness-15.sql.gz', 'backups/nodbusiness-30.sql.gz']);
  });

  test('always keeps the newest three, however old', () => {
    const objects = [obj(40), obj(50), obj(60), obj(70)];
    expect(selectExpired(objects, 14, now)).toEqual(['backups/nodbusiness-70.sql.gz']);
  });

  test('ignores objects that are not backups', () => {
    const objects = [obj(1), obj(2), obj(3), obj(90, 'notes.txt')];
    expect(selectExpired(objects, 14, now)).toEqual([]);
  });
});

describe('R2 operations', () => {
  const target = { bucket: 'backups-private', accountId: 'a', accessKeyId: 'b', secretAccessKey: 'c' };

  test('pruneR2 pages through the listing and deletes expired backups', async () => {
    const old = new Date(Date.now() - 60 * DAY);
    const pages = [
      { Contents: [1, 2, 3].map((i) => ({ Key: `backups/nodbusiness-new${i}.sql.gz`, LastModified: new Date() })), IsTruncated: true, NextContinuationToken: 't' },
      { Contents: [{ Key: 'backups/nodbusiness-old.sql.gz', LastModified: old }], IsTruncated: false },
    ];
    const sent = [];
    const client = { send: jest.fn(async (cmd) => { sent.push(cmd); return cmd.constructor.name === 'ListObjectsV2Command' ? pages.shift() : {}; }) };
    expect(await pruneR2(target, client)).toBe(1);
    const del = sent.find((c) => c.constructor.name === 'DeleteObjectsCommand');
    expect(del.input.Bucket).toBe('backups-private');
    expect(del.input.Delete.Objects).toEqual([{ Key: 'backups/nodbusiness-old.sql.gz' }]);
  });

  test('uploadToR2 fails when the stored size differs from the dump', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-test-'));
    const file = path.join(dir, 'nodbusiness-x.sql.gz');
    fs.writeFileSync(file, Buffer.alloc(100, 1));
    try {
      // A fake R2 that answers HEAD with the given size and closes the upload stream.
      const fakeR2 = (storedSize) => ({ send: jest.fn(async (cmd) => {
        if (cmd.input.Body) for await (const _chunk of cmd.input.Body) { /* drain like a real upload */ }
        return cmd.constructor.name === 'HeadObjectCommand' ? { ContentLength: storedSize } : {};
      }) });
      const client = fakeR2(40);
      await expect(uploadToR2(target, file, 'backups/nodbusiness-x.sql.gz', client)).rejects.toThrow('size');
      const put = client.send.mock.calls[0][0];
      expect(put.input.Bucket).toBe('backups-private');

      const ok = fakeR2(100);
      await expect(uploadToR2(target, file, 'backups/nodbusiness-x.sql.gz', ok)).resolves.toBe(100);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

// Audit NB-296: the daily job must not answer "done" when no durable backup
// was made, or the scheduled-jobs workflow stays green while backups are missing.
describe('runScheduledBackup', () => {
  const pool = require('../db/poolJsShim.cjs');
  const { runScheduledBackup, BackupNotDurableError } = require('../scripts/backup-database');
  const saved = { ...process.env };

  // claimed: whether the run claim (database_backup_lock) succeeds.
  // last: the stored last_database_backup value, if any.
  function mockDb({ claimed = true, last } = {}) {
    pool.query.mockImplementation(async (sql) => {
      if (/SELECT value FROM app_settings/.test(sql)) return { rows: last ? [{ value: last }] : [] };
      if (/database_backup_lock/.test(sql) && /INSERT/.test(sql)) return { rows: claimed ? [{ key: 'database_backup_lock' }] : [] };
      return { rows: [] };
    });
  }
  const outcomes = () => pool.query.mock.calls
    .filter(([sql]) => /'last_database_backup'/.test(sql) && /INSERT/.test(sql))
    .map(([, params]) => JSON.parse(params[0]).status);

  beforeEach(() => {
    pool.query.mockReset();
    process.env.BACKUP_SCHEDULE_ENABLED = 'true';
    delete process.env.DATABASE_URL;
  });
  afterAll(() => { process.env = saved; pool.query.mockResolvedValue({ rows: [] }); });

  test('throws when the run made no backup, keeping the recorded reason', async () => {
    mockDb();
    const err = await runScheduledBackup().catch((e) => e);
    expect(err).toBeInstanceOf(BackupNotDurableError);
    expect(err.result).toEqual({ ok: false, reason: 'no_database_url' });
    // Recorded once as 'skipped', never overwritten with 'failed'.
    expect(outcomes()).toEqual(['skipped']);
  });

  test('does not throw when another instance is already running the backup', async () => {
    mockDb({ claimed: false });
    await expect(runScheduledBackup()).resolves.toEqual({ ok: false, reason: 'already_running' });
  });

  test('skips without throwing when the last good backup is recent', async () => {
    mockDb({ last: { status: 'ok', at: new Date(Date.now() - 2 * 3_600_000).toISOString() } });
    await expect(runScheduledBackup()).resolves.toMatchObject({ skipped: 'recent' });
  });

  test('a recent backup that was not durable does not count as recent', async () => {
    mockDb({ last: { status: 'not_durable', at: new Date(Date.now() - 2 * 3_600_000).toISOString() } });
    await expect(runScheduledBackup()).rejects.toBeInstanceOf(BackupNotDurableError);
  });

  test('does nothing when the schedule is disabled', async () => {
    delete process.env.BACKUP_SCHEDULE_ENABLED;
    process.env.NODE_ENV = 'test';
    await expect(runScheduledBackup()).resolves.toEqual({ skipped: 'disabled' });
  });
});
