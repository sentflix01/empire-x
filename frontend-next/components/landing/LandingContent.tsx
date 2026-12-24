'use client';
/**
 * The landing page (decision "Landing page: showroom-first hero and one type
 * scale", project-brain/DECISIONS.md). It is the first thing investors,
 * enterprises, offices and small sellers see, so it follows one type scale
 * and one call-to-action order:
 *
 *   eyebrow  text-xs semibold uppercase, wide tracking
 *   h1       4xl → 5xl → 6xl extrabold, tight
 *   h2       3xl → 4xl bold, tight
 *   lead     lg → xl, relaxed, at most 36rem wide
 *   body     base, leading-7
 *   actions  h-12 rounded-xl: one solid primary, one outline, one text link
 *
 * Every word goes through t('landing.*') with the English text as default, so
 * the server HTML is English and the language switch in the nav changes the
 * page. Only facts the product supports are stated (no invented numbers).
 */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  BedDouble,
  Bot,
  Building2,
  ChevronLeft,
  BadgeCheck,
  ChevronRight,
  Coffee,
  Shirt,
  Smartphone,
  CreditCard,
  Landmark,
  LayoutGrid,
  LayoutTemplate,
  Lock,
  MapPin,
  MessageCircle,
  Package,
  Rocket,
  ShoppingBag,
  Star,
  Store,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { HERO_PREVIEWS, PROMO } from '@/lib/promoAssets';
import GlobeLogo from '@/components/brand/GlobeLogo';
import BrandLogo from '@/components/brand/BrandLogo';
import Wordmark from '@/components/brand/Wordmark';
import PromoGuide from '@/components/promo/PromoGuide';
import PromoVideo from '@/components/promo/PromoVideo';
import { LandingPreferences } from './LandingControls';
import TryDemoButton from './TryDemoButton';
import DemoEndedNotice from './DemoEndedNotice';
import { CONTACT_EMAIL, LEGAL_ADDRESS, LEGAL_NAME, mailto } from '@/lib/legalIdentity';

const CONTAINER = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const EYEBROW = 'text-xs font-semibold uppercase tracking-[0.14em]';
const H2 = 'text-3xl font-bold tracking-tight sm:text-4xl';
// The hero and the header are dark in both themes (owner, 2026-11-14); "Start free" is the one
// thing there that follows the theme. Light: solid brand blue, white ring, white text. Dark: white
// with brand-blue text (bg-primary-foreground stays white in both themes; the exact brand blue
// keeps 5.2:1 where the dark theme's lighter text-primary would not).
const PRIMARY_COLORS = 'bg-brand-blue text-white ring-2 ring-white/85 hover:bg-brand-blue/90 dark:bg-primary-foreground dark:text-brand-blue dark:ring-0 dark:hover:bg-primary-foreground/90';
// Every CTA sits on a dark or blue background, so the focus outline is white in both themes.
const FOCUS_ON_DARK = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const CTA = `inline-flex h-[clamp(2.75rem,6svh,3rem)] items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-base font-semibold transition min-[360px]:px-6 ${FOCUS_ON_DARK}`;
const PRIMARY = `${CTA} shadow-lg shadow-black/20 ${PRIMARY_COLORS}`;
// The closing call to action sits on brand blue in both themes.
const ON_BLUE_PRIMARY = `${CTA} bg-primary-foreground text-brand-blue shadow-lg shadow-black/10 hover:bg-primary-foreground/90`;
const ON_BLUE_OUTLINE = `${CTA} border border-white/40 text-white hover:bg-white/10`;
// The hero's outline button: white on the dark hero in both themes.
const OUTLINE = `${CTA} border border-white/40 text-white hover:bg-white/10 disabled:cursor-wait disabled:opacity-70`;
// The "Watch" rows on the dark hero: glass in both themes (under the hero they follow the theme).
const ROW_ON_DARK = 'border-white/20 bg-white/10 text-white shadow-none backdrop-blur hover:bg-white/20 focus-visible:ring-white';

type Item = { key: string; title: string; desc: string; Icon: LucideIcon };

/**
 * Preview (landing review 2026-12-24): three demo showrooms drawn from the templates, so a visitor
 * sees the result before signing up. They are labelled "Demo"; no business, price or review here
 * is presented as real.
 */
const DEMOS = [
  { key: 'cafe', name: 'Bunna Corner Café', kind: 'Café · Menu & orders', Icon: Coffee, band: 'from-amber-700 to-orange-500', items: [['Macchiato', '60'], ['Buna (traditional)', '45'], ['Chechebsa', '180']], action: 'Order' },
  { key: 'hotel', name: 'Entoto View Hotel', kind: 'Hotel · Rooms & bookings', Icon: BedDouble, band: 'from-sky-700 to-cyan-500', items: [['Standard room', '2,400'], ['Deluxe room', '3,600'], ['Family suite', '5,200']], action: 'Book' },
  { key: 'boutique', name: 'Habesha Threads', kind: 'Boutique · Products', Icon: Shirt, band: 'from-fuchsia-700 to-rose-500', items: [['Habesha kemis', '4,500'], ['Netela scarf', '850'], ['Leather sandals', '1,900']], action: 'Add to cart' },
] as const;

