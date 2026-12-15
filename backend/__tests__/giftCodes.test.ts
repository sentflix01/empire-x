import { generateCode, hashCode, normalizeCode } from '../lib/giftCodes';

// Gift card and package codes (Beauty & Personal Care audit F-005).
describe('gift codes', () => {
  it('are 12 easy-to-read characters in groups of four', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateCode();
      expect(code).toMatch(/^[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}$/);
      expect(code).not.toMatch(/[01IOL]/);
    }
  });

  it('are different each time', () => {
    const codes = new Set(Array.from({ length: 500 }, generateCode));
    expect(codes.size).toBe(500);
  });

  it('match however they are typed at the counter', () => {
    expect(normalizeCode(' abcd-efgh jkmn ')).toBe('ABCDEFGHJKMN');
    expect(hashCode('abcd efgh-jkmn')).toBe(hashCode('ABCD-EFGH-JKMN'));
    expect(hashCode('ABCD-EFGH-JKMN')).not.toBe(hashCode('ABCD-EFGH-JKMP'));
  });

  it('store only a hash, never the code', () => {
    expect(hashCode('ABCD-EFGH-JKMN')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashCode('ABCD-EFGH-JKMN')).not.toContain('ABCD');
  });
});
