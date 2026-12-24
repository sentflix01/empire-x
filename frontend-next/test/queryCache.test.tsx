/** The shared query cache (lib/query-client.ts, NB-090) and a view that uses it. */
import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/navigation', () => ({ useParams: () => ({ name: 'coffee' }) }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn() } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-1' }, authChecked: true }) }));
vi.mock('@/components/feed/PostCard', () => ({ default: ({ post, onDeleted }: { post: { id: string; content: string }; onDeleted: (id: string) => void }) => (
  <button type="button" onClick={() => onDeleted(post.id)}>{post.content}</button>
) }));

import client from '@/lib/api/client';
import HashtagFeed from '@/views/HashtagFeed';
import { clearOnViewerChange, makeQueryClient } from '@/lib/query-client';
import { renderWithQuery } from '@/test/utils/renderWithQuery';

beforeEach(() => vi.mocked(client.get).mockReset());
let stop = () => {};
afterEach(() => stop());

it.each(['nb:viewer-changed', 'nb:real-mode-changed'])('forgets everything on %s', (event) => {
  const cache = makeQueryClient();
  stop = clearOnViewerChange(cache);
  cache.setQueryData(['referral', 'user-1'], { points: 5 });
  window.dispatchEvent(new Event(event));
  expect(cache.getQueryData(['referral', 'user-1'])).toBeUndefined();
});

it('a hashtag page removes a deleted post from the list', async () => {
  vi.mocked(client.get).mockResolvedValue({ data: [{ id: 'p1', content: 'First' }, { id: 'p2', content: 'Second' }] } as never);
  renderWithQuery(<HashtagFeed />);
  fireEvent.click(await screen.findByRole('button', { name: 'First' }));
  expect(await screen.findByText('1 posts')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'First' })).toBeNull();
});

it('a hashtag page that could not load says so and offers a retry', async () => {
  vi.mocked(client.get).mockRejectedValueOnce({ status: 500 }).mockResolvedValue({ data: [{ id: 'p1', content: 'First' }] } as never);
  renderWithQuery(<HashtagFeed />);
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.queryByText('No posts yet')).toBeNull();
  fireEvent.click(screen.getByRole('button'));
  expect(await screen.findByRole('button', { name: 'First' })).toBeInTheDocument();
});
