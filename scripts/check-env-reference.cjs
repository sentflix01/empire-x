#!/usr/bin/env node
/**
 * Environment-variable reference check (audit NB-159, NB-168).
 *
 *   node scripts/check-env-reference.cjs        # exit 1 and list problems on drift
 *
 * docs/operations/ENVIRONMENT_VARIABLES.md is the single reference for every
 * environment variable and GitHub Actions secret. This script fails when:
 *
 *   1. code reads a variable the reference does not list;
 *   2. the reference lists a variable no code reads (FF_<FLAG> names are
 *      accepted when <flag> exists in DEFAULT_FLAGS, lib/featureFlags.ts);
 *   3. a workflow uses `secrets.X` that the GitHub secrets table does not
 *      list, or that table lists a secret no workflow uses;
 *   4. an .env*.example file or render.yaml names a variable the reference
 *      does not list (so templates cannot carry dead variables);
 *   5. a backend variable whose Required cell says "✅ Yes" or "**Yes in
 *      production**" is missing from render.yaml (as an active `- key:`) or
 *      from backend/.env.production.example (as an active NAME=) (audit NB-349).
 *
 * "Listed" means a backticked name in the FIRST cell of a table row. Prose
 * mentions (for example the "Removed" list) do not count.
 *
 * Code scanned: backend/, frontend-next/ and scripts/ (.ts .tsx .js .mjs .cjs),
 * minus dependencies, build output and unit tests (files named *.test.*,
 * directories __tests__/ and test/). Playwright specs under frontend-next/e2e
 * ARE scanned: their variables are real CI inputs. Reads recognised:
 *   env.NAME / process.env.NAME / env['NAME']
 *   process.env[expr] or env[expr]: every quoted NAME on that line
 *   someEnvHelper('NAME', ...): a call whose function name contains "env"
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const REFERENCE = 'docs/operations/ENVIRONMENT_VARIABLES.md';
const SECRETS_HEADING = /^##\s+GitHub Actions secrets/i;
const REPO_VARS_HEADING = /^##\s+GitHub Actions variables/i;

/**
 * Read by code but deliberately NOT in the reference tables: the hosting
 * platform or the toolchain sets them, never an operator. Keep this short and
 * say who sets each one.
 */
const PLATFORM_INJECTED = new Set([
  'RENDER_GIT_COMMIT',                  // Render: commit of the running deploy (lib/sentry.ts release)
  'VERCEL_ENV',                         // Vercel: production / preview / development
  'VERCEL_GIT_COMMIT_SHA',              // Vercel: commit of the build (Sentry release)
  'NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA',  // Vercel: same, exposed to the browser bundle
  'NEXT_RUNTIME',                       // Next.js: nodejs / edge (instrumentation.ts)
  'CI',                                 // GitHub Actions and most CI runners: "true"
  'GITHUB_ACTIONS',                     // GitHub Actions: "true" (scripts/check-md-links.mjs annotations)
]);

/** Workflow secrets that GitHub provides itself. */
const GITHUB_PROVIDED_SECRETS = new Set(['GITHUB_TOKEN']);

const CODE_DIRS = ['backend', 'frontend-next', 'scripts'];
const CODE_EXT = /\.(ts|tsx|js|mjs|cjs)$/;
const SKIP_DIRS = new Set(['node_modules', '.next', 'dist', 'build', 'out', 'coverage', '__tests__', 'test', '.turbo', 'playwright-report', 'test-results']);
const NAME = '[A-Z][A-Z0-9_]*[A-Z0-9]';

function walk(dir, out = []) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('.')) walk(p, out);
    } else if (CODE_EXT.test(e.name) && !/\.test\./.test(e.name) && !e.name.endsWith('.d.ts')) {
      out.push(p);
    }
  }
  return out;
}

