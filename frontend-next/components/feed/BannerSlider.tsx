'use client';
/**
 * The feed's top banner as a slider of videos (owner, 27 Dec 2026; DECISIONS 2026-12-27).
 *
 * - Uploaded videos (`file` slides) play silently in the banner while their slide is shown.
 *   YouTube slides do too (owner, 30 Dec 2026; DECISIONS 2026-12-30): YouTube's muted player loads
 *   over the thumbnail only while the slide is shown and at least half the banner is on screen,
 *   never with reduced motion or data saving. The pause button stops it as well.
 * - The banner moves to the next slide every SLIDE_MS by itself. It pauses while a pointer or
 *   the keyboard focus is on it and while it is off screen, never slides with reduced motion,
 *   and stops for good once the person moves a slide by hand or opens a video (WAI-ARIA APG
 *   carousel). The pause button in the title pill satisfies WCAG 2.2.2 (Pause, Stop, Hide).
 * - Swipe, the arrows and the dots (under the banner) move by hand; the arrows and dots are the single-tap way
 *   (WCAG 2.5.7). With more than MAX_DOTS slides the dots become a "3 / 12" counter.
 * - Tapping the slide or its title opens the player window: the full video with sound, with
 *   captions in the app's language when the slide has them (the built-in slides).
 * - The page's h1 ("Build Your Mini Website") stays for screen readers and search engines.
 */
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SLIDE_MS, type BannerSlide } from '@/lib/bannerSlides';
import { youtubeBannerUrl, youtubeId } from '@/lib/youtube';
import { token } from '@/lib/colorTokens';

const SWIPE = 40;
const MAX_DOTS = 10;

function fill(text: string, values: Record<string, string | number>) {
  return Object.entries(values).reduce((s, [k, v]) => s.replaceAll(`{{${k}}}`, String(v)), text);
}

function useMotionOk() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
    const update = () => setOk(!media.matches && !saveData);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return ok;
}

