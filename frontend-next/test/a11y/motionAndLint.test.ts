/**
 * Audit NB-073 (WCAG 2.2 SC 2.2.2): the floating launcher coins flip once, in
 * under five seconds, and axe scans the launchers. Audit NB-070: the
 * accessibility lint rules run and a warning fails the lint gate.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p: string) => readFileSync(join(__dirname, '..', '..', p), 'utf8');

describe('launcher motion (NB-073)', () => {
  const css = read('app/globals.css');
  it('runs the coin flip a finite number of times, each under five seconds', () => {
    const uses = [...css.matchAll(/animation:\s*ai-coin-flip\s+([\d.]+)s[^;]*;/g)];
    expect(uses).toHaveLength(2);
    for (const [rule, seconds] of uses) {
      expect(rule).not.toMatch(/infinite/);
      expect(rule).toMatch(/\s1;$/);
      expect(Number(seconds)).toBeLessThan(5);
    }
  });
  it('no longer leaves the launchers out of the signed-in axe scan', () => {
    expect(read('e2e/signed-in-a11y.spec.ts')).not.toMatch(/exclude:\s*\[\[['"]\[data-floating-launcher\]/);
  });
});

describe('accessibility lint gate (NB-070)', () => {
  it('turns on the jsx-a11y recommended rules', () => {
    expect(read('eslint.config.mjs')).toMatch(/jsxA11y\.flatConfigs\.recommended/);
  });
  it('fails the lint script on any warning', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts.lint).toContain('--max-warnings=0');
  });
});
