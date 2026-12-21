/**
 * New screens go through the translation system (audit NB-327). This counts
 * English written straight into the markup (text between tags, and the labels,
 * placeholders and toasts people read) per file. Files that had some when the
 * check was added are listed with their count in hardcodedEnglish.baseline.json:
 * a count may fall, never rise, and a new file starts at zero.
 *
 * Moved text to locales/en.json? Refresh the baseline with
 *   UPDATE_HARDCODED_ENGLISH=1 npx vitest run test/i18n/hardcodedEnglish.test.ts
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(__dirname, '../..');
const BASELINE = path.join(__dirname, 'hardcodedEnglish.baseline.json');
const READ_ATTRIBUTES = new Set(['aria-label', 'aria-description', 'placeholder', 'title', 'alt', 'label', 'message', 'retryLabel']);

function files(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
    const rel = path.posix.join(dir, d.name);
    if (d.isDirectory()) return files(rel);
    return /\.tsx$/.test(d.name) && !/\.test\./.test(d.name) ? [rel] : [];
  });
}

/** Two letters in a row outside {{values}} and entities: words, not "·", "%" or "→". */
const isWords = (text: string) => /[A-Za-z]{2}/.test(text.replace(/&\w+;/g, ''));

export function hardcodedEnglish(source: string, name = 'x.tsx'): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && isWords(node.text)) found.push(node.text.trim());
    if (ts.isJsxAttribute(node) && READ_ATTRIBUTES.has(node.name.getText()) && node.initializer
      && ts.isStringLiteral(node.initializer) && isWords(node.initializer.text)) found.push(node.initializer.text);
    if (ts.isCallExpression(node) && /^toast(\.\w+)?$/.test(node.expression.getText())
      && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) found.push(node.arguments[0].text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return found;
}

describe('hard-coded English', () => {
  it('finds text, labels and toasts, and ignores symbols and t()', () => {
    expect(hardcodedEnglish(`
      const a = <p title="Close">Hello there · {t('x.y')}</p>;
      const b = <p className="big" aria-label={t('x')}>→ 5 %</p>;
      toast.success('Saved');`).sort()).toEqual(['Close', 'Hello there ·', 'Saved'].sort());
  });

  it('no file has more of it than its baseline', () => {
    const counts: Record<string, number> = {};
    const samples: Record<string, string[]> = {};
    for (const file of ['app', 'components', 'views'].flatMap(files)) {
      const found = hardcodedEnglish(fs.readFileSync(path.join(ROOT, file), 'utf8'), file);
      if (found.length) { counts[file] = found.length; samples[file] = found; }
    }
    if (process.env.UPDATE_HARDCODED_ENGLISH) {
      fs.writeFileSync(BASELINE, `${JSON.stringify(Object.fromEntries(Object.entries(counts).sort()), null, 2)}\n`);
    }
    const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8')) as Record<string, number>;
    const worse = Object.entries(counts).filter(([f, n]) => n > (baseline[f] ?? 0))
      .map(([f, n]) => `${f}: ${n} (allowed ${baseline[f] ?? 0}), e.g. "${samples[f].at(-1)?.slice(0, 60)}". Use t('…') with a key in locales/en.json.`);
    expect(worse).toEqual([]);
  }, 30_000);

  it('the due-process and business pages stay fully translatable', () => {
    for (const f of ['views/AppealPage.tsx', 'views/AccountStanding.tsx', 'views/CommunityGuidelines.tsx', 'components/appeals/DecisionList.tsx',
      'components/transport/TrackParcel.tsx', 'views/BusinessClasses.tsx', 'views/BusinessTours.tsx', 'views/BusinessDeliveries.tsx']) {
      expect(hardcodedEnglish(fs.readFileSync(path.join(ROOT, f), 'utf8'), f), f).toEqual(f.includes('TrackParcel') ? ['ABCDE FGHJK'] : []);
    }
  });
});
