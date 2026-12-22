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
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  BedDouble,
  Bot,
  Building2,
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
import '@/lib/english/landing';
import { HERO_SHOT, PROMO } from '@/lib/promoAssets';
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
  { key: 'direct', title: 'Direct payment to sellers', desc: '', Icon: CreditCard },
  { key: 'private', title: 'Private contact details', desc: '', Icon: Lock },
  { key: 'nearby', title: 'Nearby discovery', desc: '', Icon: MapPin },
];

/**
 * Phones and tablets at least 600 px tall (decision 2026-12-21, "Landing hero on phones: a phone
 * with the real app peeks from the bottom"): the hero's content sits at the top and a large phone
 * showing the real app rises from the bottom edge (HeroShot). 600 px includes real phones, whose
 * visible height in the browser is about 640–850 px. Shorter screens (small phones, phones held
 * sideways) keep the content centred with the small "Watch how it works" link.
 * The variant is `max-lg:[@media(min-height:600px)]:…`, written out in full in each class list,
 * because Tailwind only generates classes it finds written whole in the source.
 */
/**
 * The product shot: a large phone with a still of the real Business feed (HERO_SHOT), centred
 * and cut by the bottom of the hero, so it reads big and invites the scroll. "Watch how it works"
 * on it opens the full "Get started" video with its "Start free" panel. The picture is
 * decorative (the button carries the name); it is display:none where it does not fit.
 */
function HeroShot() {
  return (
    <div data-testid="hero-shot" className="relative hidden min-h-0 flex-1 max-lg:[@media(min-height:600px)]:block lg:hidden">
      <div className="absolute left-1/2 top-[clamp(1.25rem,4svh,2.25rem)] w-[min(72vw,18rem)] -translate-x-1/2 rounded-[2.5rem] bg-inverse p-[0.6rem] shadow-[0_30px_80px_-10px_rgba(0,0,0,0.55)] ring-1 ring-white/20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={HERO_SHOT.small.src}
          srcSet={`${HERO_SHOT.small.src} ${HERO_SHOT.small.width}w, ${HERO_SHOT.large.src} ${HERO_SHOT.large.width}w`}
          sizes="(min-width: 640px) 288px, 72vw"
          width={HERO_SHOT.large.width}
          height={HERO_SHOT.large.height}
          alt=""
          aria-hidden="true"
          // Lazy: browsers do not fetch a lazy image that is not displayed, so short phones, phones
          // held sideways and desktop never download it. Where it shows it is near the screen's
          // bottom edge and loads at once.
          loading="lazy"
          decoding="async"
          className="aspect-[9/16] w-full rounded-[1.9rem] object-cover object-top"
        />
        {/* Near the top of the phone, so it is on screen even where only a strip of the phone shows
            (an iPhone 14 in Safari shows about 100 px of it). */}
        <div className="absolute inset-x-0 top-[1.75rem] flex justify-center">
          <PromoGuide variant="pill" className="bg-inverse/70 shadow-lg shadow-black/30" cta />
        </div>
      </div>
    </div>
  );
}

