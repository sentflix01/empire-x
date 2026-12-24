/**
 * NB-056: every admin, moderation, flag and money state change leaves an audit
 * entry. A source scan, so a new admin route without one fails here.
 *
 * A mutation route (router.post/put/patch/delete) is "admin" when:
 *   - it is declared with requireAdmin, or lives in a file whose router uses
 *     requireAdmin for every route (routes/admin.ts); or
 *   - its handler lets a platform admin past an owner check (isAdminWithMfa,
 *     or a helper in the same file that calls it).
 * Such a route must call auditLog / recordAdminOverride, directly, through a
 * helper in the same file, or through a lib function that does (found by
 * scanning lib/ and services/), or be listed in NOT_AUDITED with the reason.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const AUDIT = /\b(auditLog|recordAdminOverride)\(|INSERT INTO audit_logs/;
const ADMIN_CHECK = /\bisAdminWithMfa\(/;

/** Top-level `function name(` / `const name = (...) =>` bodies, up to the next top-level statement. */
function topLevelFunctions(src: string): Map<string, string> {
  const out = new Map<string, string>();
  const re = /^(?:export\s+)?(?:async\s+)?function\s+(\w+)|^(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*(?::[^=]+)?=>/gm;
  const starts = [...src.matchAll(re)].map((m) => ({ name: m[1] ?? m[2], at: m.index! }));
  const boundaries = [...src.matchAll(/^\S/gm)].map((m) => m.index!);
  for (const { name, at } of starts) {
    const end = boundaries.find((b) => b > at && !/^[}\])]/.test(src.slice(b, b + 1))) ?? src.length;
    out.set(name, src.slice(at, end));
  }
  return out;
}

/** Names whose body (or a same-file helper it calls, two levels deep) matches `pattern`. */
function namesMatching(fns: Map<string, string>, pattern: RegExp, extra: Set<string> = new Set()): Set<string> {
  const hit = new Set<string>([...fns].filter(([, body]) => pattern.test(body)).map(([n]) => n));
  for (let pass = 0; pass < 2; pass += 1) {
    for (const [name, body] of fns) {
      if ([...hit, ...extra].some((h) => h !== name && new RegExp(`\\b${h}\\(`).test(body))) hit.add(name);
    }
  }
  return hit;
}

// Exported lib and service functions that write an audit entry.
const LIB_AUDITING = new Set<string>();
for (const dir of ['lib', 'services']) {
  for (const file of fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith('.ts'))) {
    for (const name of namesMatching(topLevelFunctions(read(`${dir}/${file}`)), AUDIT)) LIB_AUDITING.add(name);
  }
}

/** "file METHOD path" → why no audit entry is needed. Keep this short. */
const TIER_ONLY = 'An admin skips the paid-tier gate on their own source (requirePaidTier); owner checks audit via assertOwnership.';
const NOT_AUDITED: Record<string, string> = {
  'routes/externalSources.ts POST /': TIER_ONLY,
  'routes/externalSources.ts PUT /:sourceId': TIER_ONLY,
  'routes/externalSources.ts POST /:sourceId/mappings': TIER_ONLY,
};

const identifiers = (text: string): string[] => [...new Set(text.match(/\b[A-Za-z_]\w*\b/g) ?? [])];

interface AdminRoute { key: string; body: string }

function adminMutationRoutes(file: string): AdminRoute[] {
  const src = read(file);
  const wholeRouterAdmin = /router\.use\([^)]*\brequireAdmin\b/.test(src);
  const fns = topLevelFunctions(src);
  const checkers = namesMatching(fns, ADMIN_CHECK);
  const routeStarts = [...src.matchAll(/^router\.(post|put|patch|delete)\(\s*(['"`[])([^'"`\]]*)/gm)];
  return routeStarts.flatMap((m) => {
    const next = src.indexOf('\nrouter.', m.index! + 1);
    const body = src.slice(m.index!, next === -1 ? src.length : next);
    const head = body.slice(0, body.indexOf('=>') === -1 ? 200 : body.indexOf('=>'));
    const isAdmin = wholeRouterAdmin || /\brequireAdmin\b/.test(head)
      || ADMIN_CHECK.test(body) || identifiers(body).some((n) => checkers.has(n));
    return isAdmin ? [{ key: `${file} ${m[1].toUpperCase()} ${m[3]}`, body }] : [];
  });
}

function audited(file: string, body: string): boolean {
  if (AUDIT.test(body)) return true;
  const fns = topLevelFunctions(read(file));
  const auditing = namesMatching(fns, AUDIT, LIB_AUDITING);
  return identifiers(body).some((n) => auditing.has(n) || LIB_AUDITING.has(n));
}

const routeFiles = fs.readdirSync(path.join(root, 'routes')).filter((f) => f.endsWith('.ts')).map((f) => `routes/${f}`);
const routes = routeFiles.flatMap(adminMutationRoutes);

it('finds the admin routes (the scan works)', () => {
  const keys = routes.map((r) => r.key);
  expect(keys).toEqual(expect.arrayContaining([
    'routes/admin.ts POST /users/:id/ban',
    'routes/moderation.ts POST /reports/:id/action',
    'routes/appeals.ts POST /:id/decide',
    'routes/devops.ts DELETE /:id',
    'routes/wallet.ts POST /refund',
  ]));
  expect(keys.length).toBeGreaterThan(60);
});

it('audits every admin, moderation, flag and money state change', () => {
  const missing = routes.filter((r) => !NOT_AUDITED[r.key] && !audited(r.key.split(' ')[0], r.body)).map((r) => r.key);
  expect(missing).toEqual([]);
});

it('keeps NOT_AUDITED pointing at real routes', () => {
  const keys = new Set(routes.map((r) => r.key));
  expect(Object.keys(NOT_AUDITED).filter((k) => !keys.has(k))).toEqual([]);
});
