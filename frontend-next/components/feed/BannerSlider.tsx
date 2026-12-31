'use client';
/**
 * The feed's top banner as a slider of videos (owner, 27 Dec 2026; DECISIONS 2026-12-27).
 *
 * - Uploaded videos (`file` slides) play silently in the banner while their slide is shown.
 *   YouTube slides do too (owner, 30 Dec 2026; DECISIONS 2026-12-30): YouTube's muted player loads
 *   over the thumbnail only while the slide is shown and at least half the banner is on screen,
 *   never with reduced motion or data saving. Its taps are YouTube's own (a click pauses it;
 *   full screen is behind the title).
 * - One card and one height for every slide, so the feed never jumps (owner, 31 Dec 2026; DECISIONS
 *   2026-12-31): the video, then one row with Get Started (guests and people without a business) and
 *   the arrows. The title is on an uploaded video, in its top right corner, in the blue space above the
 *   clip. YouTube allows nothing in front of its player and no smaller size than 200px (Required Minimum
 *   Functionality), so there the title is under the row, or in it where there is room.
 * - The banner moves to the next slide every SLIDE_MS by itself. It pauses while a pointer or
 *   the keyboard focus is on it and while it is off screen, never slides with reduced motion,
 *   and stops for good once the person moves a slide by hand or opens a video (WAI-ARIA APG
 *   carousel). The button beside the arrows stops only the sliding: the slide stays and its video
 *   plays on. It is remembered on the device (WCAG 2.2.2 Pause, Stop, Hide; DECISIONS 2026-12-30).
 * - Swipe, the arrows and the dots move by hand; the arrows and dots are the single-tap way
 *   (WCAG 2.5.7). On a narrow card, with more than MAX_DOTS slides, and with a YouTube slide in the list (its title
 *   needs the room), the dots become a "9 / 10" counter.
 * - A tap on an uploaded video stops it (and the sliding) or plays it again, with nothing drawn on it.
 * - The play button with the title, and a double tap on an uploaded video, play the full video with
 *   sound on the whole screen. Where the browser refuses, the player window shows it, with captions in the app's language when the slide has them (the built-in slides).
 * - The page's h1 ("Build Your Mini Website") stays for screen readers and search engines.
 */
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SLIDE_MS, type BannerSlide } from '@/lib/bannerSlides';
import { youtubeBannerUrl, youtubeId } from '@/lib/youtube';
import { token } from '@/lib/colorTokens';

const SWIPE = 40;
/** More slides than this show the counter: dots would not fit the row. */
const MAX_DOTS = 6;
/** Two taps on the video within this time are a double tap. */
const DOUBLE_TAP_MS = 400;
/** Set while the person keeps the slides stopped on this device. */
const PAUSED_KEY = 'nodbusiness_banner_paused';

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

type FullScreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

/** Shows the player window's video (or YouTube player) on the whole screen, and calls onExit when the person leaves it.
 *  Where the browser refuses, the player window simply stays open. */
function showFullScreen(video: FullScreenVideo | HTMLIFrameElement, onExit: () => void) {
  if (typeof video.requestFullscreen === 'function') {
    video.requestFullscreen().then(() => {
      const onChange = () => {
        if (document.fullscreenElement) return;
        document.removeEventListener('fullscreenchange', onChange);
        onExit();
      };
      document.addEventListener('fullscreenchange', onChange);
    }).catch(() => { /* refused: the player window stays */ });
  } else if ('webkitEnterFullscreen' in video && typeof video.webkitEnterFullscreen === 'function') {
    // iPhone: only the video itself can fill the screen, and only once its size is known.
    video.addEventListener('webkitendfullscreen', onExit, { once: true });
    const enter = () => { try { video.webkitEnterFullscreen?.(); } catch { /* refused: the player window stays */ } };
    if (video.readyState >= 1) enter();
    else video.addEventListener('loadedmetadata', enter, { once: true });
  }
}

/** The colour of the clip's top left corner as this screen shows it, or null (not loaded, or a file
 *  from another site). Screens can show a video's blue a little lighter than the same blue in CSS. */