const BUY_LINKS = [
  { href: '/marketplace', label: 'Marketplace', Icon: ShoppingBag },
  { href: '/nearby', label: 'Shops near you', Icon: MapPin },
  { href: '/showrooms', label: 'Showroom websites', Icon: Store },
  { href: '/businesses', label: 'Hotels & services', Icon: BedDouble },
] as const;

const AUDIENCES: Item[] = [
  { key: 'people', title: 'People & creators', desc: 'Posts, followers and sales', Icon: Users },
  { key: 'shops', title: 'Shops & restaurants', desc: 'Menus, products and orders', Icon: Store },
  { key: 'hotels', title: 'Hotels & services', desc: 'Rooms, bookings and prices', Icon: BedDouble },
  { key: 'companies', title: 'Companies', desc: 'Teams, branches and catalogues', Icon: Building2 },
  { key: 'government', title: 'Government offices', desc: 'Services, hours and contacts', Icon: Landmark },
];

const STEPS: Item[] = [
  { key: 'build', title: 'Build it', desc: 'Make your profile and your showroom website from a ready template or from scratch. Edit, move or delete any part at any time, with no code.', Icon: LayoutTemplate },
  { key: 'connect', title: 'Connect & share it', desc: 'Post your moments and your products, follow people and businesses, and chat. Friends, creators and businesses find you in the feeds.', Icon: MessageCircle },
  { key: 'sell', title: 'Buy or sell it', desc: 'Anyone can buy and sell: products, services and bookings. Customers pay the seller directly, and Nodbusiness never holds the money.', Icon: Rocket },
];

const MODULES: Item[] = [
  { key: 'showrooms', title: 'Showroom websites', desc: 'A mini website for every business, built from sections you control.', Icon: Store },
  { key: 'marketplace', title: 'Marketplace', desc: 'Products, services and room bookings from local sellers.', Icon: ShoppingBag },
  { key: 'payments', title: 'Direct payments', desc: 'Customers pay the seller directly. Nodbusiness never holds the money.', Icon: CreditCard },
  { key: 'social', title: 'Social feed', desc: 'Posts, stories and a Business feed that shows what is near you first.', Icon: Users },
  { key: 'messaging', title: 'Messaging', desc: 'Direct chat, groups, channels and notifications.', Icon: MessageCircle },
  { key: 'assistant', title: 'AI assistant', desc: 'Help writing descriptions, finding things and answering questions.', Icon: Bot },
];

const TRUST: Item[] = [
  { key: 'reviews', title: 'Verified customer reviews', desc: '', Icon: Star },
  { key: 'direct', title: 'Telebirr or bank, straight to the seller', desc: '', Icon: Smartphone },
  { key: 'private', title: 'Private contact details', desc: '', Icon: Lock },
  { key: 'nearby', title: 'Nearby discovery', desc: '', Icon: MapPin },
];

/**
 * The hero's video slider (decision 2026-12-22, "Landing hero: a video slider with four real-app
 * previews"). The four videos in order; each shows a silent 18 s preview of the real app
 * (HERO_PREVIEWS) and its title opens the full video with sound and the "Start free" panel.
 */
const SLIDES = [
  { video: 'guide', desc: ['previewGuide', 'The real app: the Social feed, then the Business feed with shops near you.'] },
  { video: 'builder', desc: ['previewBuilder', 'The real app: a business owner changes the words, prices and photos of their website right on the page.'] },
  { video: 'story', desc: ['previewStory', 'The real app: a customer fills a cart and pays the shop directly.'] },
  { video: 'selling', desc: ['previewSelling', 'The real app: a shop scans barcodes to add products and saves them.'] },
] as const;

/** A swipe shorter than this (px) is a tap, not a change of video. */
const SWIPE = 40;

/**
 * The slider, in two layouts. Phones and tablets at least 600 px tall (`desktop` false): the
 * phone sits under the actions, the title is on its screen and the arrows overlap its edges; it is
 * display:none elsewhere. Desktop (`desktop`, inside the hero's lg-only column): the arrows sit
 * beside the phone and the title is under it. An arrow is active only where there is a video in
 * its direction; swiping the phone does the same. Nothing changes by itself. The pattern is the
 * WAI-ARIA APG carousel: a labelled region, each slide a group named "Video n of 4", and a polite
 * live region, so a screen reader hears the new video when an arrow is pressed.
 */
/**
 * Renders a translated line with marked words: <m>…</m> as a purple label in the colour of the
 * app's Business button, <b>…</b> as bold white, <u>…</u> as bold white with the headline's soft
 * underline. The tags live inside one translation string, so a translator can move the marked
 * words to fit their language.
 */
