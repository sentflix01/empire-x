/**
 * Push off switch and sign-out (audit NB-527, NB-528): the off switch calls
 * the route the API serves and always drops the browser subscription; sign-out
 * drops this device's subscription without an API call.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/client', () => ({ default: { delete: vi.fn(), get: vi.fn(), post: vi.fn() } }));

import client from '@/lib/api/client';
import { unsubscribeFromPush, dropDevicePushSubscription } from '@/lib/push';

const subscription = { endpoint: 'https://push.example.test/abc', unsubscribe: vi.fn().mockResolvedValue(true) };

beforeEach(() => {
  vi.mocked(client.delete).mockReset();
  subscription.unsubscribe.mockClear();
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: vi.fn().mockResolvedValue({ pushManager: { getSubscription: vi.fn().mockResolvedValue(subscription) } }) },
  });
});

describe('push off switch', () => {
  it('calls DELETE /api/push/unsubscribe and drops the browser subscription', async () => {
    vi.mocked(client.delete).mockResolvedValue({ data: { unsubscribed: true } });
    expect(await unsubscribeFromPush()).toBe(true);
    expect(client.delete).toHaveBeenCalledWith('/api/push/unsubscribe', { data: { endpoint: subscription.endpoint } });
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });

  it('still drops the browser subscription when the server call fails', async () => {
    vi.mocked(client.delete).mockRejectedValue(new Error('offline'));
    expect(await unsubscribeFromPush()).toBe(false);
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });
});

describe('sign-out', () => {
  it('drops the device subscription without calling the API', async () => {
    await dropDevicePushSubscription();
    expect(subscription.unsubscribe).toHaveBeenCalled();
    expect(client.delete).not.toHaveBeenCalled();
  });

  it('never throws', async () => {
    subscription.unsubscribe.mockRejectedValueOnce(new Error('nope'));
    await expect(dropDevicePushSubscription()).resolves.toBeUndefined();
  });
});
