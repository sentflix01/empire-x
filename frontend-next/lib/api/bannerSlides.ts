/** Feed banner slides API (backend/routes/bannerSlides.ts; DECISIONS 2026-12-27). */
import client from '@/lib/api/client';
import type { BannerSlide } from '@/lib/bannerSlides';

export type AdminBannerSlide = {
  id: string;
  kind: 'file' | 'youtube';
  title_en: string;
  title_am: string;
  thumbnail_url: string | null;
  clip_url: string | null;
  video_url: string | null;
  youtube_url: string | null;
  position: number;
  active: boolean;
  /** Set for the nine built-in slides, which keep their video and cannot be removed. */
  builtin_key: string | null;
};

export type BannerSlideInput = Partial<Omit<AdminBannerSlide, 'id' | 'position' | 'builtin_key'>>;

/** The active slides in order, for the feed. */
export async function fetchBannerSlides(): Promise<BannerSlide[]> {
  const res = await client.get('/api/banner-slides');
  return (res.data as { slides: BannerSlide[] }).slides ?? [];
}

export async function fetchAdminBannerSlides(): Promise<{ slides: AdminBannerSlide[]; maxActive: number }> {
  const res = await client.get('/api/banner-slides/admin');
  return res.data as { slides: AdminBannerSlide[]; maxActive: number };
}

export async function createBannerSlide(input: BannerSlideInput): Promise<{ slide: AdminBannerSlide; activeLimitReached: boolean }> {
  const res = await client.post('/api/banner-slides/admin', input);
  return res.data as { slide: AdminBannerSlide; activeLimitReached: boolean };
}

export async function updateBannerSlide(id: string, input: BannerSlideInput): Promise<AdminBannerSlide> {
  const res = await client.patch(`/api/banner-slides/admin/${id}`, input);
  return (res.data as { slide: AdminBannerSlide }).slide;
}

export async function deleteBannerSlide(id: string): Promise<void> {
  await client.delete(`/api/banner-slides/admin/${id}`);
}

export async function reorderBannerSlides(ids: string[]): Promise<void> {
  await client.put('/api/banner-slides/admin/order', { ids });
}
