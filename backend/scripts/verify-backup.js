/**
 * scripts/verify-backup.js — Prove backups are actually restorable.
 *
 * A backup nobody has restored is a hope, not a plan. This script:
 *   1. Takes BACKUP_FILE, or the newest local backup in /app/backups/ (where
 *      backup-database.js writes) or backend/backups/.
 *   2. Restores it into a THROWAWAY database via BACKUP_VERIFY_DATABASE_URL
 *      (e.g. `postgres://localhost/verify_tmp`). The public schema is
 *      DROPPED AND RECREATED — never point this at production.
 *   3. Runs sanity checks and reports:
 *        - every public table listed in the dump exists after the restore;
 *        - at least BACKUP_VERIFY_MIN_TABLES public tables (default 5);
 *        - `users` has at least BACKUP_VERIFY_MIN_USERS rows (default 0);
 *        - with BACKUP_VERIFY_STRICT=true, any pg_restore error fails the run.
 *
 * Target guard (audit NB-067). The run is refused when the target:
 *   - is the same database as DATABASE_URL or BACKUP_DATABASE_URL;
 *   - looks like production ("production", a Neon prod branch);
 *   - is not on localhost / 127.0.0.1 / ::1, unless --allow-remote-target
 *     is passed. Hosted database hosts (supabase.co, supabase.com, any
 *     `pooler.` host, render.com) are named in the error.
 *
 * Usage:
 *   BACKUP_VERIFY_DATABASE_URL=postgres://localhost/verify_tmp \
 *   BACKUP_FILE=/path/nodbusiness-<stamp>.sql.gz node scripts/verify-backup.js
 *
 * Schedule: .github/workflows/restore-drill.yml runs this weekly against the
 * newest R2 backup (audit NB-066). Exit code 0 = verified.
 */
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

require('dotenv').config({ quiet: true, path: path.join(__dirname, '..', '.env') });

const logger = require('../lib/logger');

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const HOSTED_DB_HOST = /(^|\.)supabase\.(co|com)$|(^|\.)pooler\.|(^|\.)render\.com$/i;
const PRODUCTION_LIKE = /production|neon\.db\/.*prod/i;