export default function BannerSlider({ slides, isAuthenticated }: { slides: BannerSlide[]; isAuthenticated: boolean }) {
  const { t, i18n } = useTranslation();
  const tr = (key: string, fallback: string) => String(t(key, fallback));
  /** A text with values: i18next fills them, and fill() covers a missing translation. */
  const trv = (key: string, fallback: string, values: Record<string, string | number>) => fill(String(t(key, { defaultValue: fallback, ...values })), values);
  const am = i18n.language?.startsWith('am');
  const motionOk = useMotionOk();
  const [index, setIndex] = useState(0);
  /** Sliding by itself: on until the person pauses it, moves a slide or opens a video. */
  const [auto, setAuto] = useState(true);
  /** The person pressed pause: YouTube slides stay on their thumbnail until they press play. */
  const [stopped, setStopped] = useState(false);
  /** A pointer or the focus is on the banner. */
  const [holding, setHolding] = useState(false);
  const [visible, setVisible] = useState(true);
  const [playing, setPlaying] = useState<BannerSlide | null>(null);
  const root = useRef<HTMLElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const total = slides.length;
  const slide = slides[Math.min(index, total - 1)];
  const titleOf = (s: BannerSlide) => (am ? s.title.am : s.title.en);
  const sliding = auto && motionOk && !holding && visible && !playing && total > 1;
  /** The muted YouTube player for the slide shown now, or null (thumbnail only). */
  const youtubeSrc = slide?.kind === 'youtube' && motionOk && visible && !stopped && !playing ? youtubeBannerUrl(slide.url) : null;
  /** Something moves by itself, so the button in the title pill pauses it (WCAG 2.2.2). */
  const moving = (auto && total > 1) || Boolean(youtubeSrc);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!sliding) return;
    const timer = window.setTimeout(() => setIndex((n) => (n + 1) % total), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [sliding, index, total]);

  const go = useCallback((to: number) => {
    setAuto(false);
    setIndex(((to % total) + total) % total);
  }, [total]);

  const open = (s: BannerSlide) => { setAuto(false); setPlaying(s); };

  if (!slide) return null;
  const counter = trv('banner.slideOf', 'Slide {{n}} of {{total}}', { n: index + 1, total });
  const arrow = (step: -1 | 1) => {
    const Icon = step < 0 ? ChevronLeft : ChevronRight;
    return (
      <button
        type="button"
        onClick={() => go(index + step)}
        aria-label={step < 0 ? tr('banner.previous', 'Previous video') : tr('banner.next', 'Next video')}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-primary shadow-sm transition hover:bg-primary-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  };

  return (
    <section
      ref={root}
      data-page-guide="feed-banner"
      data-testid="feed-banner"
      aria-roledescription={tr('banner.carousel', 'carousel')}
      aria-label={tr('banner.label', 'Videos about Nodbusiness')}
      onMouseEnter={() => setHolding(true)}
      onMouseLeave={() => setHolding(false)}
      onFocus={() => setHolding(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHolding(false); }}
    >
      <h1 className="sr-only">{tr('feed.buildMiniWebsite', 'Build Your Mini Website.')}</h1>
      <div
        className="relative aspect-[8/3] min-h-[132px] w-full overflow-hidden rounded-2xl text-white shadow-lg shadow-primary/25"
        style={{ background: token.primary }}
        onTouchStart={(e) => { swiped.current = false; start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => {
          const s = start.current; start.current = null;
          if (!s) return;
          const dx = e.changedTouches[0].clientX - s.x;
          const dy = e.changedTouches[0].clientY - s.y;
          if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) { swiped.current = true; go(index + (dx < 0 ? 1 : -1)); }
        }}
      >
        {/* The slide itself: a tap opens the video. Hidden from screen readers and the tab order:
            the title button below does the same. */}
        <div
          role="group"
          aria-roledescription={tr('banner.slide', 'slide')}
          aria-label={`${counter}: ${titleOf(slide)}`}
          className="absolute inset-0"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => { if (swiped.current) { swiped.current = false; return; } open(slide); }}
            className="absolute inset-0 h-full w-full cursor-pointer"
          >
            {slide.kind === 'file' && motionOk ? (
              <video
                key={slide.id}
                src={slide.clip}
                poster={slide.thumbnail}
                muted
                autoPlay
                loop
                playsInline
                preload="auto"
                data-testid="banner-clip"
                className="h-full w-full object-cover object-right"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={slide.id} src={slide.thumbnail} alt="" className="h-full w-full object-cover object-right" data-testid="banner-thumbnail" />
            )}
          </button>
          {youtubeSrc && (
            // Inert: taps go to the button under it, and the keyboard and screen readers skip it.
            // Full width at 16:9 and centred, so it fills the 8:3 banner.
            <div inert className="pointer-events-none absolute inset-0 overflow-hidden">
              <iframe
                key={slide.id}
                src={youtubeSrc}
                title={titleOf(slide)}
                allow="autoplay; encrypted-media"
                referrerPolicy="strict-origin-when-cross-origin"
                data-testid="banner-youtube"
                className="absolute left-0 top-1/2 aspect-video w-full -translate-y-1/2 border-none"
              />
            </div>
          )}
        </div>

        {/* The right side stays free for the phone in the built-in clips: it starts 264/960 (27.5%) from
            the right edge, or 97px on narrow banners, where the 132px minimum height sets the size
            (DECISIONS 2026-12-28). Below sm, Get Started goes above the title for the same reason. */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-start gap-1.5 pb-3 pl-3 pr-[max(29%,102px)] sm:flex-row sm:items-center sm:gap-2"
        >
          {isAuthenticated && (
            <Link
              href="/showroom/create"
              className="pointer-events-auto inline-flex h-10 shrink-0 items-center rounded-xl bg-white px-4 text-sm font-bold text-primary shadow-md shadow-black/10 transition hover:bg-primary-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {tr('feed.getStarted', 'Get Started')}
            </Link>
          )}
          <div className="pointer-events-auto flex h-10 min-w-0 max-w-full items-center rounded-full bg-inverse/75 text-white shadow-md backdrop-blur">
            <button
              type="button"
              onClick={() => open(slide)}
              aria-label={trv('banner.play', 'Play: {{title}}', { title: titleOf(slide) })}
              className="flex h-10 min-w-0 items-center gap-1.5 rounded-l-full pl-1.5 pr-2 text-left sm:gap-2 sm:pr-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-primary">
                <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
              </span>
              <span className="line-clamp-2 text-[13px] font-semibold leading-4 sm:text-sm sm:leading-[18px]" data-testid="banner-title">{titleOf(slide)}</span>
            </button>
            {(total > 1 || slide.kind === 'youtube') && motionOk && (
              <button
                type="button"
                onClick={() => { setAuto(!moving); setStopped(moving); }}
                aria-label={moving ? tr('banner.pause', 'Pause the slides') : tr('banner.resume', 'Play the slides')}
                aria-pressed={!moving}
                className="flex h-10 w-8 shrink-0 items-center justify-center rounded-r-full border-l pr-1 sm:w-10 sm:pr-0 border-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                {moving ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {total > 1 && (
        <div className="mt-1.5 flex items-center justify-center gap-2" data-testid="banner-position">
          {arrow(-1)}
          <div className="flex items-center">
          {total <= MAX_DOTS ? slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => go(i)}
              aria-label={trv('banner.goTo', 'Video {{n}}: {{title}}', { n: i + 1, title: titleOf(s) })}
              aria-current={i === index ? 'true' : undefined}
              className="flex h-6 min-w-6 items-center justify-center px-1"
            >
              <span className={`block h-2 rounded-full transition-all motion-reduce:transition-none ${i === index ? 'w-5 bg-primary' : 'w-2 bg-muted-foreground/40'}`} />
            </button>
          )) : (
            <span className="px-2 text-xs font-semibold text-muted-foreground">{index + 1} / {total}</span>
          )}
          </div>
          {arrow(1)}
        </div>
      )}
      {/* Announces a slide moved by hand; silent while the banner slides by itself. */}
      <p className="sr-only" aria-live={auto ? 'off' : 'polite'}>{`${counter}: ${titleOf(slide)}`}</p>

      <Dialog open={!!playing} onOpenChange={(o: boolean) => { if (!o) setPlaying(null); }}>
        <DialogContent className="max-w-3xl gap-3 border-none bg-black p-3 pt-10 text-white sm:p-4 sm:pt-12">
          {playing && (
            <>
              <DialogTitle className="pr-8 text-base font-semibold text-white">{titleOf(playing)}</DialogTitle>
              <DialogDescription className="sr-only">{tr('banner.playerDescription', 'The video plays with sound. Close it to go back to the feed.')}</DialogDescription>
              {playing.kind === 'file' ? (
                <video
                  src={playing.video ?? playing.clip}
                  controls
                  autoPlay
                  playsInline
                  data-testid="banner-player-video"
                  className="max-h-[75dvh] w-full rounded-lg bg-black"
                >
                  {playing.captions?.en && <track kind="captions" src={playing.captions.en} srcLang="en" label="English" default={!am || !playing.captions.am} />}
                  {playing.captions?.am && <track kind="captions" src={playing.captions.am} srcLang="am" label="አማርኛ" default={am} />}
                </video>
              ) : (
                <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${youtubeId(playing.url) ?? ''}?autoplay=1&rel=0`}
                    title={titleOf(playing)}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    data-testid="banner-player-youtube"
                    className="absolute inset-0 h-full w-full border-none"
                  />
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
