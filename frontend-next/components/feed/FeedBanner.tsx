'use client';
/**
 * The feed's top banner (DECISIONS 2026-12-27): the slides that are on (GET /api/banner-slides,
 * Admin → Banner slides). While they load, and when the request fails, the nine built-in slides;
 * when every slide is off, the first built-in one ("Build your mini website").
 */
import { useEffect, useState } from 'react';
import BannerSlider from '@/components/feed/BannerSlider';
import { BUILT_IN_SLIDES, type BannerSlide } from '@/lib/bannerSlides';
import { fetchBannerSlides } from '@/lib/api/bannerSlides';

export default function FeedBanner({ getStartedHref }: { getStartedHref: string | null }) {
  const [slides, setSlides] = useState<BannerSlide[]>(BUILT_IN_SLIDES);
  useEffect(() => {
    let live = true;
    fetchBannerSlides()
      .then((list) => { if (live) setSlides(list.length ? list : BUILT_IN_SLIDES.slice(0, 1)); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);
  return <BannerSlider key={slides[0]?.id} slides={slides} getStartedHref={getStartedHref} />;
}
