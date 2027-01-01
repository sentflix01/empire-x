import { afterEach, describe, expect, it } from 'vitest';
import type { InternalAxiosRequestConfig } from 'axios';
import client from '@/lib/api/client';

/** What the server would receive for a request, without sending it. */
async function sentHeader(method: 'get' | 'post', url: string): Promise<unknown> {
  let seen: InternalAxiosRequestConfig | undefined;
  await client.request({ method, url, adapter: async (config) => { seen = config; return { data: {}, status: 200, statusText: 'OK', headers: {}, config }; } });
  return seen?.headers['X-App-Language'];
}

describe('the language an order is placed in', () => {
  afterEach(() => { document.documentElement.lang = 'en'; });

  it('goes with every order, so its emails come in the language on screen', async () => {
    document.documentElement.lang = 'am';
    for (const url of ['/api/direct-orders', '/api/direct-orders/bookings', '/api/direct-orders/gifts', '/api/orders']) expect(await sentHeader('post', url)).toBe('am');
    document.documentElement.lang = 'en';
    expect(await sentHeader('post', '/api/direct-orders/menu')).toBe('en');
  });

  it('goes nowhere else', async () => {
    document.documentElement.lang = 'am';
    expect(await sentHeader('post', '/api/posts')).toBeUndefined();
    expect(await sentHeader('get', '/api/orders')).toBeUndefined();
  });
});
