/**
 * Two floors for every screen:
 * - no text under 12 px (`text-xs`), in classes, inline styles or map bubbles (audit NB-338);
 * - a full-screen overlay is a named dialog that keeps keyboard focus, or is listed here with the reason (audit NB-332).
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
function files(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
    const rel = path.posix.join(dir, d.name);
    if (d.isDirectory()) return files(rel);
    return /\.tsx?$/.test(d.name) && !/\.test\./.test(d.name) ? [rel] : [];
  });
}
const all = ['app', 'components', 'views', 'lib'].flatMap(files).map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')] as const);

const TINY = [
  /\btext-\[(\d+(?:\.\d+)?)px\]/g,
  /\bfontSize: ?['"]?(\d+(?:\.\d+)?)(?:px)?['"]?(?=[,\s}])/g,
  /\bfont-size: ?(\d+(?:\.\d+)?)px/g,
];
// Not read on a screen at this size.
const TINY_ALLOWED: Record<string, string> = {};

const OVERLAY_ALLOWED: Record<string, string> = {
  'components/ProtectedRoute.tsx': 'loading spinner, not an overlay',
  'components/PageGuide.tsx': 'a named dialog with its own Tab loop, Escape and return of focus',
  'components/ui/drawer.tsx': 'Radix-style primitive: vaul adds the dialog role',
};

describe('screen floors', () => {
  it('no text is smaller than 12 px', () => {
    const tiny = all.flatMap(([f, src]) => TINY.flatMap((re) => [...src.matchAll(re)]
      .filter((m) => Number(m[1]) > 1 && Number(m[1]) < 12 && !TINY_ALLOWED[f]).map((m) => `${f}: ${m[0]}`)));
    expect(tiny).toEqual([]);
  });

  it('every full-screen overlay is a dialog that keeps focus', () => {
    const bad = all.filter(([f, src]) => src.includes('fixed inset-0') && !OVERLAY_ALLOWED[f]).filter(([, src]) => {
      const radix = /@radix-ui\/react-(alert-)?dialog|from ['"]radix-ui['"]/.test(src);
      const panel = src.includes('<DialogPanel');
      const own = /role="(alert)?dialog"/.test(src) && src.includes('aria-modal') && src.includes('useDialogFocus(');
      return !(radix || panel || own);
    }).map(([f]) => f);
    expect(bad).toEqual([]);
  });
});
