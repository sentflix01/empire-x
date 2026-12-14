/**
 * Every literal translation key used in the code exists in locales/en.json,
 * so a typo can't show a raw key ("shell.logOut") to people. Plural keys
 * count when their _one/_other forms exist. Dynamic keys (t(`nav.${x}`))
 * are not checked here.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import en from '@/locales/en.json';

const ROOT = path.resolve(__dirname, '../..');
const DIRS = ['app', 'components', 'views', 'lib', 'hooks'];

function files(dir: string): string[] {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((d) => {
    const rel = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === 'node_modules' ? [] : files(rel);
    return /\.(tsx?|jsx?)$/.test(d.name) && !/\.test\./.test(d.name) ? [rel] : [];
  });
}

function flatten(o: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`]);
}

const known = new Set(flatten(en as Record<string, unknown>));
const exists = (key: string) => known.has(key) || known.has(`${key}_one`) || known.has(`${key}_other`);

describe('translation keys', () => {
  it('every literal t()/tr() key used in the code exists in en.json', () => {
    const missing: string[] = [];
    for (const file of DIRS.flatMap(files)) {
      const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
      // A local helper that adds a namespace: const tr = (key) => t(`landing.${key}`).
      const prefix = /const tr = \([^)]*\) =>[^\n]*\bt\(`([\w.]+\.)\$\{key\}`/.exec(src)?.[1] ?? '';
      for (const m of src.matchAll(/\b(t|tr|i18n\.t)\(\s*['"]([a-zA-Z][\w-]*(?:\.[\w-]+)*)['"]/g)) {
        const key = (m[1] === 'tr' ? prefix : '') + m[2];
        if (key.includes('.') && !exists(key)) missing.push(`${file}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
