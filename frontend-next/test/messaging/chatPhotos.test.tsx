/**
 * Private chat photos (NB-077): uploads go to the chat's private storage, an
 * expired link is refreshed through the API, and a photo that cannot be shown
 * says so instead of rendering a broken image.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '@/lib/i18n';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http, getAccessToken: () => 't' }));

import { uploadChatPhoto, refreshChatPhoto } from '@/lib/chatPhotos';
import MessageBubble from '@/components/messaging/MessageBubble';
import type { ChatMessage } from '@/lib/chatRules';

beforeEach(() => { Object.values(http).forEach((f) => f.mockReset()); });

const photo = (over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: 'p1', sender_id: 'other', type: 'image', content: 'https://storage.test/sign/a.png?token=x', created_at: new Date().toISOString(), ...over,
});

const bubble = (msg: ChatMessage, onPhotoError = vi.fn()) => render(
  <MessageBubble msg={msg} isMe={false} showSender={false} groupAvatar={null} tick={null as never} selected={false}
    onOpenActions={vi.fn()} onToggleReaction={vi.fn()} onOpenPhoto={vi.fn()} onRetry={vi.fn()} onPhotoError={onPhotoError} />,
);

describe('chat photo API', () => {
  it('uploads to the chat attachments endpoint and returns the reference', async () => {
    http.post.mockResolvedValue({ data: { ref: 'private:messages/c/u/a.png', url: 'https://s/a', expires_at: 'later' } });
    const out = await uploadChatPhoto('conv-1', new Blob(['x'], { type: 'image/png' }));
    expect(http.post.mock.calls[0][0]).toBe('/api/messages/conversations/conv-1/attachments');
    expect(http.post.mock.calls[0][1]).toBeInstanceOf(FormData);
    expect(out.ref).toBe('private:messages/c/u/a.png');
  });

  it('refreshes one photo link, or gives null when it cannot', async () => {
    http.get.mockResolvedValueOnce({ data: { url: 'https://s/new', expires_at: 'soon' } });
    expect(await refreshChatPhoto('m-1')).toEqual({ url: 'https://s/new', expires_at: 'soon' });
    expect(http.get.mock.calls[0][0]).toBe('/api/messages/m-1/media');
    http.get.mockRejectedValueOnce(new Error('404'));
    expect(await refreshChatPhoto('m-2')).toBeNull();
  });
});

describe('photo bubble', () => {
  it('asks for a fresh link when the photo fails to load', () => {
    const onPhotoError = vi.fn();
    bubble(photo(), onPhotoError);
    fireEvent.error(screen.getByRole('img'));
    expect(onPhotoError).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }));
  });

  it('says the photo is unavailable instead of showing a broken image', () => {
    bubble(photo({ content: null, media_unavailable: true }));
    expect(screen.getByText('Photo unavailable')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });
});
