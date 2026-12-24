/**
 * googleAuth.ts unit tests — OAuth2 popup flow (no GIS script)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const VALID_CLIENT_ID = '123456789012-demo123.apps.googleusercontent.com';

const mockPost = vi.fn();
const mockStoreToken = vi.fn();
vi.mock('@/lib/api/client', () => ({
  default: { post: (...args: unknown[]) => mockPost(...args) },
  storeToken: (...args: unknown[]) => mockStoreToken(...args),
}));

describe('initGoogleSignIn', () => {
  it('is a no-op', async () => {
    const { initGoogleSignIn } = await import('@/lib/googleAuth');
    expect(() => initGoogleSignIn()).not.toThrow();
  });
});

describe('isGoogleReady', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

  it('true when CLIENT_ID set', async () => {
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', VALID_CLIENT_ID);
    const { isGoogleReady } = await import('@/lib/googleAuth');
    expect(isGoogleReady()).toBe(true);
  });

  it('false when CLIENT_ID empty', async () => {
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', '');
    const { isGoogleReady } = await import('@/lib/googleAuth');
    expect(isGoogleReady()).toBe(false);
  });

  it('false when the copied example placeholder or malformed ID is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', 'your_google_client_id.apps.googleusercontent.com');
    const { isGoogleReady } = await import('@/lib/googleAuth');
    expect(isGoogleReady()).toBe(false);
  });
});

describe('renderGoogleSignInButton', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', VALID_CLIENT_ID);
    mockPost.mockReset();
    // The server's sign-in nonce (POST /api/auth/google/nonce) unless a test says otherwise.
    mockPost.mockResolvedValue({ data: { nonce: 'server-nonce' } });
    mockStoreToken.mockReset();
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('returns false when no CLIENT_ID', async () => {
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', '');
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    expect(renderGoogleSignInButton(document.createElement('div'), { onSuccess: vi.fn(), onError: vi.fn() })).toBe(false);
  });

  it('renders button synchronously', async () => {
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    expect(renderGoogleSignInButton(el, { onSuccess: vi.fn(), onError: vi.fn() })).toBe(true);
    expect(el.querySelector('button')).not.toBeNull();
  });

  it('default label is "Sign in with Google"', async () => {
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    renderGoogleSignInButton(el, { onSuccess: vi.fn(), onError: vi.fn() });
    expect(el.querySelector('button')?.textContent).toContain('Sign in with Google');
  });

  it('signup_with label is "Sign up with Google"', async () => {
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    renderGoogleSignInButton(el, { buttonText: 'signup_with', onSuccess: vi.fn(), onError: vi.fn() });
    expect(el.querySelector('button')?.textContent).toContain('Sign up with Google');
  });

  it('click opens the popup at once, then sends it to Google with the server nonce (NB-330)', async () => {
    const popup = { closed: false } as Window & { location: unknown };
    const spy = vi.spyOn(window, 'open').mockReturnValue(popup);
    mockPost.mockResolvedValueOnce({ data: { nonce: 'server-nonce' } });
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    renderGoogleSignInButton(el, { onSuccess: vi.fn(), onError: vi.fn() });
    el.querySelector('button')!.click();
    expect(spy).toHaveBeenCalledOnce();
    expect(mockPost).toHaveBeenCalledWith('/api/auth/google/nonce', {});
    await vi.waitFor(() => expect(String(popup.location)).toContain('accounts.google.com/o/oauth2/v2/auth'));
    expect(new URL(String(popup.location)).searchParams.get('nonce')).toBe('server-nonce');
    spy.mockRestore();
  });

  it('a failed nonce request closes the popup and reports an error', async () => {
    const close = vi.fn();
    vi.spyOn(window, 'open').mockReturnValue({ closed: false, close } as unknown as Window);
    mockPost.mockRejectedValueOnce(new Error('offline'));
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    const onError = vi.fn();
    renderGoogleSignInButton(el, { onSuccess: vi.fn(), onError });
    el.querySelector('button')!.click();
    await vi.waitFor(() => expect(onError).toHaveBeenCalled());
    expect(close).toHaveBeenCalled();
    expect(onError.mock.calls[0][0].message).toMatch(/could not start/i);
  });

  it('popup blocked → onError', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    const onError = vi.fn();
    renderGoogleSignInButton(el, { onSuccess: vi.fn(), onError });
    el.querySelector('button')!.click();
    await vi.waitFor(() => expect(onError).toHaveBeenCalled());
    expect(onError.mock.calls[0][0].message).toContain('blocked');
  });

  it('popup closed silently → no onError (user cancelled)', async () => {
    vi.useFakeTimers();
    const popup = { closed: false } as { closed: boolean };
    vi.spyOn(window, 'open').mockReturnValue(popup as Window);
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    const onError = vi.fn();
    const onSuccess = vi.fn();
    renderGoogleSignInButton(el, { onSuccess, onError });
    el.querySelector('button')!.click();
    popup.closed = true;
    await vi.advanceTimersByTimeAsync(600);
    expect(onError).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('reports a Google-side error page when the OAuth popup never redirects back', async () => {
    vi.useFakeTimers();
    vi.spyOn(window, 'open').mockReturnValue({ closed: false } as Window);
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    const onError = vi.fn();
    renderGoogleSignInButton(el, { onSuccess: vi.fn(), onError });

    el.querySelector('button')!.click();
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);

    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0][0].message).toMatch(/active OAuth client/i);
    vi.useRealTimers();
  });

  it('postMessage id_token → onSuccess + storeToken', async () => {
    // Intercept window.addEventListener to capture the message handler directly
    const origAdd = window.addEventListener.bind(window);
    let capturedHandler: ((e: MessageEvent) => void) | null = null;
    const addSpy = vi.spyOn(window, 'addEventListener').mockImplementation((type, handler, ...rest) => {
      if (type === 'message') {
        capturedHandler = handler as (e: MessageEvent) => void;
      }
      return origAdd(type, handler as EventListenerOrEventListenerObject, ...rest);
    });

    const popup = { closed: false } as Window & { location: unknown };
    vi.spyOn(window, 'open').mockReturnValue(popup);
    mockPost.mockResolvedValueOnce({ data: { nonce: 'server-nonce' } });
    mockPost.mockResolvedValueOnce({ data: { access_token: 'at-xyz' } });

    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    const onSuccess = vi.fn();
    renderGoogleSignInButton(el, { onSuccess, onError: vi.fn() });

    el.querySelector('button')!.click();
    // By this point capturedHandler should be set (synchronous in Promise constructor)
    expect(capturedHandler).not.toBeNull();

    await vi.waitFor(() => expect(String(popup.location)).toContain('state='));
    const state = new URL(String(popup.location)).searchParams.get('state');
    // An answer for another sign-in (different state) is ignored.
    capturedHandler!({
      origin: window.location.origin,
      data: { type: 'GOOGLE_OAUTH_CALLBACK', id_token: 'other-token', state: 'someone-else' },
    } as MessageEvent);
    // Fire the message event directly on the captured handler
    capturedHandler!({
      origin: window.location.origin,
      data: { type: 'GOOGLE_OAUTH_CALLBACK', id_token: 'fake-id-token', state },
    } as MessageEvent);

    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalled(), { timeout: 3000 });
    expect(mockPost).toHaveBeenCalledWith('/api/auth/google', { id_token: 'fake-id-token', nonce: 'server-nonce' }, {
      headers: { 'X-Account-Mode': 'real' },
    });
    expect(mockStoreToken).toHaveBeenCalledWith('at-xyz');
    expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({ access_token: 'at-xyz' }));

    addSpy.mockRestore();
  });

  it('postMessage error → onError', async () => {
    const origAdd = window.addEventListener.bind(window);
    let capturedHandler: ((e: MessageEvent) => void) | null = null;
    const addSpy = vi.spyOn(window, 'addEventListener').mockImplementation((type, handler, ...rest) => {
      if (type === 'message') capturedHandler = handler as (e: MessageEvent) => void;
      return origAdd(type, handler as EventListenerOrEventListenerObject, ...rest);
    });

    const popup = { closed: false } as Window & { location: unknown };
    vi.spyOn(window, 'open').mockReturnValue(popup);
    mockPost.mockResolvedValueOnce({ data: { nonce: 'server-nonce' } });
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    const onError = vi.fn();
    renderGoogleSignInButton(el, { onSuccess: vi.fn(), onError });

    el.querySelector('button')!.click();
    expect(capturedHandler).not.toBeNull();
    await vi.waitFor(() => expect(String(popup.location)).toContain('state='));
    const state = new URL(String(popup.location)).searchParams.get('state');

    capturedHandler!({
      origin: window.location.origin,
      data: { type: 'GOOGLE_OAUTH_CALLBACK', error: 'access_denied', state },
    } as MessageEvent);

    await vi.waitFor(() => expect(onError).toHaveBeenCalled());
    expect(onError.mock.calls[0][0].message).toContain('access_denied');

    addSpy.mockRestore();
  });
});

describe('incognito compatibility', () => {
  it('storeToken does not throw when localStorage throws SecurityError', async () => {
    const orig = window.localStorage;
    Object.defineProperty(window, 'localStorage', {
      value: { removeItem: () => { throw new DOMException('SecurityError'); }, getItem: () => null, setItem: () => {}, clear: () => {}, length: 0, key: () => null },
      writable: true, configurable: true,
    });
    const { storeToken: st } = await import('@/lib/api/client');
    expect(() => st('tok')).not.toThrow();
    Object.defineProperty(window, 'localStorage', { value: orig, writable: true, configurable: true });
    vi.resetModules();
  });
});

describe('Google OAuth configuration errors', () => {
  it('explains invalid_client as an OAuth environment configuration issue', async () => {
    const { describeGoogleOAuthError } = await import('@/lib/googleAuth');
    expect(describeGoogleOAuthError('invalid_client')).toMatch(/OAuth client ID was not found/i);
    expect(describeGoogleOAuthError('access_denied')).toBe('access_denied');
  });
});

describe('Google button accessibility (audit NB-342)', () => {
  beforeEach(() => { vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', VALID_CLIENT_ID); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('shows the label it is given, as text, and is named by it', async () => {
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    renderGoogleSignInButton(el, { label: 'በGoogle ግባ <b>x</b>', onSuccess: vi.fn(), onError: vi.fn() });
    const btn = el.querySelector('button')!;
    expect(btn.textContent?.trim()).toBe('በGoogle ግባ <b>x</b>');
    expect(btn.querySelector('b')).toBeNull();
    expect(btn.hasAttribute('aria-label')).toBe(false);
  });

  it('keeps the global focus ring and a 44 px target', async () => {
    const { renderGoogleSignInButton } = await import('@/lib/googleAuth');
    const el = document.createElement('div');
    renderGoogleSignInButton(el, { onSuccess: vi.fn(), onError: vi.fn() });
    const btn = el.querySelector('button')!;
    expect(btn.style.outline).toBe('');
    expect(btn.style.minHeight).toBe('44px');
    btn.dispatchEvent(new FocusEvent('focus'));
    expect(btn.style.boxShadow).toBe('');
    expect(btn.className).toBe('google-signin-button');
  });
});
