/**
 * Re-running an old deploy put an older frontend live on 22 Dec 2026.
 * .github/scripts/deploy-guard.mjs stops that. deploy.yml only runs on main,
 * so a mistake in the guard would first show in production: test it here.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

// Not a static import: Vercel's preview builds upload only frontend-next/ and
// type-check this file. Not import() either: under Node 24 (CI) Vitest cannot
// load a file outside frontend-next/. Node's own loader works in both.
const script = path.resolve(__dirname, '../../.github/scripts/deploy-guard.mjs');
type RunGuard = (target: string, env: Record<string, string>, deps: object) => Promise<{ ok: boolean; reason: string }>;
const { runGuard }: { runGuard: RunGuard } = createRequire(import.meta.url)(script);

const OLD = 'a'.repeat(40);
const NEW = 'b'.repeat(40);

type Setup = { target?: string; live?: string | null; relation?: string; mainHead?: string; env?: Record<string, string> };

async function guard({ target = 'frontend', live = NEW, relation = 'ahead', mainHead = NEW, env = {} }: Setup) {
  const calls: { url: string; auth?: string }[] = [];
  const fetchImpl = async (url: string, init: { headers: Record<string, string> }) => {
    calls.push({ url, auth: init.headers.Authorization });
    const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
    if (new URL(url).hostname === 'api.vercel.com') return live ? reply({ meta: { githubCommitSha: live } }) : new Response('no', { status: 500 });
    if (url.endsWith('/health')) return live ? reply({ status: 'ok', commit: live }) : new Response('no', { status: 503 });
    if (url.includes('/compare/')) return relation ? reply({ status: relation }) : new Response('no', { status: 404 });
    return reply({ sha: mainHead });
  };
  const result = await runGuard(
    target,
    {
      DEPLOY_COMMIT: OLD, GITHUB_REPOSITORY: 'owner/repo', GITHUB_RUN_ATTEMPT: '2', GH_TOKEN: 'gh-t', VERCEL_TOKEN: 'v-t',
      VERCEL_TEAM_SLUG: 'team', PRODUCTION_HOST: 'site.example', BACKEND_URL: 'https://api.example', ...env,
    },
    { fetchImpl, wait: async () => {} },
  );
  return { ...result, calls };
}

describe('deploy guard', () => {
  it.each(['frontend', 'backend'])('stops the %s when a newer version is live, on any attempt', async (target) => {
    for (const GITHUB_RUN_ATTEMPT of ['1', '2']) {
      const r = await guard({ target, env: { GITHUB_RUN_ATTEMPT } });
      expect(r.ok).toBe(false);
      expect(r.reason).toContain('newer version is already live');
    }
  });

  it.each(['identical', 'behind'])('deploys when live is %s', async (relation) => {
    expect((await guard({ relation })).ok).toBe(true);
    expect((await guard({ target: 'backend', relation })).ok).toBe(true);
  });

  it('allows a retry of the live commit without asking GitHub', async () => {
    const r = await guard({ live: OLD, relation: '' });
    expect(r.ok).toBe(true);
    expect(r.calls).toHaveLength(1);
  });

  it('asks GitHub about live compared with this commit, in that direction', async () => {
    const { calls } = await guard({});
    expect(calls[0].url).toBe('https://api.vercel.com/v13/deployments/site.example?slug=team');
    expect(calls[1].url).toContain(`/compare/${OLD}...${NEW}`);
  });

  it('sends each token only to its own service', async () => {
    const { calls } = await guard({ relation: '' });
    const tokens: Record<string, string> = { 'api.vercel.com': 'Bearer v-t', 'api.github.com': 'Bearer gh-t' };
    for (const { url, auth } of calls) expect(auth).toBe(tokens[new URL(url).hostname]);
    expect(new Set(calls.map((c) => new URL(c.url).hostname)).size).toBe(2);
    const backend = await guard({ target: 'backend' });
    expect(backend.calls[0].auth).toBeUndefined();
  });

  it.each([['live cannot be read', { live: null }], ['the commits cannot be compared', { relation: '' }], ['they diverged', { relation: 'diverged' }]])(
    'when %s: first attempt deploys, a re-run only for main\'s newest commit',
    async (_name, setup) => {
      expect((await guard({ ...setup, env: { GITHUB_RUN_ATTEMPT: '1' } })).ok).toBe(true);
      expect((await guard({ ...setup, mainHead: OLD })).ok).toBe(true);
      expect((await guard({ ...setup, mainHead: NEW })).ok).toBe(false);
    },
  );

  it('ALLOW_OLDER_DEPLOY lets exactly that commit of the frontend go back', async () => {
    expect((await guard({ env: { ALLOW_OLDER_DEPLOY: OLD } })).ok).toBe(true);
    expect((await guard({ env: { ALLOW_OLDER_DEPLOY: 'true' } })).ok).toBe(false);
    expect((await guard({ env: { ALLOW_OLDER_DEPLOY: NEW } })).ok).toBe(false);
    expect((await guard({ target: 'backend', env: { ALLOW_OLDER_DEPLOY: OLD } })).ok).toBe(false);
  });
});

describe('deploy.yml', () => {
  const yml = readFileSync(path.resolve(__dirname, '../../.github/workflows/deploy.yml'), 'utf8');
  const job = (name: string) => yml.split(new RegExp(`^  ${name}:$`, 'm'))[1].split(/^ {2}[a-z-]+:$/m)[0];

  // "Re-run failed jobs" skips jobs that passed, so the guard must be in the
  // same job as the publish step, and before it.
  it.each([['deploy-frontend', 'frontend', 'vercel deploy'], ['deploy-backend', 'backend', '"$RENDER_DEPLOY_HOOK_URL")']])(
    '%s runs the guard before it publishes',
    (name, target, publish) => {
      const at = job(name).indexOf(`node deploy-guard/.github/scripts/deploy-guard.mjs ${target}`);
      expect(at).toBeGreaterThan(-1);
      expect(job(name).indexOf(publish)).toBeGreaterThan(at);
    },
  );

  // A checkout hung for 66 minutes on 28 Dec 2026 and blocked every deploy.
  // A migration stopped partway can be left half-applied, so only the steps before it are limited.
  it('limits every step before the migrations, and never the migrations', () => {
    const [head, ...steps] = job('migrate').split(/^ {6}- /m);
    expect(head).not.toMatch(/^ {4}timeout-minutes:/m);
    const first = steps.findIndex((step) => step.includes('db/migrate-all.js'));
    expect(first).toBeGreaterThan(0);
    const limits = steps.slice(0, first).map((step) => Number(step.match(/^ {8}timeout-minutes: (\d+)$/m)?.[1]));
    expect(limits.every((minutes) => minutes > 0)).toBe(true);
    expect(limits.reduce((sum, minutes) => sum + minutes, 0)).toBeLessThanOrEqual(10);
    for (const step of steps.slice(first)) expect(step).not.toContain('timeout-minutes:');
  });
});
