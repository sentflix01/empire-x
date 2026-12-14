'use client';
/**
 * "Watch how it works": a button that opens a full promo video in a
 * phone-shaped player with the browser's own controls. `video` picks which:
 * "guide" (PROMO.guide, about 3 min: getting started, for anyone),
 * "builder" (PROMO.builder, about 4 min: for business owners) or "story"
 * (PROMO.story, about 4 min: for customers); audience videos, 14 Dec 2026.
 * All three show the real app with English titles and subtitles
 * (decision "Promo videos show the real app in the animated style").
 * Nothing is downloaded until the button is pressed (decision
 * "Promo videos load when visible"). The player is a modal dialog: focus
 * stays inside, Esc or the 44 px close button closes it, and focus returns
 * to the button.
 */
import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Play, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PROMO, pickRendition, type PromoClip, type PromoRendition } from '@/lib/promoAssets';
import { cn } from '@/lib/utils';

type Props = {
  /**
   * "pill" shows the label; "icon" is a round button whose label is read by
   * screen readers only; "row" is a full-width row with the label and `meta`
   * (for example the length) under it.
   */
  variant?: 'pill' | 'icon' | 'row';
  /** Second line of a "row", such as "3 min". */
  meta?: string;
  /** Which video the button opens. */
  video?: 'guide' | 'builder' | 'story';
  className?: string;
  /** A "row" on a dark background in both themes (the landing hero): white meta text and play circle. */
  onDark?: boolean;
};

type Words = [key: string, fallback: string];
const VIDEOS: Record<NonNullable<Props['video']>, { clip: PromoClip; label: Words; title: Words; description: Words }> = {
  guide: {
    clip: PROMO.guide,
    label: ['promo.watch', 'Watch how it works'],
    title: ['promo.guideTitle', 'Get started on Nodbusiness'],
    description: ['promo.guideDescription', 'The real Nodbusiness app, with subtitles: a new person signs up with an email and a 6-digit code, scrolls the For You feed past many people\'s posts and the Business feed past many shops, likes and comments, visits a shop\'s website and follows it, sets up a personal profile with a photo and a YouTube link, adds a business with a logo, a cover and a map pin, builds its website with a Video section, publishes it, and the video plays on the website and in the Business feed.'],
  },
  builder: {
    clip: PROMO.builder,
    label: ['promo.watchBuilder', 'For business owners'],
    title: ['promo.builderTitle', 'For business owners: build, change and sell, no code'],
    description: ['promo.builderDescription', 'The real Nodbusiness app, with subtitles, for business owners: a template is a ready stack of parts; build a website from scratch part by part (things you sell with prices, opening hours, how to pay, a map, a video), pick a colour, see it on phone, tablet and computer, and publish; on the live site, change a price, add Today\'s offer, move it up, delete the map and tap Update, with no code; add a second business, a café with a menu website, switch between your businesses, and sell: an order comes in, you set the price and confirm the payment the customer made straight to you.'],
  },
  story: {
    clip: PROMO.story,
    label: ['promo.watchStory', 'For customers'],
    title: ['promo.storyTitle', 'For customers: everything near you'],
    description: ['promo.storyDescription', 'The real Nodbusiness app, with subtitles, for customers: react, comment, save and share in the For You feed; scroll the Business feed and visit a shop; find milk on the Nearby map at two shops with two prices; search sorted cheapest first and nearest first; read a supermarket\'s reviews, fill a cart, order, pay the shop directly, tap I\'ve paid, follow the delivery and give five stars; request a hotel room; compare two restaurants\' prices and order; book a salon appointment for a free time; and set a price-drop alert, see what you saved, Explore and invite friends.'],
  },
};

/**
 * The player's width in CSS px (matches the classes on Dialog.Content): at
 * most 380 px and 86% of the screen height. On phones it leaves an 88 px
 * column on the right free, where the always-visible assistant buttons float,
 * so they never cover the video's controls.
 */
function playerWidth(): number {
  if (typeof window === 'undefined') return 380;
  const wide = window.innerWidth >= 640;
  return Math.min(wide ? window.innerWidth * 0.92 : window.innerWidth * 0.96 - 88, 380, (window.innerHeight * 0.86 * 9) / 16);
}

function prefersReducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

export default function PromoGuide({ variant = 'pill', video = 'guide', meta, className, onDark = false }: Props) {
  const { t, i18n } = useTranslation();
  const amharic = (i18n.language ?? '').startsWith('am');
  const [clip, setClip] = useState<PromoRendition | null>(null);
  const v = VIDEOS[video];
  const label = t(...v.label);

  function onOpenChange(open: boolean) {
    if (!open) { setClip(null); return; }
    const w = playerWidth();
    setClip(pickRendition(v.clip, w, (w * 16) / 9, window.devicePixelRatio || 1));
  }

  return (
    <Dialog.Root open={!!clip} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>
        {variant === 'row' ? (
          <button
            type="button"
            className={cn(
              // Follows the theme: card colours in light mode, glass on the dark hero.
              'flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 text-left text-foreground shadow-sm transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/20 dark:bg-white/10 dark:text-white dark:shadow-none dark:backdrop-blur dark:hover:bg-white/20',
              className,
            )}
          >
            <span className={cn('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full', onDark ? 'bg-primary-foreground text-brand-blue' : 'bg-primary text-primary-foreground dark:bg-primary-foreground dark:text-brand-blue')}>
              <Play className="h-4 w-4 translate-x-px fill-current" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-snug">{label}</span>
              {meta && <span className={cn('block text-xs', onDark ? 'text-white/75' : 'text-muted-foreground dark:text-white/75')}>{meta}</span>}
            </span>
          </button>
        ) : (
          <button
            type="button"
            aria-label={variant === 'icon' ? label : undefined}
            className={cn(
              'inline-flex h-11 items-center justify-center gap-2 rounded-full font-bold text-white ring-1 ring-white/45 backdrop-blur transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
              variant === 'pill' ? 'bg-white/15 pl-1.5 pr-5 text-sm' : 'w-11 bg-inverse/45',
              className,
            )}
          >
            <span className={cn('inline-flex items-center justify-center rounded-full', variant === 'pill' ? 'h-8 w-8 bg-white text-primary' : 'h-5 w-5 text-white')}>
              <Play className="h-4 w-4 translate-x-px fill-current" aria-hidden="true" />
            </span>
            {variant === 'pill' && label}
          </button>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-overlay bg-black/85" />
        <Dialog.Content className="fixed left-[4vw] top-1/2 z-overlay w-[min(calc(96vw_-_88px),380px,calc(86svh*9/16))] -translate-y-1/2 focus:outline-none sm:left-1/2 sm:w-[min(92vw,380px,calc(86svh*9/16))] sm:-translate-x-1/2">
          <Dialog.Title className="sr-only">{t(...v.title)}</Dialog.Title>
          <Dialog.Description className="sr-only">
            {t(...v.description)}
          </Dialog.Description>
          <div className="rounded-[2.25rem] bg-inverse p-2 shadow-2xl ring-1 ring-white/15">
            {clip && (
              <video
                key={clip.mp4}
                controls
                autoPlay={!prefersReducedMotion()}
                playsInline
                muted
                preload="none"
                poster={clip.poster}
                width={clip.width}
                height={clip.height}
                className="block aspect-[9/16] w-full rounded-[1.75rem] bg-white [&::cue]:bg-black/80 [&::cue]:text-[17px] [&::cue]:font-semibold [&::cue]:text-white"
                data-testid="promo-guide-video"
              >
                <source src={clip.mp4} type="video/mp4" />
                {/* Subtitles are drawn into the video; this track is the same text for caption tools (CC). */}
                {v.clip.captions && <track kind="subtitles" src={v.clip.captions} srcLang="en" label="English" />}
                {/* Amharic subtitles, placed at the top (cue settings) so they never cover the English words drawn at the bottom; on by default when the app is in Amharic. */}
                {v.clip.captionsAm && (
                  <track kind="subtitles" src={v.clip.captionsAm} srcLang="am" label="አማርኛ" default={amharic} />
                )}
              </video>
            )}
          </div>
          <Dialog.Close
            className="absolute -right-14 top-0 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-foreground shadow-lg transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={t('promo.close', 'Close')}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
