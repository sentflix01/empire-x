/**
 * Stories on profile pictures (owner, 25 Dec 2026; DECISIONS 2026-12-25): a picture with live
 * stories gets a ring that opens them; your own picture has "+" to add one, for your business in
 * the Business feed. Guests get business stories only; the `stories` flag off hides everything.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@/lib/i18n';

const state = vi.hoisted(() => ({ user: { id: 'me' } as { id: string } | null, flag: true, businesses: [{ id: 'b-mine' }] as Array<{ id: string }> }));
const get = vi.fn();
const post = vi.fn().mockResolvedValue({ data: {} });
vi.mock('@/lib/api/client', () => ({ default: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => state.flag }));
vi.mock('@/lib/api/batchedLookups', () => ({ loadOwnerBusinesses: () => Promise.resolve(state.businesses) }));
vi.mock('@/lib/uploadFile', () => ({ uploadFile: () => Promise.resolve('/uploads/new.jpg') }));
vi.mock('@/components/ui/SafeImage', () => ({ default: ({ alt }: { alt: string }) => <img alt={alt} /> }));

import { StoriesProvider, useStories } from '@/components/stories/StoriesProvider';
import StoryRing from '@/components/stories/StoryRing';

const personal = [{ id: 'p1', user_id: 'tigist', display_name: 'Tigist', media_url: '/p.jpg', media_type: 'image', caption: 'Market run', business_id: null }];
const business = [{ id: 'b1', user_id: 'abebe', business_id: 'bfh', business_name: 'Bole Fashion House', media_url: '/b.jpg', media_type: 'image', caption: 'New linen', display_name: 'Abebe' }];

function Avatar({ kind, id, name, addable = false }: { kind: 'user' | 'business'; id: string; name: string; addable?: boolean }) {
  const stories = useStories();
  const group = kind === 'user' ? stories?.forUser(id) ?? null : stories?.forBusiness(id) ?? null;
  return <StoryRing group={group} name={name} fallback={<a href={`/profile/${id}`}>{name} profile</a>} addable={addable}><span>{name}</span></StoryRing>;
}

function Feed({ mode = 'personal' as 'personal' | 'business' }) {
  return (
    <StoriesProvider mode={mode}>
      <Avatar kind="user" id="me" name="Me" addable />
      <Avatar kind="user" id="tigist" name="Tigist" />
      <Avatar kind="user" id="dawit" name="Dawit" />
      <Avatar kind="business" id="bfh" name="Bole Fashion House" />
    </StoriesProvider>
  );
}

beforeEach(() => {
  Object.assign(state, { user: { id: 'me' }, flag: true, businesses: [{ id: 'b-mine' }] });
  get.mockReset();
  get.mockImplementation((_url: string, opts?: { params?: { kind?: string } }) =>
    Promise.resolve({ data: opts?.params?.kind === 'business' ? business : personal }));
  post.mockClear();
});

describe('story rings', () => {
  it('rings pictures with live stories and opens them; others stay profile links', async () => {
    render(<Feed />);
    fireEvent.click(await screen.findByRole('button', { name: "View Tigist's story" }));
    expect(screen.getByRole('dialog', { name: "View Tigist's story" })).toBeInTheDocument();
    expect(screen.getByText('Market run')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dawit profile' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "View Bole Fashion House's story" })).toBeInTheDocument();
  });

  it('asks for personal and business stories separately', async () => {
    render(<Feed />);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(get).toHaveBeenCalledWith('/api/stories', { params: { kind: 'personal' } });
    expect(get).toHaveBeenCalledWith('/api/stories', { params: { kind: 'business' } });
  });

  it('gives guests business stories only, and no "+"', async () => {
    state.user = null;
    render(<Feed mode="business" />);
    expect(await screen.findByRole('button', { name: "View Bole Fashion House's story" })).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith('/api/stories', { params: { kind: 'personal' } });
    expect(screen.queryByRole('button', { name: "View Tigist's story" })).toBeNull();
    expect(screen.queryByTestId('story-add')).toBeNull();
  });

  it('adds a personal story from "+" in the Social feed', async () => {
    const { container } = render(<Feed />);
    const add = await screen.findByRole('button', { name: 'Add a story' });
    fireEvent.click(add);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/stories', { media_url: '/uploads/new.jpg', media_type: 'image' }));
  });

  it('adds a story for your business from "+" in the Business feed', async () => {
    const { container } = render(<Feed mode="business" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add a story for your business' }));
    expect(screen.queryByTestId('business-story-picker')).toBeNull(); // one business: no picker
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['x'], 'v.mp4', { type: 'video/mp4' })] } });
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/stories', { media_url: '/uploads/new.jpg', media_type: 'video', business_id: 'b-mine' }));
  });

  it('adds a personal story in the Business feed when you have no business', async () => {
    state.businesses = [];
    render(<Feed mode="business" />);
    expect(await screen.findByRole('button', { name: 'Add a story' })).toBeInTheDocument();
  });

  it('shows no rings and no "+" when the stories flag is off', async () => {
    state.flag = false;
    render(<Feed />);
    await waitFor(() => expect(screen.getByRole('link', { name: 'Tigist profile' })).toBeInTheDocument());
    expect(screen.queryByTestId('story-ring')).toBeNull();
    expect(screen.queryByTestId('story-add')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });
});
