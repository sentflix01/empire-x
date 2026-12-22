'use strict';

/**
 * Checks real answers against docs/backend/openapi.json (audit NB-087, NB-182).
 *
 * Supports the JSON Schema keywords this repository's api-schemas.js uses:
 * $ref, type (one or a list), enum, properties, required, items, allOf.
 * A field that is in the answer but not in the document is also a failure, so
 * the document stays complete. (Clients must still ignore fields they do not
 * know; see docs/architecture/API_VERSIONING.md.)
 */
const fs = require('fs');
const path = require('path');

const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'backend', 'openapi.json'), 'utf8'));

function deref(schema) {
  if (!schema.$ref) return schema;
  const name = schema.$ref.split('/').pop();
  const found = spec.components.schemas[name];
  if (!found) throw new Error(`No schema named ${name}`);
  return deref(found);
}

/** allOf merged into one object schema. */
function flatten(schemaIn) {
  const schema = deref(schemaIn);
  if (!schema.allOf) return schema;
  const parts = [...schema.allOf.map(flatten), { ...schema, allOf: undefined }];
  return {
    ...Object.assign({}, ...parts),
    allOf: undefined,
    properties: Object.assign({}, ...parts.map((p) => p.properties ?? {})),
    required: parts.flatMap((p) => p.required ?? []),
  };
}

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

/** Differences between `value` and `schema`, as readable lines ("order.status: …"). */
function differences(schemaIn, value, at = 'body') {
  const schema = flatten(schemaIn);
  const actual = typeOf(value);
  const allowed = schema.type === undefined ? null : [].concat(schema.type);
  if (allowed && !allowed.includes(actual) && !(actual === 'integer' && allowed.includes('number'))) {
    return [`${at}: is ${actual}, documented as ${allowed.join(' or ')}`];
  }
  if (schema.enum && !schema.enum.includes(value)) return [`${at}: ${JSON.stringify(value)} is not a documented value`];
  const out = [];
  if (actual === 'object' && schema.properties) {
    for (const key of schema.required ?? []) if (!(key in value)) out.push(`${at}.${key}: documented as always present, missing`);
    for (const [key, v] of Object.entries(value)) {
      if (schema.properties[key]) out.push(...differences(schema.properties[key], v, `${at}.${key}`));
      else out.push(`${at}.${key}: not documented (${typeOf(v)})`);
    }
  }
  if (actual === 'array' && schema.items) value.forEach((v, i) => out.push(...differences(schema.items, v, `${at}[${i}]`)));
  return out;
}

/** The documented operation for a real method and path, e.g. ('post', '/api/cart/add'). */
function operationFor(method, url) {
  const parts = url.split('?')[0].replace(/\/+$/, '').split('/');
  const candidates = Object.entries(spec.paths).filter(([template, ops]) => {
    const t = template.replace(/\/+$/, '').split('/');
    return ops[method] && t.length === parts.length && t.every((seg, i) => seg.startsWith('{') || seg === parts[i]);
  });
  // The template with the fewest parameters is the one Express would match.
  candidates.sort((a, b) => a[0].split('{').length - b[0].split('{').length);
  if (!candidates.length) throw new Error(`${method.toUpperCase()} ${url} is not in openapi.json`);
  return candidates[0][1][method];
}

/** Differences between a supertest answer and its documented operation ([] when it matches). */
function contractDifferences(res) {
  const { method, url } = res.request;
  const op = operationFor(method.toLowerCase(), new URL(url).pathname);
  const documented = op.responses[String(res.status)];
  if (!documented) return [`status ${res.status} is not documented for ${op.operationId}`];
  const response = documented.$ref ? spec.components.responses[documented.$ref.split('/').pop()] : documented;
  const schema = response.content?.['application/json']?.schema;
  if (!schema) return [`${op.operationId} ${res.status} has no documented body`];
  return differences(schema, res.body);
}

module.exports = { spec, differences, operationFor, contractDifferences };