function marked(text: string) {
  return text.split(/(<[mbu]>.*?<\/[mbu]>)/g).map((part, i) => {
    const tag = /^<([mbu])>(.*)<\/\1>$/.exec(part);
    if (!tag) return part;
    if (tag[1] === 'm') return <span key={i} className="whitespace-nowrap rounded-[0.22em] bg-brand-secondary px-[0.16em] text-white shadow-[0_0.06em_0.35em_rgba(0,0,0,0.28)] [box-decoration-break:clone]">{tag[2]}</span>;
    if (tag[1] === 'u') return <span key={i} className="font-bold text-white underline decoration-white/45 decoration-[0.09em] underline-offset-[0.18em]">{tag[2]}</span>;
    return <span key={i} className="font-bold text-white">{tag[2]}</span>;
  });
}

/** Typing takes this long, whatever the length of the text, and starts after the splash. */
const TYPE_MS = 4000;
const TYPE_DELAY_MS = 900;
const TYPED_KEY = 'nodbusiness:landing-typed';

/**
 * Types a line out once per visit (per browser tab session), with a blinking cursor that fades
 * a few seconds after the end. The full text is always in the page: it holds the line's space
 * (so nothing below moves), it is what screen readers and search engines read, and it is what
 * shows without JavaScript, with reduced motion, and on later visits in the same session. Only
 * the typed copy on top of it moves, and it is hidden from screen readers.
 */
function TypeLine({ text }: { text: string }) {
  const [shown, setShown] = useState<number | null>(null); // null: show the full text, no typing
  const [caret, setCaret] = useState(false);
  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(TYPED_KEY) === '1'; } catch { /* private mode: type */ }
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try { sessionStorage.setItem(TYPED_KEY, '1'); } catch { /* private mode */ }
    let frame = 0;
    let start = 0;
    const timers: number[] = [];
    setShown(0);
    setCaret(true);
    const step = (now: number) => {
      if (!start) start = now;
      const n = Math.min(text.length, Math.ceil(((now - start) / TYPE_MS) * text.length));
      setShown(n);
      if (n < text.length) frame = requestAnimationFrame(step);
      else timers.push(window.setTimeout(() => setCaret(false), 3000));
    };
    timers.push(window.setTimeout(() => { frame = requestAnimationFrame(step); }, TYPE_DELAY_MS));
    return () => { cancelAnimationFrame(frame); timers.forEach(clearTimeout); };
  }, [text]);

  const typing = shown !== null;
  return (
    <span className="relative block" data-testid="hero-type">
      <span className={typing ? 'opacity-0' : undefined}>{text}</span>
      {typing && (
        <span aria-hidden="true" className="absolute inset-0">
          {text.slice(0, shown)}
          <span className={`ml-px inline-block h-[1.05em] w-[0.08em] translate-y-[0.15em] bg-white transition-opacity duration-700 ${caret ? 'animate-caret-blink' : 'opacity-0'}`} />
        </span>
      )}
    </span>
  );
}