function parseDbUrl(raw) {
  try {
    const u = new URL(raw);
    return {
      host: u.hostname.toLowerCase(),
      port: u.port || '5432',
      database: decodeURIComponent(u.pathname.replace(/^\//, '')),
    };
  } catch {
    return null;
  }
}

function sameDatabase(a, b) {
  if (!a || !b) return false;
  if (a.trim() === b.trim()) return true;
  const pa = parseDbUrl(a);
  const pb = parseDbUrl(b);
  return Boolean(pa && pb && pa.host === pb.host && pa.port === pb.port && pa.database === pb.database);
}

/**
 * Throws when `target` must not be dropped and restored into.
 * Pure (env and argv are passed in) so it can be unit-tested.
 */
function assertSafeTarget(target, env = process.env, argv = process.argv) {
  if (!target) throw new Error('BACKUP_VERIFY_DATABASE_URL is required (a THROWAWAY database)');
  const parsed = parseDbUrl(target);
  if (!parsed || !parsed.host) {
    throw new Error('Refusing to run: BACKUP_VERIFY_DATABASE_URL is not a postgres:// URL with a host.');
  }
  for (const name of ['DATABASE_URL', 'BACKUP_DATABASE_URL']) {
    if (sameDatabase(target, env[name])) {
      throw new Error(`Refusing to run: the verify target is the same database as ${name}. Use a scratch database.`);
    }
  }
  if (PRODUCTION_LIKE.test(target)) {
    throw new Error('Refusing to run: verify target looks like production. Use a scratch database.');
  }
  if (LOCAL_HOSTS.has(parsed.host)) return;
  if (argv.includes('--allow-remote-target')) return;
  const why = HOSTED_DB_HOST.test(parsed.host)
    ? `host ${parsed.host} is a hosted (Supabase / pooler / Render) database host`
    : `host ${parsed.host} is not localhost`;
  throw new Error(
    `Refusing to run: ${why}, and this script drops the public schema. ` +
    'Use a local scratch database, or pass --allow-remote-target if this remote database really is disposable.'
  );
}

// backup-database.js writes local copies to /app/backups (the container path);
// backend/backups is checked too for older manual dumps.
const LOCAL_BACKUP_DIRS = [path.join('/app', 'backups'), path.join(__dirname, '..', 'backups')];

function latestBackup() {
  if (process.env.BACKUP_FILE) return process.env.BACKUP_FILE;
  const files = LOCAL_BACKUP_DIRS.flatMap(dir => (fs.existsSync(dir)
    ? fs.readdirSync(dir).filter(f => f.startsWith('nodbusiness-') && f.endsWith('.sql.gz')).map(f => path.join(dir, f))
    : []));
  // Names are nodbusiness-<timestamp>.sql.gz, so the basename sorts by age.
  files.sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
  if (!files.length) throw new Error('No local backups found in /app/backups or backend/backups. Run scripts/backup-database.js first, or download one from R2 and set BACKUP_FILE.');
  return files[files.length - 1];
}

function psql(target, sql) {
  return execFileSync('psql', [target, '-v', 'ON_ERROR_STOP=1', '-tAc', sql], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  }).trim();
}

/** Public tables named in a pg_restore --list table of contents. */
function publicTablesInToc(toc) {
  const tables = new Set();
  for (const line of String(toc).split('\n')) {
    // e.g. "215; 1259 16390 TABLE public users postgres"
    const m = line.match(/^\d+;\s+\d+\s+\d+\s+TABLE\s+public\s+(\S+)/);
    if (m) tables.add(m[1]);
  }
  return [...tables].sort();
}

function intEnv(name, fallback) {
  const n = parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
}

async function main() {
  const target = process.env.BACKUP_VERIFY_DATABASE_URL;
  assertSafeTarget(target);

  const file = latestBackup();
  logger.info({ file }, 'verify-backup: restoring');

  // Backups are pg_dump custom format, then gzip: unpack before pg_restore.
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'verify-backup-')), path.basename(file, '.gz'));
  fs.writeFileSync(tmp, zlib.gunzipSync(fs.readFileSync(file)));
  try {
    const expected = publicTablesInToc(
      execFileSync('pg_restore', ['--list', tmp], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    );

    // Drop/recreate the scratch schema cleanly
    psql(target, 'DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');

    const restore = spawnSync('pg_restore', ['--no-owner', '--no-privileges', `--dbname=${target}`, tmp], {
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    if (restore.error) throw restore.error;
    const restoreErrors = (restore.stderr || '').split('\n').filter(l => /error:/i.test(l));
    if (restore.status !== 0) {
      logger.warn(
        { status: restore.status, errors: restoreErrors.length, sample: restoreErrors.slice(0, 10) },
        'verify-backup: pg_restore reported errors'
      );
      if (process.env.BACKUP_VERIFY_STRICT === 'true') {
        throw new Error(`pg_restore exited ${restore.status} with ${restoreErrors.length} error(s) (BACKUP_VERIFY_STRICT=true)`);
      }
    }

    // Sanity checks
    const restored = new Set(
      psql(target, "SELECT table_name FROM information_schema.tables WHERE table_schema='public'")
        .split('\n').map(s => s.trim()).filter(Boolean)
    );
    const missing = expected.filter(t => !restored.has(t));
    if (missing.length) {
      throw new Error(`Restore is incomplete: ${missing.length} public table(s) from the dump are missing: ${missing.slice(0, 20).join(', ')}`);
    }
    const tableCount = restored.size;
    const minTables = intEnv('BACKUP_VERIFY_MIN_TABLES', 5);
    if (tableCount < minTables) throw new Error(`Restore looks broken (${tableCount} public tables, expected at least ${minTables})`);
    const userCount = parseInt(psql(target, 'SELECT COUNT(*) FROM users'), 10);
    const minUsers = intEnv('BACKUP_VERIFY_MIN_USERS', 0);
    if (!(userCount >= minUsers)) throw new Error(`Restore looks broken (${userCount} users, expected at least ${minUsers})`);

    logger.info(
      { tables: tableCount, users: userCount, restoreErrors: restoreErrors.length },
      'verify-backup: PASSED — backup is restorable'
    );
  } finally {
    fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
  }
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((err) => { logger.error({ err: err.message }, 'verify-backup: FAILED'); process.exit(1); });
}

module.exports = { assertSafeTarget, publicTablesInToc, sameDatabase };
