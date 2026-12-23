/**
 * scripts/generate-api-docs.js — Generate the API reference from actual routes.
 *
 * Anti-drift tooling: parses backend/index.ts mount points and app.<method>()
 * routes, and every routes/*.ts file for router.<method>() registrations
 * (string or array paths; middleware spreads resolved), then emits:
 *   - docs/backend/API_REFERENCE.md   (human-readable catalog)
 *   - backend/api-catalog.json        (machine-readable catalogue; git-ignored)
 *   - docs/backend/openapi.json       (OpenAPI 3.1 skeleton: paths, auth, errors)
 *
 * Regenerate after ANY route change and include the result in the same PR:
 *   npm run docs:api
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const ROUTES_DIR = path.join(ROOT, 'routes');
const OUT_MD = path.join(ROOT, '..', 'docs', 'backend', 'API_REFERENCE.md');
const OUT_JSON = path.join(ROOT, 'api-catalog.json');
const OUT_OPENAPI = path.join(ROOT, '..', 'docs', 'backend', 'openapi.json');

// ── 1. Mount points from index.ts ────────────────────────────────────────────
function parseMounts() {
  const indexSrc = fs.readFileSync(path.join(ROOT, 'index.ts'), 'utf8');
  const mounts = [];
  const re = /app\.use\('([^']+)',\s*require\('\.\/routes\/([a-zA-Z]+)'\)\)/g;
  let m;
  while ((m = re.exec(indexSrc))) {
    const [_, mountPath, file] = m;
    const existing = mounts.find(x => x.file === file);
    if (existing) existing.paths.push(mountPath);
    else mounts.push({ file, paths: [mountPath] });
  }
  return mounts;
}

// ── 2. Route declarations from each route file ───────────────────────────────
// Registrations are parsed argument by argument (audit NB-032, NB-108):
//   router.<method>(<path | [paths]>, ...middleware, handler)
// The path may be a string or an array of strings. Middleware may be an
// identifier, a call, or a spread of a `const X = [ ... ]` array declared in the
// same file; a spread that cannot be resolved fails generation instead of being
// guessed as public. Scanning stops at the first inline function argument (the
// handler), so handler bodies are never tokenised.

const AUTH_MIDDLEWARE = { requireAdmin: 'admin', requireAuth: 'auth', optionalAuth: 'optional' };
const AUTH_RANK = { optional: 1, auth: 2, admin: 3 };

/** Index just past the string literal that starts at src[i] (', " or `). */
function skipString(src, i) {
  const q = src[i];
  for (let j = i + 1; j < src.length; j++) {
    if (src[j] === '\\') { j++; continue; }
    if (src[j] === q) return j + 1;
  }
  throw new Error('unterminated string literal');
}

/** Index of the next non-space, non-comment character at or after i. */
function skipSpace(src, i) {
  for (;;) {
    while (i < src.length && /\s/.test(src[i])) i++;
    if (src.startsWith('//', i)) { const nl = src.indexOf('\n', i); i = nl === -1 ? src.length : nl + 1; continue; }
    if (src.startsWith('/*', i)) { const e = src.indexOf('*/', i + 2); i = e === -1 ? src.length : e + 2; continue; }
    return i;
  }
}

/**
 * Split the top-level, comma-separated arguments of a call or array literal
 * whose opening bracket is at src[open]. With stopAtFunction, stops (without
 * reading it) at the first argument that is an inline function.
 */
