/**
 * Minimum age 18 from a date of birth (decision 2026-12-09 "App batch",
 * part 1; audit NB-011, NB-201): the check itself, and the Terms version kept
 * in step with the web app.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { checkDateOfBirth, checkTermsAcceptance, UNDER_AGE_MESSAGE } from '../lib/ageRequirement';
import { MIN_AGE, TERMS_VERSION } from '../lib/legalVersions';

// 9 December 2026, 10:00 in Addis Ababa (07:00 UTC).
const NOW = new Date('2026-12-09T07:00:00Z');

describe('checkDateOfBirth', () => {
  it('accepts someone whose 18th birthday is today', () => {
    expect(checkDateOfBirth('2008-12-09', NOW)).toEqual({ ok: true, birthYear: 2008 });
  });

  it('refuses someone who turns 18 tomorrow (17 years and 364 days)', () => {
    expect(checkDateOfBirth('2008-12-10', NOW)).toEqual({ ok: false, reason: 'under_age' });
  });

  it('counts the day in Ethiopia, not in UTC', () => {
    // 22:30 UTC on 8 December is already 9 December in Addis Ababa.
    expect(checkDateOfBirth('2008-12-09', new Date('2026-12-08T22:30:00Z'))).toEqual({ ok: true, birthYear: 2008 });
    expect(checkDateOfBirth('2008-12-09', new Date('2026-12-08T20:30:00Z'))).toEqual({ ok: false, reason: 'under_age' });
  });

  it('treats a 29 February birthday as reached on 1 March in other years', () => {
    expect(checkDateOfBirth('2008-02-29', new Date('2026-02-28T12:00:00Z'))).toEqual({ ok: false, reason: 'under_age' });
    expect(checkDateOfBirth('2008-02-29', new Date('2026-03-01T12:00:00Z'))).toEqual({ ok: true, birthYear: 2008 });
  });

  it('reports a missing date separately from a wrong one', () => {
    for (const value of [undefined, null, '']) expect(checkDateOfBirth(value, NOW)).toEqual({ ok: false, reason: 'missing' });
  });

  it.each([
    ['not a date', 'yesterday'],
    ['impossible day', '1990-04-31'],
    ['impossible month', '1990-13-01'],
    ['not leap year', '1990-02-29'],
    ['other format', '01/05/1990'],
    ['with a time', '1990-05-01T00:00:00Z'],
    ['in the future', '2027-01-01'],
    ['over 120 years ago', '1900-01-01'],
    ['a number', 19900501],
  ])('refuses %s as invalid', (_label, value) => {
    expect(checkDateOfBirth(value, NOW)).toEqual({ ok: false, reason: 'invalid' });
  });

  it('keeps only the year', () => {
    const result = checkDateOfBirth('1990-05-01', NOW);
    expect(result).toEqual({ ok: true, birthYear: 1990 });
    expect(JSON.stringify(result)).not.toMatch(/05|01-/);
  });

  it('uses a plain message that names the age without blame', () => {
    expect(UNDER_AGE_MESSAGE).toBe(`Sorry, you need to be ${MIN_AGE} or older to use Nodbusiness.`);
  });
});

describe('checkTermsAcceptance', () => {
  it('accepts only the current version', () => {
    expect(checkTermsAcceptance(TERMS_VERSION)).toEqual({ ok: true });
    expect(checkTermsAcceptance('2026-01-01')).toEqual({ ok: false, reason: 'outdated' });
    expect(checkTermsAcceptance(true)).toEqual({ ok: false, reason: 'outdated' });
    expect(checkTermsAcceptance(undefined)).toEqual({ ok: false, reason: 'missing' });
    expect(checkTermsAcceptance(false)).toEqual({ ok: false, reason: 'missing' });
  });
});

describe('legal versions are the same in the API and the web app', () => {
  const frontend = (file: string) => readFileSync(join(__dirname, '..', '..', 'frontend-next', 'lib', file), 'utf8');

  it('frontend-next/lib/legalVersions.ts has the same Terms version and minimum age', () => {
    const src = frontend('legalVersions.ts');
    expect(src).toContain(`export const TERMS_VERSION = '${TERMS_VERSION}';`);
    expect(src).toContain(`export const MIN_AGE = ${MIN_AGE};`);
  });

  it('the Terms version is the date the Terms page shows as last updated', () => {
    const match = /terms:\s*'(\d{1,2}) (\w+) (\d{4})'/.exec(frontend('legalIdentity.ts'));
    expect(match).not.toBeNull();
    const shown = new Date(`${match![2]} ${match![1]}, ${match![3]} 12:00 UTC`);
    expect(shown.toISOString().slice(0, 10)).toBe(TERMS_VERSION);
  });
});
