import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '@/locales/en.json';
import { getTourId } from '@/components/PageGuide';

/**
 * Every guide step names a marker (`data-page-guide`) that some page really
 * has. Without this, a step whose marker is misspelt or removed is skipped
 * without a word (page guide audit PG-11).
 */
const root = path.join(__dirname, '..');
const read = (file: string) => fs.readFileSync(file, 'utf8');
const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  if (entry.isDirectory()) return files(full);
  return /\.tsx$/.test(entry.name) && !/\.test\.tsx$|^PageGuide\.tsx$/.test(entry.name) ? [full] : [];
});

const guide = read(path.join(root, 'components', 'PageGuide.tsx'));
const pages = ['app', 'components', 'views'].flatMap((dir) => files(path.join(root, dir))).map(read);

/** `make('key', '[data-page-guide="marker"]')`; an edit page may choose between two keys. */
const steps = [...guide.matchAll(/make\(([^\n]*?),\s*[`'](?:\[data-page-guide="([^"\]]+)"\])[`']\)/g)]
  .map(([, keys, marker]) => ({ keys: [...keys.matchAll(/'(\w+)'/g)].map((m) => m[1]), marker }));

/** Markers written out in a page, and the fixed beginnings of those made from a list (`admin-tab-${key}`). */
const exact = new Set<string>();
const starts: Array<{ start: string; source: string }> = [];
for (const source of pages) {
  // The attribute itself, or a property a component hands on to it.
  for (const [, value] of source.matchAll(/(?:data-page-guide|guide|dataPageGuide)=("[^"]*"|\{[^}\n]*\}?[^}\n]*\})/g)) {
    for (const [, marker] of value.matchAll(/["']([a-z][a-z0-9-]+)["']/g)) exact.add(marker);
    const built = value.match(/`([a-z0-9-]+-)\$\{/);
    if (built) starts.push({ start: built[1], source });
  }
  for (const [, marker] of source.matchAll(/(?:guide|dataPageGuide|['"]data-page-guide['"]):\s*['"]([a-z][a-z0-9-]+)['"]/g)) exact.add(marker);
}
const isOnAPage = (marker: string) => exact.has(marker)
  || starts.some(({ start, source }) => marker.startsWith(start) && source.includes(`'${marker.slice(start.length)}'`));

describe('Page guide markers', () => {
  it('reads the steps and the pages', () => {
    expect(steps.length).toBeGreaterThan(200);
    expect(exact.size).toBeGreaterThan(200);
    expect(isOnAPage('no-such-marker')).toBe(false);
    expect(isOnAPage('admin-tab-no-such-tab')).toBe(false);
  });

  it('has a page element for every step', () => {
    const missing = steps.filter(({ marker }) => !marker.includes('${') && !isOnAPage(marker)).map(({ keys, marker }) => `${keys.join('/')} → ${marker}`);
    expect(missing).toEqual([]);
  });

  it('has a title and a text for every step', () => {
    const texts = en.tours.steps as Record<string, { title: string; description: string }>;
    const empty = steps.flatMap(({ keys }) => keys).filter((key) => !texts[key]?.title || !texts[key]?.description);
    expect(empty).toEqual([]);
  });

  it('has a guide of its own for every page of the app', () => {
    // Pages that only send people on to another page.
    const passing = ['/auth/google/callback', '/auth/telegram/callback', '/choose-mode'];
    const urls = (dir: string, url = ''): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      if (!entry.isDirectory()) return entry.name === 'page.tsx' ? [url || '/'] : [];
      return urls(path.join(dir, entry.name), entry.name.startsWith('(') ? url : `${url}/${entry.name.replace(/^\[.*\]$/, 'x')}`);
    });
    const all = urls(path.join(root, 'app'));
    expect(all.length).toBeGreaterThan(60);
    const without = all.filter((url) => {
      const id = getTourId(url);
      return !passing.includes(url) && (id === 'GENERIC' || !guide.includes(`case '${id}':`));
    });
    expect(without).toEqual([]);
  });
});
