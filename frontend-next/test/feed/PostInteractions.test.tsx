/**
 * The post's More menu and reactions: different actions on your own post and
 * someone else's, reactions that are saved, "who reacted", not interested
 * with Undo, mute removes the card, comment reactions and edits, and the
 * Privacy page saving its settings.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const auth: { isAuthenticated: boolean; user: { id: string; role?: string } | null } = { isAuthenticated: true, user: { id: 'viewer-1' } };
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ ...auth, logout: vi.fn() }) }));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
const comments = vi.hoisted(() => ({ filter: vi.fn(), create: vi.fn(), page: vi.fn() }));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    Post: { update: vi.fn(), delete: vi.fn() },
    UserProfile: { filter: vi.fn().mockResolvedValue([]) },
    Business: { filter: vi.fn().mockResolvedValue([]) },
    Like: { create: vi.fn() },
    Comment: comments,
  },
}));
vi.mock('@/lib/api/auth', () => ({ auth: { me: vi.fn().mockResolvedValue({}) } }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/components/ui/ShareButton', () => ({ default: () => null }));
vi.mock('@/components/ui/BookmarkButton', () => ({ default: () => null }));
vi.mock('@/components/profile/ProfilePeek', () => ({ default: () => null }));
vi.mock('@/lib/uploadFile', () => ({ uploadFile: vi.fn() }));

import PostCard from '@/components/feed/PostCard';
import PrivacyAndSecurity from '@/views/PrivacyAndSecurity';
import type { Reaction } from '@/lib/socialApi';

const others = { id: 'p1', author_id: 'author-1', author_name: 'Mewacho', content: 'Ras hotel vib', post_type: 'text', created_at: new Date().toISOString(), like_count: 2, top_reactions: ['😂'] as Reaction[], my_reaction: null as Reaction | null };
const mine = { ...others, id: 'p2', author_id: 'viewer-1', author_name: 'Me' };
const openMore = () => fireEvent.click(screen.getByRole('button', { name: 'More options for this post' }));

beforeEach(() => {
  for (const fn of Object.values(http)) fn.mockReset();
  for (const fn of Object.values(toast)) fn.mockReset();
  auth.user = { id: 'viewer-1' };
  http.get.mockImplementation(async (url: string) => {
    if (url.includes('/relationship/')) return { data: { following: false, muted: false, restricted: false, blocked: false, blocked_me: false } };
    if (url.endsWith('/reactions')) return { data: { like_count: 2, my_reaction: null, top_reactions: ['😂'], counts: { '😂': 2 }, people: [{ user_id: 'u9', reaction: '😂', display_name: 'Hana' }] } };
    if (url === '/api/social/privacy') return { data: { profile_visibility: 'public', searchable: true, default_comment_policy: 'everyone', message_policy: 'everyone', show_reactions: true } };
    if (url === '/api/social/people') return { data: [] };
    return { data: {} };
  });
  http.put.mockImplementation(async (url: string, body: Record<string, unknown>) => {
    if (url.endsWith('/reaction')) return { data: { my_reaction: body.reaction, like_count: 3, top_reactions: [body.reaction, '😂'] } };
    if (url.endsWith('/settings')) return { data: { comment_policy: body.comment_policy ?? 'everyone', hide_like_count: Boolean(body.hide_like_count), notifications_off: false, is_pinned: Boolean(body.pinned) } };
    if (url === '/api/social/privacy') return { data: { profile_visibility: 'followers', searchable: true, default_comment_policy: 'everyone', message_policy: 'everyone', show_reactions: true } };
    return { data: {} };
  });
  http.post.mockResolvedValue({ data: {} });
  http.delete.mockResolvedValue({ data: { my_reaction: null, like_count: 2, top_reactions: ['😂'] } });
  comments.filter.mockResolvedValue([]);
});

describe('reactions', () => {
  // Owner, 17 Nov 2026: clicking the reaction button pops the emojis up; the person picks one.
  it('clicking the reaction button pops the emojis up; picking ❤️ saves it and opens who reacted', async () => {
    render(<PostCard post={others} />);
    const button = screen.getByRole('button', { name: /React to Mewacho’s post/ });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(await screen.findByRole('button', { name: /love/i }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/posts/p1/reaction', { reaction: '❤️' }));
    const count = await screen.findByRole('button', { name: 'See who reacted, 3' });
    fireEvent.click(count);
    expect(await screen.findByText('Hana')).toBeTruthy();
  });

  it('picking another emoji replaces mine, and picking mine again removes it', async () => {
    render(<PostCard post={{ ...others, my_reaction: '😂' }} />);
    fireEvent.click(screen.getByRole('button', { name: /React to Mewacho’s post/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Fire' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/posts/p1/reaction', { reaction: '🔥' }));
    fireEvent.click(screen.getByRole('button', { name: /React to Mewacho’s post/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Fire' }));
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/api/posts/p1/reaction'));
  });

  it('hovering the reaction button with a mouse pops the emojis up', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes('hover: hover'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
    try {
      render(<PostCard post={others} />);
      fireEvent.mouseEnter(screen.getByRole('button', { name: /React to Mewacho’s post/ }));
      expect(await screen.findByRole('dialog', { name: 'Choose a reaction' })).toBeTruthy();
    } finally { window.matchMedia = original; }
  });

  it('the More menu no longer holds the emojis', () => {
    render(<PostCard post={others} />);
    openMore();
    expect(screen.queryByRole('group', { name: 'Reactions' })).toBeNull();
  });
});

describe('More menu on someone else’s post', () => {
  it('offers reply, save, follow, not interested, mute, block and report, but not edit or delete', async () => {
    render(<PostCard post={others} />);
    openMore();
    for (const name of [/Reply in comments/, /Save or unsave/, /Copy link/, /Not interested/, /Mute Mewacho/, /Block Mewacho/, /Report post/]) {
      expect(screen.getByRole('menuitem', { name })).toBeTruthy();
    }
    expect(await screen.findByRole('menuitem', { name: /Follow Mewacho/ })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Edit post' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'Delete post' })).toBeNull();
  });

  it('is never taller than the room on the side it opens, so Report post stays on a small phone screen', () => {
    render(<PostCard post={others} />);
    openMore();
    expect(screen.getByRole('menu', { name: 'Post actions' }).className)
      .toContain('max-h-[min(60dvh,var(--radix-popover-content-available-height,60dvh))]');
  });

  it('Not interested hides the post with Undo', async () => {
    render(<PostCard post={others} />);
    openMore();
    fireEvent.click(screen.getByRole('menuitem', { name: /Not interested/ }));
    expect(await screen.findByText(/won’t see this post/)).toBeTruthy();
    expect(http.post).toHaveBeenCalledWith('/api/posts/p1/hide');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/api/posts/p1/hide'));
    expect(await screen.findByText('Ras hotel vib')).toBeTruthy();
  });

  it('Mute removes the card and offers Undo', async () => {
    const { container } = render(<PostCard post={others} />);
    openMore();
    fireEvent.click(screen.getByRole('menuitem', { name: /Mute Mewacho/ }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/social/mute/author-1'));
    await waitFor(() => expect(container.textContent).not.toContain('Ras hotel vib'));
    expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Muted Mewacho/), expect.objectContaining({ action: expect.objectContaining({ label: 'Undo' }) }));
  });

  it('Block asks first', async () => {
    render(<PostCard post={others} />);
    openMore();
    fireEvent.click(screen.getByRole('menuitem', { name: /Block Mewacho/ }));
    expect(http.put).not.toHaveBeenCalledWith('/api/social/block/author-1');
    fireEvent.click(screen.getByRole('button', { name: 'Block' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/social/block/author-1'));
  });

  it('Report sends a plain reason', async () => {
    render(<PostCard post={others} />);
    openMore();
    fireEvent.click(screen.getByRole('menuitem', { name: /Report post/ }));
    fireEvent.click(await screen.findByLabelText('Scam or fraud'));
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/moderation/report', { target_type: 'post', target_id: 'p1', reason: 'scam', details: undefined }));
  });
});

describe('More menu on my own post', () => {
  it('edits settings: pin, who can comment, hide count', async () => {
    render(<PostCard post={mine} />);
    openMore();
    expect(screen.getByRole('menuitem', { name: 'Edit post' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Delete post' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Report post/ })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: /Pin to profile/ }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/posts/p2/settings', { pinned: true }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Who can comment/ }));
    fireEvent.click(screen.getByRole('radio', { name: /No one/ }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/posts/p2/settings', { comment_policy: 'off' }));
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /Hide reaction count/ }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/posts/p2/settings', { hide_like_count: true }));
  });
});

describe('comments', () => {
  it('saves a reaction on a comment and edits my own', async () => {
    comments.filter.mockResolvedValue([
      { id: 'c1', author_id: 'viewer-1', author_name: 'Me', content: 'typo hre', parent_id: null },
      { id: 'c2', author_id: 'other-2', author_name: 'Abebe', content: 'nice', parent_id: null },
    ]);
    http.put.mockImplementation(async (url: string, body: Record<string, unknown>) => {
      if (url.endsWith('/comments/c2/reaction')) return { data: { my_reaction: body.reaction, reaction_count: 1 } };
      if (url.endsWith('/comments/c1')) return { data: { id: 'c1', content: body.content, edited_at: new Date().toISOString() } };
      return { data: {} };
    });
    render(<PostCard post={others} />);
    fireEvent.click(screen.getByRole('button', { name: /View comments/ }));
    // The comment's reaction button pops the emojis up; its ⋯ menu no longer has them.
    fireEvent.click(await screen.findByRole('button', { name: /React to Abebe’s comment/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Clap' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/posts/p1/comments/c2/reaction', { reaction: '👏' }));
    expect(await screen.findByLabelText('1 reactions')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: "More options for Me's comment" }));
    expect(screen.queryByRole('group', { name: 'Reactions' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Edit comment'), { target: { value: 'typo here' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('(edited)')).toBeTruthy();
    expect(screen.getByText(/typo here/)).toBeTruthy();
  });

  it('shows that comments are off instead of the box', async () => {
    render(<PostCard post={{ ...others, comment_policy: 'off' as const }} />);
    fireEvent.click(screen.getByRole('button', { name: /View comments/ }));
    expect(await screen.findByText('Comments are turned off for this post.')).toBeTruthy();
  });
});

describe('Privacy page', () => {
  it('loads and saves who can see my posts', async () => {
    render(<PrivacyAndSecurity />);
    const select = await screen.findByLabelText(/Who can see my posts/);
    fireEvent.change(select, { target: { value: 'followers' } });
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/social/privacy', { profile_visibility: 'followers' }));
    expect(screen.getByText('You haven’t blocked anyone.')).toBeTruthy();
  });

  it('links Two-Factor Authentication to the Account page, where it is set up, instead of a "coming soon" switch', async () => {
    render(<PrivacyAndSecurity />);
    const row = await screen.findByRole('link', { name: /Two-Factor Authentication/ });
    expect(row.getAttribute('href')).toBe('/account');
    expect(screen.queryByText(/coming soon/i)).toBeNull();
  });
});

describe('polls (QA pass 3, T-25)', () => {
  const poll = { ...others, id: 'poll-1', post_type: 'poll', poll_options: JSON.stringify([{ id: '1', text: 'Tea', vote_count: 1 }, { id: '2', text: 'Coffee', vote_count: 0 }]) };

  it('shows the new counts after a vote', async () => {
    http.post.mockResolvedValue({ data: { voted: true, poll_options: [{ id: '1', text: 'Tea', vote_count: 1 }, { id: '2', text: 'Coffee', vote_count: 3 }] } });
    render(<PostCard post={poll} />);
    fireEvent.click(screen.getByRole('button', { name: 'Coffee' }));
    expect(await screen.findByText('75%')).toBeTruthy();
    expect(screen.getByText(/4 votes/)).toBeTruthy();
    expect(http.post).toHaveBeenCalledWith('/api/polls/poll-1/vote', { option_id: '2' });
  });

  it('says why when the vote is refused, and keeps the poll open', async () => {
    http.post.mockRejectedValue({ response: { data: { error: 'You have already voted on this poll' } } });
    render(<PostCard post={poll} />);
    fireEvent.click(screen.getByRole('button', { name: 'Coffee' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('You have already voted on this poll'));
    expect((screen.getByRole('button', { name: 'Coffee' }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('long comment lists (QA pass 3, T-20)', () => {
  const at = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString();
  const row = (id: string, n: number, extra = {}) => ({ id, author_id: 'other-2', author_name: 'Abebe', content: `text ${id}`, parent_id: null, reply_count: 0, created_at: at(n), ...extra });
  const open = async () => {
    fireEvent.click(screen.getByRole('button', { name: /View comments/ }));
    fireEvent.click(await screen.findByRole('button', { name: /more comment/ }));
  };

  it('loads the next page after the last comment from the server, not after the one I just typed', async () => {
    const first = Array.from({ length: 100 }, (_, i) => row(`c${i}`, i));
    comments.filter.mockResolvedValue(first);
    comments.create.mockResolvedValue(row('mine', 500, { content: 'my own' }));
    comments.page.mockResolvedValue([row('c100', 100), row('mine', 500, { content: 'my own' })]);
    render(<PostCard post={others} />);
    await open();
    fireEvent.change(screen.getByPlaceholderText(/comment/i), { target: { value: 'my own' } });
    fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(await screen.findByText('my own')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load more comments' }));
    expect(await screen.findByText('text c100')).toBeTruthy();
    expect(comments.page).toHaveBeenCalledWith('p1', { after: expect.objectContaining({ id: 'c99', created_at: at(99) }), limit: 100 });
    expect(screen.getAllByText('my own')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Load more comments' })).toBeNull();
  });

  it('does not offer more when everything fits on one page', async () => {
    comments.filter.mockResolvedValue(Array.from({ length: 5 }, (_, i) => row(`c${i}`, i)));
    render(<PostCard post={others} />);
    await open();
    expect(screen.queryByRole('button', { name: 'Load more comments' })).toBeNull();
  });

  it('loads the rest of a thread', async () => {
    comments.filter.mockResolvedValue([row('root', 0, { reply_count: 3 }), row('r1', 1, { parent_id: 'root' }), row('r2', 2, { parent_id: 'root' })]);
    comments.page.mockResolvedValue([row('r3', 3, { parent_id: 'root' })]);
    render(<PostCard post={others} />);
    fireEvent.click(screen.getByRole('button', { name: /View comments/ }));
    fireEvent.click(await screen.findByRole('button', { name: /View 3 repl/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Show more replies' }));
    expect(await screen.findByText('text r3')).toBeTruthy();
    expect(comments.page).toHaveBeenCalledWith('p1', { after: expect.objectContaining({ id: 'r2' }), parentId: 'root', limit: 100 });
    expect(screen.queryByRole('button', { name: 'Show more replies' })).toBeNull();
  });
});