/** Variable names one source file reads. */
function envReadsIn(text) {
  const names = new Set();
  const add = (n) => names.add(n);
  for (const m of text.matchAll(new RegExp(`\\benv\\.(${NAME})\\b`, 'g'))) add(m[1]);
  for (const m of text.matchAll(new RegExp(`\\benv\\[\\s*['"\`](${NAME})['"\`]\\s*\\]`, 'g'))) add(m[1]);
  // Computed index: take every quoted name on that line (pool.ts ternaries, key lists).
  for (const line of text.split('\n')) {
    if (/\benv\[\s*[^'"`\s]/.test(line)) {
      for (const m of line.matchAll(new RegExp(`['"\`](${NAME})['"\`]`, 'g'))) add(m[1]);
    }
  }
  // Helpers such as intEnv('BACKUP_VERIFY_MIN_USERS', 0).
  for (const m of text.matchAll(new RegExp(`\\b\\w*[Ee]nv\\w*\\(\\s*['"\`](${NAME})['"\`]`, 'g'))) add(m[1]);
  return names;
}

/** name -> first file that reads it. */
function codeReads(root = ROOT) {
  const reads = new Map();
  for (const dir of CODE_DIRS) {
    for (const file of walk(path.join(root, dir))) {
      if (path.basename(file) === 'check-env-reference.cjs') continue;
      for (const n of envReadsIn(fs.readFileSync(file, 'utf8'))) {
        if (!reads.has(n)) reads.set(n, path.relative(root, file).split(path.sep).join('/'));
      }
    }
  }
  return reads;
}

/** { vars: Set, secrets: Set } from the reference's table first cells. */
function parseReference(text) {
  const vars = new Set();
  const secrets = new Set();
  const repoVars = new Set();
  let section = vars;
  for (const line of text.split('\n')) {
    if (/^##\s/.test(line)) section = SECRETS_HEADING.test(line) ? secrets : REPO_VARS_HEADING.test(line) ? repoVars : vars;
    if (!line.startsWith('|')) continue;
    const first = line.split('|')[1] ?? '';
    for (const m of first.matchAll(new RegExp(`\`(${NAME})\``, 'g'))) section.add(m[1]);
  }
  return { vars, secrets, repoVars };
}

/** Backend variables the reference marks as required ("✅ Yes" or "**Yes in production**"). */
function requiredBackendVars(text) {
  const out = new Set();
  let inBackend = false;
  for (const line of text.split('\n')) {
    if (/^##\s/.test(line)) inBackend = /^##\s+Backend\b/i.test(line);
    if (!inBackend || !line.startsWith('|')) continue;
    const cells = line.split('|');
    const required = (cells[3] ?? '').trim();
    if (!/^(✅ Yes|\*\*Yes in production)/.test(required)) continue;
    for (const m of (cells[1] ?? '').matchAll(new RegExp(`\`(${NAME})\``, 'g'))) out.add(m[1]);
  }
  return out;
}

/** Names a template sets for real (not commented out). */
function activeTemplateNames(rel, root = ROOT) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  const re = rel === 'render.yaml'
    ? new RegExp(`^\\s*-\\s*key:\\s*(${NAME})\\b`, 'gm')
    : new RegExp(`^(${NAME})=`, 'gm');
  return new Set([...text.matchAll(re)].map((m) => m[1]));
}

function featureFlagNames(root = ROOT) {
  const src = fs.readFileSync(path.join(root, 'backend/lib/featureFlags.ts'), 'utf8');
  const block = src.slice(src.indexOf('const DEFAULT_FLAGS'));
  const body = block.slice(0, block.indexOf('} as const'));
  return new Set([...body.matchAll(/^\s+([a-z0-9_]+):\s*\{/gm)].map((m) => `FF_${m[1].toUpperCase()}`));
}

/** secret name -> first workflow that uses it. */
function workflowSecrets(root = ROOT) {
  const dir = path.join(root, '.github/workflows');
  const out = new Map();
  for (const f of fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n)).sort()) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of text.matchAll(/(?<![\w.])secrets\.([A-Za-z_][A-Za-z0-9_]*)/g)) {
      if (!GITHUB_PROVIDED_SECRETS.has(m[1]) && !out.has(m[1])) out.set(m[1], `.github/workflows/${f}`);
    }
  }
  return out;
}

/** repository variable name (`vars.X`) -> first workflow that uses it (NB-344). */
function workflowRepoVars(root = ROOT) {
  const dir = path.join(root, '.github/workflows');
  const out = new Map();
  for (const f of fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n)).sort()) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of text.matchAll(/(?<![\w.])vars\.([A-Za-z_][A-Za-z0-9_]*)/g)) {
      if (!out.has(m[1])) out.set(m[1], `.github/workflows/${f}`);
    }
  }
  return out;
}