function VideoSlider({ tr, desktop = false }: { tr: (key: string, fallback: string) => string; desktop?: boolean }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const last = SLIDES.length - 1;
  const go = (step: number) => setIndex((n) => Math.min(last, Math.max(0, n + step)));
  const slide = SLIDES[index];
  const id = desktop ? 'desk' : 'hero';

  const arrow = (step: -1 | 1) => {
    const off = step < 0 ? index === 0 : index === last;
    const Icon = step < 0 ? ChevronLeft : ChevronRight;
    return (
      <button
        type="button"
        data-testid={`${id}-${step < 0 ? 'prev' : 'next'}`}
        // aria-disabled, not disabled: a disabled button drops keyboard focus when the last (or
        // first) video is reached; this one keeps focus, is announced as unavailable, and `go`
        // clamps, so pressing it does nothing.
        onClick={() => go(step)}
        aria-disabled={off}
        aria-label={step < 0 ? tr('prevVideo', 'Previous video') : tr('nextVideo', 'Next video')}
        className={`z-10 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full ring-1 transition ${desktop ? '' : `absolute top-1/2 -translate-y-1/2 ${step < 0 ? 'left-0' : 'right-0'}`} ${off ? 'cursor-default bg-white/5 text-white/25 ring-white/10' : 'bg-white text-primary shadow-lg shadow-black/30 ring-white motion-safe:hover:scale-105'} ${FOCUS_ON_DARK}`}
      >
        <Icon className="h-6 w-6" aria-hidden="true" />
      </button>
    );
  };

  const title = (
    <PromoGuide
      key={slide.video}
      variant="pill"
      video={slide.video}
      cta
      className={desktop ? 'whitespace-nowrap' : 'whitespace-nowrap bg-inverse/75 pr-4 text-[0.8rem] shadow-lg shadow-black/30 min-[360px]:pr-5 min-[360px]:text-sm'}
    />
  );

  return (
    <div
      data-testid={desktop ? 'desk-slider' : 'hero-shot'}
      role="region"
      aria-roledescription={tr('slider', 'slider')}
      aria-label={tr('watch', 'Watch')}
      className={desktop ? undefined : 'hidden max-lg:[@media(min-height:600px)]:block lg:hidden'}
    >
      <div className={desktop ? 'flex items-center justify-center gap-5' : 'relative mx-auto mt-[clamp(1rem,3svh,2rem)] max-w-[22rem]'}>
        {arrow(-1)}
        <div
          role="group"
          aria-roledescription={tr('slide', 'slide')}
          aria-label={String(t('landing.videoOf', { n: index + 1, total: SLIDES.length, defaultValue: 'Video {{n}} of {{total}}' }))}
          aria-live="polite"
          className={`${desktop ? 'w-[calc(min(60svh,560px,50vw)*9/16+1.2rem)]' : 'mx-auto w-[min(66vw,18rem)]'} rounded-[2.5rem] bg-inverse p-[0.6rem] shadow-[0_30px_80px_-10px_rgba(0,0,0,0.55)] ring-1 ring-white/20`}
          onTouchStart={(e) => { start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
          onTouchEnd={(e) => {
            if (start.current === null) return;
            const dx = e.changedTouches[0].clientX - start.current.x;
            const dy = e.changedTouches[0].clientY - start.current.y;
            start.current = null;
            // A swipe moves more sideways than up or down, so a page scroll that starts on the
            // phone (even a slightly diagonal one) never changes the video.
            if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
          }}
        >
          <div className="relative">
            <PromoVideo
              key={slide.video}
              clip={HERO_PREVIEWS[slide.video]}
              className="aspect-[9/16] w-full rounded-[1.9rem] bg-white"
              sizes={desktop ? '320px' : '(min-width: 640px) 288px, 66vw'}
              buttonClassName="bottom-3 right-3"
              description={tr(slide.desc[0], slide.desc[1])}
            />
            {/* Phones: the title on the screen. */}
            {!desktop && <div className="absolute inset-x-0 top-[1.75rem] flex justify-center px-2">{title}</div>}
          </div>
        </div>
        {arrow(1)}
      </div>
      {/* Desktop: the title under the phone. */}
      {desktop && <div className="mt-[clamp(0.75rem,2svh,1.25rem)] flex justify-center">{title}</div>}
      <div data-testid={`${id}-dots`} className={`${desktop ? 'mt-3' : 'mt-4'} flex justify-center gap-2`} aria-hidden="true">
        {SLIDES.map((x, n) => <span key={x.video} className={`h-2 rounded-full transition-all ${n === index ? 'w-6 bg-white' : 'w-2 bg-white/40'}`} />)}
      </div>
    </div>
  );
}

/**
 * Short phones (below lg and under 600 px tall), under the hero: the 59 s animation and the four
 * videos as a list (each downloaded only when its button is pressed). Taller screens have the
 * slider in the hero instead.
 */
function HeroMedia({ tr, onDark = false }: { tr: (key: string, fallback: string) => string; onDark?: boolean }) {
  return (
    // On desktop the phone is sized by the screen height (9:16), so the hero never grows past one screen.
    <div className="mx-auto w-full max-w-[300px] lg:w-[calc(min(46svh,460px)*9/16+1.25rem)] lg:max-w-none">
      <div data-testid="media-phone" className={`rounded-[2.5rem] bg-inverse p-2.5 shadow-2xl shadow-black/30 ring-1 ${onDark ? 'shadow-black/40 ring-white/15' : 'ring-border dark:shadow-black/40 dark:ring-white/15'}`}>
        <PromoVideo
          clip={PROMO.landing}
          className="aspect-[9/16] w-full rounded-[2rem] bg-white"
          sizes="300px"
          buttonClassName="bottom-3 right-3"
          description={tr('videoDescription', 'How Nodbusiness works, as an animation: a person shares a photo on the Personal feed, builds a website from a template or from sections by adding photos, pasting links and filling forms, publishes it to the Business feed, and customers order, message and pay them directly.')}
        />
      </div>
      <div className="mt-[clamp(0.75rem,2.5svh,1.25rem)] space-y-2">
        <p className={`${EYEBROW} ${onDark ? 'text-white/75' : 'text-muted-foreground dark:text-white/75'}`}>{tr('watch', 'Watch')}</p>
        <PromoGuide variant="row" onDark={onDark} className={onDark ? ROW_ON_DARK : undefined} cta />
        <PromoGuide variant="row" onDark={onDark} className={onDark ? ROW_ON_DARK : undefined} video="builder" cta />
        <PromoGuide variant="row" onDark={onDark} className={onDark ? ROW_ON_DARK : undefined} video="story" cta />
        <PromoGuide variant="row" onDark={onDark} className={onDark ? ROW_ON_DARK : undefined} video="selling" cta />
      </div>
    </div>
  );
}

export default function LandingContent({ templateCount }: { templateCount: number }) {
  const { t } = useTranslation();
  const year = new Date().getFullYear();
  const tr = (key: string, fallback: string) => String(t(`landing.${key}`, fallback));

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-background text-foreground">
      {/* ── Navigation: dark in both themes, like the hero; fits 320 px (Sign in only below sm; "Start free" is the hero's main button) ── */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-hero-ink/85 text-white backdrop-blur-xl">
        <nav data-page-guide="landing-nav" aria-label={tr('navLabel', 'Main')} className={`${CONTAINER} flex h-16 items-center justify-between gap-2`}>
          <Link href="/landing" aria-label="Nodbusiness" className={`shrink-0 rounded-md ${FOCUS_ON_DARK}`}>
            <Wordmark tone="dark" className="text-[clamp(0.9rem,4.4vw,1.05rem)] min-[360px]:text-lg sm:text-2xl" />
          </Link>
          {/* Below 360 px: tighter spacing so the header keeps room to spare on every phone. */}
          <div className="flex min-w-0 items-center gap-1 min-[360px]:gap-1.5 sm:gap-2">
            <LandingPreferences />
            <Link data-page-guide="landing-signin" href="/login" className={`inline-flex h-9 items-center whitespace-nowrap rounded-lg px-2 text-sm font-semibold transition hover:bg-white/10 min-[360px]:px-2.5 sm:px-3 ${FOCUS_ON_DARK}`}>
              {tr('signIn', 'Sign in')}
            </Link>
            <Link data-page-guide="landing-register" data-testid="header-start" href="/register" className={`hidden h-9 items-center whitespace-nowrap rounded-lg px-4 text-sm font-semibold sm:inline-flex ${PRIMARY_COLORS} ${FOCUS_ON_DARK}`}>
              {tr('startFree', 'Start free')}
            </Link>
          </div>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className="outline-none">
      {/* ── Hero: dark in both themes (only "Start free" follows the theme). Exactly one
             screen tall (100svh, header included) on desktop and on short phones; sizes follow
             both the width and the height of the screen, so nothing is pushed out. On phones and
             tablets at least 600 px tall it grows to hold the whole video slider (decision
             2026-12-22), so no phone is ever cut off by its edge. ── */}
      <section
        aria-labelledby="landing-title"
        data-testid="landing-hero"
        className="relative h-[100svh] overflow-hidden max-lg:[@media(min-height:600px)]:h-auto max-lg:[@media(min-height:600px)]:min-h-[100svh] max-lg:[@media(min-height:600px)]:pb-10 bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_47%,#7c3aed_100%)] pt-16 text-white"
      >
        <div aria-hidden="true" className="absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(255,255,255,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.12)_1px,transparent_1px)] [background-size:48px_48px]" />
        <DemoEndedNotice />
        {/* Below lg a column: centred on short screens; from 600 px tall the content goes to the
            top with the slider under it. From lg the two-column grid, the slider on the right. */}
        <div className={`${CONTAINER} relative flex h-full flex-col justify-center py-[clamp(0.75rem,3svh,2.5rem)] max-lg:[@media(min-height:600px)]:justify-start lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-14`}>
          <div data-page-guide="landing-actions" className="min-w-0 shrink-0">
            {/* Left-aligned with the headline; grows with the screen width (capped by its height). */}
            <GlobeLogo className="w-[clamp(3rem,min(15vw,11svh),4.5rem)] drop-shadow-2xl lg:w-[clamp(4rem,min(10vw,14svh),7rem)]" />
            {/* Preview (landing review 2026-12-24): a label that names the product before the headline. */}
            <p className="mt-[clamp(0.5rem,2svh,1.25rem)] inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[clamp(0.7rem,3.2vw,0.85rem)] font-semibold text-white backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
              {tr('heroEyebrow', 'Your business website and social shop')}
            </p>
            <h1 id="landing-title" className="mt-[clamp(0.5rem,2svh,1.25rem)] text-balance text-[clamp(1.5rem,min(8.5vw,7svh),4.25rem)] lg:text-[clamp(1.5rem,min(4.8vw,7svh),3.5rem)] font-extrabold leading-[1.08] tracking-tight">
              <span className="block">{tr('heroBuild', 'Build it.')}</span>{' '}
              <span className="block">{tr('heroConnect', 'Connect & share it.')}</span>{' '}
              <span className="block"><span className="underline decoration-white/45 decoration-[0.09em] underline-offset-[0.14em]">{tr('heroSell', 'Buy or sell it.')}</span></span>
            </h1>
            <p className="mt-[clamp(0.5rem,2.2svh,1.5rem)] max-w-xl text-[clamp(0.95rem,min(4.2vw,2.4svh),1.25rem)] leading-relaxed text-white/85 [@media(max-height:419px)]:hidden">
              {/* The owner's line (decision 2026-12-24), typed out once per visit. */}
              <TypeLine text={tr('heroTwoSkills', 'Two skills you already have, posting photos and writing, are all you need to build your business website, change any part of it, and run your business through your network.')} />
            </p>
            <div className="mt-[clamp(0.75rem,3.5svh,2.25rem)] flex flex-wrap items-center gap-3">
              {/* Preview: two doors, one for sellers and one for buyers (landing review 2026-12-24). */}
              <Link href="/register" data-testid="hero-start" className={PRIMARY}>
                {tr('startSelling', 'Start selling free')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/marketplace" data-testid="hero-shop" className={OUTLINE}>
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                {tr('shopNear', 'Shop near you')}
              </Link>
            </div>
            <ul className="mt-[clamp(0.5rem,2svh,1.25rem)] flex flex-wrap gap-x-4 gap-y-1 text-[clamp(0.75rem,3.4vw,0.875rem)] font-medium text-white [@media(max-height:500px)]:hidden">
              {[
                tr('proofFree', 'Free to start'),
                tr('proofPaid', 'Paid straight to you by Telebirr or bank'),
                tr('proofLocal', 'Made in Addis Ababa'),
              ].map((label) => (
                <li key={label} className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />{label}</li>
              ))}
            </ul>
            <div className="mt-[clamp(0.25rem,1.5svh,1rem)] flex flex-wrap items-center gap-x-5">
              <TryDemoButton className={`inline-flex min-h-11 items-center [@media(max-height:500px)]:min-h-0 gap-1.5 rounded-md text-sm font-medium text-white/90 underline underline-offset-4 hover:text-white disabled:cursor-wait ${FOCUS_ON_DARK}`} label={tr('tryDemoLink', 'Try the demo')} />
              <Link data-page-guide="landing-guest" href="/feed" className={`inline-flex min-h-11 items-center [@media(max-height:500px)]:min-h-0 gap-1.5 rounded-md text-sm font-medium text-white/90 underline-offset-4 hover:text-white hover:underline ${FOCUS_ON_DARK}`}>
                {tr('exploreLink', 'Or explore as a guest')}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              {/* Short phones (500–599 px tall): the videos sit below the hero, so the first one is
                  offered here too. Hidden from 600 px tall, where the slider's title carries it, and on
                  a screen 500 px tall or less (a phone held sideways), where there is no room. */}
              <PromoGuide variant="link" className="lg:hidden [@media(max-height:500px)]:hidden max-lg:[@media(min-height:600px)]:hidden" cta />
            </div>
          </div>

          {/* Phones and tablets at least 600 px tall: the video slider, under the actions. */}
          <VideoSlider tr={tr} />

          {/* Desktop: the video slider, its phone sized by the screen height so the hero fits one screen. */}
          <div className="hidden lg:block" data-testid="hero-media">
            <VideoSlider tr={tr} desktop />
          </div>
        </div>
      </section>

      {/* ── Short phones (under 600 px tall): the videos as a list, right under the hero ── */}
      <section aria-label={tr('watch', 'Watch')} className="border-b border-border bg-card py-12 lg:hidden max-lg:[@media(min-height:600px)]:hidden" data-testid="landing-media-mobile">
        <div className={`${CONTAINER} mx-auto max-w-sm`}>
          <HeroMedia tr={tr} />
        </div>
      </section>

      {/* ── Preview: what you can build (demo showrooms) and a door for buyers ── */}
      <section aria-labelledby="landing-demos" className="bg-background py-16 sm:py-20" data-testid="landing-demos">
        <div className={CONTAINER}>
          <div className="max-w-2xl">
            <p className={`${EYEBROW} text-primary`}>{tr('demosEyebrow', 'See what you can build')}</p>
            <h2 id="landing-demos" className={`mt-3 ${H2}`}>{tr('demosTitle', 'A real website for your business, ready in minutes.')}</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{tr('demosLead', 'Pick a template, add your photos and prices, and share the link. Customers order, book and message you right on the page.')}</p>
          </div>
          <ul className="-mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0">
            {DEMOS.map(({ key, name, kind, Icon, band, items, action }) => (
              <li key={key} className="w-[78%] shrink-0 snap-start overflow-hidden rounded-2xl border md:w-auto border-border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className={`relative h-28 bg-gradient-to-br ${band} p-4 text-white`}>
                  <span className="absolute right-3 top-3 rounded-full bg-black/40 px-2 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide">{tr('demoBadge', 'Demo')}</span>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 backdrop-blur"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                  <p className="mt-2 text-lg font-bold leading-tight">{name}</p>
                </div>
                <div className="p-4">
                  <p className="text-sm text-muted-foreground">{tr(`demos.${key}.kind`, kind)}</p>
                  <ul className="mt-3 divide-y divide-border text-sm">
                    {items.map(([item, price]) => (
                      <li key={item} className="flex items-center justify-between py-2">
                        <span>{item}</span>
                        <span className="font-semibold">{price} {tr('birr', 'Birr')}</span>
                      </li>
                    ))}
                  </ul>
                  <span aria-hidden="true" className="mt-3 flex h-10 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">{tr(`demos.${key}.action`, action)}</span>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted-foreground">{tr('demosNote', 'Demo businesses made from our templates, shown as an example.')}{' '}
            <Link href="/register" className="font-semibold text-primary underline-offset-4 hover:underline">{tr('demosCta', 'Build yours free')}</Link>
          </p>

          <div className="mt-12 rounded-2xl border border-border bg-secondary p-6 sm:flex sm:items-center sm:justify-between sm:gap-6">
            <div>
              <h3 className="text-lg font-semibold">{tr('buyTitle', 'Looking to buy?')}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{tr('buyLead', 'Find shops, food, rooms and services near you. No account needed to look.')}</p>
            </div>
            <ul className="mt-4 flex flex-wrap gap-2 sm:mt-0 sm:justify-end">
              {BUY_LINKS.map(({ href, label, Icon }) => (
                <li key={href}>
                  <Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold hover:border-primary hover:text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />{tr(`buy.${href.slice(1)}`, label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── More features: short clips, one group of features each (22 Dec 2026). It holds the
             clips the hero slider does not carry: Selling tools is the slider's 4th video and in the
             short-phone list (decision 2026-12-22, "Landing hero: a video slider"), so it is not
             repeated here; Try it first (22 Dec 2026), Safe and private and More kinds of business (24 Dec 2026) are. ── */}
      <section aria-labelledby="landing-more-features" className="border-b border-border bg-card py-12" data-testid="landing-more-features">
        <div className={`${CONTAINER} mx-auto max-w-sm`}>
          <h2 id="landing-more-features" className={`${EYEBROW} text-center text-muted-foreground`}>{tr('moreFeatures', 'More features')}</h2>
          <div className="mt-6 grid gap-2">
            <PromoGuide variant="row" video="try" cta />
            <PromoGuide variant="row" video="safe" cta />
            <PromoGuide variant="row" video="kinds" cta />
          </div>
        </div>
      </section>

      {/* ── Built for ── */}
      <section aria-labelledby="landing-audience" className="border-b border-border bg-card py-12">
        <div className={CONTAINER}>
          <h2 id="landing-audience" className={`${EYEBROW} text-center text-muted-foreground`}>
            {tr('builtFor', 'Built for every kind of organisation')}
          </h2>
          <ul data-page-guide="landing-stats" className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {AUDIENCES.map(({ key, title, desc, Icon }) => (
              <li key={key} className="flex flex-col items-center gap-2 rounded-xl px-2 py-3 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-subtle text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <span className="text-sm font-semibold">{tr(`audiences.${key}.title`, title)}</span>
                <span className="text-xs leading-5 text-muted-foreground">{tr(`audiences.${key}.desc`, desc)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── How it works ── */}
      <section aria-labelledby="landing-how" className="bg-background py-20 sm:py-24">
        <div className={CONTAINER}>
          <div className="max-w-2xl">
            <p className={`${EYEBROW} text-primary`}>{tr('howEyebrow', 'How it works')}</p>
            <h2 id="landing-how" className={`mt-3 ${H2}`}>{tr('howTitle', 'One app to build, connect, buy and sell.')}</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              {tr('howLead', 'Whether you are sharing your day or running a company, you use the same three steps, and everyone can reach everyone.')}
            </p>
          </div>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ key, title, desc, Icon }, i) => (
              <li key={key} className="relative rounded-2xl border border-border bg-card p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="text-sm font-semibold text-muted-foreground">{tr('stepLabel', 'Step')} {i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold">{tr(`steps.${key}.title`, title)}</h3>
                <p className="mt-2 text-base leading-7 text-muted-foreground">{tr(`steps.${key}.desc`, desc)}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-base text-muted-foreground">
            {tr('templatesNote', '{{n}} ready templates, one for each kind of business.').replace('{{n}}', String(templateCount))}{' '}
            <Link href="/register" className="font-semibold text-primary underline-offset-4 hover:underline">{tr('startBuilding', 'Start building')}</Link>
          </p>
        </div>
      </section>

      {/* ── Platform ── */}
      <section aria-labelledby="landing-platform" className="bg-secondary py-20 sm:py-24">
        <div className={CONTAINER}>
          <div className="max-w-2xl">
            <p className={`${EYEBROW} text-primary`}>{tr('platformEyebrow', 'One connected platform')}</p>
            <h2 id="landing-platform" className={`mt-3 ${H2}`}>{tr('platformTitle', 'Everything your business needs, connected.')}</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              {tr('platformLead', 'Your website, your customers and your orders live in one account, next to the social feed where people discover you.')}
            </p>
          </div>
          <div data-page-guide="landing-modules" className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map(({ key, title, desc, Icon }) => (
              <article key={key} className="flex gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:block sm:p-6">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <div>
                  <h3 className="text-lg font-semibold sm:mt-5">{tr(`modules.${key}.title`, title)}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground sm:mt-2 sm:text-base sm:leading-7">{tr(`modules.${key}.desc`, desc)}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── Trust ── */}
      <section aria-labelledby="landing-trust" className="bg-background py-20 sm:py-24">
        <div className={`${CONTAINER} grid gap-12 lg:grid-cols-2 lg:items-center`}>
          <div>
            <p className={`${EYEBROW} text-brand-secondary`}>{tr('trustEyebrow', 'Built for trust')}</p>
            <h2 id="landing-trust" className={`mt-3 ${H2}`}>{tr('trustTitle', 'From showroom to payment, in one place.')}</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              {tr('trustLead', 'Customers find you nearby, see your showroom, message you, pay you directly and leave a review once their order is complete.')}
            </p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {TRUST.map(({ key, title, Icon }) => (
                <li key={key} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold">
                  <Icon className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                  {tr(`trust.${key}`, title)}
                </li>
              ))}
            </ul>
          </div>
          <div aria-hidden="true" className="relative overflow-hidden rounded-3xl bg-inverse p-6 pt-12 shadow-2xl shadow-primary/20 sm:p-10">
            <span className="absolute left-6 top-4 z-10 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">{tr('dash.example', 'Example dashboard')}</span>
            <div className="absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(255,255,255,0.16)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.16)_1px,transparent_1px)] [background-size:36px_36px]" />
            <div className="relative mx-auto max-w-sm rounded-[2rem] bg-inverse/70 p-3 shadow-2xl ring-1 ring-white/20">
              <div className="rounded-[1.5rem] bg-card p-4 text-card-foreground">
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <BrandLogo size={40} className="h-10 w-10 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">Nodbusiness</p>
                      <p className="text-xs text-muted-foreground">{tr('dash.title', 'Business dashboard')}</p>
                    </div>
                  </div>
                  <LayoutGrid className="h-5 w-5 text-primary" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { Icon: Store, label: tr('dash.showroom', 'Showroom'), value: tr('dash.live', 'Live'), bg: 'bg-primary' },
                    { Icon: Package, label: tr('dash.orders', 'Orders'), value: '128', bg: 'bg-success' },
                    { Icon: MessageCircle, label: tr('dash.messages', 'Messages'), value: '12', bg: 'bg-brand-secondary' },
                    { Icon: Star, label: tr('dash.rating', 'Rating'), value: '4.8', bg: 'bg-inverse ring-1 ring-border' },
                  ].map(({ Icon, label, value, bg }) => (
                    <div key={label} className={`rounded-2xl p-4 text-white ${bg}`}>
                      <Icon className="mb-5 h-5 w-5" />
                      <p className="text-xs font-medium text-white">{label}</p>
                      <p className="text-lg font-bold">{value}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-2xl border border-border bg-background p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold">{tr('dash.tipTitle', 'New booking request')}</p>
                    <BedDouble className="h-5 w-5 text-brand-secondary" />
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">{tr('dash.tip', 'Deluxe room · 2 nights · confirm to hold the dates.')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Final call to action ── */}
      <section data-page-guide="landing-cta-section" aria-labelledby="landing-cta" className="bg-[linear-gradient(135deg,#1d4ed8_0%,#7c3aed_100%)] py-20 text-white sm:py-24">
        <div className={`${CONTAINER} text-center`}>
          <p className={`${EYEBROW} text-white/85`}>{tr('ctaEyebrow', 'Founding businesses')}</p>
          <h2 id="landing-cta" className={`mt-3 ${H2}`}>{tr('ctaFounding', 'Be one of the first businesses on Nodbusiness.')}</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-white/85">
            {tr('ctaLead', 'Build it in minutes, change it whenever you want, and sell to customers who find you.')}
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/register" className={ON_BLUE_PRIMARY}>
              {tr('startFree', 'Start free')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/login" className={ON_BLUE_OUTLINE}>{tr('signIn', 'Sign in')}</Link>
          </div>
        </div>
      </section>
      </main>

      {/* ── Footer ── */}
      <footer className="bg-inverse py-12 text-sm text-white/75">
        <div className={`${CONTAINER} grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]`}>
          <div>
            <Wordmark tone="dark" className="text-xl" />
            <p className="mt-3 max-w-xs leading-6">{tr('footerAbout', 'Business showrooms, social discovery and direct orders in one place.')}</p>
          </div>
          {[
            { key: 'product', title: 'Product', links: [['/marketplace', 'Marketplace'], ['/showrooms', 'Showrooms'], ['/businesses', 'Businesses']] },
            { key: 'account', title: 'Account', links: [['/login', 'Sign in'], ['/register', 'Create account'], ['/feed', 'Explore as guest']] },
            // Privacy is linked on its own: visitors look for it by that name (new-user audit NU-19).
            // Cookies and accessibility too: every public policy is one click from the landing page (re-audit F-064).
            { key: 'legal', title: 'Legal', links: [['/service-agreement?tab=privacy', 'Privacy policy'], ['/service-agreement?tab=terms', 'Terms of service'], ['/service-agreement?tab=cookies', 'Cookie policy'], ['/community-guidelines', 'Community guidelines'], ['/service-agreement?tab=refunds', 'Refund policy'],['/service-agreement?tab=accessibility', 'Accessibility'], ['/service-agreement', 'Service agreement']] },
          ].map((col) => (
            <nav key={col.key} aria-label={tr(`footer.${col.key}`, col.title)}>
              <p className="font-semibold text-white">{tr(`footer.${col.key}`, col.title)}</p>
              <ul className="mt-3 space-y-2">
                {col.links.map(([href, label]) => (
                  <li key={href}><Link href={href} className="hover:text-white hover:underline">{tr(`footer.links.${href.slice(1).replace(/\?tab=/, '-')}`, label)}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className={`${CONTAINER} mt-10 border-t border-white/10 pt-6 text-xs`}>
          <p>© {year} {LEGAL_NAME}. {tr('rights', 'All rights reserved.')}</p>
          {/* Who runs the site and how to reach them (re-audit F-064); lib/legalIdentity.ts is the one place to change it. */}
          <p className="mt-2">
            {LEGAL_NAME} · {LEGAL_ADDRESS} · {tr('contact', 'Contact')}:{' '}
            <a href={mailto('Nodbusiness enquiry')} className="hover:text-white hover:underline">{CONTACT_EMAIL}</a>
          </p>
        </div>
      </footer>
    </div>
  );
}
