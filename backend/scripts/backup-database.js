/**
 * scripts/backup-database.js ? Automated database backups (TD-020 / audit item O-19)
 *
 * What it does:
 *   1. Dumps DATABASE_URL with pg_dump (custom-format ? gzip).
 *   2. Uploads to a PRIVATE Cloudflare R2 bucket (BACKUP_R2_BUCKET_NAME), never
 *      the public uploads bucket. Without one, the dump stays on local disk and
 *      the run is recorded as 'not_durable' (TD-022).
 *   3. Enforces retention in R2 and locally: deletes backups older than
 *      BACKUP_RETENTION_DAYS (default 14), always keeping the newest 3.
 *   4. Records the outcome in app_settings key 'last_database_backup' so the
 *      monitoring/alerting layer can page when backups go stale.
 *   5. Claims the run in app_settings ('database_backup_lock') so only one
 *      backend instance dumps at a time.
 *
 * Schedule: the scheduled-jobs workflow calls POST /api/internal/jobs/database-backup
 * once a day (audit NB-035: the host sleeps, so in-process timers alone are not
 * enough); runScheduledBackup() skips when the last successful backup is under
 * 23 hours old. startBackupSchedule() keeps the in-process hourly check as a
 * fallback. Both are enabled in production, or elsewhere with
 * BACKUP_SCHEDULE_ENABLED=true.
 *
 * Requirements: `pg_dump` must be on PATH (postgresql-client). On minimal
 * containers install it or point DATABASE dumps at a host that has it.
 *
 * Manual run:  node scripts/backup-database.js
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Manual/CLI runs need the same env the server has.
require('dotenv').config({ quiet: true, path: path.join(__dirname, '..', '.env') });

const logger = require('../lib/logger');
let recordEvent=null; try{recordEvent=require('../lib/telemetry').recordEvent;}catch{}
const pool = require('../db/poolJsShim.cjs');

const RETENTION_DAYS = parseInt(process.env.BACKUP_RETENTION_DAYS ?? '14', 10);
const LOCAL_DIR = path.join('/app', 'backups');

function getBackupConnectionString(env = process.env) {
  // BACKUP_DATABASE_URL is an optional override. One that is blank or not a URL
  // stopped every backup, so fall back to the address the app itself uses.
  const override = (env.BACKUP_DATABASE_URL || '').trim();
  const usable = /^postgres(ql)?:\/\//i.test(override) && URL.canParse(override);
  if (override && !usable) {
    logger.warn('backup: BACKUP_DATABASE_URL is not a valid postgres:// URL; using DATABASE_URL. Fix or remove it.');
  }
  const raw = usable ? override : env.DATABASE_URL;
  // pg_dump rejects the driver's `pgbouncer=true` parameter and cannot dump
  // through the Supabase transaction pooler. Always use the sanitized URL.
  return stripPgbouncerParam(raw);
}

const LIBPQ_SSL_MODES = new Set(['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full']);

/**
 * libpq settings for pg_dump, read from the URL by the same parser as the app's
 * own pool (db/pool.ts). libpq is stricter: it rejects an unencoded '%' or space
 * in the password, splits at the first '@', and refuses driver-only parameters.
 * The app then works while every backup fails, and pg_dump prints part of the
 * password in its error. Environment variables also keep the password out of the
 * process list.
 */
function pgDumpEnv(dumpUrl, env = process.env) {
  const { Client } = require('pg');
  const url = new URL(dumpUrl);
  const requested = url.searchParams.get('sslmode');
  url.search = '';
  const { host, port, user, password, database } = new Client({ connectionString: url.toString() });
  const needsTls = env.DATABASE_URL_REQUIRE_TLS === 'true' || env.NODE_ENV === 'production' || /\.supabase\.(co|com)$/i.test(host);
  let sslmode = LIBPQ_SSL_MODES.has(requested) ? requested : 'prefer';
  if (needsTls && ['disable', 'allow', 'prefer'].includes(sslmode)) sslmode = 'require';
  return {
    PGHOST: host, PGPORT: String(port), PGUSER: user, PGPASSWORD: password ?? '', PGDATABASE: database,
    PGSSLMODE: sslmode, PGCONNECT_TIMEOUT: '30',
  };
}

