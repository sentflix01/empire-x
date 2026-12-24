'use client';
/**
 * "Watch how it works": a button that opens a full promo video in a
 * phone-shaped player with the browser's own controls. `video` picks which:
 * "guide" (PROMO.guide, about 3 min: getting started, for anyone),
 * "builder" (PROMO.builder, about 4 min: for business owners) or "story"
 * (PROMO.story, about 4 min: for customers); audience videos, 14 Dec 2026.
 * Feature clips (22 Dec 2026, about 1 min each): "selling" (PROMO.selling) and
 * "try" (PROMO.tryFirst: as a guest, in Amharic, with the Page guide); 24 Dec 2026:
 * "safe" (PROMO.safe: report, appeal, two-factor sign-in, your data), "kinds"
 * (PROMO.kinds: tours, classes, rentals, gift cards, quotes, jobs) and "track"
 * (PROMO.track: a tracking number, and a guest's private order link).
 * All of them show the real app with English titles and subtitles
 * (decision "Promo videos show the real app in the animated style").
 * Nothing is downloaded until the button is pressed (decision
 * "Promo videos load when visible"). The player is a modal dialog: focus
 * stays inside, Esc or the 44 px close button closes it, and focus returns
 * to the button.
 *
 * `cta` (the landing page, for visitors who are not signed in) adds a
 * "Start free" link under the player and, when the video ends, a panel with
 * "Start free" and "Watch again" (decision "Landing videos v2: P1 fixes",
 * 21 Dec 2026).
 */
import { useRef, useState } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, Play, RotateCcw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PROMO, pickRendition, type PromoClip, type PromoRendition } from '@/lib/promoAssets';
import { cn } from '@/lib/utils';

type Props = {
  /**
   * "pill" shows the label; "icon" is a round button whose label is read by
   * screen readers only; "row" is a full-width row with the label and `meta`
   * (for example the length) under it; "link" is a small text link with a play
   * icon and `meta` after the label (the landing hero on phones).
   */
  variant?: 'pill' | 'icon' | 'row' | 'link';
  /** Second line of a "row", such as "3 min". */
  meta?: string;
  /** Which video the button opens. */
  video?: 'guide' | 'builder' | 'story' | 'selling' | 'try' | 'safe' | 'kinds' | 'track';
  className?: string;
  /** A "row" on a dark background in both themes (the landing hero): white meta text and play circle. */
  onDark?: boolean;
  /** Adds "Start free" under the player and when the video ends (only where visitors are signed out). */
  cta?: boolean;
};

