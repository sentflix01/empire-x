/**
 * NB-052: a route file is an HTTP adapter. Shared logic lives in lib/ (or
 * services/), so a route never imports another route, and lib/, services/,
 * middleware/, utils/ and db/ never import a route. A new import that breaks
 * this fails here; move the shared function into lib/ instead.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..');
const IMPORT = /(?:from\s+|require\(\s*|import\(\s*)['"]([^'"]+)['"]/g;

/** "file -> target" → why it is allowed for now. Shrink, never grow. */
const KNOWN: Record<string, string> = {
  // The expiry jobs use many helpers private to the order routes (notifications,
  // emails, hold windows). Moving them is TD-031 (docs/operations/TECHNICAL_DEBT.md).
  'lib/directOrderExpiry.ts -> routes/directOrders': 'TD-031',
  'lib/directOrderExpiry.ts -> routes/orders': 'TD-031',
};

function sources(dir: string): string[] {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : sources(rel);
    return /\.(ts|js|cjs)$/.test(e.name) && !/\.test\./.test(e.name) ? [rel] : [];
  });
}

function routeImports(file: string): string[] {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  return [...src.matchAll(IMPORT)].map((m) => m[1]).filter((spec) => spec.startsWith('.'))
    .map((spec) => path.relative(root, path.resolve(path.dirname(path.join(root, file)), spec)).replace(/\\/g, '/'))
    .filter((target) => target.startsWith('routes/'))
    .map((target) => target.replace(/\.(ts|js)$/, ''));
}

const layered = ['lib', 'services', 'middleware', 'utils', 'db'].flatMap(sources);
const routes = sources('routes');

it('keeps lib, services, middleware, utils and db free of route imports', () => {
  const bad = layered.flatMap((f) => routeImports(f).map((t) => `${f.replace(/\\/g, '/')} -> ${t}`)).filter((k) => !KNOWN[k]);
  expect(bad).toEqual([]);
});

it('never imports one route file from another', () => {
  const bad = routes.flatMap((f) => routeImports(f).map((t) => `${f.replace(/\\/g, '/')} -> ${t}`)).filter((k) => !KNOWN[k]);
  expect(bad).toEqual([]);
});

it('keeps the known exceptions real', () => {
  const all = new Set([...layered, ...routes].flatMap((f) => routeImports(f).map((t) => `${f.replace(/\\/g, '/')} -> ${t}`)));
  expect(Object.keys(KNOWN).filter((k) => !all.has(k))).toEqual([]);
});

it('still re-exports the moved helpers from their old route files', () => {
  expect(typeof require('../routes/push').sendPushToUser).toBe('function');
  expect(typeof require('../routes/telegram').notifyUser).toBe('function');
  expect(typeof require('../routes/hashtags').syncHashtags).toBe('function');
  expect(typeof require('../routes/profilePartnerships').resolvePartnerAttribution).toBe('function');
});