const FAILURE_REASONS = [
  ['pg_dump_missing', /enoent|not installed/i],
  ['version_mismatch', /server version mismatch/i],
  ['permission_denied', /permission denied|must be owner|row-level security/i],
  ['too_many_connections', /max clients|too many (clients|connections)|remaining connection slots/i],
  ['unknown_tenant_or_user', /tenant.{0,80}not found/i],
  ['auth_failure', /authentication failed/i],
  ['tls', /ssl|certificate/i],
  ['invalid_database_url', /invalid url|invalid uri|percent-encoded|invalid integer value/i],
  ['timeout', /time(d)? ?out/i],
  ['disk', /enospc|no space left|eacces|erofs/i],
  ['connection', /connection to server|connection refused|closed the connection|could not translate host|address not available/i],
];

/** A fixed code for a failure, safe to show in the workflow log; the message itself may hold secrets. */
function failureReason(err) {
  if (err?.publicReason) return err.publicReason;
  const text = `${err?.code ?? ''} ${err?.name ?? ''} ${err?.message ?? err}`;
  return FAILURE_REASONS.find(([, pattern]) => pattern.test(text))?.[0] ?? 'unknown';
}

function stripPgbouncerParam(raw) {
  if (!raw) return raw;
  // Remove pgbouncer=true parameter
  // Keep the '?' when other parameters follow it.
  let cleaned = raw.replace(/\?pgbouncer=true&/, '?').replace(/[?&]pgbouncer=true(?=&|$)/, '');
  cleaned = cleaned.replace(/[?&]$/, '');
  // pg_dump needs a session connection, which Supabase's transaction pooler
  // (port 6543) does not give. The same pooler host serves session mode on port
  // 5432, over IPv4 on every plan. Do not switch to the direct host
  // (db.<ref>.supabase.co): on the free plan it is IPv6 only, which Render cannot reach.
  // Match the host itself, not the whole URL (a password or parameter may contain the text).
  const host = /@([^@/:?]+)(?::\d+)?(?:[/?]|$)/.exec(cleaned)?.[1] ?? '';
  if (host.endsWith('.pooler.supabase.com')) {
    cleaned = cleaned.replace(`@${host}:6543`, `@${host}:5432`);
  }
  return cleaned;
}

function isNeonQuotaError(err) {
  if (!err) return false;
  const message = String(err.message ?? err).toLowerCase();
  const detail = String(err.detail ?? '').toLowerCase();
  const code = String(err.code ?? '').toLowerCase();
  return (
    message.includes('compute time quota') ||
    message.includes('account or project has exceeded') ||
    detail.includes('compute time quota') ||
    (code.includes('57014') && message.includes('quota')) ||
    (message.includes('quota') && message.includes('neon'))
  );
}

function isAuthError(err) {
  if (!err) return false;
  const message = String(err.message ?? err).toLowerCase();
  return (
    message.includes('password authentication failed') ||
    message.includes('authentication failed') ||
    message.includes('auth failed')
  );
}

function isSkippableNetworkError(err) {
  if (!err) return false;
  const message = String(err.message ?? err).toLowerCase();
  return (
    message.includes('network unreachable') ||
    message.includes('enetunreach') ||
    message.includes('self-signed certificate') ||
    message.includes('certificate') ||
    message.includes('name does not resolve') ||
    message.includes('enotfound')
  );
}

/**
 * Where durable backups go: a PRIVATE R2 bucket of their own (TD-022).
 * Never the uploads bucket: that one is served publicly through R2_PUBLIC_URL,
 * so a dump stored there could be downloaded by anyone who guesses its name.
 * Credentials default to the uploads ones; a key limited to the backup bucket
 * (BACKUP_R2_ACCESS_KEY_ID / BACKUP_R2_SECRET_ACCESS_KEY) is better.
 */