type Words = [key: string, fallback: string];
/** The film laid into the Get started video's player (scripts/promo/real/README.md); its CC BY 3.0 credit. */
const FILM_CREDIT: Words = ['promo.filmCredit', 'The film in the video is Big Buck Bunny, © 2008 Blender Foundation, www.bigbuckbunny.org, licensed under CC BY 3.0 (creativecommons.org/licenses/by/3.0).'];
const VIDEOS: Record<NonNullable<Props['video']>, { clip: PromoClip; label: Words; title: Words; description: Words; credit?: Words }> = {
  guide: {
    clip: PROMO.guide,
    label: ['promo.watch', 'Watch how it works'],
    title: ['promo.guideTitle', 'Get started on Nodbusiness'],
    credit: FILM_CREDIT,
    description: ['promo.guideDescription', 'The real Nodbusiness app, with subtitles: a new person signs up with an email and a 6-digit code, scrolls the For You feed past many people\'s posts and the Business feed past many shops, likes and comments, visits a shop\'s website and follows it, sets up a personal profile with a photo and a YouTube link, adds a business with a logo, a cover and a map pin, builds its website with a Video section, publishes it, and the video plays on the website and in the Business feed.'],
  },
  builder: {
    clip: PROMO.builder,
    label: ['promo.watchBuilder', 'For business owners'],
    title: ['promo.builderTitle', 'For business owners: build, change and sell, no code'],
    description: ['promo.builderDescription', 'The real Nodbusiness app, with subtitles, for business owners: pick a ready-made template and change it right on the page: tap a heading and type, change prices, rename or delete an item, put in your own photos, add a Video part, fill in your own address, phone, email and WhatsApp, remove a part you do not need, pick a colour and publish; see it on phone, tablet and computer; later change a price, mark an item sold out, add Today\'s offer, move a part up and tap Update, with no code; add a second business, a café with a menu website, switch between your businesses, and sell: an order comes in, you set the price and confirm the payment the customer made straight to you.'],
  },
  story: {
    clip: PROMO.story,
    label: ['promo.watchStory', 'For customers'],
    title: ['promo.storyTitle', 'For customers: everything near you'],
    description: ['promo.storyDescription', 'The real Nodbusiness app, with subtitles, for customers: react, comment, save and share in the For You feed; scroll the Business feed and visit a shop; find milk on the Nearby map at two shops with two prices; search sorted cheapest first and nearest first; read a supermarket\'s reviews, fill a cart, order, pay the shop directly, tap I\'ve paid, follow the delivery and give five stars; request a hotel room; compare two restaurants\' prices and order; book a salon appointment for a free time; and set a price-drop alert, see what you saved, Explore and invite friends.'],
  },  selling: {
    clip: PROMO.selling,
    label: ['promo.watchSelling', 'Selling tools'],
    title: ['promo.sellingTitle', 'Selling tools: stock, coupons and sales'],
    description: ['promo.sellingDescription', 'The real Nodbusiness app, with subtitles, for shop owners: add products by scanning or typing their barcode, give a new one a name and a price and a count, and add stock to a product you already sell; save them all at once; lower a product\'s stock and get a low-stock notification, and see it in Inventory; make a 10% coupon that a customer types at checkout to save 45 ETB; and read the week\'s sales, orders and views in Business Analytics. Free to start.'],
  },
  try: {
    clip: PROMO.tryFirst,
    label: ['promo.watchTry', 'Try it first'],
    title: ['promo.tryTitle', 'Try it first: as a guest, in Amharic, with a guide'],
    description: ['promo.tryDescription', 'The real Nodbusiness app, with subtitles, before you make an account: explore as a guest from the landing page, scroll the businesses near you, tap Visit and continue as a guest to see a shop\'s website, products and prices; switch the whole app to Amharic in Settings, Language, with one tap; and open the Page guide, the ? button, which shows each part of a page step by step and closes any time.'],
  },
  safe: {
    clip: PROMO.safe,
    label: ['promo.watchSafe', 'Safe and private'],
    title: ['promo.safeTitle', 'Safe and private: report, appeal, two-factor sign-in, your data'],
    description: ['promo.safeDescription', 'The real Nodbusiness app, with subtitles, about keeping you safe: report a post from its menu and say why, and the person is not told who reported; see a moderation decision about your post in Account standing and appeal it, and you hear the outcome; turn on two-factor sign-in with an authenticator app and keep your recovery codes; and download a copy of all your account data with Export My Data.'],
  },
  kinds: {
    clip: PROMO.kinds,
    label: ['promo.watchKinds', 'More kinds of business'],
    title: ['promo.kindsTitle', 'More kinds of business: tours, classes, rentals, gift cards, quotes, jobs'],
    description: ['promo.kindsDescription', "The real Nodbusiness app, with subtitles, on six businesses' own websites: book seats on a tour with fixed dates, enrol in a class (a full class takes a waiting list), hire a car by the day, buy a gift card for a friend, ask an architect for a quote with a budget and a deadline, and apply for a job with no CV upload. Each request goes to the business, and nothing is paid until it confirms."],
  },
  track: {
    clip: PROMO.track,
    label: ['promo.watchTrack', 'Track an order'],
    title: ['promo.trackTitle', "Track an order: a tracking number, and your order's private link"],
    description: ['promo.trackDescription', "The real Nodbusiness app, with subtitles: a courier gives a parcel a tracking number and moves it on, picked up and on the way, and the customer types the number on the courier's website and sees the steps and times, with no account and no names shown; a guest books a tour with no account and follows it from the private link they are emailed, pays the business directly and types the reference, and the page says confirmed once the business confirms the payment."],
  },

};

