#!/usr/bin/env node
/**
 * audit-ignore-list.cjs — filter npm audit JSON for a strict CI gate
 *
 * Usage: node audit-ignore-list.cjs <audit.json> "['GHSA-xxxx-xxxx-xxxx']"
 *
 * Exits 1 if any vulnerability of severity high/critical remains after
 * excluding advisories listed in the ignore list. The reason for each
 * ignore entry belongs next to it in ci.yml — every entry must be
 * reviewed before removal.
 *
 * Fails closed (exit 2) when the audit itself did not work (audit NB-345):
 * the CI step runs `npm audit … > audit.json || true`, so a registry error,
 * an empty file or an error report used to read as "no vulnerabilities".
 * A high/critical advisory without a GHSA id is reported by its source id or
 * package name instead of being skipped.
 */
const fs = require('fs');

const [auditPath, ignoreJson] = process.argv.slice(2);
if (!auditPath || ignoreJson === undefined) {
  console.error('Usage: audit-ignore-list.cjs <audit.json> "[\'GHSA-id\', ...]"');
  process.exit(2);
}

const ignore = new Set(
  ignoreJson
    .replace(/^[\["']+|[\]"']+$/g, '')
    .split(',')
    .map((s) => s.trim().replace(/^["']+|["']+$/g, ''))
    .filter(Boolean)
);

function failClosed(reason) {
  console.error(`npm audit did not produce a usable report: ${reason}. Failing the gate (audit NB-345).`);
  process.exit(2);
}

let report;
try {
  const raw = fs.readFileSync(auditPath, 'utf8');
  if (!raw.trim()) failClosed('the report is empty');
  report = JSON.parse(raw);
} catch (err) {
  failClosed(err && err.code === 'ENOENT' ? 'the report file is missing' : 'the report is not valid JSON');
}
if (!report || typeof report !== 'object') failClosed('the report is not an object');
if (report.error) {
  const e = report.error;
  failClosed(`npm reported an error (${(e && (e.code || e.summary)) || 'unknown'})`);
}
const counts = report.metadata && report.metadata.vulnerabilities;
if (!counts || typeof counts !== 'object' || typeof report.vulnerabilities !== 'object' || report.vulnerabilities === null) {
  failClosed('the report has no vulnerability summary');
}

const flaggedAdvisories = new Set();
for (const [name, info] of Object.entries(report.vulnerabilities)) {
  if (!['high', 'critical'].includes(info.severity)) continue;
  for (const via of info.via ?? []) {
    if (typeof via === 'string') continue; // another package's advisory; reported under that package
    const id = /GHSA-[\w-]+/.exec(via.url ?? '')?.[0] ?? (via.source != null ? `npm-advisory-${via.source}` : `package:${name}`);
    if (!ignore.has(id)) flaggedAdvisories.add(id);
  }
}

if (flaggedAdvisories.size > 0) {
  console.error('Blocking audit findings (after ignore list):');
  for (const id of flaggedAdvisories) console.error('  - ' + id);
  process.exit(1);
}
console.log(`Audit passed (ignore list ok, ${[...ignore].length} advisory ignored).`);
