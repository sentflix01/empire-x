/**
 * scripts/pre-migration-backup.sh (audit NB-344): deploy.yml runs it before
 * production migrations. Run here against a fake backend and a fake
 * `db/migrate-all.js --status`, so every outcome is checked without a database.
 */
import { spawnSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';

const script = path.join(__dirname, '..', '..', 'scripts', 'pre-migration-backup.sh');
const SECRET = 'x'.repeat(40);

function workdir(pending: number): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'premig-'));
  fs.mkdirSync(path.join(dir, 'db'));
  fs.writeFileSync(path.join(dir, 'db', 'migrate-all.js'),
    `console.log('\\nMigrations: 126 files, 125 recorded');console.log('  applied: 125');console.log('  pending: ${pending}${pending ? ' (migrate126.js)' : ''}');`);
  return dir;
}

/** A fake backend answering the job with the given responses in turn. */
function backend(answers: Array<{ code: number; body: unknown }>) {
  const calls: Array<{ url: string; auth?: string }> = [];
  const server = http.createServer((req, res) => {
    calls.push({ url: req.url ?? '', auth: req.headers.authorization });
    if (req.url === '/health') { res.end('ok'); return; }
    const next = answers.shift() ?? { code: 500, body: { status: 'failed' } };
    res.writeHead(next.code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(next.body));
  });
  return new Promise<{ url: string; calls: typeof calls; close: () => void }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      resolve({ url: `http://127.0.0.1:${port}`, calls, close: () => server.close() });
    });
  });
}

function run(dir: string, env: Record<string, string>) {
  return new Promise<{ status: number | null; out: string }>((resolve) => {
    // spawnSync would block the fake server in this same process; run async.
    const child = require('child_process').spawn('bash', [script], { cwd: dir, env: { PATH: process.env.PATH, ...env } });
    let out = '';
    child.stdout.on('data', (d: Buffer) => { out += d; });
    child.stderr.on('data', (d: Buffer) => { out += d; });
    child.on('close', (status: number | null) => resolve({ status, out }));
  });
}

const hasJq = spawnSync('jq', ['--version']).status === 0;
const maybe = hasJq ? it : it.skip;

it('does nothing when no migration is pending', async () => {
  const res = await run(workdir(0), {});
  expect(res.status).toBe(0);
  expect(res.out).toContain('No pending migrations');
});

maybe('asks the backend for a backup and passes when one is stored', async () => {
  const be = await backend([{ code: 200, body: { status: 'done', result: { ok: true, destination: 'r2:b/k' } } }]);
  const res = await run(workdir(1), { JOBS_SECRET: SECRET, BACKEND_URL: be.url });
  be.close();
  expect(res.status).toBe(0);
  const job = be.calls.find((c) => c.url === '/api/internal/jobs/pre-migration-backup');
  expect(job?.auth).toBe(`Bearer ${SECRET}`);
  expect(res.out).not.toContain(SECRET);
});

maybe('accepts a backup under an hour old', async () => {
  const be = await backend([{ code: 200, body: { status: 'done', result: { skipped: 'recent', lastSuccessHoursAgo: 0.2 } } }]);
  const res = await run(workdir(2), { JOBS_SECRET: SECRET, BACKEND_URL: be.url });
  be.close();
  expect(res.status).toBe(0);
});

maybe('stops the deploy when the backup fails, unless the override is set', async () => {
  const be = await backend([{ code: 500, body: { status: 'failed', reason: 'no_backup_bucket' } }, { code: 500, body: { status: 'failed' } }]);
  const blocked = await run(workdir(1), { JOBS_SECRET: SECRET, BACKEND_URL: be.url });
  expect(blocked.status).toBe(1);
  expect(blocked.out).toContain('No backup before migrations');
  expect(blocked.out).toContain('HTTP 500 (no_backup_bucket)');
  const allowed = await run(workdir(1), { JOBS_SECRET: SECRET, BACKEND_URL: be.url, ALLOW_WITHOUT_BACKUP: 'true' });
  be.close();
  expect(allowed.status).toBe(0);
  expect(allowed.out).toContain('WITHOUT a fresh backup');
});

maybe('falls back to the daily backup job on a backend too old to know this one', async () => {
  const unknown = { code: 404, body: { error: 'Unknown job' } };
  const made = await backend([unknown, { code: 200, body: { result: { ok: true } } }]);
  const ok = await run(workdir(12), { JOBS_SECRET: SECRET, BACKEND_URL: made.url });
  made.close();
  expect(ok.status).toBe(0);
  expect(made.calls.map((c) => c.url)).toEqual(['/health', '/api/internal/jobs/pre-migration-backup', '/api/internal/jobs/database-backup']);

  const recent = await backend([unknown, { code: 200, body: { result: { skipped: 'recent', lastSuccessHoursAgo: 9.5 } } }]);
  const old = await run(workdir(12), { JOBS_SECRET: SECRET, BACKEND_URL: recent.url });
  recent.close();
  expect(old.status).toBe(0);
  expect(old.out).toContain('9.5 hours old');

  // A failing backup still stops the deploy, and so does a 404 for another reason (JOBS_SECRET not set there).
  for (const answers of [[unknown, { code: 500, body: { status: 'failed' } }], [{ code: 404, body: { error: 'Not found' } }]]) {
    const bad = await backend(answers);
    const res = await run(workdir(12), { JOBS_SECRET: SECRET, BACKEND_URL: bad.url });
    bad.close();
    expect(res.status).toBe(1);
  }
});

maybe('stops when backups are turned off on the backend', async () => {
  const be = await backend([{ code: 200, body: { status: 'done', result: { skipped: 'disabled' } } }]);
  const res = await run(workdir(1), { JOBS_SECRET: SECRET, BACKEND_URL: be.url });
  be.close();
  expect(res.status).toBe(1);
  expect(res.out).toContain('backups turned off');
});

it('stops when the secrets are missing', async () => {
  const res = await run(workdir(1), {});
  expect(res.status).toBe(1);
  expect(res.out).toContain('JOBS_SECRET or BACKEND_URL is not set');
});

it('deploy.yml runs it before the migrations, with the job in the job list', () => {
  const yml = fs.readFileSync(path.join(__dirname, '..', '..', '.github', 'workflows', 'deploy.yml'), 'utf8');
  const backup = yml.indexOf('bash ../scripts/pre-migration-backup.sh');
  const migrate = yml.indexOf('run: node db/migrate-all.js');
  expect(backup).toBeGreaterThan(0);
  expect(backup).toBeLessThan(migrate);
  const { JOBS } = require('../routes/internalJobs');
  expect(JOBS['pre-migration-backup']).toBeDefined();
});

maybe.each([
  ['the current answer', { skipped: 'already_running' }],
  ['the answer of an older backend', { ok: false, reason: 'already_running' }],
])('waits for a backup that is already running (%s)', async (_name, result) => {
  const api = await backend([{ code: 200, body: { status: 'done', result } }, { code: 200, body: { status: 'done', result: { ok: true } } }]);
  const dir = workdir(1);
  const bin = path.join(dir, 'bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'sleep'), '#!/bin/sh\nexit 0\n', { mode: 0o755 }); // no real minute of waiting
  const res = await run(dir, { PATH: `${bin}:${process.env.PATH}`, JOBS_SECRET: SECRET, BACKEND_URL: api.url });
  api.close();
  expect(res.status).toBe(0);
  expect(api.calls.filter((c) => c.url.includes('/jobs/'))).toHaveLength(2);
});
