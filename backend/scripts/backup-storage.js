/**
 * scripts/backup-storage.js — copy Supabase Storage files to the private R2
 * backup bucket (audit NB-017).
 *
 * Why: Supabase database backups do not include Storage objects, so without
 * this a deleted bucket or a bad delete loses identity documents, receipts and
 * every uploaded image for good.
 *
 * What it does, per source bucket (SUPABASE_BUCKET, PRIVATE_SUPABASE_BUCKET,
 * RECEIPTS_SUPABASE_BUCKET; unset ones are skipped):
 *   1. Lists every object through the Storage API (server-only key).
 *   2. Copies objects that are new or changed (by size) to
 *      `storage/<bucket>/<path>` in BACKUP_R2_BUCKET_NAME — the same PRIVATE
 *      bucket the database dumps use, never the public uploads bucket.
 *   3. Objects that are gone from the source are MOVED to
 *      `storage-deleted/<YYYY-MM-DD>/<bucket>/<path>` (soft delete), so a bad
 *      delete can be undone for BACKUP_RETENTION_DAYS (default 14) days.
 *   4. Purges `storage-deleted/<date>/` copies older than that, so erased
 *      personal data leaves the backup within the same window as database
 *      dumps (GDPR Art. 17 / DECISIONS 2026-12-09 "storage backup").
 *
 * Safety: refuses to soft-delete more than half of a bucket's backup copies in
 * one run (an empty listing from a wrong key must not wipe the backup); the
 * operator removes such a prefix by hand after checking.
 *
 * Off by default: the storage-backup workflow runs it only when its secrets
 * exist. Manual run (needs the same env as the backend):
 *   node scripts/backup-storage.js            # copy + soft-delete + purge
 *   node scripts/backup-storage.js --dry-run  # list what it would do
 */
'use strict';

const path = require('path');
require('dotenv').config({ quiet: true, path: path.join(__dirname, '..', '.env') });

const STORAGE_PREFIX = 'storage/';
const TRASH_PREFIX = 'storage-deleted/';
const MAX_TRASH_RATIO = 0.5;
const LIST_PAGE = 1000;

function authHeaders(key) {
  // Same rule as middleware/upload.ts getSupabaseStorageAuthHeaders: new
  // sb_secret_ keys are opaque and go on `apikey` only.
  if (key.startsWith('sb_secret_')) return { apikey: key };
  return { Authorization: `Bearer ${key}`, apikey: key };
}

/** Where to read from, or why not. */
function storageSource(env = process.env) {
  const projectUrl = (env.SUPABASE_API_URL || env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (env.SUPABASE_STORAGE_KEY || '').trim();
  const buckets = [...new Set([env.SUPABASE_BUCKET, env.PRIVATE_SUPABASE_BUCKET, env.RECEIPTS_SUPABASE_BUCKET]
    .map((b) => (b || '').trim()).filter(Boolean))];
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(projectUrl)) return { ok: false, reason: 'no_supabase_url' };
  if (!key) return { ok: false, reason: 'no_supabase_storage_key' };
  if (!buckets.length) return { ok: false, reason: 'no_source_buckets' };
  return { ok: true, projectUrl, key, buckets };
}

/** Where to write to, or why not. Same rules as the database backup. */
function storageTarget(env = process.env) {
  const bucket = (env.BACKUP_R2_BUCKET_NAME || '').trim();
  const accountId = env.BACKUP_R2_ACCOUNT_ID || env.R2_ACCOUNT_ID;
  const accessKeyId = env.BACKUP_R2_ACCESS_KEY_ID || env.R2_ACCESS_KEY_ID;
  const secretAccessKey = env.BACKUP_R2_SECRET_ACCESS_KEY || env.R2_SECRET_ACCESS_KEY;
  if (!bucket) return { ok: false, reason: 'no_backup_bucket' };
  if (env.R2_BUCKET_NAME && bucket === env.R2_BUCKET_NAME.trim()) return { ok: false, reason: 'backup_bucket_is_public_uploads_bucket' };
  if (!accountId || !accessKeyId || !secretAccessKey) return { ok: false, reason: 'no_backup_credentials' };
  return { ok: true, bucket, accountId, accessKeyId, secretAccessKey };
}

const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/');