function splitArgs(src, open, { stopAtFunction = false } = {}) {
  const close = { '(': ')', '[': ']' }[src[open]];
  if (!close) throw new Error(`splitArgs: expected ( or [ at offset ${open}`);
  const args = [];
  let i = open + 1;
  for (;;) {
    i = skipSpace(src, i);
    if (i >= src.length) throw new Error('unbalanced brackets');
    if (src[i] === close) return args;
    if (stopAtFunction && /^(async\b|function\b|\()/.test(src.slice(i, i + 9))) return args;
    const argStart = i;
    let depth = 0;
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === "'" || c === '"' || c === '`') { i = skipString(src, i) - 1; continue; }
      if (src.startsWith('//', i) || src.startsWith('/*', i)) { i = skipSpace(src, i) - 1; continue; }
      if (c === '(' || c === '[' || c === '{') depth++;
      else if (c === ')' || c === ']' || c === '}') {
        if (depth === 0) break;
        depth--;
      } else if (c === ',' && depth === 0) break;
    }
    if (i >= src.length) throw new Error('unbalanced brackets');
    args.push(src.slice(argStart, i).trim());
    if (src[i] === ',') i++;
  }
}

/** `const NAME = [ ... ]` arrays declared at the start of a line in a source file. */
function arrayConstants(src) {
  const arrays = new Map();
  const re = /^(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=\s*\[/gm;
  let m;
  while ((m = re.exec(src))) {
    arrays.set(m[1], splitArgs(src, m.index + m[0].length - 1));
  }
  return arrays;
}

/** Strongest auth level named by middleware arguments, with spreads resolved. */
function authOfMiddleware(args, arrays, where, seen = new Set()) {
  let auth = null;
  const raise = (level) => { if (level && (!auth || AUTH_RANK[level] > AUTH_RANK[auth])) auth = level; };
  for (const arg of args) {
    if (arg.startsWith('...')) {
      const name = arg.slice(3).trim();
      if (!/^[A-Za-z_$][\w$]*$/.test(name) || !arrays.has(name) || seen.has(name)) {
        throw new Error(`${where}: cannot resolve middleware spread "${arg}". Declare it as \`const ${name} = [ ... ]\` in the same file, or teach scripts/generate-api-docs.js about it.`);
      }
      raise(authOfMiddleware(arrays.get(name), arrays, where, new Set([...seen, name])));
      continue;
    }
    for (const [name, level] of Object.entries(AUTH_MIDDLEWARE)) {
      if (new RegExp(`\\b${name}\\b`).test(arg)) raise(level);
    }
  }
  return auth;
}

/** Paths named by a registration's first argument: a string literal or an array of them. */
function pathsOfArg(arg, where) {
  const str = /^(['"])((?:\\.|(?!\1).)*)\1$/;
  const single = arg.match(str);
  if (single) return [single[2]];
  if (arg.startsWith('[') && arg.endsWith(']')) {
    const items = splitArgs(arg, 0).map((it) => it.match(str));
    if (items.length && items.every(Boolean)) return items.map((it) => it[2]);
  }
  throw new Error(`${where}: unsupported route path argument ${arg}. Use a string literal or an array of string literals.`);
}

/**
 * Every <receiver>.<method>() registration that starts a line of `src`
 * ('router' in route files, 'app' in index.ts).
 */
function parseRegistrations(src, { receiver = 'router', label = 'source', routerLevelAuth = null } = {}) {
  const routes = [];
  const arrays = arrayConstants(src);
  const re = new RegExp(`^[ \\t]*${receiver}\\.(get|post|put|patch|delete|all)\\(`, 'gm');
  let m;
  while ((m = re.exec(src))) {
    const method = m[1];
    const open = m.index + m[0].length - 1;
    const line = src.slice(0, open).split('\n').length;
    const where = `${label}:${line}`;
    const args = splitArgs(src, open, { stopAtFunction: true });
    if (!args.length) throw new Error(`${where}: ${receiver}.${method}() has no path argument`);
    // Router-level auth applies to every route in the file; per-route
    // middleware can only raise it (e.g. admin on top of auth).
    const perRoute = authOfMiddleware(args.slice(1), arrays, where);
    const auth = [perRoute, routerLevelAuth].filter(Boolean)
      .sort((a, b) => AUTH_RANK[b] - AUTH_RANK[a])[0] ?? 'public';
    for (const routePath of pathsOfArg(args[0], where)) {
      routes.push({ method: method.toUpperCase(), path: routePath, auth, line });
    }
  }
  return routes;
}

function parseRoutes(file) {
  const src = fs.readFileSync(path.join(ROUTES_DIR, `${file}.ts`), 'utf8');

  // Detect router-level middleware applied to ALL routes in this file via
  // router.use(requireAuth, requireAdmin) or router.use(requireAuth).
  const routerUseAdmin = /router\.use\([^)]*requireAdmin[^)]*\)/.test(src);
  const routerUseAuth  = !routerUseAdmin && /router\.use\([^)]*requireAuth[^)]*\)/.test(src);
  const routerLevelAuth = routerUseAdmin ? 'admin' : routerUseAuth ? 'auth' : null;

  return parseRegistrations(src, { receiver: 'router', label: `routes/${file}.ts`, routerLevelAuth });
}

