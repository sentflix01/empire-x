/**
 * scripts/generate-api-docs.js parses route registrations (audit NB-032, NB-108):
 * middleware spreads (`...ownerOnly`) are resolved, array paths are expanded,
 * and an unresolvable spread fails generation instead of being shown as public.
 */
import fs from 'fs';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildCatalog, parseRegistrations } = require('../scripts/generate-api-docs.js');

type Route = { method: string; path: string; auth: string; line: number };
type Entry = Route & { module: string; full_path: string; source: string };

const routeSource = (file: string) => fs.readFileSync(path.join(__dirname, '..', 'routes', file), 'utf8');

describe('generate-api-docs route parsing', () => {
  it('resolves the ownerOnly spread in subscriptionsEtb.ts to auth', () => {
    const src = routeSource('subscriptionsEtb.ts');
    expect(src).toMatch(/const ownerOnly = \[requireAuth/);
    const routes: Route[] = parseRegistrations(src, { label: 'subscriptionsEtb.ts' });
    const spreadLines = src.split('\n')
      .map((l, i) => (/^router\.\w+\(.*\.\.\.ownerOnly/.test(l) ? i + 1 : 0))
      .filter(Boolean);
    expect(spreadLines.length).toBeGreaterThanOrEqual(6);
    for (const line of spreadLines) {
      expect(routes.find((r) => r.line === line)?.auth).toBe('auth');
    }
    // The payment webhook stays public: it authenticates by signature.
    expect(routes.find((r) => r.method === 'POST' && /webhook/.test(r.path))?.auth ?? 'public').toBe('public');
  });

  it('expands the array path in referral.ts into one entry per path', () => {
    const routes: Route[] = parseRegistrations(routeSource('referral.ts'), { label: 'referral.ts' });
    const apply = routes.find((r) => r.path === '/apply');
    const use = routes.find((r) => r.path === '/use');
    expect(apply).toMatchObject({ method: 'POST', auth: 'auth' });
    expect(use).toMatchObject({ method: 'POST', auth: 'auth', line: apply?.line });
  });

  it('fails on a spread it cannot resolve', () => {
    const src = "import { mystery } from './x';\nrouter.get('/secret', ...mystery, async (req, res) => res.json({}));\n";
    expect(() => parseRegistrations(src, { label: 'fixture.ts' })).toThrow(/fixture\.ts:2: cannot resolve middleware spread "\.\.\.mystery"/);
  });

  it('resolves nested spreads, takes the strongest auth, and applies router-level auth', () => {
    const src = [
      'const base = [optionalAuth];',
      'const admins = [...base, requireAuth, requireAdmin];',
      "router.get('/a', ...base, (req, res) => res.end());",
      "router.get('/b', ...admins, handler);",
      'router.post(',
      "  ['/c', \"/d\"],",
      '  checkTierLimit(\'x\'),',
      '  async (req, res) => { const s = "requireAdmin"; res.end(s); },',
      ');',
    ].join('\n');
    const routes: Route[] = parseRegistrations(src, { label: 'f.ts' });
    expect(routes.map((r) => [r.path, r.auth])).toEqual([
      ['/a', 'optional'], ['/b', 'admin'], ['/c', 'public'], ['/d', 'public'],
    ]);
    const withRouterAuth: Route[] = parseRegistrations(src, { label: 'f.ts', routerLevelAuth: 'auth' });
    expect(withRouterAuth.map((r) => r.auth)).toEqual(['auth', 'admin', 'auth', 'auth']);
  });

  it('rejects a path argument that is not a string or array of strings', () => {
    expect(() => parseRegistrations('router.get(PATH, handler);', { label: 'f.ts' })).toThrow(/unsupported route path/);
  });

  it('catalogs the referral apply/use routes, the ETB owner routes and the index.ts endpoints', () => {
    const catalog: Entry[] = buildCatalog();
    const find = (method: string, full: string) => catalog.find((e) => e.method === method && e.full_path === full);
    expect(find('POST', '/api/referral/apply')?.auth).toBe('auth');
    expect(find('POST', '/api/referral/use')?.auth).toBe('auth');
    expect(find('GET', '/api/subscriptions/quote')?.auth).toBe('auth');
    expect(find('POST', '/api/subscriptions/checkout')?.auth).toBe('auth');
    // /health runs optionalAuth: admins see provider details (NB-049).
    expect(find('GET', '/health')).toMatchObject({ auth: 'optional', source: 'index.ts' });
    expect(find('GET', '/metrics')).toMatchObject({ auth: 'admin', source: 'index.ts' });
    expect(catalog.some((e) => e.full_path.includes('{*path}'))).toBe(false);
  });
});
