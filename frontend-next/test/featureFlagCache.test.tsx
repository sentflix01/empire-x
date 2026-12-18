/**
 * Feature-flag checks are shared: one request per flag per page session, a
 * check already on its way is reused, a failed check is not kept, and a change
 * of signed-in person drops every kept answer (flags are per person).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: { get } }));

import { clearFeatureFlagCache, fetchFeatureFlag } from '@/lib/useFeatureFlag';

describe('fetchFeatureFlag', () => {
  beforeEach(() => { get.mockReset(); clearFeatureFlagCache(); });

  it('asks once for many callers and reuses the answer', async () => {
    get.mockResolvedValue({ data: { enabled_for_user: true } });
    const answers = await Promise.all([fetchFeatureFlag('navigation-v2'), fetchFeatureFlag('navigation-v2')]);
    expect(answers).toEqual([true, true]);
    expect(await fetchFeatureFlag('navigation-v2')).toBe(true);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('/api/flags/navigation-v2');
  });

  it('asks again after five minutes', async () => {
    get.mockResolvedValue({ data: { enabled_for_user: false } });
    await fetchFeatureFlag('stories');
    expect(await fetchFeatureFlag('stories', Date.now() + 5 * 60 * 1000 + 1)).toBe(false);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('does not keep a failed check', async () => {
    get.mockRejectedValueOnce({ code: 'SERVICE_BUSY' }).mockResolvedValueOnce({ data: { enabled_for_user: true } });
    expect(await fetchFeatureFlag('stories')).toBeNull();
    expect(await fetchFeatureFlag('stories')).toBe(true);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('drops kept answers when the signed-in person changes, including a check still on its way', async () => {
    let answer: (v: unknown) => void = () => {};
    get.mockReturnValueOnce(new Promise((r) => { answer = r; }));
    const before = fetchFeatureFlag('stories');
    window.dispatchEvent(new Event('nb:viewer-changed'));
    answer({ data: { enabled_for_user: true } });
    expect(await before).toBe(true); // the old caller still gets its answer
    get.mockResolvedValueOnce({ data: { enabled_for_user: false } });
    expect(await fetchFeatureFlag('stories')).toBe(false); // the new person is asked again
    expect(get).toHaveBeenCalledTimes(2);
  });
});