/** Routes registered directly on the app in index.ts (/health, /metrics). */
function parseAppRoutes() {
  const src = fs.readFileSync(path.join(ROOT, 'index.ts'), 'utf8');
  // The '/{*path}' catch-all is the 404 handler, not an endpoint.
  return parseRegistrations(src, { receiver: 'app', label: 'index.ts' }).filter((r) => !r.path.includes('*'));
}

// ── 3. Human-friendly module titles (from the file header comment) ───────────
function moduleTitle(file) {
  try {
    const src = fs.readFileSync(path.join(ROUTES_DIR, `${file}.ts`), 'utf8').split(/\r?\n/).slice(0, 5);
    const titleLine = src.find(l => /^ \* routes\//.test(l));
    if (titleLine) return titleLine.replace(/^ \* routes\/\S+ —?\s*/, '').replace(/—.*$/, '').trim();
    // eslint-disable-next-line no-useless-escape
    const dash = src.find(l => l.includes('—'));
    if (dash) return dash.replace(/^[\s/*]+/, '').replace(/^routes\/\S+\s*/, '').trim();
  } catch { /* fall through */ }
  return file;
}

/** Every mounted route, sorted by module and source line. */
function buildCatalog() {
  const mounts = parseMounts();
  const catalog = [];
  for (const { file, paths } of mounts) {
    if (!fs.existsSync(path.join(ROUTES_DIR, `${file}.ts`))) continue;
    const routes = parseRoutes(file);
    const title = moduleTitle(file);
    for (const r of routes) {
      for (const mp of paths) {
        catalog.push({
          module: file,
          title,
          full_path: mp.replace(/\/$/, '') + r.path,
          ...r,
          source: `routes/${file}.ts`,
        });
      }
    }
  }

  for (const r of parseAppRoutes()) {
    catalog.push({ module: 'index', title: 'Server endpoints (index.ts)', full_path: r.path, ...r, source: 'index.ts' });
  }

  // Sort by module then by original order within the file (line number).
  catalog.sort((a, b) => a.module.localeCompare(b.module) || a.line - b.line || a.path.localeCompare(b.path));
  return catalog;
}

// ── 4. OpenAPI 3.1 (audit F-055) ─────────────────────────────────────────────
// Paths, path parameters, auth and the standard error responses come from the
// route sources. Request and response bodies are not described: the routes do
// not declare schemas. No timestamp, so an unchanged API gives an identical file.
function toOpenApiPath(fullPath) {
  const trimmed = fullPath.length > 1 ? fullPath.replace(/\/+$/, '') : fullPath;
  return trimmed.replace(/\*([A-Za-z_]\w*)/g, '{$1}').replace(/:([A-Za-z_]\w*)/g, '{$1}');
}

function toOpenApi(catalog) {
  const ref = (name) => ({ $ref: `#/components/responses/${name}` });
  const paths = {};
  const usedIds = new Set();
  for (const ep of catalog) {
    const p = toOpenApiPath(ep.full_path);
    const method = ep.method.toLowerCase();
    let id = `${method}_${p.replace(/^\/api\//, '').replace(/[{}]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'root'}`;
    while (usedIds.has(id)) id += '_';
    usedIds.add(id);
    const params = [...p.matchAll(/\{(\w+)\}/g)].map((m) => ({
      name: m[1], in: 'path', required: true, schema: { type: 'string' },
      ...(ep.full_path.includes(`*${m[1]}`) ? { description: 'May contain slashes (wildcard route).' } : {}),
    }));
    const responses = { 200: { description: 'Success' } };
    if (['auth', 'admin'].includes(ep.auth)) responses[401] = ref('Unauthorized');
    if (ep.auth === 'admin') responses[403] = ref('Forbidden');
    if (params.length) responses[404] = ref('NotFound');
    if (['post', 'put', 'patch'].includes(method)) responses[422] = ref('ValidationError');
    responses[500] = ref('ServerError');
    const security = ep.auth === 'public' ? [] : ep.auth === 'optional' ? [{}, { bearerAuth: [] }] : [{ bearerAuth: [] }];
    paths[p] = paths[p] || {};
    paths[p][method] = {
      operationId: id,
      tags: [ep.module],
      summary: `${ep.method} ${p}`,
      security,
      ...(params.length ? { parameters: params } : {}),
      responses,
      'x-auth': ep.auth,
      'x-source': `backend/${ep.source}:${ep.line}`,
    };
  }
  const errorResponse = (description) => ({ description, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } });
  return {
    openapi: '3.1.0',
    info: {
      title: 'Nodbusiness API',
      version: '1',
      description: 'Generated from the route sources by backend/scripts/generate-api-docs.js (npm run docs:api). '
        + 'Lists every endpoint with its method, path parameters, sign-in requirement (x-auth: public, optional, auth, admin) and the standard error responses. '
        + 'Request and response bodies are not described yet; see the route source named in x-source. '
        + 'Every response carries the header API-Version: 1.',
    },
    servers: [
      { url: 'https://nodbusiness-backend-9psf.onrender.com', description: 'Production' },
      { url: 'http://localhost:3001', description: 'Local development' },
    ],
    tags: [...new Map(catalog.map((c) => [c.module, { name: c.module, description: c.title }])).values()],
    paths,
    components: {
      securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Access token from /api/auth/login or /api/auth/refresh (15 minutes).' } },
      schemas: {
        Error: {
          type: 'object',
          required: ['error'],
          properties: {
            error: { type: 'string', description: 'Human-readable message.' },
            code: { type: 'string', description: 'Machine-readable code, e.g. VALIDATION_ERROR, UNAUTHORIZED, TOKEN_EXPIRED, NOT_FOUND.' },
            request_id: { type: 'string', description: 'Matches the X-Request-ID header; quote it when reporting a problem.' },
          },
        },
      },
      responses: {
        Unauthorized: errorResponse('Not signed in, or the token is invalid, expired or revoked.'),
        Forbidden: errorResponse('Signed in but not allowed (for example ADMIN_REQUIRED or MFA_SETUP_REQUIRED).'),
        NotFound: errorResponse('Not found (also returned for malformed ids).'),
        ValidationError: errorResponse('The request body or query failed validation.'),
        ServerError: errorResponse('Unexpected server error.'),
      },
    },
  };
}

function main() {
  const catalog = buildCatalog();

  fs.writeFileSync(OUT_JSON, JSON.stringify({ generated_at: new Date().toISOString(), count: catalog.length, endpoints: catalog }, null, 2));

  // ── Markdown ────────────────────────────────────────────────────────────────
  const modules = [...new Set(catalog.map(c => c.module))];
  const md = [];
  md.push('# Nodbusiness — API Reference');
  md.push('');
  md.push('> **AUTO-GENERATED** from the route sources by `backend/scripts/generate-api-docs.js`.');
  md.push('> Do not hand-edit. After any route change run `npm run docs:api` (in `backend/`)');
  md.push('> and commit the regenerated file in the same PR.');
  md.push(`> Endpoints: **${catalog.length}** across **${modules.length}** mounted modules · Generated: ${new Date().toISOString().slice(0, 10)}`);
  md.push('');
  md.push('| Legend | Meaning |');
  md.push('|---|---|');
  md.push('| 🔒 auth | Valid access token required (`requireAuth`) |');
  md.push('| 👑 admin | Admin role required (`requireAuth` + `requireAdmin`) |');
  md.push('| ⚪ optional | Token personalizes the response when present |');
  md.push('| 🌐 public | No token required |');
  md.push('');
  md.push('Standard error shape: `{ "error": string, "code": string, "request_id"?: string }`');
  md.push('with `422 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `500 INTERNAL_ERROR`. Every response also carries `API-Version: 1`.');
  md.push('');
  md.push('Sign-in failures (`requireAuth`, `requireAdmin`) use the same shape with these codes: `401 UNAUTHORIZED` (no token), `401 INVALID_TOKEN`, `401 TOKEN_EXPIRED` (refresh and retry), `401 TOKEN_REVOKED`, `401 USER_NOT_FOUND`, `403 ACCOUNT_SUSPENDED`, `403 ADMIN_REQUIRED`, `403 MFA_SETUP_REQUIRED`, and `503 AUTH_UNAVAILABLE` when the check itself fails on the server (for example the database is unavailable); the session is still good, so retry rather than sign out. `optionalAuth` continues as a guest for a missing or bad token but answers the same `503 AUTH_UNAVAILABLE` when a token was sent and the check fails.');
  md.push('');
  /** Removes tags until none are left (one pass can leave a tag built from the rest). */
  const stripTags = (text) => {
    let out = text;
    let before;
    do { before = out; out = out.replace(/<[^>\s]+>/g, ''); } while (out !== before);
    return out;
  };
  /** GitHub heading anchor: drop inline HTML-like tags (GitHub strips `<key>`), lower-case, drop punctuation (except - and _), spaces → '-'. */
  const githubSlug = (text) => stripTags(text).toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-');
  md.push('## Contents');
  for (const mod of modules) {
    const count = catalog.filter(c => c.module === mod).length;
    const first = catalog.find(c => c.module === mod);
    // Match the anchor GitHub generates for the "## <module> — <title>" heading below.
    const anchor = githubSlug(`${mod} — ${first ? first.title : mod}`);
    md.push(`- [\`${mod}\`](#${anchor}) (${count})`);
  }
  md.push('');

  let currentModule = '';
  for (const ep of catalog) {
    if (ep.module !== currentModule) {
      currentModule = ep.module;
      md.push('');
      md.push(`## ${ep.module} — ${ep.title}`);
      md.push('');
      md.push('| Method | Path | Auth | Source |');
      md.push('|---|---|---|---|');
    }
    const icon = { admin: '👑', auth: '🔒', optional: '⚪', public: '🌐' }[ep.auth];
    md.push(`| \`${ep.method}\` | \`${ep.full_path}\` | ${icon} ${ep.auth} | ${ep.source}:${ep.line} |`);
  }
  md.push('');
  md.push('---');
  md.push('');
  md.push('*Endpoint-level request/response schemas live in the module source under');
  md.push('`backend/routes/`. Machine-readable versions: [`openapi.json`](openapi.json) (OpenAPI 3.1,');
  md.push('committed) and `backend/api-catalog.json` (generated locally).*');

  fs.writeFileSync(OUT_MD, md.join('\n'));

  fs.writeFileSync(OUT_OPENAPI, JSON.stringify(toOpenApi(catalog), null, 2) + '\n');

  console.log(`Generated ${OUT_MD}`);
  console.log(`Generated ${OUT_JSON}`);
  console.log(`Generated ${OUT_OPENAPI}`);
  console.log(`${catalog.length} endpoints across ${modules.length} modules`);
}

module.exports = { buildCatalog, toOpenApi, toOpenApiPath, parseRegistrations, arrayConstants, splitArgs };
if (require.main === module) main();