/** The phone promo video and the two full videos (each downloaded only when its button is pressed). */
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
        <PromoGuide variant="row" onDark={onDark} className={onDark ? ROW_ON_DARK : undefined} meta={tr('guideLength', '3 min')} cta />
        <PromoGuide variant="row" onDark={onDark} className={onDark ? ROW_ON_DARK : undefined} video="builder" meta={tr('builderLength', '4 min')} cta />
        <PromoGuide variant="row" onDark={onDark} className={onDark ? ROW_ON_DARK : undefined} video="story" meta={tr('storyLength', '4 min')} cta />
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
      {/* ── Hero: exactly one screen tall (100svh, header included) on every device, and
             dark in both themes (only "Start free" follows the theme). Sizes follow both the
             width and the height of the screen, so nothing is pushed out; below lg the
             phone video moves to the next section. ── */}
      <section
        aria-labelledby="landing-title"
        data-testid="landing-hero"
        className="relative h-[100svh] overflow-hidden bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_47%,#7c3aed_100%)] pt-16 text-white"
      >
        <div aria-hidden="true" className="absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(255,255,255,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.12)_1px,transparent_1px)] [background-size:48px_48px]" />
        <DemoEndedNotice />
        {/* Below lg a column: centred on short screens; on tall phones the content goes to the
            top and the teaser fills the rest (decision 2026-12-21). From lg the two-column grid. */}
        <div className={`${CONTAINER} relative flex h-full flex-col justify-center py-[clamp(0.75rem,3svh,2.5rem)] max-lg:[@media(min-height:600px)]:justify-start lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-14`}>
          <div data-page-guide="landing-actions" className="min-w-0 shrink-0">
            {/* Left-aligned with the headline; grows with the screen width (capped by its height). */}
            <GlobeLogo className="w-[clamp(4.5rem,min(30vw,24svh),16rem)] drop-shadow-2xl" />
            <h1 id="landing-title" className="mt-[clamp(0.75rem,3svh,2rem)] text-balance text-[clamp(1.5rem,min(8.5vw,7svh),4.25rem)] font-extrabold leading-[1.08] tracking-tight">
              <span className="block">{tr('heroBuild', 'Build it.')}</span>{' '}
              <span className="block">{tr('heroConnect', 'Connect & share it.')}</span>{' '}
              <span className="block"><span className="underline decoration-white/45 decoration-[0.09em] underline-offset-[0.14em]">{tr('heroSell', 'Buy or sell it.')}</span></span>
            </h1>
            <p className="mt-[clamp(0.5rem,2.2svh,1.5rem)] max-w-xl text-[clamp(0.95rem,min(4.2vw,2.4svh),1.25rem)] leading-relaxed text-white/85 [@media(max-height:419px)]:hidden">
              {tr('heroLead', 'Share your moments, build your showroom, and buy or sell with anyone: people, creators and businesses, in one app.')}
            </p>
            <div className="mt-[clamp(0.75rem,3.5svh,2.25rem)] flex flex-wrap items-center gap-3">
              <Link href="/register" data-testid="hero-start" className={PRIMARY}>
                {tr('startFree', 'Start free')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <TryDemoButton className={OUTLINE} label={tr('tryDemoShort', 'Try demo')} />
            </div>
            <div className="mt-[clamp(0.25rem,1.5svh,1rem)] flex flex-wrap items-center gap-x-5">
              <Link data-page-guide="landing-guest" href="/feed" className={`inline-flex min-h-11 items-center [@media(max-height:500px)]:min-h-0 gap-1.5 rounded-md text-sm font-medium text-white/85 underline-offset-4 hover:text-white hover:underline ${FOCUS_ON_DARK}`}>
                {tr('exploreLink', 'Or explore as a guest')}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              {/* Phones and tablets: the videos sit below the hero, so the first one is offered here too.
                  Hidden from 600 px tall, where the phone with the real app (HeroShot) carries the same button.
                  Not on a short screen (a phone held sideways): the hero has no room for another row there. */}
              <PromoGuide variant="link" meta={tr('guideLength', '3 min')} className="lg:hidden [@media(max-height:500px)]:hidden max-lg:[@media(min-height:600px)]:hidden" cta />
            </div>
          </div>

          {/* Phones and tablets at least 600 px tall: the phone with the real app, under the buttons. */}
          <HeroShot />

          {/* Desktop: the phone video, sized by the screen height, with the two full videos under it. */}
          <div className="hidden lg:block" data-testid="hero-media">
            <HeroMedia tr={tr} onDark />
          </div>
        </div>
      </section>

      {/* ── Phones and tablets: the same videos, right under the hero ── */}
      <section aria-label={tr('watch', 'Watch')} className="border-b border-border bg-card py-12 lg:hidden" data-testid="landing-media-mobile">
        <div className={`${CONTAINER} mx-auto max-w-sm`}>
          <HeroMedia tr={tr} />
        </div>
      </section>

      {/* ── More features: short clips, one group of features each (22 Dec 2026) ── */}
      <section aria-labelledby="landing-more-features" className="border-b border-border bg-card py-12" data-testid="landing-more-features">
        <div className={`${CONTAINER} mx-auto max-w-sm sm:max-w-2xl`}>
          <h2 id="landing-more-features" className={`${EYEBROW} text-center text-muted-foreground`}>{tr('moreFeatures', 'More features')}</h2>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <PromoGuide variant="row" video="selling" meta={tr('sellingLength', '1 min')} cta />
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
              <article key={key} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-subtle text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <h3 className="mt-5 text-lg font-semibold">{tr(`modules.${key}.title`, title)}</h3>
                <p className="mt-2 text-base leading-7 text-muted-foreground">{tr(`modules.${key}.desc`, desc)}</p>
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
          <div aria-hidden="true" className="relative overflow-hidden rounded-3xl bg-inverse p-6 shadow-2xl shadow-primary/20 sm:p-10">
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
                      <p className="text-xs text-white/80">{label}</p>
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
          <h2 id="landing-cta" className={H2}>{tr('ctaTitle', 'Start your showroom today.')}</h2>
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
