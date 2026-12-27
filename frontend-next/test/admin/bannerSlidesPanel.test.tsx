/**
 * Admin → Banner slides and the feed's banner loader (owner, 27 Dec 2026; DECISIONS 2026-12-27
 * "The feed banner becomes a video slider the admin manages"):
 * - the admin adds a YouTube link (its thumbnail comes from YouTube), reorders and switches slides;
 * - built-in slides are marked and have no Remove button; the admin's own slides do;
 * - the feed shows the built-in slides while loading or when the request fails, and the first
 *   built-in one when every slide is off.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import type { AdminBannerSlide } from '@/lib/api/bannerSlides';

const api = vi.hoisted(() => ({
  fetchBannerSlides: vi.fn(),
  fetchAdminBannerSlides: vi.fn(),
  createBannerSlide: vi.fn(),
  updateBannerSlide: vi.fn(),
  deleteBannerSlide: vi.fn(),
  reorderBannerSlides: vi.fn(),
}));
vi.mock('@/lib/api/bannerSlides', () => api);
vi.mock('@/lib/uploadFile', () => ({ uploadFile: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const slider = vi.hoisted(() => ({ props: null as null | { slides: { builtIn?: string }[] } }));
vi.mock('@/components/feed/BannerSlider', () => ({
  default: (props: { slides: { builtIn?: string }[] }) => { slider.props = props; return <p data-testid="slider">{props.slides.length}</p>; },
}));

import BannerSlidesPanel from '@/components/admin/BannerSlidesPanel';
import FeedBanner from '@/components/feed/FeedBanner';

const row = (over: Partial<AdminBannerSlide>): AdminBannerSlide => ({
  id: 'x', kind: 'file', title_en: 'x', title_am: '', thumbnail_url: '/t.webp', clip_url: '/c.mp4', video_url: null,
  youtube_url: null, position: 0, active: true, builtin_key: null, ...over,
});
const LIST = [
  row({ id: 'b1', title_en: 'Build your mini website', builtin_key: 'website', position: 0 }),
  row({ id: 'm1', title_en: 'Our new shop', kind: 'youtube', youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', thumbnail_url: null, clip_url: null, position: 1 }),
];

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  api.fetchAdminBannerSlides.mockResolvedValue({ slides: LIST, maxActive: 20 });
  api.reorderBannerSlides.mockResolvedValue(undefined);
  slider.props = null;
});

describe('Admin → Banner slides', () => {
  it('marks built-in slides and gives only the admin\'s own slides a Remove button', async () => {
    render(<BannerSlidesPanel />);
    const list = await screen.findByTestId('banner-slide-list');
    const [builtIn, own] = within(list).getAllByRole('listitem');
    expect(within(builtIn).getByText('Built-in')).toBeInTheDocument();
    expect(within(builtIn).queryByRole('button', { name: /^Remove/ })).toBeNull();
    expect(within(own).getByRole('button', { name: 'Remove “Our new shop”' })).toBeInTheDocument();
  });

  it('moves a slide and saves the new order', async () => {
    render(<BannerSlidesPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Move “Our new shop” up' }));
    await waitFor(() => expect(api.reorderBannerSlides).toHaveBeenCalledWith(['m1', 'b1']));
  });

  it('switches a slide off', async () => {
    api.updateBannerSlide.mockResolvedValue({ ...LIST[0], active: false });
    render(<BannerSlidesPanel />);
    fireEvent.click(await screen.findByRole('switch', { name: 'Show “Build your mini website” in the banner' }));
    await waitFor(() => expect(api.updateBannerSlide).toHaveBeenCalledWith('b1', { active: false }));
  });

  it('adds a YouTube link with its title', async () => {
    api.createBannerSlide.mockResolvedValue({ slide: row({ id: 'n' }), activeLimitReached: false });
    render(<BannerSlidesPanel />);
    await screen.findByTestId('banner-slide-list');
    fireEvent.click(screen.getByLabelText('YouTube link'));
    fireEvent.change(screen.getByLabelText('English title'), { target: { value: 'Scan to add products' } });
    fireEvent.change(screen.getByLabelText('Link to the YouTube video'), { target: { value: 'https://youtu.be/dQw4w9WgXcQ' } });
    fireEvent.click(screen.getByRole('button', { name: /Add to the banner/ }));
    await waitFor(() => expect(api.createBannerSlide).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'youtube', title_en: 'Scan to add products', youtube_url: 'https://youtu.be/dQw4w9WgXcQ',
    })));
  });
});

describe('Feed banner loader', () => {
  it('shows the nine built-in slides when the request fails', async () => {
    api.fetchBannerSlides.mockRejectedValue(new Error('offline'));
    render(<FeedBanner isAuthenticated={false} />);
    await waitFor(() => expect(api.fetchBannerSlides).toHaveBeenCalled());
    expect(screen.getByTestId('slider')).toHaveTextContent('9');
  });

  it('shows the admin\'s slides once loaded, and the first built-in one when every slide is off', async () => {
    api.fetchBannerSlides.mockResolvedValueOnce([{ id: 'm1' }, { id: 'm2' }]);
    const { unmount } = render(<FeedBanner isAuthenticated={false} />);
    await waitFor(() => expect(screen.getByTestId('slider')).toHaveTextContent('2'));
    unmount();
    api.fetchBannerSlides.mockResolvedValueOnce([]);
    render(<FeedBanner isAuthenticated={false} />);
    await waitFor(() => expect(screen.getByTestId('slider')).toHaveTextContent('1'));
    expect(slider.props?.slides[0].builtIn).toBe('website');
  });
});
