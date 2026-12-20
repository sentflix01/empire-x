/**
 * Error reports leave the browser scrubbed (audit NB-340): console.error is
 * not forwarded, emails, phone numbers and tokens are replaced, and a page
 * load sends at most 10 reports.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: { post } }));

import GlobalErrorReporter from '@/components/GlobalErrorReporter';
import { scrubText } from '@/lib/redact';

function reject(reason: unknown) {
  const event = new Event('unhandledrejection', { cancelable: true }) as Event & { reason: unknown };
  Object.defineProperty(event, 'reason', { value: reason });
  window.dispatchEvent(event);
}

describe('scrubText', () => {
  it('replaces emails, phone and account numbers, tokens and URL secrets', () => {
    const out = scrubText('abebe@example.com called +251 911 234 567 with Bearer abcdefghijkl and eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl at https://x.test/order/secret-token?token=abc&page=2');
    expect(out).not.toMatch(/abebe@example\.com|911 234 567|abcdefghijkl|eyJhbGciOi|secret-token|token=abc/);
    expect(out).toContain('[email]');
    expect(out).toContain('page=2');
  });

  it('keeps stack positions and short numbers', () => {
    expect(scrubText('at render (page-1234.js:120:45) after 3 tries')).toBe('at render (page-1234.js:120:45) after 3 tries');
  });
});

describe('GlobalErrorReporter privacy', () => {
  beforeAll(() => { render(<GlobalErrorReporter />); });
  beforeEach(() => { post.mockReset().mockResolvedValue({}); });

  it('does not forward console.error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    console.error('user typed abebe@example.com');
    spy.mockRestore();
    expect(post).not.toHaveBeenCalled();
  });

  it('scrubs what it reports and stops after 10 reports', () => {
    reject(new Error('Lookup failed for kebede@example.com'));
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][1].message).toBe('Lookup failed for [email]');
    for (let i = 0; i < 20; i += 1) reject(new Error(`distinct failure ${i}`));
    expect(post).toHaveBeenCalledTimes(10);
  });
});
