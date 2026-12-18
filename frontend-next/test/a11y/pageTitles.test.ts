/**
 * Every page has a title of its own (WCAG 2.4.2 Page Titled, audit NB-297).
 * Client pages cannot export metadata, so the title lives in a layout.tsx in
 * the same folder (see app/(auth)/login/layout.tsx). This test walks app/ and
 * fails for any page.tsx whose own folder sets no metadata, so a new route
 * cannot quietly fall back to the bare default "Nodbusiness".
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const APP = path.resolve(__dirname, '../../app');
const METADATA = /export\s+(const\s+metadata\b|(async\s+)?function\s+generateMetadata\b)/;
const CLIENT = /^\s*(['"])use client\1/;

function pages(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return pages(full);
    return e.name === 'page.tsx' ? [full] : [];
  });
}

const read = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');

describe('page titles', () => {
  it('every page sets its own title in its page or layout', () => {
    const missing = pages(APP).filter((page) => {
      const dir = path.dirname(page);
      if (dir === APP) return false; // the home page uses the root title
      return !METADATA.test(read(page)) && !METADATA.test(read(path.join(dir, 'layout.tsx')));
    }).map((p) => path.relative(APP, p));
    expect(missing, 'add a layout.tsx with `export const metadata = { title }` next to these pages').toEqual([]);
  });

  it('never exports metadata from a client component (Next.js ignores it there)', () => {
    const wrong = pages(APP).flatMap((page) => [page, path.join(path.dirname(page), 'layout.tsx')])
      .filter((file) => { const src = read(file); return CLIENT.test(src) && METADATA.test(src); })
      .map((p) => path.relative(APP, p));
    expect(wrong).toEqual([]);
  });

  it('keeps signed-in pages out of search results', () => {
    for (const route of ['(app)/cart', '(app)/wallet', '(app)/messages', '(app)/admin', '(app)/orders']) {
      expect(read(path.join(APP, route, 'layout.tsx')), route).toMatch(/robots:\s*\{\s*index:\s*false/);
    }
  });
});
