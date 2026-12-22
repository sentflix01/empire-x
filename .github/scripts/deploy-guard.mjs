#!/usr/bin/env node
/**
 * Deploy guard: refuses to publish a commit when a newer one is already live.
 *
 *   node .github/scripts/deploy-guard.mjs frontend|backend
 *
 * Re-running an old "Nodbusiness Deploy" run publishes the code as it was then.
 * On 22 Dec 2026 that replaced a newer frontend for 45 minutes. This runs
 * inside each deploy job, not in the gate job: "Re-run failed jobs" does not
 * run the gate again.
 *
 * It asks the platform which commit is live (Vercel's API, the backend's
 * /health) and GitHub how the two commits relate:
 *
 *   live is newer than this commit  -> stop (exit 1)
 *   same commit, or live is older   -> deploy
 *   cannot tell                     -> deploy on a run's first attempt; on a
 *                                      re-run, only main's newest commit
 *
 * Environment: DEPLOY_COMMIT, GITHUB_REPOSITORY, GITHUB_RUN_ATTEMPT, GH_TOKEN;
 * frontend: VERCEL_TOKEN, VERCEL_TEAM_SLUG, PRODUCTION_HOST and the optional
 * ALLOW_OLDER_DEPLOY; backend: BACKEND_URL.
 * Tokens are only ever sent as request headers and are never printed.
 */
import { pathToFileURL } from 'node:url';

const SHA = /^[0-9a-f]{7,40}$/;
const FULL_SHA = /^[0-9a-f]{40}$/;

const asCommit = (value) => (typeof value === 'string' && SHA.test(value) ? value : null);

/** JSON from a URL, or null when it cannot be read after a few tries. */
async function getJson(url, headers, { fetchImpl, wait, tries = 3 }) {
  for (let i = 0; i < tries; i += 1) {
    if (i > 0) await wait(5000);
    try {
      const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(20000) });
      if (res.ok) return await res.json();
    } catch {
      // Network error, timeout or a body that is not JSON: try again.
    }
  }
  return null;
}

/**
 * The decision on its own, without any network.
 * `relation` is GitHub's compare status of live against this commit: "ahead"
 * means that live contains this commit and more.
 */
export function decide({ commit, live, relation, attempt, mainHead, allowOlder }) {
  if (live && relation === 'ahead') {
    if (allowOlder === commit) {
      return { ok: true, reason: `ALLOW_OLDER_DEPLOY names ${commit}: replacing the newer ${live} on purpose. Remove that variable afterwards.` };
    }
    return { ok: false, reason: `A newer version is already live (${live}). Publishing ${commit} would replace it with older code.` };
  }
  if (live && (relation === 'identical' || relation === 'behind')) {
    return { ok: true, reason: `Live is ${live}, which is not newer than ${commit}.` };
  }
  const why = live
    ? `The live commit ${live} could not be placed before or after ${commit}`
    : 'The live commit could not be read';
  if (attempt <= 1) return { ok: true, reason: `${why}. This is the run's first attempt, so it deploys.`, warn: true };
  if (mainHead === commit) return { ok: true, reason: `${why}. ${commit} is main's newest commit, so it deploys.`, warn: true };
  if (allowOlder === commit) return { ok: true, reason: `${why}. ALLOW_OLDER_DEPLOY names ${commit}, so it deploys.`, warn: true };
  return { ok: false, reason: `${why}, and this is a re-run of a commit that is not main's newest. It could replace newer code.` };
}

export async function runGuard(target, env, deps = {}) {
  const net = {
    fetchImpl: deps.fetchImpl ?? fetch,
    wait: deps.wait ?? ((ms) => new Promise((resolve) => { setTimeout(resolve, ms); })),
  };
  const commit = env.DEPLOY_COMMIT ?? '';
  if (!FULL_SHA.test(commit)) return { ok: false, reason: 'DEPLOY_COMMIT is not a full commit SHA.' };

  let live = null;
  if (target === 'frontend') {
    const url = `https://api.vercel.com/v13/deployments/${encodeURIComponent(env.PRODUCTION_HOST)}?slug=${encodeURIComponent(env.VERCEL_TEAM_SLUG)}`;
    const body = await getJson(url, { Authorization: `Bearer ${env.VERCEL_TOKEN}` }, net);
    live = asCommit(body?.meta?.githubCommitSha);
  } else if (target === 'backend') {
    const body = env.BACKEND_URL ? await getJson(`${env.BACKEND_URL}/health`, {}, net) : null;
    live = asCommit(body?.commit);
  } else {
    return { ok: false, reason: `Unknown target "${target}": use frontend or backend.` };
  }

  const repo = `https://api.github.com/repos/${env.GITHUB_REPOSITORY}`;
  const github = { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: 'application/vnd.github+json' };
  let relation = null;
  if (live === commit) relation = 'identical';
  else if (live) relation = (await getJson(`${repo}/compare/${commit}...${live}?per_page=1`, github, net))?.status ?? null;
  const attempt = Number(env.GITHUB_RUN_ATTEMPT) || 1;
  const known = ['ahead', 'identical', 'behind'].includes(relation);
  const mainHead = !known && attempt > 1
    ? (await getJson(`${repo}/commits/main`, github, net))?.sha ?? null
    : null;

  // Only the frontend has an override: the backend goes back with Render's own
  // Rollback, and its "is it live yet?" check cannot confirm an older commit.
  const allowOlder = target === 'frontend' ? (env.ALLOW_OLDER_DEPLOY ?? '').trim() : '';
  return decide({ commit, live, relation, attempt, mainHead, allowOlder });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // then(), not top-level await: the test loads this file with require().
  runGuard(process.argv[2], process.env).then((result) => {
    if (result.ok) {
      console.log(`${result.warn ? '::warning::' : '✅ '}${result.reason}`);
    } else {
      console.log(`::error title=Deploy stopped::${result.reason} Nothing was published by this job. To publish the newest code, use the newest "Nodbusiness Deploy" run. To go back on purpose, see docs/operations/DEPLOYMENT.md, section 5.`);
      process.exitCode = 1;
    }
  });
}
