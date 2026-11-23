/** Page Content-Security-Policy (audit F-016). */
import { describe, it, expect } from 'vitest';
import { buildCsp, createNonce } from '@/lib/csp';

const directive = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(`${name} `)) ?? '';

describe('buildCsp', () => {
  it('allows scripts by nonce only in production', () => {
    const csp = buildCsp({ nonce: 'abc', isDev: false, apiHost: 'https://api.example' });
    const script = directive(csp, 'script-src');
    expect(script).toContain("'nonce-abc'");
    expect(script).toContain("'strict-dynamic'");
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(csp).toContain('upgrade-insecure-requests');
    expect(directive(csp, 'connect-src')).toContain('wss://api.example');
  });

  it('adds unsafe-eval in development only, and no https upgrade for an http API', () => {
    const csp = buildCsp({ nonce: 'abc', isDev: true, apiHost: 'http://localhost:3001' });
    expect(directive(csp, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(csp, 'script-src')).not.toContain("'unsafe-inline'");
    expect(csp).not.toContain('upgrade-insecure-requests');
  });

  it('allows no localhost source with a production (https) API (F-071)', () => {
    const csp = buildCsp({ nonce: 'n', isDev: false, apiHost: 'https://api.example' });
    expect(csp).not.toContain('localhost');
    expect(directive(csp, 'img-src')).toBe("img-src 'self' data: blob: https:");
  });

  it('allows a local http API for images and sockets (development and CI builds)', () => {
    const csp = buildCsp({ nonce: 'n', isDev: false, apiHost: 'http://localhost:3001' });
    expect(directive(csp, 'img-src')).toContain('http://localhost:3001');
    expect(directive(csp, 'connect-src')).toContain('ws://localhost:3001');
  });

  it('trusts no CDN for stylesheets: map styles are served from our own origin (F-068)', () => {
    const style = directive(buildCsp({ nonce: 'n', isDev: false, apiHost: 'https://api.example' }), 'style-src');
    expect(style).not.toMatch(/unpkg|cdnjs/);
  });

  it('keeps the restrictive directives', () => {
    const csp = buildCsp({ nonce: 'n', isDev: false, apiHost: 'https://api.example' });
    for (const d of ["object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"]) expect(csp).toContain(d);
  });

  it('does not allow Stripe\'s in-page script, API or frames (hosted checkout only, F-052)', () => {
    const csp = buildCsp({ nonce: 'n', isDev: false, apiHost: 'https://api.example' });
    expect(csp).not.toContain('stripe.com');
  });
});

describe('createNonce', () => {
  it('makes a different 128-bit base64 value each time', () => {
    const a = createNonce(); const b = createNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(a).not.toBe(b);
  });
});
