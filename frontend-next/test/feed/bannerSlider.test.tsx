/**
 * The feed banner slider (owner, 27 Dec 2026; DECISIONS 2026-12-27 "The feed banner becomes a
 * video slider the admin manages"):
 * - slides by itself every SLIDE_MS, with a pause (WCAG 2.2.2), and stops once a person moves it;
 * - arrows, dots and swipes move it; the title pill plays the video;
 * - uploaded videos and YouTube slides play silently in the banner (YouTube since 30 Dec 2026,
 *   from youtube-nocookie.com, only while shown and on screen); opened, they play with sound;
 * - with reduced motion: thumbnails only, no auto-sliding and no pause;
 * - "Get Started" is for guests and people without a business (31 Dec 2026);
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
  localStorage.clear();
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
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    expect(title()).toBe('Build your mini website');
    act(() => { vi.advanceTimersByTime(SLIDE_MS); });
    expect(title()).toBe('Order and pay the shop');
    fireEvent.click(screen.getByRole('button', { name: 'Pause the slides' }));
    expect(screen.getByRole('button', { name: 'Play the slides' })).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(SLIDE_MS * 3); });
    expect(title()).toBe('Order and pay the shop');
  });

  it('moves with the arrows and dots, wraps around, and stops sliding by itself', () => {
    const own = SLIDES.map((s) => (s.kind === 'youtube' ? { ...SLIDES[0], id: s.id, title: s.title } : s));
    render(<BannerSlider slides={own} getStartedHref={null} />);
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

  it('slides by default, and play starts the slides again after a pause', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    const pause = screen.getByTestId('banner-pause');
    expect(screen.getByTestId('banner-position').contains(pause)).toBe(true);
    // As on a phone: the tap also leaves a pointer and the focus on the banner.
    fireEvent.mouseEnter(screen.getByTestId('feed-banner'));
    fireEvent.click(pause);
    fireEvent.click(pause);
    act(() => { vi.advanceTimersByTime(SLIDE_MS); });
    expect(title()).toBe('Order and pay the shop');
  });

  it('stops only the slides with the button: the video shown plays on', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    const clip = screen.getByTestId('banner-clip') as HTMLVideoElement;
    vi.mocked(clip.pause).mockClear();
    fireEvent.click(screen.getByTestId('banner-pause'));
    act(() => { vi.advanceTimersByTime(SLIDE_MS * 2); });
    expect(title()).toBe('Build your mini website');
    expect(clip.pause).not.toHaveBeenCalled();
  });

  it('one click on the video stops it and keeps the slide; another plays it and slides on', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    const clip = screen.getByTestId('banner-clip') as HTMLVideoElement;
    vi.mocked(clip.pause).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Pause the video: Build your mini website' }), { detail: 1 });
    expect(clip.pause).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    // Nothing is drawn on a stopped video: the title has the only play sign.
    expect(screen.getByTestId('banner-surface').querySelector('svg')).toBeNull();
    act(() => { vi.advanceTimersByTime(SLIDE_MS * 2); });
    expect(title()).toBe('Build your mini website');
    vi.mocked(clip.play).mockClear();
    // A keyboard press (detail 0), long or short after the first one, is never a double click.
    fireEvent.click(screen.getByRole('button', { name: 'Play the video: Build your mini website' }), { detail: 0 });
    expect(clip.play).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { vi.advanceTimersByTime(SLIDE_MS); });
    expect(title()).toBe('Order and pay the shop');
  });

  it('the slides button also starts a stopped video, and a stopped video is not remembered', () => {
    const first = render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    fireEvent.click(screen.getByTestId('banner-surface'), { detail: 1 });
    expect(localStorage.getItem('nodbusiness_banner_paused')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Play the slides' }));
    expect(screen.getByRole('button', { name: /^Pause the video/ })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('banner-surface'), { detail: 0 });
    first.unmount();
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    expect(screen.getByRole('button', { name: /^Pause the video/ })).toBeInTheDocument();
  });

  it('a double click plays the full video with sound on the whole screen, and leaving it returns to the slide', async () => {
    const request = vi.fn(() => Promise.resolve());
    window.HTMLVideoElement.prototype.requestFullscreen = request;
    try {
      render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
      const surface = screen.getByTestId('banner-surface');
      fireEvent.click(surface, { detail: 1 });
      await act(async () => { fireEvent.click(surface, { detail: 2 }); });
      const video = screen.getByTestId('banner-player-video') as HTMLVideoElement;
      expect(video).toHaveAttribute('src', '/a-full.mp4');
      expect(video.muted).toBe(false);
      expect(request.mock.contexts[0]).toBe(video);
      await act(async () => { document.dispatchEvent(new Event('fullscreenchange')); });
      expect(screen.queryByTestId('banner-player-video')).toBeNull();
      expect(title()).toBe('Build your mini website');
      expect(screen.getByRole('button', { name: /^Pause the video/ })).toBeInTheDocument();
    } finally {
      delete (window.HTMLVideoElement.prototype as { requestFullscreen?: unknown }).requestFullscreen;
    }
  });

  it('the title plays uploaded and YouTube videos on the whole screen', async () => {
    const request = vi.fn(() => Promise.resolve());
    window.HTMLElement.prototype.requestFullscreen = request;
    try {
      render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Play: Build your mini website' })); });
      expect(request.mock.contexts[0]).toBe(screen.getByTestId('banner-player-video'));
      await act(async () => { document.dispatchEvent(new Event('fullscreenchange')); });
      expect(screen.queryByRole('dialog')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Next video' }));
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Play: Order and pay the shop' })); });
      expect(request.mock.contexts[1]).toBe(screen.getByTestId('banner-player-youtube'));
    } finally {
      delete (window.HTMLElement.prototype as { requestFullscreen?: unknown }).requestFullscreen;
    }
  });

  it('keeps the video in the player window where the browser refuses full screen', async () => {
    window.HTMLElement.prototype.requestFullscreen = vi.fn(() => Promise.reject(new TypeError('refused')));
    try {
      render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Play: Build your mini website' })); });
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByTestId('banner-player-video')).toBeInTheDocument();
    } finally {
      delete (window.HTMLElement.prototype as { requestFullscreen?: unknown }).requestFullscreen;
    }
  });

  it('keeps the slides stopped on the next visit, until play is pressed', () => {
    const first = render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    fireEvent.click(screen.getByTestId('banner-pause'));
    first.unmount();
    const second = render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    act(() => { vi.advanceTimersByTime(SLIDE_MS * 2); });
    expect(title()).toBe('Build your mini website');
    expect((screen.getByTestId('banner-clip') as HTMLVideoElement).autoplay).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Play the slides' }));
    second.unmount();
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    act(() => { vi.advanceTimersByTime(SLIDE_MS); });
    expect(title()).toBe('Order and pay the shop');
  });

  it('moves with a swipe', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    const area = screen.getByRole('group', { name: /Slide 1 of 3/ }).parentElement!;
    fireEvent.touchStart(area, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchEnd(area, { changedTouches: [{ clientX: 200, clientY: 105 }] });
    expect(title()).toBe('Order and pay the shop');
  });

  it('plays an uploaded clip silently, and loads YouTube only on its own slide', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    const clip = screen.getByTestId('banner-clip') as HTMLVideoElement;
    expect(clip.muted).toBe(true);
    expect(clip).toHaveAttribute('src', '/a.mp4');
    fireEvent.click(screen.getByRole('button', { name: 'Next video' }));
    expect(screen.queryByTestId('banner-clip')).toBeNull();
    expect(screen.getByTestId('banner-thumbnail')).toHaveAttribute('src', SLIDES[1].thumbnail);
    const src = new URL(screen.getByTestId('banner-youtube').getAttribute('src')!);
    expect(src.origin + src.pathname).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(Object.fromEntries(src.searchParams)).toMatchObject({ autoplay: '1', mute: '1', controls: '0', loop: '1', playlist: 'dQw4w9WgXcQ', playsinline: '1' });
    fireEvent.click(screen.getByRole('button', { name: 'Next video' }));
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('stopping the slides keeps the YouTube video playing', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    act(() => { vi.advanceTimersByTime(SLIDE_MS); });
    fireEvent.click(screen.getByRole('button', { name: 'Pause the slides' }));
    act(() => { vi.advanceTimersByTime(SLIDE_MS * 2); });
    expect(title()).toBe('Order and pay the shop');
    expect(screen.getByTestId('banner-youtube')).toBeInTheDocument();
  });

  it('a single slide has no slides button', () => {
    render(<BannerSlider slides={[SLIDES[1]]} getStartedHref={null} />);
    expect(screen.getByTestId('banner-youtube')).toBeInTheDocument();
    expect(screen.queryByTestId('banner-pause')).toBeNull();
  });

  it('puts the title on an uploaded video, and under a YouTube player', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref="/register" />);
    const frame = () => screen.getByTestId('banner-frame');
    expect(frame().contains(screen.getByTestId('banner-title'))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next video' }));
    // YouTube allows nothing in front of its player.
    expect(screen.getByTestId('banner-youtube')).toBeInTheDocument();
    expect(frame().contains(screen.getByTestId('banner-title'))).toBe(false);
    expect(screen.getAllByTestId('banner-title')).toHaveLength(1);
    expect(frame().className).toContain('min-h-[200px]');
  });

  it('keeps Get Started and the arrows in one row', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref="/register" />);
    const row = screen.getByTestId('banner-controls');
    expect(row.contains(screen.getByTestId('banner-position'))).toBe(true);
    expect(within(row).getByRole('link', { name: 'Get Started' })).toHaveAttribute('href', '/register');
  });

  it('stops sliding once someone uses the YouTube player', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    act(() => { vi.advanceTimersByTime(SLIDE_MS); });
    const player = screen.getByTestId('banner-youtube');
    vi.spyOn(document, 'activeElement', 'get').mockReturnValue(player);
    act(() => { window.dispatchEvent(new Event('blur')); });
    vi.restoreAllMocks();
    act(() => { vi.advanceTimersByTime(SLIDE_MS * 2); });
    expect(title()).toBe('Order and pay the shop');
  });

  it('removes the YouTube player while the banner is off screen', () => {
    let notify: (entries: { isIntersecting: boolean }[]) => void = () => {};
    global.IntersectionObserver = class {
      constructor(cb: typeof notify) { notify = cb; }
      observe() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;
    render(<BannerSlider slides={[SLIDES[1]]} getStartedHref={null} />);
    act(() => notify([{ isIntersecting: false }]));
    expect(screen.queryByTestId('banner-youtube')).toBeNull();
    act(() => notify([{ isIntersecting: true }]));
    expect(screen.getByTestId('banner-youtube')).toBeInTheDocument();
  });

  it('with reduced motion never loads YouTube by itself', () => {
    reduced = true;
    render(<BannerSlider slides={[SLIDES[1]]} getStartedHref={null} />);
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.getByTestId('banner-thumbnail')).toBeInTheDocument();
  });

  it('opens the full video with sound and captions from the title pill', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play: Build your mini website' }));
    const video = screen.getByTestId('banner-player-video') as HTMLVideoElement;
    expect(video).toHaveAttribute('src', '/a-full.mp4');
    expect(video.muted).toBe(false);
    const tracks = video.querySelectorAll('track');
    expect([...tracks].map((t) => t.getAttribute('srclang'))).toEqual(['en', 'am']);
  });

  it('opens a YouTube slide with sound, and only one player, from youtube-nocookie.com', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next video' }));
    fireEvent.click(screen.getByRole('button', { name: 'Play: Order and pay the shop' }));
    const frame = screen.getByTestId('banner-player-youtube');
    expect(frame.getAttribute('src')).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?autoplay=1/);
    expect(frame.getAttribute('src')).not.toContain('mute=1');
    expect(screen.queryByTestId('banner-youtube')).toBeNull();
  });

  it('with reduced motion shows thumbnails, does not slide, and has no pause', () => {
    reduced = true;
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    expect(screen.queryByTestId('banner-clip')).toBeNull();
    expect(screen.getByTestId('banner-thumbnail')).toHaveAttribute('src', '/a.webp');
    expect(screen.queryByRole('button', { name: 'Pause the slides' })).toBeNull();
    act(() => { vi.advanceTimersByTime(SLIDE_MS * 2); });
    expect(title()).toBe('Build your mini website');
  });

  it('has no Get Started for someone who has a business', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('button', { name: 'Next video' })).toBeInTheDocument();
  });

  it('shows Amharic titles in Amharic', async () => {
    await act(async () => { await i18n.changeLanguage('am'); });
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    expect(title()).toBe('ሚኒ ድህረ ገጽህን ፍጠር');
  });

  it('shows the counter with a YouTube slide in the list: its title needs the room', () => {
    render(<BannerSlider slides={SLIDES} getStartedHref={null} />);
    expect(screen.queryByRole('button', { name: /^Video \d/ })).toBeNull();
    expect(screen.getByTestId('banner-counter').className).not.toContain('hidden');
  });

  it('shows a counter instead of dots for the nine built-in slides', () => {
    render(<BannerSlider slides={BUILT_IN_SLIDES} getStartedHref={null} />);
    expect(screen.getByTestId('banner-counter').textContent).toBe('1 / 9');
    expect(within(screen.getByTestId('banner-position')).queryByRole('button', { name: /^Video \d/ })).toBeNull();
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
