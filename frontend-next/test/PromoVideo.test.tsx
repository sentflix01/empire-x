/**
 * Promo videos load only when visible, never with reduced motion or data
 * saving, and can be paused (decision "Promo videos load when visible").
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, fireEvent, act, waitFor, within } from '@testing-library/react';
import React from 'react';
import { PROMO, pickRendition } from '@/lib/promoAssets';
import i18n from '@/lib/i18n';

const motion = vi.hoisted(() => ({ allowed: true }));
vi.mock('@/lib/brandMotion', () => ({ useBrandMotion: () => motion.allowed }));

import PromoVideo from '@/components/promo/PromoVideo';
import PromoGuide from '@/components/promo/PromoGuide';

let observe: IntersectionObserverCallback | null = null;

beforeEach(() => {
  motion.allowed = true;
  observe = null;
  global.IntersectionObserver = class {
    constructor(cb: IntersectionObserverCallback) { observe = cb; }
    observe() {}
    disconnect() {}
    unobserve() {}
    takeRecords() { return []; }
  } as unknown as typeof IntersectionObserver;
  window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  window.HTMLMediaElement.prototype.pause = vi.fn();
});

const show = (visible: boolean) => act(() => {
  observe?.([{ isIntersecting: visible } as IntersectionObserverEntry], {} as IntersectionObserver);
});

describe('PromoVideo', () => {
  it('shows the poster and no video before the frame is visible', () => {
    const { container } = render(<PromoVideo clip={PROMO.banner} description="A seller builds a shop" />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe(PROMO.banner.small.poster);
    expect(screen.queryByTestId('promo-video')).toBeNull();
    expect(screen.getByText('A seller builds a shop')).toBeInTheDocument();
  });

  it('loads the video once visible, and pauses on request', () => {
    render(<PromoVideo clip={PROMO.banner} />);
    show(true);
    const video = screen.getByTestId('promo-video');
    expect(video.querySelector('source')?.getAttribute('src')).toMatch(/^\/promo\/banner-\d+x\d+-v\d+\.mp4$/);
    expect(video.getAttribute('aria-hidden')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Pause animation' }));
    expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Play animation' })).toBeInTheDocument();
  });

  it('tells the parent when the video can play', () => {
    const onPlayable = vi.fn();
    render(<PromoVideo clip={PROMO.banner} onPlayable={onPlayable} />);
    expect(onPlayable).toHaveBeenLastCalledWith(false);
    show(true);
    expect(onPlayable).toHaveBeenLastCalledWith(true);
  });

  it('never loads the video with reduced motion or data saving', () => {
    motion.allowed = false;
    const { container } = render(<PromoVideo clip={PROMO.landing} />);
    show(true);
    expect(screen.queryByTestId('promo-video')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('img')).not.toBeNull();
  });
});

describe('pickRendition', () => {
  it('uses the small file unless the frame needs more pixels', () => {
    expect(pickRendition(PROMO.landing, 280, 498, 1)).toBe(PROMO.landing.small);
    expect(pickRendition(PROMO.landing, 280, 498, 2)).toBe(PROMO.landing.large);
    // A short, wide banner frame is filled by height: 186 px tall needs 496 px of width.
    expect(pickRendition(PROMO.banner, 432, 186, 1)).toBe(PROMO.banner.small);
    expect(pickRendition(PROMO.banner, 432, 186, 2)).toBe(PROMO.banner.large);
  });
});

describe('PromoGuide', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as typeof window.matchMedia;
  });

  it('loads nothing until the button is pressed, then plays the guide in a dialog', () => {
    render(<PromoGuide />);
    expect(screen.queryByTestId('promo-guide-video')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Watch how it works' }));
    const dialog = screen.getByRole('dialog', { name: 'Get started on Nodbusiness' });
    const video = screen.getByTestId('promo-guide-video');
    expect(dialog).toContainElement(video);
    expect(video.querySelector('source')?.getAttribute('src')).toMatch(/^\/promo\/start-\d+x\d+-v\d+\.mp4$/);
    expect(video).toHaveAttribute('controls');
    const track = video.querySelector('track');
    expect(track?.getAttribute('src')).toMatch(/^\/promo\/start-v\d+\.en\.vtt$/);
    expect(track?.getAttribute('srclang')).toBe('en');
    const am = video.querySelector('track[srclang="am"]');
    expect(am?.getAttribute('src')).toMatch(/^\/promo\/start-v\d+\.am\.vtt$/);
    expect(am?.hasAttribute('default')).toBe(false); // English app: Amharic is offered, not forced
  });

  it('turns the Amharic subtitles on by default when the app is in Amharic', async () => {
    await act(async () => { await i18n.changeLanguage('am'); });
    try {
      render(<PromoGuide video="story" />);
      fireEvent.click(screen.getAllByRole('button')[0]);
      const am = screen.getByTestId('promo-guide-video').querySelector('track[srclang="am"]');
      expect(am?.getAttribute('src')).toMatch(/^\/promo\/customer-v\d+\.am\.vtt$/);
      expect(am?.hasAttribute('default')).toBe(true);
    } finally {
      await act(async () => { await i18n.changeLanguage('en'); });
    }
  });

  it('each Amharic subtitle file has every English cue at the same time, all translated', () => {
    for (const clip of Object.values(PROMO)) {
      if (!('captionsAm' in clip) || !clip.captionsAm) continue;
      const read = (f: string) => readFileSync(join(process.cwd(), 'public', f), 'utf8');
      const times = (t: string) => t.split('\n').filter((l) => l.includes('-->'));
      const en = read(clip.captions!); const am = read(clip.captionsAm);
      expect(am.startsWith('WEBVTT')).toBe(true);
      // Every English cue at the same start and end time; the Amharic cues add settings that place them at the top,
      // clear of the English words in the picture. From v2 the Amharic track also carries the few words drawn on the
      // picture itself (the opening promise, the "Start free" chip and closing card), so it may have up to 3 more cues.
      const amTimes = times(am).map((l) => l.split(' ').slice(0, 3).join(' '));
      times(en).forEach((t) => expect(amTimes, t).toContain(t));
      expect(amTimes.length - times(en).length).toBeGreaterThanOrEqual(0);
      expect(amTimes.length - times(en).length).toBeLessThanOrEqual(3);
      times(am).forEach((l) => expect(l).toMatch(/ line:3% /));
      const text = am.split('\n').filter((l, i, all) => i > 0 && all[i - 1].includes('-->'));
      text.forEach((l) => expect(l, l).toMatch(/[\u1200-\u137F]/)); // every cue has Ethiopic script
    }
  });

  it('opens the builder video with its own title, file and subtitles', () => {
    render(<><PromoGuide /><PromoGuide video="builder" /></>);
    expect(screen.queryByTestId('promo-guide-video')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'For business owners' }));
    screen.getByRole('dialog', { name: 'For business owners: build, change and sell, no code' });
    const video = screen.getByTestId('promo-guide-video');
    expect(video.querySelector('source')?.getAttribute('src')).toMatch(/^\/promo\/owner-\d+x\d+-v\d+\.mp4$/);
    expect(video.querySelector('track')?.getAttribute('src')).toMatch(/^\/promo\/owner-v\d+\.en\.vtt$/);
    expect(screen.getAllByTestId('promo-guide-video')).toHaveLength(1);
  });

  it('opens the Selling tools clip with its own title, file and subtitles', () => {
    render(<PromoGuide video="selling" />);
    fireEvent.click(screen.getByRole('button', { name: 'Selling tools' }));
    screen.getByRole('dialog', { name: 'Selling tools: stock, coupons and sales' });
    const video = screen.getByTestId('promo-guide-video');
    expect(video.querySelector('source')?.getAttribute('src')).toMatch(/^\/promo\/selling-\d+x\d+-v\d+\.mp4$/);
    expect(video.querySelector('track')?.getAttribute('src')).toMatch(/^\/promo\/selling-v\d+\.en\.vtt$/);
  });

  it('opens the Try it first clip with its own title, file and both subtitle tracks', () => {
    render(<PromoGuide video="try" />);
    fireEvent.click(screen.getByRole('button', { name: 'Try it first' }));
    screen.getByRole('dialog', { name: 'Try it first: as a guest, in Amharic, with a guide' });
    const video = screen.getByTestId('promo-guide-video');
    expect(video.querySelector('source')?.getAttribute('src')).toMatch(/^\/promo\/try-\d+x\d+-v\d+\.mp4$/);
    expect([...video.querySelectorAll('track')].map((t) => t.getAttribute('src'))).toEqual(
      expect.arrayContaining([expect.stringMatching(/^\/promo\/try-v\d+\.en\.vtt$/), expect.stringMatching(/^\/promo\/try-v\d+\.am\.vtt$/)]));
  });

  it('opens the Safe and private clip with its own title, file and both subtitle tracks', () => {
    render(<PromoGuide video="safe" />);
    fireEvent.click(screen.getByRole('button', { name: 'Safe and private' }));
    screen.getByRole('dialog', { name: 'Safe and private: report, appeal, two-factor sign-in, your data' });
    const video = screen.getByTestId('promo-guide-video');
    expect(video.querySelector('source')?.getAttribute('src')).toMatch(/^\/promo\/safe-\d+x\d+-v\d+\.mp4$/);
    expect([...video.querySelectorAll('track')].map((t) => t.getAttribute('src'))).toEqual(
      expect.arrayContaining([expect.stringMatching(/^\/promo\/safe-v\d+\.en\.vtt$/), expect.stringMatching(/^\/promo\/safe-v\d+\.am\.vtt$/)]));
  });

  it('opens the More kinds of business clip with its own title, file and both subtitle tracks', () => {
    render(<PromoGuide video="kinds" />);
    fireEvent.click(screen.getByRole('button', { name: 'More kinds of business' }));
    screen.getByRole('dialog', { name: 'More kinds of business: tours, classes, rentals, gift cards, quotes, jobs' });
    const video = screen.getByTestId('promo-guide-video');
    expect(video.querySelector('source')?.getAttribute('src')).toMatch(/^\/promo\/kinds-\d+x\d+-v\d+\.mp4$/);
    expect([...video.querySelectorAll('track')].map((t) => t.getAttribute('src'))).toEqual(
      expect.arrayContaining([expect.stringMatching(/^\/promo\/kinds-v\d+\.en\.vtt$/), expect.stringMatching(/^\/promo\/kinds-v\d+\.am\.vtt$/)]));
  });

  it('opens the Track an order clip with its own title, file and both subtitle tracks', () => {
    render(<PromoGuide video="track" />);
    fireEvent.click(screen.getByRole('button', { name: 'Track an order' }));
    screen.getByRole('dialog', { name: "Track an order: a tracking number, and your order's private link" });
    const video = screen.getByTestId('promo-guide-video');
    expect(video.querySelector('source')?.getAttribute('src')).toMatch(/^\/promo\/track-\d+x\d+-v\d+\.mp4$/);
    expect([...video.querySelectorAll('track')].map((t) => t.getAttribute('src'))).toEqual(
      expect.arrayContaining([expect.stringMatching(/^\/promo\/track-v\d+\.en\.vtt$/), expect.stringMatching(/^\/promo\/track-v\d+\.am\.vtt$/)]));
  });

  it('offers Start free under the player and when the video ends, only with cta', () => {
    const { unmount } = render(<PromoGuide />);
    fireEvent.click(screen.getByRole('button', { name: 'Watch how it works' }));
    expect(screen.queryByTestId('promo-guide-start')).toBeNull();
    fireEvent.ended(screen.getByTestId('promo-guide-video'));
    expect(screen.queryByTestId('promo-guide-end')).toBeNull();
    unmount();

    render(<PromoGuide cta />);
    fireEvent.click(screen.getByRole('button', { name: 'Watch how it works' }));
    expect(screen.getByTestId('promo-guide-start')).toHaveAttribute('href', '/register');
    const video = screen.getByTestId('promo-guide-video') as HTMLVideoElement;
    video.play = vi.fn().mockResolvedValue(undefined);
    fireEvent.ended(video);
    const end = screen.getByTestId('promo-guide-end');
    expect(within(end).getByRole('link', { name: /Start free/ })).toHaveAttribute('href', '/register');
    fireEvent.click(within(end).getByRole('button', { name: 'Watch again' }));
    expect(video.play).toHaveBeenCalled();
    expect(video.currentTime).toBe(0);
    expect(screen.queryByTestId('promo-guide-end')).toBeNull();
  });

  it('credits the film in the Get started video, and only there', () => {
    const { unmount } = render(<PromoGuide />);
    fireEvent.click(screen.getByRole('button', { name: 'Watch how it works' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/Big Buck Bunny, © 2008 Blender Foundation.*CC BY 3\.0/);
    unmount();
    render(<PromoGuide video="story" />);
    fireEvent.click(screen.getByRole('button', { name: 'For customers' }));
    expect(screen.getByRole('dialog')).not.toHaveAccessibleDescription(/Big Buck Bunny/);
  });

  it('the link variant shows the label and the length', () => {
    render(<PromoGuide variant="link" meta="3 min" />);
    expect(screen.getByRole('button', { name: /Watch how it works.*3 min/ })).toBeInTheDocument();
  });

  it('every promo file it names exists in public/', () => {
    for (const clip of Object.values(PROMO)) {
      const files = [clip.small.mp4, clip.small.poster, clip.large.mp4, clip.large.poster, 'captions' in clip ? clip.captions : undefined, 'captionsAm' in clip ? clip.captionsAm : undefined].filter(Boolean) as string[];
      files.forEach((f) => expect(existsSync(join(process.cwd(), 'public', f)), f).toBe(true));
    }
  });

  it('closes with Escape or the close button, and focus returns to the button', async () => {
    render(<PromoGuide variant="icon" />);
    const open = screen.getByRole('button', { name: 'Watch how it works' });
    open.focus(); // a keyboard user is on the button when they open it
    fireEvent.click(open);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(open));
    fireEvent.click(open);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('promo-guide-video')).toBeNull();
  });
});