function backupTarget(env = process.env) {
  const bucket = (env.BACKUP_R2_BUCKET_NAME || '').trim();
  const accountId = env.BACKUP_R2_ACCOUNT_ID || env.R2_ACCOUNT_ID;
  const accessKeyId = env.BACKUP_R2_ACCESS_KEY_ID || env.R2_ACCESS_KEY_ID;
  const secretAccessKey = env.BACKUP_R2_SECRET_ACCESS_KEY || env.R2_SECRET_ACCESS_KEY;
  if (!bucket) return { ok: false, reason: 'no_backup_bucket' };
  if (env.R2_BUCKET_NAME && bucket === env.R2_BUCKET_NAME.trim()) {
    return { ok: false, reason: 'backup_bucket_is_public_uploads_bucket' };
  }
  if (!accountId || !accessKeyId || !secretAccessKey) return { ok: false, reason: 'no_backup_credentials' };
  return { ok: true, bucket, accountId, accessKeyId, secretAccessKey };
}

function r2Client(target) {
  const { S3Client } = require('@aws-sdk/client-s3');
  return new S3Client({
    region: 'auto',
    endpoint: `https://${target.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: target.accessKeyId, secretAccessKey: target.secretAccessKey },
  });
}

const BACKUP_PREFIX = 'backups/';
const KEEP_NEWEST = 3; // never prune below this many, whatever their age

/** Old backups to delete: past retention, but always keeping the newest few. */
function selectExpired(objects, retentionDays = RETENTION_DAYS, now = Date.now()) {
  const cutoff = now - retentionDays * 24 * 60 * 60 * 1000;
  return objects
    .filter((o) => o.Key && /^backups\/nodbusiness-.*\.sql\.gz$/.test(o.Key))
    .sort((a, b) => new Date(b.LastModified).getTime() - new Date(a.LastModified).getTime())
    .slice(KEEP_NEWEST)
    .filter((o) => new Date(o.LastModified).getTime() < cutoff)
    .map((o) => o.Key);
}

async function pruneR2(target, client = r2Client(target)) {
  const { ListObjectsV2Command, DeleteObjectsCommand } = require('@aws-sdk/client-s3');
  const objects = [];
  let token;
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket: target.bucket, Prefix: BACKUP_PREFIX, ContinuationToken: token }));
    objects.push(...(page.Contents ?? []));
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  const expired = selectExpired(objects);
  for (let i = 0; i < expired.length; i += 1000) {
    await client.send(new DeleteObjectsCommand({
      Bucket: target.bucket,
      Delete: { Objects: expired.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true },
    }));
  }
  return expired.length;
}

/**
 * Only one instance runs a backup at a time. The claim is a row in app_settings,
 * so it also works through the transaction pooler; a claim older than two hours
 * (a crashed run) can be taken over.
 */
async function claimBackupRun(token) {
  const { rows } = await pool.query(
    `INSERT INTO app_settings (key, value) VALUES ('database_backup_lock', $1)
     ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW()
       WHERE app_settings.updated_at < NOW() - INTERVAL '2 hours'
     RETURNING key`,
    [JSON.stringify({ token, at: new Date().toISOString() })],
  );
  return rows.length === 1;
}

function releaseBackupRun(token) {
  return pool.query(
    `DELETE FROM app_settings WHERE key = 'database_backup_lock' AND value->>'token' = $1`,
    [token],
  ).catch((err) => logger.warn({ err: err.message }, 'backup: could not release run claim'));
}

function recordOutcome(status, extra = {}) {
  // Best-effort telemetry ? never fail the backup because bookkeeping failed.
  const payload = JSON.stringify({ at: new Date().toISOString(), status, ...extra });
  return pool.query(
    `INSERT INTO app_settings (key,value) VALUES ('last_database_backup',$1)
     ON CONFLICT (key) DO UPDATE SET value=$1, updated_at=NOW()`,
    [payload],
  ).catch((err) => logger.warn({ err: err.message }, 'backup: could not record outcome'));
}

async function uploadToR2(target, filePath, key, client = r2Client(target)) {
  const { PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
  const size = fs.statSync(filePath).size;
  await client.send(new PutObjectCommand({
    Bucket: target.bucket,
    Key: key,
    Body: fs.createReadStream(filePath),
    ContentLength: size,
    ContentType: 'application/gzip',
  }));
  // Verify the whole object landed before declaring success.
  const head = await client.send(new HeadObjectCommand({ Bucket: target.bucket, Key: key }));
  if (!head.ContentLength) throw new Error('R2 object empty after upload');
  if (head.ContentLength !== size) throw new Error(`R2 object size ${head.ContentLength} != local ${size}`);
  return head.ContentLength;
}

async function pruneLocal() {
  if (!fs.existsSync(LOCAL_DIR)) return 0;
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const f of fs.readdirSync(LOCAL_DIR)) {
    const full = path.join(LOCAL_DIR, f);
    try {
      if (f.startsWith('nodbusiness-') && f.endsWith('.sql.gz') && fs.statSync(full).mtimeMs < cutoff) {
        fs.unlinkSync(full);
        removed++;
      }
    } catch { /* ignore individual file errors */ }
  }
  return removed;
}

async function dumpAndStore() {
  const startedAt = Date.now();
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const baseName = `nodbusiness-${stamp}.sql`;
  const gzPath = path.join(LOCAL_DIR, `${baseName}.gz`);

  if (!process.env.DATABASE_URL) {
    logger.warn('backup: DATABASE_URL not set ? skipping');
    await recordOutcome('skipped', { reason: 'no_database_url' });
    return { ok: false, reason: 'no_database_url' };
  }

  try {
    fs.mkdirSync(LOCAL_DIR, { recursive: true });
  } catch (err) {
    if (isNeonQuotaError(err)) {
      logger.warn({ err: err.message }, 'backup: skipped (Neon compute quota exhausted)');
      await recordOutcome('skipped', { reason: 'neon_compute_quota' });
      return { ok: false, reason: 'neon_compute_quota' };
    }
    throw err;
  }

  // ?? Dump (pg_dump custom format piped through gzip) ????????????????????????
  const dumpUrl = getBackupConnectionString();

  const result = await new Promise((resolve, reject) => {
    const dump = spawn('pg_dump', ['--no-owner', '--format=custom'], {
      env: { ...process.env, ...pgDumpEnv(dumpUrl) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const gzip = zlib.createGzip();
    const out = fs.createWriteStream(gzPath);
    let stderr = '';
    dump.stderr.on('data', (d) => { stderr += d; });
    dump.on('error', (err) => {
      const hint = err.code === 'ENOENT'
        ? 'pg_dump is not installed or not on PATH. Install PostgreSQL client tools (e.g. apt-get install -y postgresql-client on the deploy image, or add a Railway start command that ensures it).'
        : undefined;
      reject(Object.assign(err, { hint }));
    });
    gzip.on('error', reject);
    out.on('error', reject);
    // The file is complete only when it is fully written AND pg_dump exited 0;
    // a failed dump also ends its output, so 'finish' alone proves nothing.
    let written = false;
    let exitedOk = false;
    const done = () => { if (written && exitedOk) resolve({ skipped: false }); };
    out.on('finish', () => { written = true; done(); });
    dump.stdout.pipe(gzip).pipe(out);
    dump.on('close', (code) => {
      if (code === 0) { exitedOk = true; done(); }
      else {
          const err = new Error(`pg_dump exited ${code}: ${stderr.slice(0, 500)}`);
          // Detect auth/network failure ? skip to avoid circuit breaker
          if (isAuthError(err) || isSkippableNetworkError(err)) {
            logger.warn({ err: err.message }, 'backup: skipped (auth/network issue ? check DATABASE_URL and connectivity)');
            // Clean up partial file if it exists
            try { fs.unlinkSync(gzPath); } catch {}
            resolve({ skipped: true, reason: isAuthError(err) ? 'auth_failure' : 'network_failure' });
          } else {
            try { fs.unlinkSync(gzPath); } catch {}
            reject(err);
          }
        }
    });
  });

  // Check if backup was skipped (auth/network failure)
  if (result.skipped) {
    await recordOutcome('skipped', { reason: result.reason });
    return { ok: false, reason: result.reason };
  }

  const size = fs.statSync(gzPath).size;
  if (size === 0) throw new Error('Backup file is empty');

  // ?? Store ???????????????????????????????????????????????????????????????????
  const target = backupTarget();
  if (!target.ok) {
    // A dump on the container's own disk disappears on the next deploy, so it
    // does not count as a backup: record it as not durable, which keeps the
    // stale-backup alert (lib/alerts.ts) firing until a backup bucket is set.
    const destination = `local:${gzPath} (${size} bytes)`;
    const level = process.env.NODE_ENV === 'production' ? 'error' : 'warn';
    logger[level]({ reason: target.reason, destination },
      target.reason === 'backup_bucket_is_public_uploads_bucket'
        ? 'backup: BACKUP_R2_BUCKET_NAME is the public uploads bucket; refusing to upload. Use a separate private bucket.'
        : 'backup: no private backup bucket configured; dump kept on local disk only (NOT durable)');
    await pruneLocal();
    await recordOutcome('not_durable', { reason: target.reason, destination });
    return { ok: false, reason: target.reason, destination };
  }

  const key = `${BACKUP_PREFIX}${path.basename(gzPath)}`;
  let client, uploaded;
  try {
    client = r2Client(target);
    uploaded = await uploadToR2(target, gzPath, key, client);
  } catch (err) {
    // An R2 "Invalid URL" or "Access Denied" must not read as a database problem.
    throw Object.assign(err, { publicReason: 'r2_upload' });
  }
  fs.unlinkSync(gzPath); // the durable copy exists remotely; drop the local temp
  const destination = `r2:${target.bucket}/${key} (${uploaded} bytes)`;

  let pruned = 0;
  try {
    pruned = await pruneR2(target, client);
  } catch (err) {
    // Retention is housekeeping: a failure here must not mark the backup failed.
    logger.warn({ err: err.message }, 'backup: could not prune old backups in R2');
  }
  pruned += await pruneLocal();
  const durationMs = Date.now() - startedAt;
  logger.info({ destination, durationMs, pruned }, 'backup: completed');
  await recordOutcome('ok', { destination, durationMs });
  if(recordEvent)recordEvent('backup_completed',{destination,durationMs});
  return { ok: true, destination, durationMs };
}

async function runBackup() {
  const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let claimed = true;
  try {
    claimed = await claimBackupRun(token);
  } catch (err) {
    // No settings table (fresh dev database): run without the claim.
    logger.warn({ err: err.message }, 'backup: could not claim the run; continuing');
  }
  if (!claimed) {
    logger.info('backup: another instance is already running a backup; skipping');
    return { ok: false, reason: 'already_running' };
  }
  try {
    return await dumpAndStore();
  } finally {
    await releaseBackupRun(token);
  }
}

async function backupDue() {
  try {
    const { rows } = await pool.query(`SELECT value FROM app_settings WHERE key='last_database_backup'`);
    const last = rows[0]?.value?.at ? Date.parse(rows[0].value.at) : 0;
    return Date.now() - last > 24 * 60 * 60 * 1000;
  } catch (err) {
    if (isNeonQuotaError(err)) {
      logger.warn({ err: err.message }, 'backup: skipped due to Neon compute quota exhaustion');
      return false;
    }
    return true; // settings table missing ? attempt anyway
  }
}

function backupScheduleEnabled() {
  return process.env.NODE_ENV === 'production' || process.env.BACKUP_SCHEDULE_ENABLED === 'true';
}

/** Hours since the last backup with status 'ok', or null when there is none. */
async function hoursSinceLastSuccessfulBackup() {
  const { rows } = await pool.query(`SELECT value FROM app_settings WHERE key='last_database_backup'`);
  const value = rows[0]?.value;
  if (value?.status !== 'ok' || !value.at) return null;
  return (Date.now() - Date.parse(value.at)) / 3_600_000;
}

/** Records a failed run, unless it failed only because the Neon quota ran out. */
function recordFailure(err) {
  if (isNeonQuotaError(err)) {
    logger.warn({ err: err.message }, 'backup: skipped (Neon compute quota exhausted)');
    return false;
  }
  const reason = failureReason(err);
  logger.error({ err: err.message, reason, hint: err.hint }, 'backup: FAILED');
  recordOutcome('failed', { reason, error: String(err.message).slice(0, 300) });
  return true;
}

/**
 * Thrown by runScheduledBackup when a run ended without a durable backup
 * (audit NB-296): the dump was skipped (no DATABASE_URL, Neon quota, R2
 * auth or network failure) or stayed on local disk (no private bucket). The
 * outcome is already recorded; throwing makes the job answer 500, so the
 * scheduled-jobs workflow run goes red instead of green.
 */
class BackupNotDurableError extends Error {
  constructor(result) {
    super(`backup not durable: ${result.reason || 'unknown'}`);
    this.name = 'BackupNotDurableError';
    this.result = result;
    this.publicReason = result.reason;
  }
}

/**
 * The `database-backup` scheduled job (routes/internalJobs.ts). Called once a
 * day; skips when the schedule is disabled or the last successful backup is
 * under `minAgeHours` old, so a second call the same day does nothing. A
 * failure is recorded and thrown, so the workflow run shows it. A run that
 * made no durable backup throws BackupNotDurableError for the same reason;
 * only 'already_running' (another instance is dumping now) is not an error.
 * The workflow log is public, so the result names neither bucket nor file.
 */
async function runScheduledBackup({ minAgeHours = 23 } = {}) {
  if (!backupScheduleEnabled()) return { skipped: 'disabled' };
  const ageHours = await hoursSinceLastSuccessfulBackup().catch(() => null);
  if (ageHours !== null && ageHours < minAgeHours) return { skipped: 'recent', lastSuccessHoursAgo: Math.round(ageHours * 10) / 10 };
  let result;
  try {
    result = await runBackup();
  } catch (err) {
    if (recordFailure(err)) throw Object.assign(err, { publicReason: failureReason(err) });
    result = { ok: false, reason: 'neon_compute_quota' };
  }
  // Thrown outside the try so recordFailure does not overwrite the recorded
  // 'skipped' / 'not_durable' outcome with 'failed'.
  if (!result.ok && result.reason !== 'already_running') {
    logger.error({ reason: result.reason, destination: result.destination }, 'backup: no durable backup was made');
    throw new BackupNotDurableError(result);
  }
  if (result.ok) return { ok: true, durationMs: result.durationMs };
  return { skipped: 'already_running' };
}

function startBackupSchedule() {
  if (!backupScheduleEnabled()) {
    logger.info('backup: schedule disabled (non-production)');
    return;
  }
  // One instance at a time, shared with POST /internal/jobs (audit NB-081).
  const { runExclusive } = require('../lib/jobLease');
  const tick = () => runExclusive('database-backup', 3 * 60 * 60, async () => {
    try {
      if (await backupDue()) await runBackup();
    } catch (err) {
      recordFailure(err);
    }
  });
  // Hourly check; the actual dump happens at most once per 24h (backupDue).
  setInterval(tick, 60 * 60 * 1000).unref();
  setTimeout(tick, 5_000).unref();
  logger.info('backup: daily schedule active (retention %s days)', RETENTION_DAYS);
}

module.exports = { runBackup, runScheduledBackup, BackupNotDurableError, startBackupSchedule, stripPgbouncerParam, pgDumpEnv, getBackupConnectionString, failureReason, backupTarget, selectExpired, pruneR2, uploadToR2 };

// CLI entry point
if (require.main === module) {
  runBackup()
    .then((r) => process.exit(r.ok ? 0 : 1))
    .catch((err) => { logger.error({ err: err.message, hint: err.hint }, 'backup: failed'); process.exit(1); });
}
