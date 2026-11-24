/**
 * The stories bar hides when the `stories` feature flag is off (DECISIONS
 * 2026-11-24) and stays when it is on or the check fails.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';

const get = vi.fn();
vi.mock('@/lib/api/client', () => ({ default: { get: (...a: unknown[]) => get(...a), post: vi.fn() } }));
vi.mock('@/lib/api/entities', () => ({ entities: { Story: { list: vi.fn().mockResolvedValue([]) } } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

import StoriesPage from '@/views/Stories';

function respond(flag: unknown) {
  get.mockImplementation((url: string) => {
    if (url === '/api/flags/stories') return flag instanceof Error ? Promise.reject(flag) : Promise.resolve({ data: flag });
    return Promise.resolve({ data: [] });
  });
}

describe('stories switch', () => {
  beforeEach(() => get.mockReset());

  it('hides the stories bar when the flag is off', async () => {
    respond({ name: 'stories', enabled_for_user: false });
    const { container } = render(<StoriesPage />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('shows it when the flag is on', async () => {
    respond({ name: 'stories', enabled_for_user: true });
    const { container } = render(<StoriesPage />);
    await waitFor(() => expect(get).toHaveBeenCalledWith('/api/flags/stories'));
    expect(container).not.toBeEmptyDOMElement();
  });

  it('keeps it shown when the check fails', async () => {
    respond(new Error('offline'));
    const { container } = render(<StoriesPage />);
    await waitFor(() => expect(get).toHaveBeenCalledWith('/api/flags/stories'));
    expect(container).not.toBeEmptyDOMElement();
  });
});