/**
 * The player's width in CSS px (matches the classes on Dialog.Content): at
 * most 380 px and 86% of the screen height (less 64 px with `cta`, for the
 * "Start free" link under it). On phones it leaves an 88 px
 * column on the right free, where the always-visible assistant buttons float,
 * so they never cover the video's controls.
 */
function playerWidth(cta = false): number {
  if (typeof window === 'undefined') return 380;
  const wide = window.innerWidth >= 640;
  return Math.min(wide ? window.innerWidth * 0.92 : window.innerWidth * 0.96 - 88, 380, ((window.innerHeight * 0.86 - (cta ? 64 : 0)) * 9) / 16);
}

function prefersReducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

export default function PromoGuide({ variant = 'pill', video = 'guide', meta, className, onDark = false, cta = false }: Props) {
  const { t, i18n } = useTranslation();
  const amharic = (i18n.language ?? '').startsWith('am');
  const [clip, setClip] = useState<PromoRendition | null>(null);
  const [ended, setEnded] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const v = VIDEOS[video];
  const label = t(...v.label);
  const startFree = t('landing.startFree', 'Start free');

  function watchAgain() {
    setEnded(false);
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    void el.play()?.catch(() => {});
    el.focus();
  }

  function onOpenChange(open: boolean) {
    setEnded(false);
    if (!open) { setClip(null); return; }
    const w = playerWidth(cta);
    setClip(pickRendition(v.clip, w, (w * 16) / 9, window.devicePixelRatio || 1));
  }

  return (
    <Dialog.Root open={!!clip} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>
        {variant === 'link' ? (
          <button
            type="button"
            className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-medium text-white/85 underline-offset-4 hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white', className)}
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>{label}{meta && <span className="text-white/70"> · {meta}</span>}</span>
          </button>
        ) : variant === 'row' ? (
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
        {/* With cta, the player is a little narrower so the "Start free" link under it still fits a short screen. */}
        <Dialog.Content className={`fixed left-[4vw] top-1/2 z-overlay -translate-y-1/2 focus:outline-none sm:left-1/2 sm:-translate-x-1/2 ${cta
          ? 'w-[min(calc(96vw_-_88px),380px,calc((86svh_-_64px)*9/16))] sm:w-[min(92vw,380px,calc((86svh_-_64px)*9/16))]'
          : 'w-[min(calc(96vw_-_88px),380px,calc(86svh*9/16))] sm:w-[min(92vw,380px,calc(86svh*9/16))]'}`}>
          <Dialog.Title className="sr-only">{t(...v.title)}</Dialog.Title>
          <Dialog.Description className="sr-only">
            {t(...v.description)}
            {v.credit && ` ${t(...v.credit)}`}
          </Dialog.Description>
          <div className="relative rounded-[2.25rem] bg-inverse p-2 shadow-2xl ring-1 ring-white/15">
            {clip && (
              <video
                ref={videoRef}
                key={clip.mp4}
                onEnded={() => { if (cta) setEnded(true); }}
                onPlay={() => setEnded(false)}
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
            {cta && ended && (
              <div className="absolute inset-2 flex flex-col items-center justify-center gap-3 rounded-[1.75rem] bg-black/75 p-6 text-center text-white" data-testid="promo-guide-end">
                <p className="text-lg font-bold">{t('promo.endTitle', 'Ready to try it?')}</p>
                <Link href="/register" className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  {startFree}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button type="button" onClick={watchAgain} className="inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white/90 ring-1 ring-white/40 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {t('promo.watchAgain', 'Watch again')}
                </button>
              </div>
            )}
          </div>
          {cta && (
            <Link href="/register" data-testid="promo-guide-start" className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground shadow-lg hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              {startFree}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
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
