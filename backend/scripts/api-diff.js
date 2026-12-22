#!/usr/bin/env node
/**
 * scripts/api-diff.js — Compares the API document of two versions (audit
 * NB-087, NB-185).
 *
 *   node backend/scripts/api-diff.js <from> [to]     list for the API changelog
 *   node backend/scripts/api-diff.js --check <from>  fail on a breaking change
 *
 * <from> and [to] are git refs; without [to] the files on disk are used.
 * Versions from before openapi.json existed are read from API_REFERENCE.md
 * (methods and paths only).
 *
 * Breaking, per docs/architecture/API_VERSIONING.md: an endpoint is gone
 * without having been retired first; sign-in is newly required; a described
 * answer field is gone, no longer always present, or has another type; a
 * described request field is newly required or gone. Only fields described in
 * api-schemas.js can be compared; field names read from the source are not.
 * An accepted break goes in api-breaking-allowed.json with its reason.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const REPO = path.join(__dirname, '..', '..');
const SPEC = 'docs/backend/openapi.json';
const REFERENCE = 'docs/backend/API_REFERENCE.md';

function fileAt(ref, file) {
  if (!ref) return fs.readFileSync(path.join(REPO, file), 'utf8');
  try {
    return execFileSync('git', ['show', `${ref}:${file}`], { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch { return null; }
}

/** The API document of a version; a bare one (paths only) when only the reference page exists. */
function specAt(ref) {
  const json = fileAt(ref, SPEC);
  if (json) return JSON.parse(json);
  const md = fileAt(ref, REFERENCE);
  if (!md) throw new Error(`No API reference at ${ref}`);
  const paths = {};
  for (const m of md.matchAll(/^\| `(\w+)` \| `([^`]+)` \|/gm)) {
    const p = m[2].replace(/[:*](\w+)/g, '{$1}').replace(/(.)\/$/, '$1');
    (paths[p] ??= {})[m[1].toLowerCase()] = { responses: {} };
  }
  return { paths, components: { schemas: {} } };
}

/** "GET /api/x/{}" → { op, label }. Parameter names do not matter to clients. */
function operations(spec) {
  const out = new Map();
  for (const [p, methods] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(methods)) {
      out.set(`${method.toUpperCase()} ${p.replace(/\{\w+\}/g, '{}')}`, { op, label: `${method.toUpperCase()} ${p}` });
    }
  }
  return out;
}

function resolve(spec, schema, depth = 0) {
  if (!schema || depth > 10) return {};
  if (schema.$ref) return resolve(spec, spec.components.schemas[schema.$ref.split('/').pop()], depth + 1);
  if (!schema.allOf) return schema;
  const parts = schema.allOf.map((s) => resolve(spec, s, depth + 1));
  return { type: 'object', properties: Object.assign({}, ...parts.map((s) => s.properties)), required: parts.flatMap((s) => s.required ?? []) };
}

const types = (schema) => (schema.type === undefined ? null : [].concat(schema.type));
const accepts = (allowed, t) => allowed.includes(t) || (t === 'integer' && allowed.includes('number'));

/** Breaking differences in an answer (what clients read). */
function answerBreaks(a, b, before, after, at, out, depth = 0) {
  if (depth > 8) return;
  const old = resolve(a, before); const now = resolve(b, after);
  const oldTypes = types(old); const nowTypes = types(now);
  if (oldTypes && nowTypes) {
    const extra = nowTypes.filter((t) => !accepts(oldTypes, t));
    if (extra.length) out.push(`${at}: can now be ${extra.join(' or ')} (was ${oldTypes.join(' or ')})`);
  }
  for (const [name, schema] of Object.entries(old.properties ?? {})) {
    const next = now.properties?.[name];
    if (!next) { if (now.properties) out.push(`${at}.${name}: removed`); continue; }
    if (old.required?.includes(name) && !now.required?.includes(name)) out.push(`${at}.${name}: no longer always present`);
    answerBreaks(a, b, schema, next, `${at}.${name}`, out, depth + 1);
  }
  if (old.items && now.items) answerBreaks(a, b, old.items, now.items, `${at}[]`, out, depth + 1);
}

function requestBreaks(a, b, before, after, out) {
  const old = resolve(a, before); const now = resolve(b, after);
  if (before?.['x-from-source'] || after?.['x-from-source'] || !before || !after) return;
  for (const name of now.required ?? []) if (!old.required?.includes(name)) out.push(`request.${name}: newly required`);
  for (const [name, schema] of Object.entries(old.properties ?? {})) {
    const next = now.properties?.[name];
    if (!next) { out.push(`request.${name}: no longer accepted`); continue; }
    const oldTypes = types(resolve(a, schema)); const nowTypes = types(resolve(b, next));
    if (oldTypes && nowTypes) {
      const lost = oldTypes.filter((t) => !accepts(nowTypes, t));
      if (lost.length) out.push(`request.${name}: ${lost.join(' or ')} no longer accepted`);
    }
  }
}

const jsonBody = (x) => Object.values(x?.content ?? {})[0]?.schema;

function compare(from, to) {
  const before = operations(from); const after = operations(to);
  const added = [...after].filter(([k]) => !before.has(k)).map(([, v]) => v.label).sort();
  const removed = [...before].filter(([k]) => !after.has(k)).map(([, v]) => v.label).sort();
  const retired = [...after].filter(([k, v]) => v.op.deprecated && !before.get(k)?.op.deprecated).map(([, v]) => v.label).sort();
  const breaking = [];
  for (const [key, { op, label }] of before) {
    const next = after.get(key)?.op;
    if (!next) { if (!op.deprecated) breaking.push(`${label}: removed without being retired first`); continue; }
    if (next.deprecated) continue;
    const open = (o) => o['x-auth'] === 'public' || o['x-auth'] === 'optional';
    if (open(op) && next['x-auth'] && !open(next)) breaking.push(`${label}: now needs sign-in`);
    const out = [];
    for (const [code, response] of Object.entries(op.responses ?? {})) {
      const schema = jsonBody(response);
      if (!schema || Number(code) >= 400) continue;
      const nextSchema = jsonBody(next.responses?.[code]);
      if (!next.responses?.[code]) out.push(`answer ${code}: removed`);
      else if (nextSchema) answerBreaks(from, to, schema, nextSchema, `answer ${code}`, out);
      else out.push(`answer ${code}: no longer described`);
    }
    requestBreaks(from, to, jsonBody(op.requestBody), jsonBody(next.requestBody), out);
    breaking.push(...out.map((line) => `${label}: ${line}`));
  }
  return { added, removed, retired, breaking };
}

function main(argv) {
  const check = argv[0] === '--check';
  const [from, to] = check ? argv.slice(1) : argv;
  if (!from) { console.error('Usage: api-diff.js [--check] <from-ref> [to-ref]'); return 2; }
  const result = compare(specAt(from), specAt(to));
  if (!check) {
    for (const part of ['added', 'retired', 'removed', 'breaking']) {
      console.log(`\n${part[0].toUpperCase()}${part.slice(1)} (${result[part].length}):`);
      for (const line of result[part]) console.log(`- \`${line}\``);
    }
    return 0;
  }
  const allowed = JSON.parse(fs.readFileSync(path.join(__dirname, 'api-breaking-allowed.json'), 'utf8')).allowed;
  const open = result.breaking.filter((line) => !allowed.some((a) => a.change === line && a.reason));
  if (!open.length) { console.log(`No breaking API change since ${from} (${result.added.length} added, ${result.retired.length} retired).`); return 0; }
  console.error(`::error::${open.length} breaking API change(s) since ${from}. Keep the old behaviour (add instead of change), or retire the route first; see docs/architecture/API_VERSIONING.md.`);
  for (const line of open) console.error(`- ${line}`);
  console.error('If the owner accepts a break, add it with its reason to backend/scripts/api-breaking-allowed.json.');
  return 1;
}

module.exports = { compare, operations };
if (require.main === module) process.exit(main(process.argv.slice(2)));
