/**
 * Requests wait for the session instead of going out unauthenticated.
 *
 * On a page load the access token is only in memory, so the first requests of
 * a page (and the DevOps feed's 15-second poll once the 15-minute token ran
 * out) were sent without it, answered 401, refreshed and retried — a red 401
 * in the console every time. The request interceptor now refreshes first.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';

type RequestHook = (c: InternalAxiosRequestConfig) => Promise<InternalAxiosRequestConfig>;
let requestHook: RequestHook;

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  return {
    ...actual,
    default: {
      ...actual.default,
      post: vi.fn(),
      create: vi.fn(() => ({
        interceptors: {
          request: { use: vi.fn((fn: RequestHook) => { requestHook = fn; }) },
          response: { use: vi.fn() },
        },
      })),
    },
  };
});

const jwt = (secondsLeft: number) =>
  `h.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + secondsLeft }))}.s`;

const config = (url: string) => ({ url, headers: new axios.AxiosHeaders() }) as InternalAxiosRequestConfig;

describe('client request interceptor', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.mocked(axios.post).mockReset();
    document.cookie = 'nb_auth=; path=/; max-age=0';
  });

  it('restores the session before the first request when the hint cookie is set', async () => {
    document.cookie = 'nb_auth=1; path=/';
    const fresh = jwt(900);
    vi.mocked(axios.post).mockResolvedValue({ data: { access_token: fresh } });
    await import('@/lib/api/client');
    const out = await requestHook(config('/api/devops'));
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(out.headers.Authorization).toBe(`Bearer ${fresh}`);
  });

  it('does not refresh for a signed-out visitor', async () => {
    await import('@/lib/api/client');
    const out = await requestHook(config('/api/products'));
    expect(axios.post).not.toHaveBeenCalled();
    expect(out.headers.Authorization).toBeUndefined();
  });

  it('refreshes a token that is about to expire, and keeps a fresh one', async () => {
    const mod = await import('@/lib/api/client');
    const next = jwt(900);
    vi.mocked(axios.post).mockResolvedValue({ data: { access_token: next } });

    mod.storeToken(jwt(900));
    await requestHook(config('/api/devops/errors'));
    expect(axios.post).not.toHaveBeenCalled();

    mod.storeToken(jwt(10));
    const out = await requestHook(config('/api/devops/errors'));
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(out.headers.Authorization).toBe(`Bearer ${next}`);
  });

  it('never refreshes ahead of the auth endpoints themselves', async () => {
    document.cookie = 'nb_auth=1; path=/';
    await import('@/lib/api/client');
    await requestHook(config('/api/auth/login'));
    expect(axios.post).not.toHaveBeenCalled();
  });
});
