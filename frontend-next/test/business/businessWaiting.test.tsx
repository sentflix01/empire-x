/**
 * The number on the My business button (DECISIONS 2026-12-28): it follows
 * notifications and the owner's own changes, and never shows another person's count.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const { get, listeners } = vi.hoisted(() => ({ get: vi.fn(), listeners: new Map<string, () => void>() }));
vi.mock('@/lib/api/client', () => ({ default: { get } }));
vi.mock('@/lib/socket', () => ({ getSocket: () => ({
  on: (name: string, fn: () => void) => listeners.set(name, fn), off: (name: string) => listeners.delete(name),
}) }));

import { refreshBusinessWaiting, useBusinessWaiting } from '@/lib/useBusinessWaiting';

const settle = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const counts = (count: number) => get.mockResolvedValue({ data: { count } });

beforeEach(() => { vi.useFakeTimers(); get.mockReset(); listeners.clear(); });
afterEach(() => { vi.useRealTimers(); });

describe('useBusinessWaiting', () => {
  it('asks nothing without an owner', async () => {
    const { result } = renderHook(() => useBusinessWaiting(null));
    await settle();
    expect(result.current).toBe(0);
    expect(get).not.toHaveBeenCalled();
  });

  it('follows a notification and a change on Orders, with one request for a burst', async () => {
    counts(3);
    const { result } = renderHook(() => useBusinessWaiting('u1'));
    await settle();
    expect(get).toHaveBeenCalledWith('/api/businesses/mine/waiting-count');
    expect(result.current).toBe(3);
    counts(4);
    listeners.get('new_notification')!();
    refreshBusinessWaiting();
    refreshBusinessWaiting();
    await settle(300);
    expect(result.current).toBe(4);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('keeps the last number when the API does not answer', async () => {
    counts(2);
    const { result } = renderHook(() => useBusinessWaiting('u1'));
    await settle();
    get.mockRejectedValue(new Error('down'));
    refreshBusinessWaiting();
    await settle(300);
    expect(result.current).toBe(2);
  });

  it('drops the number of the previous account at once', async () => {
    counts(5);
    const { result, rerender } = renderHook(({ id }) => useBusinessWaiting(id), { initialProps: { id: 'u1' } });
    await settle();
    get.mockReturnValue(new Promise(() => {}));
    rerender({ id: 'u2' });
    expect(result.current).toBe(0);
  });
});
