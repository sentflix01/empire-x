/**
 * Storage backup (audit NB-017): Supabase Storage → private R2 backup bucket.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const {
  storageSource, storageTarget, planBucket, selectExpiredTrash, runStorageBackup, authHeaders,
} = require('../scripts/backup-storage');

const ENV = {
  SUPABASE_URL: 'https://abcd1234.supabase.co',
  SUPABASE_STORAGE_KEY: 'sb_secret_test',
  SUPABASE_BUCKET: 'uploads',
  PRIVATE_SUPABASE_BUCKET: 'private-documents',
  BACKUP_R2_BUCKET_NAME: 'db-backups',
  BACKUP_R2_ACCOUNT_ID: 'acct',
  BACKUP_R2_ACCESS_KEY_ID: 'id',
  BACKUP_R2_SECRET_ACCESS_KEY: 'secret',
};

describe('backup-storage configuration', () => {
  it('is off without the source or target settings', () => {
    expect(storageSource({}).ok).toBe(false);
    expect(storageSource({ ...ENV, SUPABASE_STORAGE_KEY: '' }).reason).toBe('no_supabase_storage_key');
    expect(storageTarget({ ...ENV, BACKUP_R2_BUCKET_NAME: '' }).reason).toBe('no_backup_bucket');
  });

  it('refuses the public uploads bucket as the target', () => {
    expect(storageTarget({ ...ENV, R2_BUCKET_NAME: 'db-backups' }).reason).toBe('backup_bucket_is_public_uploads_bucket');
  });

  it('dedupes source buckets and skips unset ones', () => {
    const s = storageSource({ ...ENV, RECEIPTS_SUPABASE_BUCKET: 'private-documents' });
    expect(s.buckets).toEqual(['uploads', 'private-documents']);
  });

  it('sends sb_secret_ keys on apikey only', () => {
    expect(authHeaders('sb_secret_x')).toEqual({ apikey: 'sb_secret_x' });
    expect(authHeaders('eyJ.legacy')).toHaveProperty('Authorization', 'Bearer eyJ.legacy');
  });
});

describe('planBucket', () => {
  it('copies new and resized objects and soft-deletes vanished ones', () => {
    const plan = planBucket('uploads',
      [{ path: 'a.jpg', size: 10 }, { path: 'b/c.png', size: 5 }, { path: 'same.jpg', size: 3 }],
      [{ Key: 'storage/uploads/b/c.png', Size: 4 }, { Key: 'storage/uploads/same.jpg', Size: 3 }, { Key: 'storage/uploads/gone.jpg', Size: 1 }]);
    expect(plan.copy.map((c: { key: string }) => c.key)).toEqual(['storage/uploads/a.jpg', 'storage/uploads/b/c.png']);
    expect(plan.trash).toEqual(['storage/uploads/gone.jpg']);
    expect(plan.tooMany).toBe(false);
  });

  it('refuses a mass delete (empty listing from a wrong key)', () => {
    const backup = Array.from({ length: 20 }, (_, i) => ({ Key: `storage/uploads/f${i}`, Size: 1 }));
    expect(planBucket('uploads', [], backup).tooMany).toBe(true);
  });
});

describe('selectExpiredTrash', () => {
  it('purges soft-deleted copies older than retention only', () => {
    const now = Date.parse('2026-12-20T12:00:00Z');
    expect(selectExpiredTrash([
      'storage-deleted/2026-12-01/uploads/a', 'storage-deleted/2026-12-10/uploads/b', 'storage/uploads/c',
    ], 14, now)).toEqual(['storage-deleted/2026-12-01/uploads/a']);
  });
});

describe('runStorageBackup', () => {
  function fakeFetch(listing: Record<string, unknown[]>) {
    return jest.fn(async (url: string, init?: { body?: string }) => {
      if (url.includes('/object/list/')) {
        const bucket = decodeURIComponent(url.split('/object/list/')[1]);
        const { prefix, offset } = JSON.parse(init?.body ?? '{}');
        const rows = offset ? [] : (listing[`${bucket}:${prefix}`] ?? []);
        return { ok: true, status: 200, json: async () => rows };
      }
      return { ok: true, status: 200, headers: { get: () => 'image/jpeg' }, arrayBuffer: async () => new ArrayBuffer(3) };
    });
  }

  it('walks folders, copies, soft-deletes and purges', async () => {
    const sent: { name: string; input: Record<string, unknown> }[] = [];
    const r2: Record<string, { Key: string; Size: number }[]> = {
      'storage/uploads/': [{ Key: 'storage/uploads/old.jpg', Size: 9 }],
      'storage/private-documents/': [],
      'storage-deleted/': [{ Key: 'storage-deleted/2026-01-01/uploads/x', Size: 1 }],
    };
    const client = {
      send: jest.fn(async (cmd: { constructor: { name: string }; input: Record<string, unknown> }) => {
        sent.push({ name: cmd.constructor.name, input: cmd.input });
        if (cmd.constructor.name === 'ListObjectsV2Command') return { Contents: r2[cmd.input.Prefix as string] ?? [] };
        return {};
      }),
    };
    const fetchImpl = fakeFetch({
      'uploads:': [{ name: 'posts', id: null, metadata: null }, { name: 'top.jpg', id: '1', metadata: { size: 3 } }],
      'uploads:posts': [{ name: 'p.jpg', id: '2', metadata: { size: 3 } }],
      'private-documents:': [],
    });
    const r = await runStorageBackup({ env: ENV, fetchImpl, client, now: Date.parse('2026-12-09T03:00:00Z') });
    expect(r).toMatchObject({ ok: true, copied: 2, softDeleted: 1, purged: 1 });
    const puts = sent.filter((s) => s.name === 'PutObjectCommand').map((s) => s.input.Key);
    expect(puts).toEqual(['storage/uploads/top.jpg', 'storage/uploads/posts/p.jpg']);
    expect(sent.find((s) => s.name === 'CopyObjectCommand')?.input.Key).toBe('storage-deleted/2026-12-09/uploads/old.jpg');
    expect(sent.every((s) => s.input.Bucket === 'db-backups')).toBe(true);
  });

  it('dry run changes nothing', async () => {
    const client = { send: jest.fn(async () => ({ Contents: [] })) };
    const fetchImpl = fakeFetch({ 'uploads:': [{ name: 'a.jpg', id: '1', metadata: { size: 1 } }] });
    const r = await runStorageBackup({ env: ENV, fetchImpl, client, dryRun: true });
    expect(r.ok).toBe(true);
    expect(r.copied).toBe(0);
    expect(client.send.mock.calls.every((c: unknown[]) => (c[0] as { constructor: { name: string } }).constructor.name === 'ListObjectsV2Command')).toBe(true);
  });

  it('reports why it is off', async () => {
    await expect(runStorageBackup({ env: {} })).resolves.toEqual({ ok: false, reason: 'no_supabase_url' });
  });
});
