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
const { handlerFacts } = require('./api-handler-facts');
const { SCHEMAS, OPERATIONS } = require('./api-schemas');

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
function parseRegistrations(src, { receiver = 'router', label = 'source', routerLevelAuth = null, file = null } = {}) {
  const routes = [];
  const arrays = arrayConstants(src);
  const re = new RegExp(`^[ \\t]*${receiver}\\.(get|post|put|patch|delete|all)\\(`, 'gm');
  const found = [...src.matchAll(re)];
  for (const [i, m] of found.entries()) {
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
    // The handler's text runs to the next registration (or the end of the file).
    const facts = handlerFacts(src, m.index, found[i + 1]?.index ?? src.length, file);
    for (const routePath of pathsOfArg(args[0], where)) {
      routes.push({ method: method.toUpperCase(), path: routePath, auth, line, facts });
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

  return parseRegistrations(src, { receiver: 'router', label: `routes/${file}.ts`, routerLevelAuth, file: path.join(ROUTES_DIR, `${file}.ts`) });
}

/** Routes registered directly on the app in index.ts (/health, /metrics). */
function parseAppRoutes() {
  const src = fs.readFileSync(path.join(ROOT, 'index.ts'), 'utf8');
  // The '/{*path}' catch-all is the 404 handler, not an endpoint.
  return parseRegistrations(src, { receiver: 'app', label: 'index.ts', file: path.join(ROOT, 'index.ts') }).filter((r) => !r.path.includes('*'));
}

// ── Errors, rate limits and pagination (audit NB-109, NB-110) ────────────────
// Counted from the sources on every run, so the reference says what the code
// does, not what it should do.
function routeSources() {
  return fs.readdirSync(ROUTES_DIR).filter((f) => f.endsWith('.ts')).map((f) => ({ file: f, src: fs.readFileSync(path.join(ROUTES_DIR, f), 'utf8') }));
}

function errorSection() {
  const srcs = routeSources().map((r) => r.src).join('\n');
  const helper = (srcs.match(/apiError\.[a-zA-Z]+\(/g) || []).length;
  const rawAll = srcs.match(/res\.status\([45]\d\d\)\.json\(\{[^\n]*/g) || [];
  const isSnake = (l) => /\.json\(\{ ?error: '[a-z]+(?:_[a-z]+)+'/.test(l);
  const snake = rawAll.filter(isSnake).length;
  const handA = rawAll.filter((l) => !isSnake(l) && /\bcode\b/.test(l)).length;
  const plain = rawAll.length - snake - handA;
  return [
    '### Errors',
    '',
    'Every error is JSON with an `error` field. Three shapes are in use (counted from the route sources at generation time):',
    '',
    '| Shape | Example | Where | Count |',
    '|---|---|---|---|',
    `| A, standard | \`{ "error": "Order not found", "code": "NOT_FOUND", "request_id": "…" }\` | \`lib/apiError.ts\` helpers, sign-in checks, some handlers | ${helper} helper calls + ${handA} direct |`,
    `| B, message only | \`{ "error": "Forbidden" }\` | older handlers that write \`res.status(…).json\` directly | ${plain} |`,
    `| C, code in \`error\` | \`{ "error": "messages_not_allowed", "code": "MESSAGES_NOT_ALLOWED", "message": "…" }\` | a few handlers that also return a readable \`message\` | ${snake} |`,
    '',
    `Direct \`res.status(4xx/5xx).json\` calls in routes: ${rawAll.length}. `
      + 'Clients should show `message` when `error` is a snake_case code, else `error`, and branch on `code` when present '
      + '(`frontend-next/lib/apiErrorMessage.ts` does this). New code uses shape A; `backend/__tests__/errorEnvelope.test.ts` '
      + 'fails when the number of direct calls grows (audit NB-050). Common codes: `422 VALIDATION_ERROR`, `401 UNAUTHORIZED`, '
      + '`403 FORBIDDEN`, `404 NOT_FOUND`, `429 RATE_LIMITED`, `500 INTERNAL_ERROR`. Every response also carries `API-Version: 1`.',
  ];
}

function rateLimitSection() {
  const indexSrc = fs.readFileSync(path.join(ROOT, 'index.ts'), 'utf8');
  const rows = [...indexSrc.matchAll(/app\.use\('([^']+)',\s*rateLimit\(rlOpts\((\d+),\s*'([^']+)'/g)]
    .map((m) => `| \`${m[1]}\` | ${m[2]} per 15 minutes | per client address${m[3] === 'rl:global:' ? ' (every API path)' : ''} |`);
  const perUser = fs.readFileSync(path.join(ROOT, 'lib', 'perUserLimit.ts'), 'utf8');
  const perRows = [...perUser.matchAll(/^\s{2}(\w+): \{ limit: (\d+), windowMs: HOUR/gm)]
    .map((m) => `| ${m[1]} (\`lib/perUserLimit.ts\`) | ${m[2]} per hour | per signed-in person |`);
  const routeLimiters = routeSources().filter((r) => /rateLimit\(\{/.test(r.src)).map((r) => `\`${r.file}\``);
  return [
    '### Rate limits',
    '',
    'Over a limit the API answers `429` with `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` headers (`standardHeaders: true`, IETF draft 6) and `{ "error": "…", "code": "RATE_LIMITED" }`. '
      + 'Counts are shared through Redis when it is configured, otherwise per instance (`lib/rateLimitStore.ts`). '
      + 'Client addresses come from the trusted proxy header only when `API_PROXY_SECRET` is set (`/health` shows it to admins).',
    '',
    '| Path or action | Limit | Counted |',
    '|---|---|---|',
    ...rows,
    ...perRows,
    '',
    `Routes with their own limiters as well: ${routeLimiters.join(', ')}. Their limits are in each file.`,
  ];
}

function paginationSection() {
  const srcs = routeSources();
  // Files whose handlers read the parameter from the query string.
  const reads = (param) => new RegExp(`\\b${param}\\b[^\\n]{0,80}req\\.query|req\\.query[^\\n]{0,120}\\b${param}\\b|\\{[^}]*\\b${param}\\b[^}]*\\}\\s*=\\s*req\\.query`);
  const cursor = srcs.filter((r) => reads('cursor').test(r.src)).map((r) => `\`${r.file}\``);
  const offset = srcs.filter((r) => reads('offset').test(r.src)).map((r) => `\`${r.file}\``);
  return [
    '### Pagination',
    '',
    'List endpoints cap the page size: a requested `limit` above the endpoint\'s maximum (often 100) is lowered to it. Two styles are in use:',
    '',
    `- **Cursor** (\`?limit=&cursor=\`, the response carries \`next_cursor\`, \`null\` on the last page; pass it back as \`cursor\`): ${cursor.join(', ')}.`,
    `- **Offset** (\`?limit=&offset=\`, the response is the page; ask for the next until it is shorter than \`limit\`): ${offset.join(', ')}.`,
    '',
    'The files are found by the generator (handlers that read `cursor` or `offset` from the query); an endpoint\'s own section and handler give its maximum.',
  ];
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

const SUCCESS_TEXT = { 200: 'Success', 201: 'Created', 202: 'Accepted', 204: 'Done, no body', 302: 'Redirect' };
/** Shared error answers by status; the ones after the spread in `components.responses` are described there. */
const ERROR_RESPONSES = {
  400: ['BadRequest', 'The request is missing something or cannot be used as sent.'],
  401: ['Unauthorized', ''], 403: ['Forbidden', ''], 404: ['NotFound', ''], 422: ['ValidationError', ''], 500: ['ServerError', ''],
  409: ['Conflict', 'The current state does not allow this (for example already done, sold out, or changed by someone else). Reload and try again.'],
  410: ['Gone', 'Retired, taken down or expired. Retired routes also send Deprecation and Sunset headers.'],
  413: ['TooLarge', 'The request or file is too large.'],
  415: ['UnsupportedFile', 'This kind of file is not accepted.'],
  423: ['Locked', 'Not possible for now because of a restriction on the account.'],
  429: ['TooManyRequests', 'Too many requests. Wait for the seconds in the Retry-After header.'],
  502: ['UpstreamError', 'A service we depend on answered with an error. Try again.'],
  503: ['Unavailable', 'Switched off, not configured or temporarily unavailable; `code` says which.'],
};

/** The request body: typed when written in api-schemas.js, else the field names the handler reads. */
function requestBodyOf(ep, typed, facts) {
  let schema = typed.request;
  if (!schema && !facts.body.length && !facts.files?.length) return null;
  if (!schema) {
    schema = {
      type: 'object', 'x-from-source': true,
      properties: {
        ...Object.fromEntries((facts.files ?? []).map((name) => [name, { type: 'string', format: 'binary' }])),
        ...Object.fromEntries(facts.body.map((name) => [name, {}])),
      },
    };
  }
  const type = typed.requestType ?? (facts.files?.length ? 'multipart/form-data' : 'application/json');
  // A file upload that is optional can also be sent as plain JSON.
  const types = typed.requestType && typed.requestType !== 'application/json' ? [type, 'application/json'] : [type];
  return { ...(schema.required?.length ? { required: true } : {}), content: Object.fromEntries(types.map((t) => [t, { schema }])) };
}

/** Retired routes from lib/retiredRoutes.ts, read as text so this script needs no TypeScript. */
const RETIRED_SOURCE = fs.readFileSync(path.join(ROOT, 'lib', 'retiredRoutes.ts'), 'utf8');
const RETIRED_MONEY = /const MONEY = '([^']+)'/.exec(RETIRED_SOURCE)[1];
const RETIRED = [...RETIRED_SOURCE
  .matchAll(/\{ method: '(\w+)', path: '([^']+)', since: '([\d-]+)', sunset: '([\d-]+)', instead: (?:'([^']+)'|MONEY) \}/g)]
  .map(([, method, routePath, since, sunset, instead]) => ({ method, path: routePath, since, sunset, instead: instead ?? RETIRED_MONEY }));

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
    const gone = RETIRED.find((r) => r.method === ep.method && r.path === ep.full_path);
    const typed = OPERATIONS[`${ep.method} ${ep.full_path}`] ?? {};
    const facts = gone ? { body: [], query: [], statuses: [410], files: [], description: '' } : ep.facts;
    const params = [...p.matchAll(/\{(\w+)\}/g)].map((m) => ({
      name: m[1], in: 'path', required: true, schema: { type: 'string' },
      ...(ep.full_path.includes(`*${m[1]}`) ? { description: 'May contain slashes (wildcard route).' } : {}),
    }));
    const query = typed.query ?? Object.fromEntries(facts.query.map((name) => [name, {}]));
    for (const [name, schema] of Object.entries(query)) params.push({ name, in: 'query', required: false, schema });
    params.push(...(typed.parameters ?? []));
    const pathParams = params.some((x) => x.in === 'path');
    // Status codes come from the handler's source; the bodies from api-schemas.js where written.
    const responses = {};
    const success = facts.statuses.filter((s) => s < 400);
    const successCodes = typed.responses ? Object.keys(typed.responses).map(Number) : gone ? [] : success.length ? success : [200];
    for (const code of successCodes) {
      const schema = typed.responses?.[code];
      responses[code] = { description: SUCCESS_TEXT[code] ?? 'Success', ...(schema ? { content: { 'application/json': { schema } } } : {}) };
    }
    for (const code of facts.statuses) if (code >= 400) responses[code] = ref(ERROR_RESPONSES[code] ? ERROR_RESPONSES[code][0] : 'OtherError');
    if (['auth', 'admin'].includes(ep.auth)) responses[401] = ref('Unauthorized');
    if (ep.auth === 'admin') responses[403] = ref('Forbidden');
    if (pathParams) responses[404] = ref('NotFound');
    if (!gone && ['post', 'put', 'patch'].includes(method)) responses[422] = ref('ValidationError');
    if (p.startsWith('/api/')) responses[429] = ref('TooManyRequests');
    responses[500] = ref('ServerError');
    const requestBody = gone ? null : requestBodyOf(ep, typed, facts);
    const security = ep.auth === 'public' ? [] : ep.auth === 'optional' ? [{}, { bearerAuth: [] }] : [{ bearerAuth: [] }];
    paths[p] = paths[p] || {};
    paths[p][method] = {
      operationId: id,
      tags: [ep.module],
      summary: typed.summary ?? `${ep.method} ${p}`,
      ...(gone ? { deprecated: true, description: `Retired on ${gone.sunset}: answers 410. Instead: ${gone.instead}` } : facts.description ? { description: facts.description } : {}),
      security,
      ...(params.length ? { parameters: params } : {}),
      ...(requestBody ? { requestBody } : {}),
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
        + 'Query and body field names, status codes and descriptions are read from each handler. '
        + 'Types and answer bodies are written by hand for the main flows (backend/scripts/api-schemas.js): sign-in, ordering, cart, coupons, returns, messages, partnerships and plans; '
        + 'for other endpoints see the route source named in x-source. Fields marked x-from-source have no described type. '
        + 'Every response carries the header API-Version: 1. Within version 1 changes are additive only: ignore fields you do not know. '
        + 'Retired routes answer 410 with Deprecation and Sunset headers; see docs/architecture/API_VERSIONING.md. '
        + 'Live events (Socket.IO) are in docs/backend/SOCKET_EVENTS.md.',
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
            message: { type: 'string', description: 'On some routes, where `error` is a short code: the message to show.' },
            fields: { type: 'array', items: { type: 'object' }, description: 'On some validation errors: the fields that failed.' },
          },
        },
        ...SCHEMAS,
      },
      responses: {
        ...Object.fromEntries(Object.values(ERROR_RESPONSES).map(([name, description]) => [name, errorResponse(description)])),
        OtherError: errorResponse('Another error status; the message says what happened.'),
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
  md.push(...errorSection());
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
  md.push(...rateLimitSection(), '', ...paginationSection(), '');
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
  md.push('*Fields, status codes and typed bodies of the main flows are in');
  md.push('`openapi.json`; live events are in [SOCKET_EVENTS.md](SOCKET_EVENTS.md). Machine-readable versions: [`openapi.json`](openapi.json) (OpenAPI 3.1,');
  md.push('committed) and `backend/api-catalog.json` (generated locally).*');

  fs.writeFileSync(OUT_MD, md.join('\n'));

  fs.writeFileSync(OUT_OPENAPI, JSON.stringify(toOpenApi(catalog), null, 2) + '\n');

  console.log(`Generated ${OUT_MD}`);
  console.log(`Generated ${OUT_JSON}`);
  console.log(`Generated ${OUT_OPENAPI}`);
  console.log(`${catalog.length} endpoints across ${modules.length} modules`);
}

module.exports = { RETIRED, buildCatalog, toOpenApi, toOpenApiPath, parseRegistrations, arrayConstants, splitArgs };
if (require.main === module) main();
