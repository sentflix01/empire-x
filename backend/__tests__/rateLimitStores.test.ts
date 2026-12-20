/**
 * NB-085: every rate limiter shares its counts through Redis when it is configured,
 * so a second instance does not double each allowance. A limiter written without a
 * store fails this test.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..');
const files = ['routes', 'lib', 'middleware'].flatMap((dir) =>
  fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith('.ts')).map((f) => path.join(dir, f)));

it('gives every rateLimit({...}) a store', () => {
  const missing: string[] = [];
  for (const file of files) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    for (const m of src.matchAll(/rateLimit\(\{/g)) {
      const block = src.slice(m.index!, src.indexOf('});', m.index!));
      if (!/\bstore:/.test(block)) missing.push(`${file}:${src.slice(0, m.index!).split('\n').length}`);
    }
  }
  expect(missing).toEqual([]);
});
