/**
 * Follow requests (DECISIONS 2026-12-28): the three-state Follow button, the list of people waiting for my answer, and
 * the message where posts are kept for approved followers.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/lib/i18n';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import FollowButton from '@/components/friends/FollowButton';
import FollowRequests from '@/components/friends/FollowRequests';
import NoPosts from '@/components/profile/NoPosts';

const relation = (over = {}) => ({ following: false, requested: false, needs_approval: true, muted: false, restricted: false, blocked: false, blocked_me: false, ...over });
const person = (n: number) => ({ id: `r${n}`, user_id: `u${n}`, display_name: `Person ${n}`, avatar_url: null, headline: null, is_verified: false, created_at: `2026-12-28T10:0${n}:00.000Z` });

beforeEach(() => { vi.clearAllMocks(); window.location.hash = ''; });

describe('FollowButton', () => {
  it('asks, says Requested, and takes the request back', async () => {
    const onChange = vi.fn();
    http.post.mockResolvedValueOnce({ data: { following: false, requested: true } }).mockResolvedValueOnce({ data: { following: false, requested: false } });
    render(<FollowButton userId="u1" name="Abebe" following={false} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Follow Abebe' }));
    const waiting = await screen.findByRole('button', { name: /^Requested/ });
    expect(waiting).toHaveTextContent('Requested');
    expect(onChange).toHaveBeenLastCalledWith({ following: false, requested: true });
    await userEvent.click(waiting);
    await screen.findByRole('button', { name: 'Follow Abebe' });
    expect(toast.success).toHaveBeenLastCalledWith('Request cancelled');
  });

  it('unfollows at once when the profile is open, and asks first when it is not', async () => {
    http.get.mockResolvedValueOnce({ data: relation({ following: true, needs_approval: false }) }).mockResolvedValueOnce({ data: relation({ following: true }) });
    http.post.mockResolvedValue({ data: { following: false, requested: false } });
    const { unmount } = render(<FollowButton userId="u1" name="Abebe" following />);
    await userEvent.click(screen.getByRole('button', { name: 'Unfollow Abebe' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    unmount();
    render(<FollowButton userId="u1" name="Abebe" following />);
    await userEvent.click(screen.getByRole('button', { name: 'Unfollow Abebe' }));
    await screen.findByRole('alertdialog', { name: 'Unfollow Abebe?' });
    expect(http.post).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Unfollow' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(2));
  });

  it('keeps its state and says why when the server refuses', async () => {
    http.post.mockRejectedValueOnce({ response: { status: 429, data: { error: 'too_many_requests', message: 'You have too many follow requests waiting.' } } });
    render(<FollowButton userId="u1" name="Abebe" following={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Follow Abebe' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Follow Abebe' })).toBeEnabled();
  });
});

describe('FollowRequests', () => {
  it('shows nothing when nobody is waiting', async () => {
    http.get.mockResolvedValue({ data: { requests: [], total: 0, has_more: false } });
    const { container } = render(<FollowRequests />);
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('accepts and declines, moves focus on, and loads more', async () => {
    http.get.mockResolvedValueOnce({ data: { requests: [person(3), person(2)], total: 3, has_more: true } })
      .mockResolvedValueOnce({ data: { requests: [person(1)], total: 2, has_more: false } });
    http.post.mockResolvedValue({ data: { accepted: true } }); http.delete.mockResolvedValue({ data: { accepted: false } });
    render(<FollowRequests />);
    await userEvent.click(await screen.findByRole('button', { name: 'Accept Person 3' }));
    expect(http.post).toHaveBeenCalledWith('/api/social/follow-requests/u3/accept');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Accept Person 2' })).toHaveFocus());
    expect(screen.getByText('(2)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show more requests' }));
    expect(http.get).toHaveBeenLastCalledWith('/api/social/follow-requests', { params: { before: person(2).created_at, before_id: 'r2' } });
    await userEvent.click(await screen.findByRole('button', { name: 'Decline Person 1' }));
    expect(http.delete).toHaveBeenCalledWith('/api/social/follow-requests/u1');
    await waitFor(() => expect(screen.queryByText('Person 1')).not.toBeInTheDocument());
  });

  it('a request that was taken back leaves the list and says so; another failure keeps it', async () => {
    http.get.mockResolvedValue({ data: { requests: [person(2), person(1)], total: 2, has_more: false } });
    http.post.mockRejectedValueOnce({ response: { status: 404 } }).mockRejectedValueOnce({ response: { status: 500 } });
    render(<FollowRequests />);
    await userEvent.click(await screen.findByRole('button', { name: 'Accept Person 2' }));
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith('This request is no longer waiting.'));
    await userEvent.click(screen.getByRole('button', { name: 'Accept Person 1' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getByText('Person 1')).toBeInTheDocument();
  });

  it('opens in view and focused from the notice', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    window.location.hash = '#follow-requests';
    http.get.mockResolvedValue({ data: { requests: [person(1)], total: 1, has_more: false } });
    render(<FollowRequests />);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Follow requests' })).toHaveFocus());
  });

  // A frame can come before React has drawn the new rows. Here it always does, so focus must not depend on one.
  describe('when a frame comes before the rows are drawn', () => {
    beforeEach(() => { vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => { run(0); return 0; }); });
    afterEach(() => { vi.restoreAllMocks(); });

    it('still opens in view and focused from the notice', async () => {
      const scroll = vi.fn();
      Element.prototype.scrollIntoView = scroll;
      window.location.hash = '#follow-requests';
      http.get.mockResolvedValue({ data: { requests: [person(1)], total: 1, has_more: false } });
      render(<FollowRequests />);
      const heading = await screen.findByRole('heading', { name: 'Follow requests' });
      await waitFor(() => expect(heading).toHaveFocus());
      expect(scroll.mock.contexts).toEqual([heading]);
    });

    it('still moves focus to the next request after an answer', async () => {
      http.get.mockResolvedValue({ data: { requests: [person(2), person(1)], total: 2, has_more: false } });
      http.post.mockResolvedValue({ data: { accepted: true } });
      render(<FollowRequests />);
      await userEvent.click(await screen.findByRole('button', { name: 'Accept Person 2' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Accept Person 1' })).toHaveFocus());
    });
  });
});

describe('NoPosts', () => {
  it('says posts are for approved followers only when they are', () => {
    const { rerender } = render(<NoPosts relation={relation()} />);
    expect(screen.getByText('Only approved followers can see these posts.')).toBeInTheDocument();
    rerender(<NoPosts relation={relation({ requested: true })} />);
    expect(screen.getByText('Your request is waiting for an answer.')).toBeInTheDocument();
    for (const open of [relation({ following: true }), relation({ needs_approval: false }), null]) {
      rerender(<NoPosts relation={open} />);
      expect(screen.getByText('No posts yet')).toBeInTheDocument();
    }
  });
});
