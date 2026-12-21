/**
 * A page downloads only the English it shows (audit NB-333): locales/en.json
 * is split into groups (npm run language:split) and every file imports the
 * groups whose keys it uses. Without the import people would briefly see raw
 * keys, so both are checked here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import en from '@/locales/en.json';
import core from '@/locales/en/core.json';
import { splitEnglish, splitGroups } from '../../scripts/language/split.mjs';
import { missingImports, neededGroups } from '../../scripts/language/englishImports.mjs';
import i18n, { loadAllEnglish } from '@/lib/i18n';

const ROOT = path.resolve(__dirname, '../..');

describe('English per page', () => {
  afterAll(async () => { await i18n.changeLanguage('en'); });

  it('the split files match locales/en.json (else run npm run language:split)', () => {
    expect(splitEnglish({ check: true })).toEqual([]);
  });

  it('every file imports the English it uses (else run node scripts/language/englishImports.mjs --fix)', () => {
    expect(missingImports()).toEqual({});
  });

  it('keeps what every page downloads small', () => {
    expect(JSON.stringify(core).length).toBeLessThan(30_000);
    expect(JSON.stringify(en).length).toBeGreaterThan(150_000);
  });

  it('nothing in the app imports the whole file, except the safety net', () => {
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const d of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${d.name}`;
        if (d.isDirectory()) walk(rel);
        else if (/\.tsx?$/.test(d.name) && !/\.test\./.test(d.name) && /from ['"][^'"]*locales\/en\.json['"]/.test(fs.readFileSync(path.join(ROOT, rel), 'utf8'))) found.push(rel);
      }
    };
    ['app', 'components', 'views', 'lib', 'hooks'].forEach(walk);
    expect(found).toEqual([]);
  });

  it('sees literal, plural and built keys, but not comments or tx() with its English', () => {
    const groups = new Set(splitGroups(en));
    const need = (src: string) => neededGroups('views/X.tsx', src, en, groups);
    expect(need("t('cart.title')")).toEqual(['cart']);
    expect(need('t(`orders.status.${s}`)')).toEqual(['orders']);
    expect(need("t('classes.weeksCount', { count: 2 })")).toEqual(['classes']);
    expect(need("// t('cart.title')\ntx('cart.title', 'Cart')")).toEqual([]);
    expect(need("'cart.nothingLikeThis'")).toEqual([]);
  });

  it('adds a group when its module loads, and heals a missing one', async () => {
    expect(i18n.exists('cart.title')).toBe(false);
    await import('@/lib/english/cart');
    expect(i18n.t('cart.title')).toBe(en.cart.title);
    expect(i18n.exists('wallet.title')).toBe(false);
    i18n.t('wallet.title');
    await loadAllEnglish('wallet.title');
    expect(i18n.t('wallet.title')).toBe(en.wallet.title);
  });
});
