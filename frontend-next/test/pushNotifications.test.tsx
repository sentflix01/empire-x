/**
 * Push notifications on this device (audit NB-527, NB-528): on means saved for
 * this account, off always stops them, and signing out stops them too.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

vi.mock('@/lib/api/client', () => ({ default: { delete: vi.fn(), get: vi.fn(), post: vi.fn() } }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth }));

import client from '@/lib/api/client';
import PushPermissionBanner from '@/components/PushPermissionBanner';
import { dropPushOnSignOut, isPushOn, subscribeToPush, unsubscribeFromPush } from '@/lib/push';

const subscription = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  unsubscribe: vi.fn(),
  toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'p', auth: 'a' } }),
};
const registration = { pushManager: { getSubscription: vi.fn(async () => subscription), subscribe: vi.fn(async () => subscription) } };

beforeEach(() => {
  localStorage.clear();
  auth.user = null;
  vi.mocked(client.get).mockReset().mockResolvedValue({ data: { publicKey: 'QUJD' } });
  vi.mocked(client.post).mockReset().mockResolvedValue({ data: {} });
  vi.mocked(client.delete).mockReset().mockResolvedValue({ data: {} });
  subscription.unsubscribe.mockReset().mockResolvedValue(true);
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true, value: { register: vi.fn(async () => registration), getRegistration: vi.fn(async () => registration) },
  });
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', { permission: 'granted', requestPermission: vi.fn(async () => 'granted') });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('on and off', () => {
  it('is on only for the account it was saved for', async () => {
    expect(isPushOn('u1')).toBe(false); // allowed in the browser, never saved
    expect(await subscribeToPush('u1')).toBe(true);
    expect(isPushOn('u1')).toBe(true);
    expect(isPushOn('u2')).toBe(false);
  });

  it('stays off when the server does not save it', async () => {
    vi.mocked(client.post).mockRejectedValue(new Error('500'));
    expect(await subscribeToPush('u1')).toBe(false);
    expect(isPushOn('u1')).toBe(false);
  });

  it('turning off tells the server and stops the browser, even when the server cannot be reached', async () => {
    await subscribeToPush('u1');
    vi.mocked(client.delete).mockRejectedValue(new Error('offline'));
    expect(await unsubscribeFromPush()).toBe(true);
    expect(client.delete).toHaveBeenCalledWith('/api/push/unsubscribe', { data: { endpoint: subscription.endpoint } });
    expect(subscription.unsubscribe).toHaveBeenCalled();
    expect(isPushOn('u1')).toBe(false);
  });
});

describe('signing out', () => {
  it('leaves at once when push was not on', () => {
    const next = vi.fn();
    dropPushOnSignOut(next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });

  it('stops push on this device first', async () => {
    await subscribeToPush('u1');
    await new Promise<void>((resolve) => { dropPushOnSignOut(resolve); });
    expect(subscription.unsubscribe).toHaveBeenCalled();
    expect(isPushOn('u1')).toBe(false);
  });

  it('never waits longer than a moment, and a browser error does not block it', async () => {
    await subscribeToPush('u1');
    subscription.unsubscribe.mockRejectedValue(new Error('nope'));
    await new Promise<void>((resolve) => { dropPushOnSignOut(resolve); });

    await subscribeToPush('u1');
    vi.useFakeTimers();
    subscription.unsubscribe.mockReturnValue(new Promise(() => {}));
    const next = vi.fn();
    dropPushOnSignOut(next);
    await vi.advanceTimersByTimeAsync(1500);
    expect(next).toHaveBeenCalledTimes(1);
  });
});

describe('the banner', () => {
  async function show(userId: string | null) {
    vi.useFakeTimers();
    auth.user = userId ? { id: userId } : null;
    render(<PushPermissionBanner />);
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    return screen.queryByText('push.title');
  }
  it('is not shown to a guest, who cannot turn push on', async () => { expect(await show(null)).toBeNull(); });
  it('offers push again after signing back in', async () => { expect(await show('u1')).not.toBeNull(); });
  it('is not shown when push is on', async () => { await subscribeToPush('u1'); expect(await show('u1')).toBeNull(); });
  it('is not shown after the member turned push off', async () => {
    await subscribeToPush('u1'); await unsubscribeFromPush();
    expect(await show('u1')).toBeNull();
  });
});
