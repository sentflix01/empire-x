/**
 * The feed banner slider (owner, 27 Dec 2026; DECISIONS 2026-12-27 "The feed banner becomes a
 * video slider the admin manages"):
 * - slides by itself every SLIDE_MS, with a pause (WCAG 2.2.2), and stops once a person moves it;
 * - arrows, dots and swipes move it; the title pill plays the video;
 * - uploaded videos play silently in the banner; YouTube slides show a thumbnail and play only
 *   when opened, from youtube-nocookie.com;
 * - with reduced motion: thumbnails only, no auto-sliding and no pause;
 * - signed-in people keep "Get started"; guests have no "Join free";
 * - the nine built-in slides name the landing page's videos, with captions.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';
import i18n from 'i18next';
import { BUILT_IN_SLIDES, SLIDE_MS, type BannerSlide } from '@/lib/bannerSlides';

vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

import BannerSlider from '@/components/feed/BannerSlider';

const SLIDES: BannerSlide[] = [
  { id: 'a', kind: 'file', title: { en: 'Build your mini website', am: 'ሚኒ ድህረ ገጽህን ፍጠር' }, thumbnail: '/a.webp', clip: '/a.mp4', video: '/a-full.mp4', captions: { en: '/a.en.vtt', am: '/a.am.vtt' } },
  { id: 'b', kind: 'youtube', title: { en: 'Order and pay the shop', am: '' }, thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
  { id: 'c', kind: 'file', title: { en: 'Selling tools', am: 'የመሸጫ መሣሪያዎች' }, thumbnail: '/c.webp', clip: '/c.mp4' },
];

let reduced = false;
beforeEach(() => {
  reduced = false;
  vi.useFakeTimers();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('reduce') ? reduced : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  global.IntersectionObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
    takeRecords() { return []; }
  } as unknown as typeof IntersectionObserver;
  window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  window.HTMLMediaElement.prototype.pause = vi.fn();
});
afterEach(async () => {
  vi.useRealTimers();
  await i18n.changeLanguage('en');
});

const title = () => screen.getByTestId('banner-title').textContent;

describe('Feed banner slider', () => {
  it('slides by itself, and the pause button stops it', () => {
    render(<BannerSlider slides={SLIDES} isAuthenticated={false} />);
    expect(title()).toBe('Build your mini website');
    act(() => { vi.advanceTimersByTime(SLIDE_MS); });
    expect(title()).toBe('Order and pay the shop');
    fireEvent.click(screen.getByRole('button', { name: 'Pause the slides' }));
    expect(screen.getByRole('button', { name: 'Play the slides' })).toHaveAttribute('aria-pressed', 'true');
    act(() => { vi.advanceTimersByTime(SLIDE_MS * 3); });
    expect(title()).toBe('Order and pay the shop');
  });

  it('moves with the arrows and dots, wraps around, and stops sliding by itself', () => {
    render(<BannerSlider slides={SLIDES} isAuthenticated={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Previous video' }));
    expect(title()).toBe('Selling tools');
    fireEvent.click(screen.getByRole('button', { name: 'Next video' }));
    expect(title()).toBe('Build your mini website');
    const dot = screen.getByRole('button', { name: 'Video 2: Order and pay the shop' });
    fireEvent.click(dot);
    expect(title()).toBe('Order and pay the shop');
    expect(dot).toHaveAttribute('aria-current', 'true');
    act(() => { vi.advanceTimersByTime(SLIDE_MS * 2); });
    expect(title()).toBe('Order and pay the shop');
  });

  it('moves with a swipe', () => {
    render(<BannerSlider slides={SLIDES} isAuthenticated={false} />);
    const area = screen.getByRole('group', { name: /Slide 1 of 3/ }).parentElement!;
    fireEvent.touchStart(area, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchEnd(area, { changedTouches: [{ clientX: 200, clientY: 105 }] });
    expect(title()).toBe('Order and pay the shop');
  });

  it('plays an uploaded clip silently, and shows a YouTube slide as its thumbnail', () => {
    render(<BannerSlider slides={SLIDES} isAuthenticated={false} />);
    const clip = screen.getByTestId('banner-clip') as HTMLVideoElement;
    expect(clip.muted).toBe(true);
    expect(clip).toHaveAttribute('src', '/a.mp4');
    fireEvent.click(screen.getByRole('button', { name: 'Next video' }));
    expect(screen.queryByTestId('banner-clip')).toBeNull();
    expect(screen.getByTestId('banner-thumbnail')).toHaveAttribute('src', SLIDES[1].thumbnail);
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('opens the full video with sound and captions from the title pill', () => {
    render(<BannerSlider slides={SLIDES} isAuthenticated={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play: Build your mini website' }));
    const video = screen.getByTestId('banner-player-video') as HTMLVideoElement;
    expect(video).toHaveAttribute('src', '/a-full.mp4');
    expect(video.muted).toBe(false);
    const tracks = video.querySelectorAll('track');
    expect([...tracks].map((t) => t.getAttribute('srclang'))).toEqual(['en', 'am']);
  });

  it('plays a YouTube slide only when opened, from youtube-nocookie.com', () => {
    render(<BannerSlider slides={SLIDES} isAuthenticated={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Video 2: Order and pay the shop' }));
    fireEvent.click(screen.getByRole('button', { name: 'Play: Order and pay the shop' }));
    const frame = screen.getByTestId('banner-player-youtube');
    expect(frame.getAttribute('src')).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?autoplay=1/);
  });

  it('with reduced motion shows thumbnails, does not slide, and has no pause', () => {
    reduced = true;
    render(<BannerSlider slides={SLIDES} isAuthenticated={false} />);
    expect(screen.queryByTestId('banner-clip')).toBeNull();
    expect(screen.getByTestId('banner-thumbnail')).toHaveAttribute('src', '/a.webp');
    expect(screen.queryByRole('button', { name: 'Pause the slides' })).toBeNull();
    act(() => { vi.advanceTimersByTime(SLIDE_MS * 2); });
    expect(title()).toBe('Build your mini website');
  });

  it('keeps Get started for signed-in people and has no Join free for guests', () => {
    const { unmount } = render(<BannerSlider slides={SLIDES} isAuthenticated />);
    expect(screen.getByRole('link', { name: 'Get Started' })).toHaveAttribute('href', '/showroom/create');
    unmount();
    render(<BannerSlider slides={SLIDES} isAuthenticated={false} />);
    expect(screen.queryByRole('link', { name: /Get Started|Join free/i })).toBeNull();
  });

  it('shows Amharic titles in Amharic', async () => {
    await act(async () => { await i18n.changeLanguage('am'); });
    render(<BannerSlider slides={SLIDES} isAuthenticated={false} />);
    expect(title()).toBe('ሚኒ ድህረ ገጽህን ፍጠር');
  });

  it('shows a dot per slide for the nine built-in slides', () => {
    render(<BannerSlider slides={BUILT_IN_SLIDES} isAuthenticated={false} />);
    const dots = within(screen.getByTestId('banner-position')).getAllByRole('button', { name: /^Video \d/ });
    expect(dots).toHaveLength(9);
  });
});

describe('built-in slides', () => {
  it('are the banner clip and the landing page\'s eight videos, each with captions in both languages', () => {
    expect(BUILT_IN_SLIDES.map((s) => s.builtIn)).toEqual(['website', 'start', 'owner', 'customer', 'selling', 'try', 'track', 'kinds', 'safe']);
    for (const s of BUILT_IN_SLIDES) {
      expect(s.kind).toBe('file');
      expect(s.title.en && s.title.am).toBeTruthy();
      expect(s.captions?.en).toMatch(/^\/promo\/.+\.en\.vtt$/);
      expect(s.captions?.am).toMatch(/^\/promo\/.+\.am\.vtt$/);
    }
  });
});
