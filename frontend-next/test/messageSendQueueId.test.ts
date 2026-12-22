import { afterEach, expect, it, vi } from 'vitest';
import { generateUUID } from '@/lib/messageSendQueue';

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
afterEach(() => vi.unstubAllGlobals());

it('makes valid, different message ids without crypto.randomUUID, and never from Math.random', () => {
  const real = globalThis.crypto;
  vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array<ArrayBuffer>) => real.getRandomValues(a) });
  const weak = vi.spyOn(Math, 'random');
  const ids = Array.from({ length: 50 }, () => generateUUID());
  for (const id of ids) expect(id).toMatch(V4);
  expect(new Set(ids).size).toBe(50);
  expect(weak).not.toHaveBeenCalled();
});
