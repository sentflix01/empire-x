import { plainPrice, readyTimes } from '../lib/menuOrders';

// Menu orders (Food & Beverage audit F-002, F-004).
describe('menu prices', () => {
  it.each([['180 ETB', 180], ['ETB 1,200', 1200], ['45', 45], ['1,250.50 ETB', 1250.5], ['60 Br', 60]])('"%s" can be ordered at %d', (text, n) => {
    expect(plainPrice(text)).toBe(n);
  });
  it.each(['From 1,200 ETB', 'Get Quote', 'Free', '', '0 ETB', '100-200 ETB', 'Ask us'])('"%s" is not a fixed price', (text) => {
    expect(plainPrice(text)).toBeNull();
  });
});

describe('ready times (Addis Ababa, UTC+3)', () => {
  const week = (from: string, to: string, closed: string[] = []) => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    .map((day) => ({ day, open: !closed.includes(day), from, to }));
  // Thursday 26 Nov 2026, 10:00 in Addis = 07:00 UTC.
  const now = new Date('2026-11-26T07:00:00Z');

  it('starts after the preparation time and steps every 15 minutes inside the hours', () => {
    const t = readyTimes(week('08:00', '12:00'), 30, now)!;
    expect(t[0]).toBe('2026-11-26T07:30:00.000Z'); // 10:30
    expect(t[1]).toBe('2026-11-26T07:45:00.000Z');
    // Last slot today is 11:45 (a quarter before closing), then tomorrow from 08:00.
    expect(t).toContain('2026-11-26T08:45:00.000Z');
    expect(t).not.toContain('2026-11-26T09:00:00.000Z');
    expect(t).toContain('2026-11-27T05:00:00.000Z');
  });

  it('offers nothing on a closed day and nothing past tomorrow', () => {
    const t = readyTimes(week('08:00', '12:00', ['Thursday', 'Friday']), 30, now)!;
    expect(t).toEqual([]);
  });

  it('handles hours past midnight', () => {
    const t = readyTimes(week('18:00', '02:00'), 0, now)!;
    expect(t).toContain('2026-11-26T22:00:00.000Z'); // 01:00 local, still the Thursday evening
  });

  it('is "as soon as possible" (null) without an hours section', () => {
    expect(readyTimes(null, 30, now)).toBeNull();
  });
});
