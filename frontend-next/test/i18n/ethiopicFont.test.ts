/**
 * Amharic text has a font (audit NB-339): Inter has no Ethiopic letters, so
 * app/layout.tsx loads Noto Sans Ethiopic (ethiopic subset, swap, not
 * preloaded) and the body font stack lists it after Inter.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const layout = readFileSync(join(root, 'app', 'layout.tsx'), 'utf8');
const css = readFileSync(join(root, 'app', 'globals.css'), 'utf8');

describe('Ethiopic font', () => {
  it('is loaded through next/font with the ethiopic subset', () => {
    const call = layout.match(/Noto_Sans_Ethiopic\(\{([\s\S]*?)\}\)/);
    expect(call).not.toBeNull();
    expect(call![1]).toMatch(/subsets:\s*\['ethiopic'\]/);
    expect(call![1]).toMatch(/display:\s*'swap'/);
    expect(call![1]).toMatch(/variable:\s*'--font-ethiopic'/);
    expect(layout).toMatch(/className=\{`\$\{inter\.variable\} \$\{ethiopic\.variable\}`\}/);
  });

  it('follows Inter in the body font stack', () => {
    const body = css.match(/\bbody \{[^}]*font-family:([^;]*);/);
    expect(body).not.toBeNull();
    expect(body![1].indexOf('--font-body')).toBeLessThan(body![1].indexOf('--font-ethiopic'));
  });
});
