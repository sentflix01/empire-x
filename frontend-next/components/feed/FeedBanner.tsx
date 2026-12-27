'use client';
/**
 * The feed's top banner: the admin's slides (GET /api/banner-slides, Admin → Banner slides), or the
 * built-in "Build your mini website" clip while they load, when none is on, or when the request
 * fails. PREVIEW.
 */
import { useEffect, useState } from 'react';
import BannerSlider from '@/components/feed/BannerSlider';
import { DEFAULT_SLIDES, type BannerSlide } from '@/lib/bannerSlides';
import { fetchBannerSlides } from '@/lib/api/bannerSlides';

export default function FeedBanner({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [slides, setSlides] = useState<BannerSlide[]>(DEFAULT_SLIDES);
  useEffect(() => {
    let live = true;
    fetchBannerSlides()
      .then((list) => { if (live && list.length) setSlides(list); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);
  return <BannerSlider key={slides[0]?.id} slides={slides} isAuthenticated={isAuthenticated} />;
}