function cornerColour(video: HTMLVideoElement): string | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx || !video.videoWidth) return null;
    ctx.drawImage(video, 4, 4, 1, 1, 0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  } catch {
    return null;
  }
}

interface Props {
  slides: BannerSlide[];
  /** Where Get Started leads; null hides it (someone who has a business has the + button instead). */
  getStartedHref: string | null;
}

export default function BannerSlider({ slides, getStartedHref }: Props) {
  const { t, i18n } = useTranslation();
  const tr = (key: string, fallback: string) => String(t(key, fallback));
  /** A text with values: i18next fills them, and fill() covers a missing translation. */
  const trv = (key: string, fallback: string, values: Record<string, string | number>) => fill(String(t(key, { defaultValue: fallback, ...values })), values);
  const am = i18n.language?.startsWith('am');
  const motionOk = useMotionOk();
  const [index, setIndex] = useState(0);
  /** Sliding by itself: on until the person pauses it, moves a slide or opens a video. */
  const [auto, setAuto] = useState(true);
  /** The person stopped the slides, now or on an earlier visit. The slide shown plays on. */
  const [held, setHeld] = useState(false);
  /** The person stopped the uploaded video shown; the slide stays until they play it or move on. */
  const [videoStopped, setVideoStopped] = useState(false);
  /** A pointer or the focus is on the banner. */
  const [holding, setHolding] = useState(false);
  const [visible, setVisible] = useState(true);
  const [playing, setPlaying] = useState<BannerSlide | null>(null);
  /** The picture area: at least half of it must be on screen for anything to move. */
  const frame = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLIFrameElement>(null);
  const clip = useRef<HTMLVideoElement>(null);
  const full = useRef<HTMLVideoElement & HTMLIFrameElement>(null);
  const lastTap = useRef(0);
  /** The clip's own colour, for the space above and below it. */
  const [edge, setEdge] = useState<{ id: string; colour: string } | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const total = slides.length;
  const dots = total <= MAX_DOTS && !slides.some((s) => s.kind === 'youtube');
  const slide = slides[Math.min(index, total - 1)];
  const titleOf = (s: BannerSlide) => (am ? s.title.am : s.title.en);
  /** What the button beside the arrows shows and changes. */
  const slidesOn = auto && !held && !videoStopped;
  const sliding = slidesOn && motionOk && !holding && visible && !playing && total > 1;
  /** The muted YouTube player for the slide shown now, or null (thumbnail only). */
  const youtubeSrc = slide?.kind === 'youtube' && motionOk && visible && !playing ? youtubeBannerUrl(slide.url) : null;

  useEffect(() => {
    const el = frame.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.55 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    try { if (localStorage.getItem(PAUSED_KEY)) setHeld(true); } catch { /* storage blocked: not remembered */ }
  }, []);

  /** Stop or start the slides. Starting works at once, though the pointer or focus is still here. */
  const toggleSlides = () => {
    const stop = slidesOn;
    setHeld(stop);
    if (!stop) { setAuto(true); setHolding(false); setVideoStopped(false); }
    try { if (stop) localStorage.setItem(PAUSED_KEY, '1'); else localStorage.removeItem(PAUSED_KEY); } catch { /* storage blocked: not remembered */ }
  };

  // The uploaded clip stops on its picture and goes on from there.
  useEffect(() => {
    const video = clip.current;
    if (!video) return;
    if (videoStopped) video.pause();
    else video.play()?.catch(() => { /* autoplay refused: the thumbnail stays */ });
  }, [videoStopped, motionOk, index]);

  // Someone who taps the YouTube player is watching it: stop sliding. A tap inside a frame reaches
  // this page only as the window losing focus to that frame.
  useEffect(() => {
    const onBlur = () => { if (player.current && document.activeElement === player.current) setAuto(false); };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  useEffect(() => {
    if (!sliding) return;
    const timer = window.setTimeout(() => setIndex((n) => (n + 1) % total), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [sliding, index, total]);

  const go = useCallback((to: number) => {
    setAuto(false);
    setVideoStopped(false);
    setIndex(((to % total) + total) % total);
  }, [total]);

  /** Plays the full video with sound on the whole screen. Browsers allow that only during the tap,
   *  so the player has to exist before this returns. */
  const open = (s: BannerSlide) => {
    flushSync(() => { setAuto(false); setPlaying(s); });
    if (full.current) showFullScreen(full.current, () => setPlaying(null));
  };

  if (!slide) return null;
  /** The uploaded clip is in the banner, so taps on it stop and play it. */
  const hasClip = slide.kind === 'file' && motionOk;
  const tapVideo = (e: React.MouseEvent) => {
    if (swiped.current) { swiped.current = false; return; }
    if (!hasClip) { open(slide); return; }
    setVideoStopped((s) => !s);
    // The keyboard (detail 0) only stops and plays: its full screen is the title button.
    const double = e.detail !== 0 && e.timeStamp - lastTap.current < DOUBLE_TAP_MS;
    lastTap.current = double || e.detail === 0 ? 0 : e.timeStamp;
    if (double) open(slide);
  };
  const videoLabel = videoStopped
    ? trv('banner.playVideo', 'Play the video: {{title}}', { title: titleOf(slide) })
    : trv('banner.pauseVideo', 'Pause the video: {{title}}', { title: titleOf(slide) });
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

  const youtube = slide.kind === 'youtube';
  /** Plays the full video. On an uploaded video it lies over the picture; on YouTube it is under the player. */
  const titleButton = (
    <button
      type="button"
      onClick={() => open(slide)}
      aria-label={trv('banner.play', 'Play: {{title}}', { title: titleOf(slide) })}
      className={`flex h-9 min-w-0 max-w-full items-center gap-1.5 rounded-full pl-1 pr-3 text-left text-white focus-visible:outline focus-visible:outline-2 ${youtube ? 'bg-inverse focus-visible:outline-offset-2 focus-visible:outline-primary' : 'bg-inverse/80 shadow-md focus-visible:outline-white'}`}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-primary">
        <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
      </span>
      <span className="line-clamp-2 text-[13px] font-semibold leading-4" data-testid="banner-title">{titleOf(slide)}</span>
    </button>
  );

  return (
    <section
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
      <div className="rounded-2xl border border-border bg-card p-2 shadow-sm">
      <div className="@container">
      {/* YouTube's player is 16:9 and at least 200px high. On a narrow card its title needs a line of its
          own (42px), so an uploaded video is that much higher there: every slide has the same height. */}
      <div
        ref={frame}
        data-testid="banner-frame"
        className={`relative w-full overflow-hidden text-white ${youtube ? 'aspect-video min-h-[200px]' : 'h-[calc(max(200px,56.25cqw)+42px)] @lg:aspect-video @lg:h-auto @lg:min-h-[200px]'}`}
        style={{ background: edge?.id === slide.id ? edge.colour : token.primary }}
        onTouchStart={(e) => { swiped.current = false; start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => {
          const s = start.current; start.current = null;
          if (!s) return;
          const dx = e.changedTouches[0].clientX - s.x;
          const dy = e.changedTouches[0].clientY - s.y;
          if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) { swiped.current = true; go(index + (dx < 0 ? 1 : -1)); }
        }}
      >
        {/* The slide itself. A tap stops or plays the clip. A picture alone (reduced motion) opens the
            full video instead, and is hidden from screen readers: the title button does the same. */}
        <div
          role="group"
          aria-roledescription={tr('banner.slide', 'slide')}
          aria-label={`${counter}: ${titleOf(slide)}`}
          className="absolute inset-0"
        >
          <button
            type="button"
            tabIndex={hasClip ? undefined : -1}
            aria-hidden={hasClip ? undefined : 'true'}
            aria-label={hasClip ? videoLabel : undefined}
            onClick={tapVideo}
            data-testid="banner-surface"
            className="absolute inset-0 h-full w-full cursor-pointer touch-manipulation select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
          >
            {hasClip && slide.kind === 'file' ? (
              <video
                key={slide.id}
                src={slide.clip}
                poster={slide.thumbnail}
                ref={clip}
                muted
                autoPlay={!videoStopped}
                loop
                playsInline
                preload="auto"
                onLoadedData={(e) => {
                  const colour = cornerColour(e.currentTarget);
                  if (colour) setEdge({ id: slide.id, colour });
                }}
                data-testid="banner-clip"
                className="h-full w-full object-contain"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={slide.id} src={slide.thumbnail} alt="" className={`h-full w-full ${slide.kind === 'file' ? 'object-contain' : 'object-cover object-right'}`} data-testid="banner-thumbnail" />
            )}
          </button>
          {youtubeSrc && (
            // YouTube's own player, whole and usable: nothing may cover it or catch its taps.
            <iframe
              ref={player}
              key={slide.id}
              src={youtubeSrc}
              title={titleOf(slide)}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              data-testid="banner-youtube"
              className="absolute inset-0 h-full w-full border-none"
            />
          )}
        </div>
        {!youtube && <div data-testid="banner-title-over" className="absolute right-2 top-2 z-10 flex max-w-[calc(100%-1rem)]">{titleButton}</div>}
      </div>

      {(getStartedHref || youtube || total > 1) && (
      <div data-testid="banner-controls" className={`flex flex-wrap items-center gap-x-2 gap-y-1.5 pt-2 ${getStartedHref ? 'justify-between' : `justify-center ${youtube ? '@lg:justify-between' : ''}`}`}>
        {getStartedHref && (
          <Link
            href={getStartedHref}
            className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-xl bg-primary px-2.5 text-[13px] font-bold text-white transition hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary @lg:px-4 @lg:text-sm"
          >
            {tr('feed.getStarted', 'Get Started')}
          </Link>
        )}
        {total > 1 && (
        <div className="flex min-h-9 items-center gap-1 @lg:order-last @lg:gap-2" data-testid="banner-position">
          {arrow(-1)}
          {dots && (
          <div className="hidden items-center @lg:flex">
          {slides.map((s, i) => (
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
          ))}
          </div>
          )}
          <span className={`whitespace-nowrap px-1 text-xs font-semibold tabular-nums text-muted-foreground ${dots ? '@lg:hidden' : ''}`} data-testid="banner-counter">{index + 1} / {total}</span>
          {arrow(1)}
          {motionOk && (
            <button
              type="button"
              onClick={toggleSlides}
              aria-label={slidesOn ? tr('banner.pause', 'Pause the slides') : tr('banner.resume', 'Play the slides')}
              title={slidesOn ? tr('banner.pause', 'Pause the slides') : tr('banner.resume', 'Play the slides')}
              data-testid="banner-pause"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-sm transition hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {slidesOn ? <Pause className="h-4 w-4 fill-current" aria-hidden="true" /> : <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />}
            </button>
          )}
        </div>
        )}
        {youtube && <div data-testid="banner-title-under" className={`flex min-w-0 basis-full @lg:flex-1 @lg:basis-0 ${getStartedHref ? '' : 'justify-center @lg:justify-start'}`}>{titleButton}</div>}
      </div>
      )}
      </div>
      </div>
      {/* Announces a slide moved by hand; silent while the banner slides by itself. */}
      <p className="sr-only" aria-live={slidesOn ? 'off' : 'polite'}>{`${counter}: ${titleOf(slide)}`}</p>

      <Dialog open={!!playing} onOpenChange={(o: boolean) => { if (!o) setPlaying(null); }}>
        <DialogContent className="max-w-3xl gap-3 border-none bg-black p-3 pt-10 text-white sm:p-4 sm:pt-12">
          {playing && (
            <>
              <DialogTitle className="pr-8 text-base font-semibold text-white">{titleOf(playing)}</DialogTitle>
              <DialogDescription className="sr-only">{tr('banner.playerDescription', 'The video plays with sound. Close it to go back to the feed.')}</DialogDescription>
              {playing.kind === 'file' ? (
                <video
                  ref={full}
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
                    ref={full}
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
