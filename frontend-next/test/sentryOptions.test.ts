/**
 * Sentry start-up settings (TD-011): off without a DSN, privacy options on
 * every runtime, and a bounded trace sample rate.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentryOptions, serverSentryOptions, tracesSampleRate } from '@/lib/sentry';

const { init, captureException, setUser } = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  setUser: vi.fn(),
}));
vi.mock('@sentry/nextjs', () => ({ init, captureException, setUser }));

describe('sentryOptions', () => {
  it('is disabled without a DSN, so development and CI send nothing', () => {
    const o = sentryOptions({ nodeEnv: 'production' });
    expect(o.enabled).toBe(false);
    expect(o.dsn).toBeUndefined();
    expect(sentryOptions({ dsn: '   ', nodeEnv: 'production' }).enabled).toBe(false);
  });

  it('is disabled, not broken, when the DSN is not a Sentry DSN', () => {
    // A malformed value made the SDK log "Invalid Sentry Dsn" in every console.
    for (const dsn of ['your-sentry-dsn', 'https://o1.ingest.sentry.io/2', 'https://key@o1.ingest.sentry.io/', 'undefined']) {
      expect(sentryOptions({ dsn, nodeEnv: 'production' }).enabled).toBe(false);
    }
  });

  it('accepts a DSN pasted with its .env quotes', () => {
    const o = sentryOptions({ dsn: ' "https://key@o1.ingest.sentry.io/2"\n', nodeEnv: 'production' });
    expect(o.enabled).toBe(true);
    expect(o.dsn).toBe('https://key@o1.ingest.sentry.io/2');
  });

  it('is enabled with a DSN and always carries the privacy options', () => {
    const o = sentryOptions({ dsn: 'https://key@o1.ingest.sentry.io/2', nodeEnv: 'production' });
    expect(o.enabled).toBe(true);
    expect(o.sendDefaultPii).toBe(false);
    expect(typeof o.beforeSend).toBe('function');
    expect(typeof o.beforeBreadcrumb).toBe('function');
  });

  it('turns off automatic IP, cookie, body and local-variable collection', () => {
    const dc = sentryOptions({ dsn: 'https://key@o1.ingest.sentry.io/2' }).dataCollection;
    expect(dc.userInfo).toBe(false);
    expect(dc.cookies).toBe(false);
    expect(dc.httpBodies).toEqual([]);
    expect(dc.stackFrameVariables).toBe(false);
    expect(dc.httpHeaders.request.allow).not.toContain('cookie');
    expect(dc.httpHeaders.request.allow).not.toContain('authorization');
  });

  it('names the environment, falling back to NODE_ENV', () => {
    expect(sentryOptions({ environment: 'preview', nodeEnv: 'production' }).environment).toBe('preview');
    expect(sentryOptions({ nodeEnv: 'production' }).environment).toBe('production');
    expect(sentryOptions({}).environment).toBe('development');
  });
});

describe('tracesSampleRate', () => {
  it('defaults to 10% in production and 0 elsewhere', () => {
    expect(tracesSampleRate(undefined, true)).toBe(0.1);
    expect(tracesSampleRate(undefined, false)).toBe(0);
    expect(tracesSampleRate('', true)).toBe(0.1);
  });

  it('accepts a configured rate between 0 and 1 only', () => {
    expect(tracesSampleRate('0.25', true)).toBe(0.25);
    expect(tracesSampleRate('0', true)).toBe(0);
    expect(tracesSampleRate('1', false)).toBe(1);
    expect(tracesSampleRate('2', true)).toBe(0.1);
    expect(tracesSampleRate('-1', true)).toBe(0.1);
    expect(tracesSampleRate('lots', true)).toBe(0.1);
  });
});

describe('serverSentryOptions', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('prefers SENTRY_DSN and falls back to the public DSN', () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://public@o1.ingest.sentry.io/2');
    expect(serverSentryOptions().dsn).toBe('https://public@o1.ingest.sentry.io/2');
    vi.stubEnv('SENTRY_DSN', 'https://server@o1.ingest.sentry.io/3');
    expect(serverSentryOptions().dsn).toBe('https://server@o1.ingest.sentry.io/3');
  });

  it('reports the deployed commit SHA as the release (NB-196)', () => {
    vi.stubEnv('VERCEL_GIT_COMMIT_SHA', '');
    vi.stubEnv('NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA', '');
    expect(serverSentryOptions()).not.toHaveProperty('release');
    vi.stubEnv('VERCEL_GIT_COMMIT_SHA', 'abc123def456');
    expect(serverSentryOptions().release).toBe('abc123def456');
    expect(sentryOptions({ release: '  ' })).not.toHaveProperty('release');
  });
});

describe('startClientSentry (browser, loaded on demand)', () => {
  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    init.mockClear(); captureException.mockClear(); setUser.mockClear();
    (await import('@/lib/sentry'))._resetClientSentry();
  });

  it('does not load the SDK without a DSN and logs to the console instead', async () => {
    const { startClientSentry, captureError } = await import('@/lib/sentry');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await startClientSentry()).toBeNull();
    captureError(new Error('boom'), { where: 'test' });
    await vi.waitFor(() => expect(consoleError).toHaveBeenCalled());
    expect(init).not.toHaveBeenCalled();
    expect(captureException).not.toHaveBeenCalled();
  });

  it('starts once with the privacy options and reports errors and the user id', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://key@o1.ingest.sentry.io/2');
    const { startClientSentry, captureError, setSentryUser } = await import('@/lib/sentry');
    await Promise.all([startClientSentry(), startClientSentry()]);
    expect(init).toHaveBeenCalledTimes(1);
    expect(init.mock.calls[0][0]).toMatchObject({ dsn: 'https://key@o1.ingest.sentry.io/2', enabled: true, sendDefaultPii: false });

    const err = new Error('boom');
    captureError(err, { digest: 'abc' });
    await vi.waitFor(() => expect(captureException).toHaveBeenCalledWith(err, { extra: { digest: 'abc' } }));

    setSentryUser({ id: 'u1' });
    await vi.waitFor(() => expect(setUser).toHaveBeenCalledWith({ id: 'u1' }));
    setSentryUser(null);
    await vi.waitFor(() => expect(setUser).toHaveBeenLastCalledWith(null));
  });
});