/** Templates whose variable names must all be documented. */
function templateFiles(root = ROOT) {
  const files = [];
  for (const dir of ['.', 'backend', 'frontend-next']) {
    let names = [];
    try { names = fs.readdirSync(path.join(root, dir)); } catch { /* missing dir */ }
    for (const n of names) if (/^\.env.*\.example$/.test(n)) files.push(path.posix.join(dir, n).replace(/^\.\//, ''));
  }
  if (fs.existsSync(path.join(root, 'render.yaml'))) files.push('render.yaml');
  return files;
}

function templateNames(rel, root = ROOT) {
  const text = fs.readFileSync(path.join(root, rel), 'utf8');
  const re = rel === 'render.yaml'
    ? new RegExp(`^\\s*#?\\s*-?\\s*key:\\s*(${NAME})\\b`, 'gm')
    : new RegExp(`^#?\\s*(${NAME})=`, 'gm');
  return new Set([...text.matchAll(re)].map((m) => m[1]));
}

function check(root = ROOT) {
  const problems = [];
  const refText = fs.readFileSync(path.join(root, REFERENCE), 'utf8');
  const ref = parseReference(refText);
  const reads = codeReads(root);
  const flags = featureFlagNames(root);

  for (const [n, file] of [...reads].sort()) {
    if (!ref.vars.has(n) && !PLATFORM_INJECTED.has(n)) {
      problems.push(`${n}: read by ${file} but not listed in ${REFERENCE}`);
    }
  }
  for (const n of [...ref.vars].sort()) {
    if (reads.has(n)) continue;
    if (n.startsWith('FF_') && flags.has(n)) continue;
    problems.push(`${n}: listed in ${REFERENCE} but no code reads it${n.startsWith('FF_') ? ' (and no such flag in DEFAULT_FLAGS)' : ''}`);
  }
  for (const n of [...ref.vars].filter((v) => PLATFORM_INJECTED.has(v))) {
    problems.push(`${n}: platform-injected (allow-list in scripts/check-env-reference.cjs); describe it in prose, not a table`);
  }

  const used = workflowSecrets(root);
  for (const [s, file] of [...used].sort()) {
    if (!ref.secrets.has(s)) problems.push(`secret ${s}: used by ${file} but not in the GitHub Actions secrets table`);
  }
  for (const s of [...ref.secrets].sort()) {
    if (!used.has(s)) problems.push(`secret ${s}: in the GitHub Actions secrets table but no workflow uses it`);
  }

  const usedVars = workflowRepoVars(root);
  for (const [v, file] of [...usedVars].sort()) {
    if (!ref.repoVars.has(v)) problems.push(`variable ${v}: used by ${file} but not in the GitHub Actions variables table`);
  }
  for (const v of [...ref.repoVars].sort()) {
    if (!usedVars.has(v)) problems.push(`variable ${v}: in the GitHub Actions variables table but no workflow uses it`);
  }

  for (const rel of templateFiles(root)) {
    for (const n of [...templateNames(rel, root)].sort()) {
      if (!ref.vars.has(n)) problems.push(`${n}: in ${rel} but not listed in ${REFERENCE} (dead or undocumented)`);
    }
  }

  const required = requiredBackendVars(refText);
  for (const rel of ['render.yaml', 'backend/.env.production.example']) {
    const active = activeTemplateNames(rel, root);
    if (!active) continue;
    for (const n of [...required].sort()) {
      if (!active.has(n)) problems.push(`${n}: required in production (${REFERENCE}) but not set in ${rel}`);
    }
  }
  return problems;
}

module.exports = { check, requiredBackendVars, activeTemplateNames, envReadsIn, parseReference, codeReads, workflowSecrets, workflowRepoVars, templateFiles, templateNames, featureFlagNames, PLATFORM_INJECTED };

if (require.main === module) {
  const problems = check();
  if (problems.length) {
    console.error(`Environment reference drift (${problems.length}):`);
    for (const p of problems) console.error(`  - ${p}`);
    console.error(`\nFix the code or ${REFERENCE} (and the .env*.example templates) so they agree.`);
    process.exit(1);
  }
  console.log(`Environment reference OK: ${REFERENCE} matches code, workflows and templates.`);
}
