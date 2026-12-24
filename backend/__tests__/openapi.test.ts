/**
 * docs/backend/openapi.json (audit F-055) matches the route sources and is a
 * structurally valid OpenAPI 3.1 document. Regenerate with `npm run docs:api`.
 */
import fs from 'fs';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { RETIRED, buildCatalog, toOpenApi, toOpenApiPath } = require('../scripts/generate-api-docs.js');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { OPERATIONS } = require('../scripts/api-schemas.js');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { fieldsRead, statusCodes, commentAbove } = require('../scripts/api-handler-facts.js');

type Operation = {
  operationId: string; tags: string[]; security: unknown[]; 'x-auth': string;
  deprecated?: boolean; requestBody?: unknown;
  parameters?: Array<{ name: string; in: string; required: boolean }>;
  responses: Record<string, unknown>;
};
type Spec = { openapi: string; info: { version: string }; paths: Record<string, Record<string, Operation>>; components: Record<string, Record<string, unknown>> };

const committed: Spec = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'backend', 'openapi.json'), 'utf8'));
const catalog: Array<{ method: string; full_path: string; auth: string; facts: { body: string[]; query: string[]; statuses: number[] } }> = buildCatalog();

describe('OpenAPI document', () => {
  it('is up to date with the routes (run `npm run docs:api` after changing a route)', () => {
    expect(committed).toEqual(toOpenApi(catalog));
  });

  it('lists every route once', () => {
    const ops = Object.values(committed.paths).flatMap((methods) => Object.values(methods));
    expect(ops).toHaveLength(catalog.length);
    for (const ep of catalog) {
      expect(committed.paths[toOpenApiPath(ep.full_path)]?.[ep.method.toLowerCase()]).toBeDefined();
    }
    const ids = ops.map((o) => o.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('declares every path parameter and requires a token where the route does', () => {
    for (const [p, methods] of Object.entries(committed.paths)) {
      const inPath = [...p.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      for (const op of Object.values(methods)) {
        expect((op.parameters ?? []).filter((x) => x.in === 'path' && x.required).map((x) => x.name).sort()).toEqual(inPath);
        if (op['x-auth'] === 'auth' || op['x-auth'] === 'admin') {
          expect(op.security).toEqual([{ bearerAuth: [] }]);
          expect(op.responses['401']).toBeDefined();
        }
        if (op['x-auth'] === 'public') expect(op.security).toEqual([]);
      }
    }
  });

  it('is OpenAPI 3.1 with resolvable references', () => {
    expect(committed.openapi).toBe('3.1.0');
    expect(committed.info.version).toBe('1');
    const refs = JSON.stringify(committed).match(/"#\/components\/[^"]+"/g) ?? [];
    for (const ref of new Set(refs)) {
      const [, , group, name] = ref.replace(/"/g, '').split('/');
      expect(committed.components[group]?.[name]).toBeDefined();
    }
  });
});

describe('typed bodies (scripts/api-schemas.js, NB-182)', () => {
  const typed = Object.entries(OPERATIONS as Record<string, { request?: { properties: Record<string, unknown>; required?: string[] }; query?: Record<string, unknown> }>);
  const byKey = new Map(catalog.map((ep) => [`${ep.method} ${ep.full_path}`, ep]));

  it('describe operations that exist', () => {
    expect(typed.map(([key]) => key).filter((key) => !byKey.has(key))).toEqual([]);
  });

  it('name every body and query field the handler reads', () => {
    const missing = typed.flatMap(([key, op]) => {
      const facts = byKey.get(key)?.facts;
      if (!facts) return [];
      return [
        // `id` and `length` style reads inside items are not body fields; only top-level reads are listed.
        ...facts.body.filter((f) => !op.request?.properties[f]).map((f) => `${key}: body.${f}`),
        ...facts.query.filter((f) => !op.query?.[f]).map((f) => `${key}: query.${f}`),
      ];
    });
    expect(missing).toEqual([]);
  });

  it('require only fields they describe', () => {
    for (const [, op] of typed) for (const name of op.request?.required ?? []) expect(op.request?.properties[name]).toBeDefined();
  });
});

describe('what a handler reads and answers (scripts/api-handler-facts.js)', () => {
  it('finds body fields in the ways routes read them', () => {
    expect(fieldsRead('const { a, b: renamed, c = 1 } = req.body as { a?: string };', 'body')).toEqual(['a', 'b', 'c']);
    expect(fieldsRead('const body = (req.body ?? {}) as Record<string, unknown>; use(body.x, body.y);', 'body')).toEqual(['x', 'y']);
    expect(fieldsRead('req.body?.plan; (req.body as X)?.months', 'body')).toEqual(['months', 'plan']);
    expect(fieldsRead('const { q } = req.query;', 'body')).toEqual([]);
  });

  it('finds status codes, the shared error helpers and comments', () => {
    expect(statusCodes("res.status(ok ? 201 : 409).json({}); apiError.notFound(res);")).toEqual([201, 404, 409]);
    expect(statusCodes('res.json(rows)')).toEqual([200]);
    const src = "/**\n * POST /x — Adds one.\n */\nrouter.post('/x');";
    expect(commentAbove(src, src.indexOf('router'))).toBe('Adds one.');
  });

  it('keeps finding most of the API (a drop means the reader broke)', () => {
    expect(catalog.filter((ep) => ep.facts.body.length).length).toBeGreaterThanOrEqual(170);
    expect(catalog.filter((ep) => ep.facts.statuses.some((s) => s < 400)).length).toBeGreaterThanOrEqual(530);
  });
});

describe('retired routes (lib/retiredRoutes.ts, NB-087)', () => {
  const retired = RETIRED as Array<{ method: string; path: string }>;

  it('exist and are marked deprecated in the document', () => {
    expect(retired.length).toBeGreaterThanOrEqual(11);
    for (const r of retired) {
      const op = committed.paths[r.path]?.[r.method.toLowerCase()];
      expect(op?.deprecated).toBe(true);
      expect(op?.responses['410']).toBeDefined();
      expect(op?.responses['200']).toBeUndefined();
    }
  });

  it('list every route that only answers 410', () => {
    const goneOnly = catalog.filter((ep) => ep.facts.statuses.length === 1 && ep.facts.statuses[0] === 410).map((ep) => `${ep.method} ${ep.full_path}`);
    const listed = new Set(retired.map((r) => `${r.method} ${r.path}`));
    expect(goneOnly.filter((key) => !listed.has(key))).toEqual([]);
  });

  it('list every route behind platformCollectionRetired', () => {
    const dir = path.join(__dirname, '..', 'routes');
    const guarded = ['orders', 'wallet'].flatMap((file) => [...fs.readFileSync(path.join(dir, `${file}.ts`), 'utf8')
      .matchAll(/router\.(\w+)\('([^']+)', (?:platformCheckoutRetired|walletRetired)/g)].map((m) => `${m[1].toUpperCase()} /api/${file === 'wallet' ? 'wallet' : 'orders'}${m[2]}`));
    const listed = new Set(retired.map((r) => `${r.method} ${r.path}`));
    expect(guarded.length).toBeGreaterThanOrEqual(7);
    expect(guarded.filter((key) => !listed.has(key))).toEqual([]);
  });
});
