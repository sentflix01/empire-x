/**
 * NB-113: docs/backend/SECURITY.md lists the middleware in the order index.ts
 * registers it. Each step names code from index.ts in backticks; they must
 * all appear in index.ts, in the listed order.
 */
import fs from 'fs';
import path from 'path';

const index = fs.readFileSync(path.join(__dirname, '..', 'index.ts'), 'utf8');
const doc = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'backend', 'SECURITY.md'), 'utf8');
const list = doc.slice(doc.indexOf('<!-- middleware-order:start -->'), doc.indexOf('<!-- middleware-order:end -->'));
// Code snippets that point into index.ts (skip plain names such as `/api/` or `DATABASE_URL`).
const snippets = [...list.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((t) => /[(';]/.test(t) && !t.startsWith('grep '));
const appStart = index.indexOf('const app = express()');

it('finds the documented list', () => {
  expect(snippets.length).toBeGreaterThan(20);
});

it('lists the middleware in the order index.ts registers it', () => {
  let at = appStart;
  const problems: string[] = [];
  for (const s of snippets) {
    const found = index.indexOf(s, at);
    if (found === -1) problems.push(index.indexOf(s, appStart) === -1 ? `missing in index.ts: ${s}` : `out of order: ${s}`);
    else at = found;
  }
  expect(problems).toEqual([]);
});
