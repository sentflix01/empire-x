/**
 * The shared story viewer (DECISIONS 2026-12-25, "Stories on profile pictures"): it opens on the
 * first story as a modal dialog, records the view, moves focus to Close and back to the opener,
 * closes on Escape, and steps through stories with the arrow keys and the tap areas. Guests may
 * watch (business stories) but views, hearts and replies need an account.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@/lib/i18n';

const post = vi.fn().mockResolvedValue({ data: {} });
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ data: [] }), post: (...a: unknown[]) => post(...a) } }));
const auth = vi.hoisted(() => ({ user: { id: 'me' } as { id: string } | null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock('@/components/ui/SafeImage', () => ({ default: ({ alt }: { alt: string }) => <img alt={alt} /> }));

import StoryViewer, { type StoryGroup } from '@/components/stories/StoryViewer';

const group: StoryGroup = {
  key: 'user:u1', user_id: 'u1', display_name: 'Tigist', stories: [
    { id: 's1', user_id: 'u1', media_url: '/a.jpg', media_type: 'image', caption: 'First' },
    { id: 's2', user_id: 'u1', media_url: '/b.jpg', media_type: 'image', caption: 'Second' },
  ],
};

describe('StoryViewer', () => {
  beforeEach(() => { post.mockClear(); auth.user = { id: 'me' }; });

  it('opens on the first story as a labelled modal dialog and records the view', () => {
    render(<StoryViewer group={group} onClose={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: "View Tigist's story" });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('First')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/api/stories/s1/view');
  });

  it('moves focus to Close, and back to the opener when it closes', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const { unmount } = render(<StoryViewer group={group} onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Close story' })).toHaveFocus();
    unmount();
    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('steps with the arrow keys and the tap areas, and records each view', () => {
    render(<StoryViewer group={group} onClose={vi.fn()} />);
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByText('Second')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/api/stories/s2/view');
    fireEvent.click(screen.getByRole('button', { name: 'Previous story' }));
    expect(screen.getByText('First')).toBeInTheDocument();
  });

  it('closes on Escape and after the last story', () => {
    const onClose = vi.fn();
    const { unmount } = render(<StoryViewer group={group} onClose={onClose} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    const onEnd = vi.fn();
    render(<StoryViewer group={group} onClose={onEnd} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next story' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next story' }));
    expect(onEnd).toHaveBeenCalled();
  });

  it('lets guests watch, without views, hearts or replies, and offers sign-in', () => {
    auth.user = null;
    render(<StoryViewer group={group} onClose={vi.fn()} />);
    expect(screen.getByText('First')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in to like and reply' })).toHaveAttribute('href', '/login?return=/feed');
    expect(screen.queryByPlaceholderText('Reply to story')).toBeNull();
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(post).not.toHaveBeenCalled();
  });
});
