/**
 * Audit NB-345: the npm audit gate fails closed when npm audit itself did not
 * work, and still blocks high/critical advisories.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = join(__dirname, '..', 'scripts', 'audit-ignore-list.cjs');
const dir = mkdtempSync(join(tmpdir(), 'audit-gate-'));

function run(report: unknown, ignore = '[]'): number | null {
  const file = join(dir, `r-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(file, typeof report === 'string' ? report : JSON.stringify(report));
  return spawnSync(process.execPath, [SCRIPT, file, ignore], { encoding: 'utf8' }).status;
}

const clean = { vulnerabilities: {}, metadata: { vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 } } };
const withHigh = (via: unknown[]) => ({
  vulnerabilities: { lodash: { name: 'lodash', severity: 'high', via } },
  metadata: { vulnerabilities: { high: 1, critical: 0, total: 1 } },
});

describe('audit-ignore-list.cjs', () => {
  it('passes a clean report', () => { expect(run(clean)).toBe(0); });

  it('fails closed on an npm error report, an empty file, bad JSON or a missing summary', () => {
    expect(run({ error: { code: 'ENOTFOUND', summary: 'request to registry failed' } })).toBe(2);
    expect(run('')).toBe(2);
    expect(run('{not json')).toBe(2);
    expect(run({ vulnerabilities: {} })).toBe(2);
    expect(spawnSync(process.execPath, [SCRIPT, join(dir, 'missing.json'), '[]']).status).toBe(2);
  });

  it('blocks a high advisory unless it is on the ignore list', () => {
    const report = withHigh([{ source: 1, url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc', severity: 'high' }]);
    expect(run(report)).toBe(1);
    expect(run(report, "['GHSA-aaaa-bbbb-cccc']")).toBe(0);
  });

  it('blocks a high advisory that has no GHSA id', () => {
    expect(run(withHigh([{ source: 1099, url: 'https://npmjs.com/advisories/1099', severity: 'high' }]))).toBe(1);
  });
});
