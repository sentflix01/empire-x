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
