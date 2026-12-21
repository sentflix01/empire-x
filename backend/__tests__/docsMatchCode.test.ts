/**
 * Hand-kept docs that must not drift from the code (audit NB-104, NB-136, NB-160).
 * When one fails, update the page named in the test, not the test.
 */
import fs from 'fs';
import path from 'path';

jest.mock('../db/pool', () => ({ __esModule: true, default: { query: jest.fn().mockResolvedValue({ rows: [] }) } }));

const root = path.join(__dirname, '..', '..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

it('ERD.md lists every table the migrations create, with the migration that creates it', () => {
  const dir = path.join(root, 'backend', 'db');
  const createdIn = new Map<string, Set<string>>();
  for (const file of fs.readdirSync(dir).filter((f) => /^migrate(\d*|-all)\.js$/.test(f))) {
    const code = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of code.matchAll(/CREATE TABLE\s+(?:IF NOT EXISTS\s+)?(?:public\.)?"?([a-z_][a-z0-9_]*)"?\s*\(/gi)) {
      const files = createdIn.get(m[1]) ?? new Set<string>();
      createdIn.set(m[1], files.add(file));
    }
  }
  const inventory = read('docs/architecture/ERD.md').split('## Complete Table Inventory')[1];
  const listed = new Map([...inventory.matchAll(/^\| `([a-z0-9_]+)` \| `(migrate[^`]*\.js)` \|/gm)].map((m) => [m[1], m[2]]));

  expect(createdIn.size).toBeGreaterThan(100); // the scan itself still works
  expect([...listed.keys()].sort()).toEqual([...createdIn.keys()].sort());
  const wrongFile = [...listed].filter(([table, file]) => !createdIn.get(table)!.has(file));
  expect(wrongFile).toEqual([]);
});

it('FEATURE_FLAGS.md shows every flag with its default in the code', async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { getAllFlags } = require('../lib/featureFlags') as typeof import('../lib/featureFlags');
  const inCode = Object.fromEntries(Object.entries(await getAllFlags())
    .map(([name, f]) => [name, f.enabled ? `on ${f.rollout}%` : 'off']));
  const inDoc = Object.fromEntries([...read('docs/product/FEATURE_FLAGS.md')
    .matchAll(/^\| `([a-z0-9_]+)` \| (?:✅ on \((\d+)%\)|❌ off)/gm)]
    .map((m) => [m[1], m[2] ? `on ${m[2]}%` : 'off']));
  expect(inDoc).toEqual(inCode);
});

it('CI_CD_PIPELINE.md shows the deploy concurrency setting of deploy.yml', () => {
  const setting = (text: string) => /group: deploy-production\s+cancel-in-progress: (true|false)/.exec(text)?.[1];
  const actual = setting(read('.github/workflows/deploy.yml'));
  expect(actual).toBeDefined();
  expect(setting(read('docs/infrastructure/CI_CD_PIPELINE.md'))).toBe(actual);
});
