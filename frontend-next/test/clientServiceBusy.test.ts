/**
 * The API sits behind Cloudflare at Render. When Cloudflare challenges a
 * request it answers 429 with an HTML "Just a moment..." page and
 * `cf-mitigated: challenge`. The app showed that HTML as an error and logged
 * unhandled rejections (18 Dec 2026). The client now turns such answers into
 * one clear SERVICE_BUSY error and retries a GET once.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type ErrorHook = (e: unknown) => Promise<unknown>;
let errorHook: ErrorHook;
const instance = vi.fn();

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  return {
    ...actual,
    default: {
      ...actual.default,
      post: vi.fn(),
      create: vi.fn(() => Object.assign(instance, {
        interceptors: {
          request: { use: vi.fn() },
          response: { use: vi.fn((_ok: unknown, fail: ErrorHook) => { errorHook = fail; }) },
        },
      })),
    },
  };
});

const CHALLENGE = '<!DOCTYPE html><html lang="en-US"><head><title>Just a moment...</title></head></html>';
const challenge = (method = 'get', extra: Record<string, unknown> = {}) => ({
  config: { method, url: '/api/posts', headers: {}, ...extra },
  response: { status: 429, data: CHALLENGE, headers: { 'cf-mitigated': 'challenge' } },
});

describe('service busy answers', () => {
  beforeEach(() => {
    vi.resetModules();
    instance.mockReset();
    vi.useRealTimers();
  });

  it('recognises a Cloudflare challenge and HTML error pages, not API errors', async () => {
    const { isServiceBusyResponse } = await import('@/lib/api/client');
    expect(isServiceBusyResponse(429, CHALLENGE, { 'cf-mitigated': 'challenge' })).toBe(true);
    expect(isServiceBusyResponse(403, '', { get: (n: string) => (n === 'cf-mitigated' ? 'challenge' : null) })).toBe(true);
    expect(isServiceBusyResponse(503, '<html><body>Service Unavailable</body></html>', {})).toBe(true);
    expect(isServiceBusyResponse(429, { error: 'Too many requests, try again later' }, {})).toBe(false);
    expect(isServiceBusyResponse(404, '<!doctype html><p>nope</p>', {})).toBe(false);
    expect(isServiceBusyResponse(undefined, CHALLENGE, {})).toBe(false);
  });

  // NB-352: the /api proxy losing a sleeping backend answers 500 with no JSON.
  it('treats a non-JSON 500 from the proxy as busy, but never our own JSON 500', async () => {
    const { isServiceBusyResponse, isProxyFailure, busyRetryDelayMs } = await import('@/lib/api/client');
    expect(isProxyFailure(500, 'Internal Server Error')).toBe(true);
    expect(isProxyFailure(500, '')).toBe(true);
    expect(isProxyFailure(500, undefined)).toBe(true);
    expect(isProxyFailure(500, { error: 'Failed to fetch comments' })).toBe(false);
    expect(isProxyFailure(500, '{"error":"x"}')).toBe(false);
    expect(isProxyFailure(502, 'Bad gateway')).toBe(false);
    expect(isServiceBusyResponse(500, 'Internal Server Error', {})).toBe(true);
    expect(isServiceBusyResponse(500, { error: 'Failed' }, {})).toBe(false);
    expect(busyRetryDelayMs(500, {}, () => 0)).toBe(1500);
  });

  it('retries a GET once after a proxy failure and answers the retry', async () => {
    vi.useFakeTimers();
    await import('@/lib/api/client');
    instance.mockResolvedValueOnce({ data: { ok: true } });
    const settled = expect(errorHook({
      config: { method: 'get', url: '/api/feed', headers: {} },
      response: { status: 500, data: 'Internal Server Error', headers: {} },
    })).resolves.toEqual({ data: { ok: true } });
    await vi.advanceTimersByTimeAsync(3000);
    await settled;
    expect(instance).toHaveBeenCalledTimes(1);
  });

  it('waits 1.5–3 s, or a short Retry-After, and never a long one', async () => {
    const { busyRetryDelayMs } = await import('@/lib/api/client');
    expect(busyRetryDelayMs(429, {}, () => 0)).toBe(1500);
    expect(busyRetryDelayMs(503, {}, () => 1)).toBe(3000);
    expect(busyRetryDelayMs(429, { 'retry-after': '4' })).toBe(4000);
    expect(busyRetryDelayMs(429, { 'retry-after': '900' })).toBeNull();
    expect(busyRetryDelayMs(403, {})).toBeNull();
  });

  it('retries a challenged GET once, then rejects with one clear error', async () => {
    vi.useFakeTimers();
    const api = await import('@/lib/api/client');
    const busy = vi.fn();
    window.addEventListener(api.SERVICE_BUSY_EVENT, busy);
    const first = challenge();
    instance.mockImplementationOnce((cfg: Record<string, unknown>) => errorHook({ ...challenge(), config: cfg }));

    const settled = expect(errorHook(first)).rejects.toEqual({ error: api.SERVICE_BUSY_MESSAGE, code: api.SERVICE_BUSY_CODE, status: 429 });
    await vi.advanceTimersByTimeAsync(3000);
    await settled;
    expect(instance).toHaveBeenCalledTimes(1);
    expect(api.isServiceBusy()).toBe(true);
    expect(busy).toHaveBeenCalledTimes(1); // announced once per quiet period
    window.removeEventListener(api.SERVICE_BUSY_EVENT, busy);
  });

  it('answers a retried GET that then succeeds', async () => {
    vi.useFakeTimers();
    await import('@/lib/api/client');
    instance.mockResolvedValueOnce({ data: { ok: true } });
    const settled = expect(errorHook(challenge())).resolves.toEqual({ data: { ok: true } });
    await vi.advanceTimersByTimeAsync(3000);
    await settled;
  });

  it('never retries a POST: it could act twice', async () => {
    const api = await import('@/lib/api/client');
    await expect(errorHook(challenge('post'))).rejects.toMatchObject({ code: api.SERVICE_BUSY_CODE, status: 429 });
    expect(instance).not.toHaveBeenCalled();
  });

  it('keeps our own JSON rate-limit answer as it is, without retrying past a long Retry-After', async () => {
    await import('@/lib/api/client');
    const ours = {
      config: { method: 'get', url: '/api/posts', headers: {} },
      response: { status: 429, data: { error: 'Too many requests, try again later' }, headers: { 'retry-after': '600' } },
    };
    await expect(errorHook(ours)).rejects.toEqual({ error: 'Too many requests, try again later', status: 429 });
    expect(instance).not.toHaveBeenCalled();
  });
});