/** Every object in a Supabase bucket: [{ path, size }]. Folders are walked. */
async function listSupabaseBucket(source, bucket, fetchImpl = fetch) {
  const out = [];
  const folders = [''];
  while (folders.length) {
    const prefix = folders.shift();
    for (let offset = 0; ; offset += LIST_PAGE) {
      const res = await fetchImpl(`${source.projectUrl}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
        method: 'POST',
        headers: { ...authHeaders(source.key), 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix, limit: LIST_PAGE, offset, sortBy: { column: 'name', order: 'asc' } }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`Supabase list ${bucket}/${prefix} failed [${res.status}]`);
      const entries = await res.json();
      for (const e of entries) {
        const full = prefix ? `${prefix}/${e.name}` : e.name;
        // Folders have no id and no metadata; the placeholder keeps empty folders alive.
        if (e.id == null && e.metadata == null) folders.push(full);
        else if (e.name !== '.emptyFolderPlaceholder') out.push({ path: full, size: Number(e.metadata?.size ?? -1) });
      }
      if (entries.length < LIST_PAGE) break;
    }
  }
  return out;
}

async function listR2(client, bucket, prefix) {
  const { ListObjectsV2Command } = require('@aws-sdk/client-s3');
  const out = [];
  let token;
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token }));
    for (const o of page.Contents ?? []) out.push({ Key: o.Key, Size: o.Size, LastModified: o.LastModified });
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return out;
}

/** What to copy and what to soft-delete for one bucket. Pure: tested directly. */
function planBucket(bucket, sourceObjects, backupObjects) {
  const base = `${STORAGE_PREFIX}${bucket}/`;
  const backed = new Map(backupObjects.map((o) => [o.Key, o.Size]));
  const wanted = new Set();
  const copy = [];
  for (const o of sourceObjects) {
    const key = base + o.path;
    wanted.add(key);
    if (!backed.has(key) || (o.size >= 0 && backed.get(key) !== o.size)) copy.push({ path: o.path, key });
  }
  const trash = backupObjects.map((o) => o.Key).filter((k) => k.startsWith(base) && !wanted.has(k));
  const tooMany = trash.length > 10 && trash.length > backupObjects.length * MAX_TRASH_RATIO;
  return { copy, trash, tooMany };
}

/** Soft-deleted copies past retention. Pure: tested directly. */
function selectExpiredTrash(keys, retentionDays, now = Date.now()) {
  const cutoff = now - retentionDays * 24 * 60 * 60 * 1000;
  return keys.filter((k) => {
    const m = /^storage-deleted\/(\d{4}-\d{2}-\d{2})\//.exec(k);
    return m && Date.parse(`${m[1]}T00:00:00Z`) < cutoff;
  });
}

function r2Client(target) {
  const { S3Client } = require('@aws-sdk/client-s3');
  return new S3Client({
    region: 'auto',
    endpoint: `https://${target.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: target.accessKeyId, secretAccessKey: target.secretAccessKey },
  });
}

async function runStorageBackup({ env = process.env, fetchImpl = fetch, client, now = Date.now(), dryRun = false, log = console } = {}) {
  const source = storageSource(env);
  if (!source.ok) return { ok: false, reason: source.reason };
  const target = storageTarget(env);
  if (!target.ok) return { ok: false, reason: target.reason };
  const s3 = client ?? r2Client(target);
  const { PutObjectCommand, CopyObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
  const retentionDays = parseInt(env.BACKUP_RETENTION_DAYS ?? '14', 10) || 14;
  const day = new Date(now).toISOString().slice(0, 10);
  const summary = { ok: true, copied: 0, softDeleted: 0, purged: 0, buckets: {} };

  for (const bucket of source.buckets) {
    const objects = await listSupabaseBucket(source, bucket, fetchImpl);
    const backed = await listR2(s3, target.bucket, `${STORAGE_PREFIX}${bucket}/`);
    const plan = planBucket(bucket, objects, backed);
    summary.buckets[bucket] = { source: objects.length, copy: plan.copy.length, softDelete: plan.trash.length };
    if (plan.tooMany) {
      summary.ok = false;
      summary.buckets[bucket].refused = `would soft-delete ${plan.trash.length} of ${backed.length} copies`;
      log.error(`backup-storage: ${bucket}: refusing to soft-delete ${plan.trash.length} of ${backed.length} copies; check the source key and bucket`);
    }
    if (dryRun) continue;
    for (const item of plan.copy) {
      const res = await fetchImpl(`${source.projectUrl}/storage/v1/object/authenticated/${encodeURIComponent(bucket)}/${encodePath(item.path)}`, {
        headers: authHeaders(source.key),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`Supabase download ${bucket}/${item.path} failed [${res.status}]`);
      const body = Buffer.from(await res.arrayBuffer());
      await s3.send(new PutObjectCommand({
        Bucket: target.bucket, Key: item.key, Body: body,
        ContentType: res.headers.get('content-type') || 'application/octet-stream',
      }));
      summary.copied += 1;
    }
    if (!plan.tooMany) {
      for (const key of plan.trash) {
        const trashKey = `${TRASH_PREFIX}${day}/${key.slice(STORAGE_PREFIX.length)}`;
        await s3.send(new CopyObjectCommand({ Bucket: target.bucket, Key: trashKey, CopySource: `${target.bucket}/${encodePath(key)}` }));
        await s3.send(new DeleteObjectCommand({ Bucket: target.bucket, Key: key }));
        summary.softDeleted += 1;
      }
    }
  }

  const trashKeys = (await listR2(s3, target.bucket, TRASH_PREFIX)).map((o) => o.Key);
  const expired = selectExpiredTrash(trashKeys, retentionDays, now);
  if (!dryRun) {
    for (const key of expired) {
      await s3.send(new DeleteObjectCommand({ Bucket: target.bucket, Key: key }));
      summary.purged += 1;
    }
  }
  summary.wouldPurge = expired.length;
  return summary;
}

module.exports = { storageSource, storageTarget, listSupabaseBucket, planBucket, selectExpiredTrash, runStorageBackup, authHeaders };

if (require.main === module) {
  const dryRun = process.argv.includes('--dry-run');
  runStorageBackup({ dryRun })
    .then((r) => {
      console.log(JSON.stringify(r, null, 2));
      if (!r.ok) process.exit(r.reason ? 2 : 1);
    })
    .catch((err) => { console.error(`backup-storage: failed: ${err.message}`); process.exit(1); });
}
