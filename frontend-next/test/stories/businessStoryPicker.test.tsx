/**
 * "Post a story for…" (owner, 25–26 Dec 2026; DECISIONS 2026-12-25, "Stories on profile pictures"):
 * in the Business feed an owner of several live businesses picks one before the file picker opens,
 * and the story is posted for it. Escape closes the chooser and puts focus back on "+". A refused
 * post (for example 403 BUSINESS_NOT_LIVE) shows the server's message.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import '@/lib/i18n';

const post = vi.fn();
const toastError = vi.fn();
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ data: [] }), post: (...a: unknown[]) => post(...a) } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('@/lib/api/batchedLookups', () => ({
  loadOwnerBusinesses: () => Promise.resolve([
    { id: 'b-coffee', business_name: 'Merkato Coffee' },
    { id: 'b-boutique', business_name: 'Piassa Boutique', business_logo_url: '/logo.png' },
  ]),
}));
vi.mock('@/lib/uploadFile', () => ({ uploadFile: () => Promise.resolve('/uploads/new.jpg') }));
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a) } }));

import { StoriesProvider } from '@/components/stories/StoriesProvider';
import StoryRing from '@/components/stories/StoryRing';

function Feed() {
  return (
    <StoriesProvider mode="business">
      <StoryRing group={null} name="Me" fallback={<span>Me</span>} addable><span>Me</span></StoryRing>
    </StoriesProvider>
  );
}

const plus = () => screen.findByRole('button', { name: 'Add a story for your business' });
const chooseFile = (container: HTMLElement) => fireEvent.change(container.querySelector('input[type="file"]') as HTMLInputElement, {
  target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] },
});

beforeEach(() => { post.mockReset(); post.mockResolvedValue({ data: {} }); toastError.mockReset(); });

describe('business story picker', () => {
  it('lists your businesses and posts the story for the one you pick', async () => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    const { container } = render(<Feed />);
    fireEvent.click(await plus());
    const dialog = await screen.findByRole('dialog', { name: 'Post a story for…' });
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(2);
    expect(within(dialog).getByRole('button', { name: /Merkato Coffee/ })).toBeInTheDocument();
    expect(click).not.toHaveBeenCalled(); // the file picker waits for the choice
    fireEvent.click(within(dialog).getByRole('button', { name: /Piassa Boutique/ }));
    expect(click).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    chooseFile(container);
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/stories', { media_url: '/uploads/new.jpg', media_type: 'image', business_id: 'b-boutique' }));
    click.mockRestore();
  });

  it('closes on Escape, posts nothing and puts focus back on "+"', async () => {
    render(<Feed />);
    const add = await plus();
    add.focus();
    fireEvent.click(add);
    const dialog = await screen.findByRole('dialog', { name: 'Post a story for…' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(add).toHaveFocus());
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the server\'s message when the story is refused', async () => {
    post.mockRejectedValueOnce({ response: { status: 403, data: { error: 'Renew your plan to post stories for this business.', code: 'BUSINESS_NOT_LIVE' } } });
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    const { container } = render(<Feed />);
    fireEvent.click(await plus());
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Merkato Coffee/ }));
    chooseFile(container);
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Renew your plan to post stories for this business.'));
  });
});
