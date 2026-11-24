import { describe, it, expect } from 'vitest';
import { applyClientIpHeaders, CLIENT_IP_HEADER, PROXY_SECRET_HEADER } from '@/lib/clientIpForwarding';

const SECRET = 's'.repeat(40);
const h = (init: Record<string, string>) => new Headers(init);

describe('applyClientIpHeaders', () => {
  it('signs the visitor address on API calls', () => {
    const headers = h({ 'x-forwarded-for': '203.0.113.7' });
    applyClientIpHeaders('/api/products', headers, SECRET);
    expect(headers.get(CLIENT_IP_HEADER)).toBe('203.0.113.7');
    expect(headers.get(PROXY_SECRET_HEADER)).toBe(SECRET);
  });

  it('always drops copies a visitor sent', () => {
    for (const [path, secret] of [['/api/x', ''], ['/feed', SECRET]] as const) {
      const headers = h({ [CLIENT_IP_HEADER]: '1.2.3.4', [PROXY_SECRET_HEADER]: 'guess', 'x-forwarded-for': '203.0.113.7' });
      applyClientIpHeaders(path, headers, secret);
      expect(headers.get(CLIENT_IP_HEADER)).toBeNull();
      expect(headers.get(PROXY_SECRET_HEADER)).toBeNull();
    }
  });

  it('adds nothing without a long enough secret', () => {
    const headers = h({ 'x-forwarded-for': '203.0.113.7' });
    applyClientIpHeaders('/api/x', headers, 'short');
    expect(headers.get(CLIENT_IP_HEADER)).toBeNull();
  });
});
