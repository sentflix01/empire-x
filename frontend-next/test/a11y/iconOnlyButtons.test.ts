// @vitest-environment node
/**
 * Icon-only buttons need an accessible name (WCAG 2.2 SC 4.1.2, audit NB-071).
 * A <button>/<Button> whose only content is self-closing components (icons)
 * must carry aria-label, aria-labelledby or title, or an sr-only text span.
 * Static check over the source, like test/i18n/usedKeys.test.ts.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const DIRS = ['app', 'components', 'views'];

function files(dir: string): string[] {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((d) => {
    const rel = path.join(dir, d.name);
    if (d.isDirectory()) return ['node_modules', '__tests__'].includes(d.name) ? [] : files(rel);
    return /\.tsx$/.test(d.name) && !/\.test\./.test(d.name) ? [rel] : [];
  });
}

/** End index of a JSX opening tag starting at `start`, skipping {...} expressions. */
function openingTagEnd(src: string, start: number): number {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '>' && depth === 0) return i;
  }
  return -1;
}

export function unnamedIconButtons(src: string): number[] {
  const lines: number[] = [];
  for (const m of src.matchAll(/<(button|Button)\b/g)) {
    const end = openingTagEnd(src, m.index! + m[0].length);
    if (end === -1) continue;
    const opening = src.slice(m.index!, end + 1);
    if (opening.endsWith('/>')) continue;
    const close = src.indexOf(`</${m[1]}>`, end);
    if (close === -1) continue;
    const body = src.slice(end + 1, close);
    if (/\b(aria-label|aria-labelledby|title)\s*=/.test(opening) || /sr-only|aria-label/.test(body)) continue;
    const text = body
      .replace(/<[A-Z][\w.]*\b[^<>]*?\/>/g, '')
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
    if (!text.trim()) lines.push(src.slice(0, m.index).split('\n').length);
  }
  return lines;
}

describe('icon-only buttons', () => {
  it('detects an unnamed icon button and accepts a named one', () => {
    expect(unnamedIconButtons('<button onClick={x}>\n  <X className="w-4" />\n</button>')).toEqual([1]);
    expect(unnamedIconButtons('<button aria-label={t("common.close")}><X aria-hidden="true" /></button>')).toEqual([]);
    expect(unnamedIconButtons('<Button>Save</Button>')).toEqual([]);
  });

  it('every icon-only button in the app has an accessible name', () => {
    const missing = DIRS.flatMap(files).flatMap((file) =>
      unnamedIconButtons(fs.readFileSync(path.join(ROOT, file), 'utf8')).map((line) => `${file}:${line}`));
    // Buttons whose only child is a component that renders its own text or
    // an image with alt text (named by their content).
    const namedByContent = new Set([
      'components/messaging/NewMessageDialog.tsx',
      'views/ProductDetail.tsx',
    ]);
    expect(missing.filter((loc) => !namedByContent.has(loc.split(':')[0]))).toEqual([]);
  });
});
