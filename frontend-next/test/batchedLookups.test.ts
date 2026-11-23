import { describe, it, expect, vi } from 'vitest';
import { createBatcher, changesLookups } from '@/lib/api/batchedLookups';

vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn() } }));

describe('createBatcher', () => {
  it('merges lookups made together into one request and caches them', async () => {
    const fetchMany = vi.fn(async (ids: string[]) => ids.flatMap((id) => (id === 'none' ? [] : [{ id, owner: id }, { id: `${id}-2`, owner: id }])));
    const batcher = createBatcher(fetchMany, (row: { id: string; owner: string }) => row.owner);
    const [a, b, a2, none] = await Promise.all([batcher.get('a'), batcher.get('b'), batcher.get('a'), batcher.get('none')]);
    expect(fetchMany).toHaveBeenCalledTimes(1);
    expect(fetchMany.mock.calls[0][0]).toEqual(['a', 'b', 'none']);
    expect(a).toHaveLength(2);
    expect(a2).toBe(a);
    expect(b.map((r) => r.id)).toEqual(['b', 'b-2']);
    expect(none).toEqual([]);
    await batcher.get('a');
    expect(fetchMany).toHaveBeenCalledTimes(1); // cached
    batcher.invalidate('a');
    await batcher.get('a');
    expect(fetchMany).toHaveBeenCalledTimes(2);
  });

  it('rejects waiting callers on failure and retries next time', async () => {
    const fetchMany = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue([{ owner: 'x' }]);
    const batcher = createBatcher(fetchMany, (row: { owner: string }) => row.owner);
    await expect(batcher.get('x')).rejects.toThrow('down');
    await expect(batcher.get('x')).resolves.toEqual([{ owner: 'x' }]);
  });

  it('splits more than 50 ids into several requests', async () => {
    const fetchMany = vi.fn(async (_ids: string[]) => [] as unknown[]);
    const batcher = createBatcher(fetchMany, () => undefined);
    await Promise.all(Array.from({ length: 120 }, (_, i) => batcher.get(`id${i}`)));
    expect(fetchMany.mock.calls.map((c) => c[0].length)).toEqual([50, 50, 20]);
  });
});

describe('changesLookups', () => {
  it('clears the cache after profile, business and sign-in or sign-out writes', () => {
    expect(changesLookups('put', '/api/profiles/abc')).toBe(true);
    expect(changesLookups('post', '/api/profiles/follows')).toBe(true);
    expect(changesLookups('PUT', '/api/profiles/me/upsert')).toBe(true);
    expect(changesLookups('delete', 'https://api.example/api/businesses/abc')).toBe(true);
    expect(changesLookups('post', '/api/auth/login')).toBe(true);
    expect(changesLookups('post', '/api/auth/logout')).toBe(true);
  });

  it('keeps it for reads, token refreshes and other writes', () => {
    expect(changesLookups('get', '/api/profiles?user_ids=a')).toBe(false);
    expect(changesLookups('post', '/api/auth/refresh')).toBe(false);
    expect(changesLookups('post', '/api/posts')).toBe(false);
    expect(changesLookups('put', '/api/profilesx')).toBe(false);
    expect(changesLookups(undefined, '/api/profiles')).toBe(false);
  });
});
