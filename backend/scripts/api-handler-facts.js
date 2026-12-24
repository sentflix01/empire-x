/**
 * scripts/api-handler-facts.js — What a route handler reads and answers, taken
 * from its source (audit NB-111, NB-182). Used by generate-api-docs.js.
 *
 * Found by reading the text of the handler: body and query field names, status
 * codes and the comment above the route. Field types are not guessed; typed
 * schemas are written by hand in api-schemas.js. Functions that
 * receive `req`, `res` or the body are followed, up to one import away.
 */
const fs = require('fs');
const path = require('path');

const ERROR_HELPERS = {
  notFound: 404, validationError: 422, unauthorized: 401, forbidden: 403,
  methodNotAllowed: 405, underReview: 409, serverError: 500,
};

/** Names bound by a destructuring pattern: "a, b: c, d = 1, ...rest" → a, b, d. */
function destructuredNames(pattern) {
  const names = [];
  let depth = 0; let part = '';
  for (const c of `${pattern},`) {
    if ('{[('.includes(c)) depth++;
    if ('}])'.includes(c)) depth--;
    if (c === ',' && depth === 0) {
      const m = part.replace(/\/\/[^\n]*\n|\/\*[\s\S]*?\*\//g, '').trim().match(/^([A-Za-z_]\w*)/);
      if (m) names.push(m[1]);
      part = '';
    } else part += c;
  }
  return names;
}

/** Field names a handler reads from req.body or req.query. */
function fieldsRead(code, source) {
  const found = new Set();
  const access = `req\\.${source}`;
  // const { a, b } = req.body   /   = (req.body ?? {}) as X
  for (const m of code.matchAll(new RegExp(`\\{([^{};]*(?:\\{[^{}]*\\}[^{};]*)*)\\}\\s*(?::[^=;]+)?=\\s*\\(*\\s*${access}\\b`, 'g'))) {
    destructuredNames(m[1]).forEach((n) => found.add(n));
  }
  // req.body.a, req.body?.a, (req.body as X)?.a, (req.body ?? {}).a
  for (const m of code.matchAll(new RegExp(`${access}(?:\\s+as\\s+[^()]*?|\\s*\\?\\?\\s*\\{\\})?\\)*\\s*\\??\\.([A-Za-z_]\\w*)`, 'g'))) found.add(m[1]);
  // const body = req.body …;  body.a, const { a } = body
  for (const m of code.matchAll(new RegExp(`(?:const|let)\\s+(\\w+)\\s*(?::[^=;]+)?=\\s*\\(*\\s*${access}\\b(?!\\s*\\)*\\s*\\??[.\\[])`, 'g'))) {
    const alias = m[1];
    for (const a of code.matchAll(new RegExp(`(?<![\\w.])${alias}\\??\\.([A-Za-z_]\\w*)`, 'g'))) found.add(a[1]);
    for (const a of code.matchAll(new RegExp(`\\{([^{};]*)\\}\\s*(?::[^=;]+)?=\\s*${alias}\\b`, 'g'))) destructuredNames(a[1]).forEach((n) => found.add(n));
  }
  for (const builtin of ['isArray', 'hasOwnProperty', 'toString', 'trim', 'length', 'map', 'filter', 'slice']) found.delete(builtin);
  return [...found].sort();
}

/** Status codes a handler can answer with, and whether it sends a plain 200. */
function statusCodes(code) {
  const codes = new Set();
  for (const m of code.matchAll(/\bstatus\(([^)]*)\)/g)) {
    for (const n of m[1].matchAll(/\b([2-5]\d\d)\b/g)) codes.add(Number(n[1]));
  }
  for (const m of code.matchAll(/\bapiError\.(\w+)\(/g)) if (ERROR_HELPERS[m[1]]) codes.add(ERROR_HELPERS[m[1]]);
  // `res.json(` / `res.send(` / `res.end(` without a status before it is a 200.
  if (/\bres\s*\.(?:json|send|sendFile|end|write)\(/.test(code) || /\.pipe\(res\)/.test(code)) codes.add(200);
  if (/\bres\s*\.redirect\(/.test(code)) codes.add(302);
  return [...codes].sort((a, b) => a - b);
}

/** The comment that ends on the line above `index`, as plain text. */
function commentAbove(src, index) {
  const lines = src.slice(0, index).split('\n');
  if (lines[lines.length - 1].trim() === '') lines.pop();
  const out = [];
  if (/\*\/\s*$/.test(lines[lines.length - 1] ?? '')) {
    while (lines.length) {
      const line = lines.pop();
      out.unshift(line.replace(/^\s*\/\*\*?/, '').replace(/\*\/\s*$/, '').replace(/^\s*\* ?/, ''));
      if (/^\s*\/\*/.test(line)) break;
    }
  } else {
    while (/^\s*\/\//.test(lines[lines.length - 1] ?? '')) out.unshift(lines.pop().replace(/^\s*\/\/ ?/, ''));
  }
  // Drop banner lines ("── Title ───") and repeated "GET /path — " openings.
  return out.map((l) => l.trimEnd()).filter((l) => !/^[\s─—=*-]*$/.test(l) && !/^\s*[─=]{2,}/.test(l)).join('\n')
    .replace(/\s*\n\s*/g, ' ').replace(/^(?:GET|POST|PUT|PATCH|DELETE)\s+\/\S*\s*(?:[—–:-]+\s*)?/, '').trim();
}

const sourceCache = new Map();
function readSource(file) {
  if (!sourceCache.has(file)) sourceCache.set(file, fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);
  return sourceCache.get(file);
}

/** Text of a top-level function (or arrow const) called `name`, with its parameter names; follows one relative import. */
function functionSource(name, src, file, followImports = true) {
  const m = new RegExp(`^(?:export\\s+)?(?:async\\s+)?(?:function\\s+${name}\\b|const\\s+${name}\\b[^\\n]*(?:=>|\\())`, 'm').exec(src);
  if (m) {
    const rest = src.slice(m.index);
    const firstLine = rest.slice(0, rest.indexOf('\n'));
    // A one-line function ends on its own line; otherwise at the first line that starts with "}".
    const close = /[;}]\s*$/.test(firstLine) && !/\{\s*$/.test(firstLine) ? firstLine.length : rest.search(/^\}[^\n]*$/m);
    const text = close <= 0 ? firstLine : rest.slice(0, close + 1);
    const params = /\(([^)]*)/.exec(text)?.[1] ?? '';
    return { text, src, file, params: params.split(',').map((x) => /^\s*(\w+)/.exec(x)?.[1] ?? '') };
  }
  if (!followImports || !file) return null;
  const imp = new RegExp(`import\\s*\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from\\s*'(\\.[^']+)'`).exec(src);
  if (!imp) return null;
  const target = `${path.resolve(path.dirname(file), imp[1])}.ts`;
  const other = readSource(target);
  return other ? functionSource(name, other, target, false) : null;
}

/** Shared helpers every route uses; their codes would hide what the route itself does. */
const SKIP = new Set(['requireAuth', 'requireAdmin', 'optionalAuth', 'isAdminWithMfa', 'recordAdminOverride', 'rateLimit', 'require', 'String', 'Number', 'Boolean']);

/**
 * The handler's text plus every function it hands `req`, `res` or the body to
 * (same file, or one relative import away), so a one-line route that calls a
 * shared function is described by that function.
 */
function expand(code, src, file, seen = new Set(), depth = 0) {
  let text = code;
  const bodyFields = [];
  if (depth > 3) return { text, bodyFields };
  const calls = [...code.matchAll(/(?<![\w.])([A-Za-z_$][\w$]*)(?:<[^>()]*>)?\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)].map((m) => [m[1], m[2]]);
  if (depth === 0) {
    // router.post('/x', requireAuth, handler) and router.put('/x', requireAuth, makeHandler('approve'))
    const head = code.split('\n')[0];
    const last = /,\s*([A-Za-z_$][\w$]*)(?:\([^()]*\))?\s*\);\s*(?:\/\/.*)?$/.exec(head);
    if (last) calls.push([last[1], 'req, res']);
    // The first registration line itself is not a call to follow.
  }
  for (const [name, args] of calls) {
    const passesBody = /\breq\.body\b/.test(args);
    if (SKIP.has(name) || seen.has(name) || !(passesBody || /\b(?:req|res)\b(?!\.)/.test(args))) continue;
    const fn = functionSource(name, src, file);
    if (!fn) continue;
    seen.add(name);
    const more = expand(fn.text, fn.src, fn.file, seen, depth + 1);
    if (/\b(?:req|res)\b(?!\.)/.test(args)) text += `\n${more.text}`;
    bodyFields.push(...more.bodyFields);
    if (passesBody) {
      const param = fn.params[args.split(',').findIndex((a) => /\breq\.body\b/.test(a))];
      if (param) bodyFields.push(...fieldsRead(`const ${param} = req.body;\n${fn.text}`, 'body'));
    }
  }
  return { text, bodyFields };
}

/** Facts for the registration that starts at `start` and whose text ends before `end`. */
function handlerFacts(src, start, end, file = null) {
  // Stop at the end of the call, so helpers declared after it are not counted.
  const raw = src.slice(start, end);
  const first = raw.split('\n')[0];
  const stop = /\);\s*(?:\/\/.*)?$/.test(first) ? first.length : raw.search(/^\}?\)+;\s*$/m);
  const code = stop > 0 ? raw.slice(0, stop + 3) : raw;
  const { text, bodyFields } = expand(code, src, file);
  return {
    body: [...new Set([...fieldsRead(text, 'body'), ...bodyFields])].sort(),
    query: fieldsRead(text, 'query'),
    statuses: statusCodes(text),
    // multer: upload.single('file'), upload.array('files', 10)
    files: [...new Set([...text.matchAll(/\.(?:single|array)\('(\w+)'/g)].map((m) => m[1]))],
    description: commentAbove(src, start),
  };
}

module.exports = { handlerFacts, fieldsRead, statusCodes, commentAbove, destructuredNames };
