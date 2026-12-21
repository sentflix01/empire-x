/**
 * The story viewer can be paused and used from the keyboard (WCAG 2.2.1
 * Timing Adjustable, 2.2.2 Pause, Stop, Hide, 4.1.2 Name, Role, Value;
 * audit NB-299; docs/product/ACCESSIBILITY.md "Stories auto-advance (5
 * seconds) must have pause controls").
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const { post, later } = vi.hoisted(() => ({
  post: vi.fn().mockResolvedValue({ data: {} }),
  later: new Date(Date.now() + 5 * 3_600_000).toISOString(),
}));
vi.mock('@/lib/api/client', () => ({
  default: {
    get: (url: string) => Promise.resolve({ data: url === '/api/flags/stories' ? { name: 'stories', enabled_for_user: true } : [] }),
    post: (...a: unknown[]) => post(...a),
  },
}));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    Story: {
      list: vi.fn().mockResolvedValue([
        { id: 's1', user_id: 'u2', media_url: '', media_type: 'image', display_name: 'Abebe', expires_at: later },
        { id: 's2', user_id: 'u2', media_url: '', media_type: 'image', display_name: 'Abebe', expires_at: later },
      ]),
    },
  },
}));
const { viewer } = vi.hoisted(() => ({ viewer: { id: 'u1' } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: viewer }) }));

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

import StoriesPage from '@/views/Stories';

async function openViewer() {
  render(<StoriesPage />);
  // Let the story list load (real promises, fake timers only for the auto-advance).
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  const thumb = await screen.findByRole('button', { name: "View Abebe's story" });
  thumb.focus();
  fireEvent.click(thumb);
  return { thumb, dialog: screen.getByRole('dialog', { name: "Abebe's story" }) };
}
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

describe('story viewer', () => {
  beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval', 'Date'] }); });
  afterEach(() => { vi.useRealTimers(); });

  it('is a labelled modal dialog that takes focus', async () => {
    const { dialog } = await openViewer();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(screen.getByRole('button', { name: 'Previous story' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next story' })).toBeInTheDocument();
  });

  it('pauses and resumes the auto-advance, keeping the time already watched', async () => {
    await openViewer();
    expect(screen.getByText(/Story 1 of 2/)).toBeInTheDocument();
    tick(3_000);
    fireEvent.click(screen.getByRole('button', { name: 'Pause story' }));
    tick(20_000);
    expect(screen.getByText(/Story 1 of 2/)).toBeInTheDocument();
    expect(screen.getByText(/Paused/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play story' }));
    tick(2_500);
    expect(screen.getByText(/Story 2 of 2/)).toBeInTheDocument();
  });

  it('pauses while the story is pressed and held, without moving on release', async () => {
    await openViewer();
    const next = screen.getByRole('button', { name: 'Next story' });
    fireEvent.pointerDown(next);
    tick(8_000);
    expect(screen.getByText(/Story 1 of 2/)).toBeInTheDocument();
    fireEvent.pointerUp(next);
    fireEvent.click(next);
    expect(screen.getByText(/Story 1 of 2/)).toBeInTheDocument();
  });

  it('reports the story on screen: the viewer closes and one report dialog opens (NB-116)', async () => {
    await openViewer();
    fireEvent.click(screen.getByRole('button', { name: 'Report this story' }));
    expect(screen.queryByRole('dialog', { name: "Abebe's story" })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Report story' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Spam' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(post).toHaveBeenCalledWith('/api/moderation/report', { target_type: 'story', target_id: 's1', reason: 'spam', details: undefined });
  });

  it('offers no report on your own story', async () => {
    viewer.id = 'u2';
    try {
      await openViewer();
      expect(screen.queryByRole('button', { name: 'Report this story' })).toBeNull();
    } finally { viewer.id = 'u1'; }
  });

  it('moves with the arrow keys and closes with Escape, returning focus', async () => {
    const { thumb } = await openViewer();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(screen.getByText(/Story 2 of 2/)).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(screen.getByText(/Story 1 of 2/)).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(thumb);
  });
});
