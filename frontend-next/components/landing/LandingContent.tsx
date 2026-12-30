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
  ChevronDown,
  Pencil,
  Rss,
  Layers,
  ClipboardList,
  Wallet,
  Camera,
  ArrowRight,
  BedDouble,
  Building2,
  ChevronLeft,
  ChevronRight,
  Smartphone,
  Landmark,
  LayoutGrid,
  LayoutTemplate,
  Lock,
  MapPin,
  MessageCircle,
  Package,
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
// The header, the hero and the closing section are one colour, the logo's blue (#2563eb), in both
// themes (owner, 25 Dec 2026: "only consistent logo type blue", no mix of colours). Was dark navy
// with a blue glow (owner, 2026-11-14). So the main button is white with brand-blue text in both
// themes (bg-primary-foreground stays white; brand blue on white is 5.2:1).
const PRIMARY_COLORS = 'bg-primary-foreground text-brand-blue hover:bg-primary-foreground/90';
// Every CTA sits on a dark or blue background, so the focus outline is white in both themes.
const FOCUS_ON_DARK = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const CTA = `inline-flex h-[clamp(2.75rem,6svh,3rem)] items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-base font-semibold transition min-[360px]:px-6 ${FOCUS_ON_DARK}`;
const PRIMARY = `${CTA} shadow-lg shadow-black/20 ${PRIMARY_COLORS}`;
// The closing call to action sits on brand blue in both themes.
const ON_BLUE_PRIMARY = `${CTA} bg-primary-foreground text-brand-blue shadow-lg shadow-black/10 hover:bg-primary-foreground/90`;
const ON_BLUE_OUTLINE = `${CTA} border border-white/60 text-white hover:bg-black/15`;
// The hero's outline button: white on the dark hero in both themes.
/**
 * Questions a first-time seller or buyer asks before signing up (landing review 2026-12-24). Every
 * answer is a documented fact: no commission and no money held (decision 2026-10-16), the levels
 * and prices (decision 2026-12-23, lib/sectionPlanRequirement.ts), direct payment to the seller,
 * guest browsing, English and Amharic. Change an answer only when the decision changes.
 */
const FAQ = [
  { key: 'free', q: 'Is Nodbusiness free?', a: 'Yes. Every account can run one business on the Free level, with a website, products and services, the feeds and messages. Premium (700 Birr a month) and Pro (1,500 Birr a month) add more kinds of website sections. A year costs the same as 10 months.' },
  { key: 'commission', q: 'Does Nodbusiness take a cut of my sales?', a: 'No. There is no commission on sales. Customers pay you directly, and Nodbusiness never holds the money.' },
  // No payment provider or bank is named on the landing page (owner, 25 Dec 2026): the answer says how it works.
  { key: 'pay2', q: 'How do customers pay me?', a: 'Straight to you, by the payment method you share with your customers. You confirm the payment in your orders, and the customer can review you once the order is complete.' },
  { key: 'skills', q: 'Do I need to know design or code?', a: 'No. Start from a ready template and change the words, prices and photos right on the page. If you can post a photo, you can build your website.' },
  { key: 'guests', q: 'Can customers find me without an account?', a: 'Yes. Anyone can look through the marketplace, the showroom websites and the Business feed as a guest, and shops near them come first.' },
  { key: 'amharic', q: 'Does it work in Amharic?', a: 'Yes. The app works in English and Amharic. Switch with the EN / አማ button at the top of the page.' },
  { key: 'who', q: 'Who is behind Nodbusiness?', a: 'Nodbusiness is built in Addis Ababa, Ethiopia. Write to us any time, in English or Amharic.' },
] as const;

/** A promo clip as a text link on a light section (PromoGuide's link variant is made for the dark hero). */
const CLIP_LINK = 'text-primary hover:text-primary focus-visible:outline-primary font-semibold [&_svg]:h-4 [&_svg]:w-4';
const OUTLINE = `${CTA} border border-white/60 text-white hover:bg-black/15 disabled:cursor-wait disabled:opacity-70`;
// The "Watch" rows on the dark hero: glass in both themes (under the hero they follow the theme).
const ROW_ON_DARK = 'border-white/20 bg-white/10 text-white shadow-none backdrop-blur hover:bg-white/20 focus-visible:ring-white';

type Item = { key: string; title: string; desc: string; Icon: LucideIcon };

/**
 * Preview (landing review 2026-12-24): three demo showrooms drawn from the templates, so a visitor
 * sees the result before signing up. They are labelled "Demo"; no business, price or review here
 * is presented as real.
 */
const DEMOS = [
  { key: 'cafe', photo: 'cafe', name: 'Bunna Corner Café', kind: 'Café · Menu and orders', items: [['Macchiato', '60'], ['Black coffee', '45'], ['Chechebsa', '180']] },
  { key: 'hotel', photo: 'guesthouse', name: 'Entoto View Guesthouse', kind: 'Hotel · Rooms and bookings', items: [['Single room', '2,400'], ['Double room', '3,600'], ['Family room', '5,200']] },
  // A service, not only products (owner, 25 Dec 2026). Was the 'boutique' fashion shop (photo 'fashion', still in public/landing/).
  { key: 'salon', photo: 'salon', name: 'Selam Hair Studio', kind: 'Salon · Services and bookings', items: [['Wash and blow-dry', '350'], ['Box braids', '1,200'], ['Colour', '900']] },
] as const;

/**
 * The demos' photos are the templates' own sample photos (Unsplash licence), copied into
 * public/landing/ so a visitor's browser never contacts a third party on this page.
 * The photographers are credited by name (lib/samplePhotoCredits.ts holds the same names); the
 * licence does not require naming the photo site, and no other platform is named on the landing
 * page (owner, 25 Dec 2026). The salon photo is the Hair Salon template's, by Adam Winger.
 */
const DEMO_PHOTO_CREDITS = ['Daniel Lincoln', 'visualsofdana', 'Adam Winger'] as const;
const demoPhoto = (photo: string, width: 480 | 800) => `/landing/demo-${photo}-${width}.webp`;
/**
 * A 20 × 15 copy of each photo, inline (under 250 bytes), shown blurred until the photo arrives,
 * so a card never looks empty or broken on a slow connection (landing review 2026-12-24).
 */
const DEMO_BLUR: Record<string, string> = {
  cafe: 'data:image/webp;base64,UklGRnYAAABXRUJQVlA4IGoAAAAwBACdASoUAA8APu1iqU2ppaOiMAgBMB2JZQDG9CHw5V1Xv32GEo0ttgAA/uTIo3UGKQRMASS4G//4cLw845sdCw8SpMytO/kD3inh7ypc3vGiZpcX6NKTl4pjnLkkZksDrPouw8tC76AA',
  guesthouse: 'data:image/webp;base64,UklGRp4AAABXRUJQVlA4IJIAAAAQBACdASoUAA8APu1iqU2ppaOiMAgBMB2JZgCdMoAC5C7MeDWWOWWJgAD+TRMIOyNFo51TGk7wpUi2z0gFEWbQdMP5Yaxjpgrpc06DfLZJg8XhJsYTKICfs5vdQEtYtvSRlOj314iIj/7qWEuPRobP+tRaQtULHHa4amR3/skSBzcDkM5QGNJKvGq0n2vL46gAAA==',
  salon: 'data:image/webp;base64,UklGRqYAAABXRUJQVlA4IJoAAACQBACdASoUAA8APu1iqU2ppaOiMAgBMB2JZgC06dwLgxbaPcOngQzpHEQYWkAA/raQwvWq4NOMi5QU0H6bfQe3rtDrXWyBXAOOIYtZTeK1ytE2zrmeXM8ba5nZ6cXLqupL1ds4ga5UprHcIfBbfWP9RXQFl98Sh41OstNIulJtD87iGnA722vuYboNoMNJmBbFrUMynd8T4gAA',
  fashion: 'data:image/webp;base64,UklGRpwAAABXRUJQVlA4IJAAAADQAwCdASoUAA8APu1iqU2ppaOiMAgBMB2JYgDA3CPxYUSJIAiJJkQA/o4hvJer6TS54VztYa0oLlsea4VXYTvmrTUTb3/1uoj+dZtm8o/ct0RUJ0hW7h0uRQJ2TTwabmZTOZptCY/kC93t7t6wplK9jVmDeqzBb6TQ2nPgnw4td7Qt6lqgr8UDWFYtDLDUAAA=',
};

/**
 * Proof placeholders (landing review 2026-12-24): where real reviews and numbers go once they
 * exist. Never shown on the live site: only on Vercel preview builds, or a local build with
 * NEXT_PUBLIC_LANDING_PROOF_PREVIEW=1. No review or number here is presented as real.
 */
const SHOW_PROOF_PLACEHOLDERS =
  process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview' || process.env.NEXT_PUBLIC_LANDING_PROOF_PREVIEW === '1';

const BUY_LINKS = [
  { href: '/marketplace', label: 'Marketplace', Icon: ShoppingBag },
  { href: '/nearby', label: 'Near you', Icon: MapPin, key: 'nearby2' },
  { href: '/showrooms', label: 'Showroom websites', Icon: Store },
  { href: '/businesses', label: 'Services & offices', Icon: BedDouble, key: 'businesses2' },
] as const;

const AUDIENCES: Item[] = [
  // Everyone, not only sellers of products (owner, 25 Dec 2026): people with a CV or portfolio
  // first, then products, services, companies and government offices.
  { key: 'people2', title: 'People & creators', desc: 'A CV, a portfolio or a page of your work', Icon: Users },
  { key: 'shops', title: 'Shops & restaurants', desc: 'Menus, products and orders', Icon: Store },
  { key: 'hotels2', title: 'Services & hotels', desc: 'Bookings, appointments and prices', Icon: BedDouble },
  { key: 'companies', title: 'Companies', desc: 'Teams, branches and catalogues', Icon: Building2 },
  { key: 'government', title: 'Government offices', desc: 'Services, hours and contacts', Icon: Landmark },
];

/**
 * "Everything in one app" (owner, 25 Dec 2026, "Preview it"): the app's main features, which
 * together explain the hero line. It replaces three sections that repeated each other: "Selling
 * in chats?" (a comparison with other platforms: the landing page names none), the "Build it /
 * Connect & share it / Buy or sell it" steps and the "In every account" list. Their translations
 * are kept. Every card is a feature that exists:
 * - from a post: templates or from scratch, edited right on the page (the builder video);
 * - live for followers: the first publish posts the site in followers' feeds and notifies them
 *   (backend routes/showrooms.ts, announceShowroomPublished);
 * - orders and bookings with the payment the seller confirms; money paid straight to the seller
 *   and never held (decision 2026-10-16); reviews once an order is complete.
 */
const FEATURES: Item[] = [
  { key: 'post', title: 'Your website from a post', desc: 'Post photos and write a few words, and your website is ready, from a template or from scratch.', Icon: Camera },
  { key: 'live', title: 'Live for your followers', desc: 'Publish once and it appears in your followers\' feed.', Icon: Rss },
  { key: 'edit', title: 'Change it any time', desc: 'Edit words, prices and photos right on the page, and it updates live.', Icon: Pencil },
  { key: 'offer', title: 'Offer anything', desc: 'Products, services, bookings, or simply your CV.', Icon: LayoutTemplate },
  { key: 'feeds', title: 'Two feeds', desc: 'The Social feed for friends, the Business feed for what is around you.', Icon: Layers },
  { key: 'orders', title: 'Orders and bookings', desc: 'Every order and booking in one list, with the payments you confirmed.', Icon: ClipboardList },
  { key: 'paid', title: 'Paid straight to you', desc: 'Customers pay you directly. Nodbusiness never holds the money.', Icon: Wallet },
  { key: 'chat', title: 'Chat and reviews', desc: 'Talk before and after, and get reviews once an order is complete.', Icon: MessageCircle },
];

const TRUST: Item[] = [
  { key: 'reviews', title: 'Verified customer reviews', desc: '', Icon: Star },
  { key: 'directPay2', title: 'Paid straight to the seller', desc: '', Icon: Smartphone },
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

/**
 * The line under the headline, shown whole from the first paint (so it never delays the page's
 * largest paint), with a cursor that blinks three times and then goes (WCAG 2.2.2: no motion
 * past 5 s). With reduced motion there is no cursor. It takes no room and is drawn as a shadow, which
 * never counts as overflow: where the text filled its line, the cursor had a line of its own, and the
 * page jumped when it went.
 */
function HeroLine({ text }: { text: string }) {
  const [caret, setCaret] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setCaret(false), 3800);
    return () => clearTimeout(timer);
  }, []);
  return (
    <span data-testid="hero-type">
      {text}
      {caret && <span aria-hidden="true" className="-ml-[0.08em] inline-block h-[1.05em] w-[0.08em] translate-y-[0.15em] shadow-[calc(0.25rem+0.08em)_0_0_white] animate-caret-blink motion-reduce:hidden" />}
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
      // On the logo blue the desktop pill has no see-through fill: white text keeps 5.2:1 (owner, 25 Dec 2026).
      className={desktop ? 'whitespace-nowrap bg-transparent ring-white hover:bg-black/15' : 'whitespace-nowrap bg-inverse/75 pr-4 text-[0.8rem] shadow-lg shadow-black/30 min-[360px]:pr-5 min-[360px]:text-sm'}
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
          description={tr('videoDescription', 'How Nodbusiness works, as an animation: a person shares a photo on the Social feed, builds a website from a template or from sections by adding photos, pasting links and filling forms, publishes it to the Business feed, and customers order, message and pay them directly.')}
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
      {/* The header is the footer's colour, bg-inverse (owner, 25 Dec 2026), so the page opens and
          closes with the same bar; the hero and the closing section stay the logo blue. */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-inverse text-white">
        <nav data-page-guide="landing-nav" aria-label={tr('navLabel', 'Main')} className={`${CONTAINER} flex h-16 items-center justify-between gap-2`}>
          <Link href="/landing" className={`shrink-0 rounded-md ${FOCUS_ON_DARK}`}>
            <Wordmark tone="dark" className="text-[clamp(0.9rem,4.4vw,1.05rem)] min-[360px]:text-lg sm:text-2xl" />
          </Link>
          {/* Below 360 px: tighter spacing so the header keeps room to spare on every phone. */}
          <div className="flex min-w-0 items-center gap-1 min-[360px]:gap-1.5 sm:gap-2">
            <LandingPreferences />
            <Link data-page-guide="landing-signin" href="/login" className={`inline-flex h-9 items-center whitespace-nowrap rounded-lg px-2 text-sm font-semibold transition hover:bg-black/15 min-[360px]:px-2.5 sm:px-3 ${FOCUS_ON_DARK}`}>
              {tr('signIn', 'Sign in')}
            </Link>
            <Link data-page-guide="landing-register" data-testid="header-start" href="/register" className={`hidden h-9 items-center whitespace-nowrap rounded-lg px-4 text-sm font-semibold sm:inline-flex ${PRIMARY_COLORS} ${FOCUS_ON_DARK}`}>
              {tr('tryFree', 'Try it free')}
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
        className="relative h-[100svh] overflow-hidden max-lg:[@media(min-height:600px)]:h-auto max-lg:[@media(min-height:600px)]:min-h-[100svh] max-lg:[@media(min-height:600px)]:pb-10 bg-brand-blue pt-16 text-white"
      >
        <DemoEndedNotice />
        {/* Below lg a column: centred on short screens; from 600 px tall the content goes to the
            top with the slider under it. From lg the two-column grid, the slider on the right. */}
        <div className={`${CONTAINER} relative flex h-full flex-col justify-center py-[clamp(0.75rem,3svh,2.5rem)] max-lg:[@media(min-height:600px)]:justify-start lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-14`}>
          <div className="min-w-0 shrink-0">
            {/* Left-aligned with the headline; grows with the screen width (capped by its height). */}
            <GlobeLogo className="w-[clamp(3rem,min(15vw,11svh),4.5rem)] drop-shadow-2xl lg:w-[clamp(4rem,min(10vw,14svh),7rem)]" />
            {/* What the product is, with no border (owner, 25 Dec 2026: "Social business network"). */}
            <p className="mt-[clamp(0.5rem,2svh,1.25rem)] text-[clamp(0.8rem,3.6vw,0.95rem)] font-semibold text-white [@media(max-height:599px)]:hidden">
              {tr('heroEyebrowNet', 'Social business network')}
            </p>
            <h1 id="landing-title" className="mt-[clamp(0.5rem,2svh,1.25rem)] text-balance text-[clamp(1.5rem,min(8.5vw,7svh),4.25rem)] lg:text-[clamp(1.5rem,min(4.8vw,7svh),3.5rem)] font-extrabold leading-[1.08] tracking-tight">
              {/* Option A (owner, 25 Dec 2026, "Preview option A"): the unique part in five seconds, a
                  website built with social media skills. Was "Build it. Connect & share it. Buy or sell it."
                  (heroBuild, heroConnect, heroSell: kept in the translations). */}
              <span className="block">{tr('heroPostPhoto', 'Post a photo.')}</span>{' '}
              <span className="block"><span className="underline decoration-white/45 decoration-[0.09em] underline-offset-[0.14em]">{tr('heroGetWebsite', 'Get a website.')}</span></span>
            </h1>
            <p className="mt-[clamp(0.5rem,2.2svh,1.5rem)] max-w-xl text-[clamp(0.95rem,min(4.2vw,2.4svh),1.25rem)] leading-relaxed text-white [@media(max-height:599px)]:leading-snug [@media(max-height:419px)]:hidden">
              {/* Both sides in one line (owner, 25 Dec 2026): it goes live to your followers
                  (routes/showrooms.ts: the first publish posts it in followers' feeds and notifies
                  them), you change it any time, and you buy too. Shown whole, with a short cursor. */}
              <HeroLine text={tr('heroLineC', 'Write a few words, and your website goes live in your followers\' feed. Change it any time. Offer your products and services and find what you need: here everyone gives and gets.')} />
            </p>
            {/* The idea as three steps (Option A). Hidden below 700 px tall, where the hero must fit one screen. */}
            <ol aria-label={tr('heroStepsLabel', 'How it works')} className="mt-[clamp(0.75rem,2.5svh,1.5rem)] flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-white [@media(max-height:699px)]:hidden">
              {[['post', 'Post photos and write'], ['live', 'It\'s live for your followers'], ['trade2', 'Offer and find']].map(([key, text], i) => (
                <li key={key} className="flex items-center gap-2">
                  <span aria-hidden="true" className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-brand-blue">{i + 1}</span>
                  {tr(`heroSteps.${key}`, text)}
                </li>
              ))}
            </ol>
            <div data-page-guide="landing-actions" className="mt-[clamp(0.75rem,3.5svh,2.25rem)] flex flex-wrap items-center gap-3 [@media(max-height:599px)]:gap-2">
              {/* Two doors, for everyone (owner, 25 Dec 2026): "Try it free", since not everyone sells
                  (a CV, a portfolio, an office page), and "Discover near you", since visitors look for
                  services and offices too, not only shops. */}
              <Link href="/register" data-testid="hero-start" className={PRIMARY}>
                {tr('tryFree', 'Try it free')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/nearby" data-testid="hero-shop" className={OUTLINE}>
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {tr('discoverNear', 'Discover near you')}
              </Link>
            </div>
            {/* Hidden on screens under 700 px tall (small phones), where it would push "explore as a
                guest" below the first screen; the button says "free" and the trust section repeats the rest. */}
            <p className="mt-[clamp(0.5rem,2svh,1.25rem)] text-[clamp(0.75rem,3.4vw,0.875rem)] text-white [@media(max-height:699px)]:hidden">
              {/* "Made in Addis Ababa" left out (owner, 25 Dec 2026: not necessary); proofLocal stays in the translations. */}
              {[tr('proofFree', 'Free to start'), tr('proofPaid2', 'Paid straight to you')].join(' · ')}
            </p>
            <div className="mt-[clamp(0.25rem,1.5svh,1rem)] flex flex-wrap items-center gap-x-5">
              <TryDemoButton className={`inline-flex min-h-11 items-center [@media(max-height:599px)]:min-h-9 [@media(max-height:500px)]:min-h-0 gap-1.5 rounded-md text-sm font-medium text-white underline underline-offset-4 disabled:cursor-wait ${FOCUS_ON_DARK}`} label={tr('seeDemoAccount', 'See a demo account')} />
              <Link data-page-guide="landing-guest" href="/feed" className={`inline-flex min-h-11 items-center [@media(max-height:599px)]:min-h-9 [@media(max-height:500px)]:min-h-0 gap-1.5 rounded-md text-sm font-medium text-white underline-offset-4 hover:underline ${FOCUS_ON_DARK}`}>
                {tr('exploreLink', 'Or explore as a guest')}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              {/* Short phones (500–599 px tall): the videos sit below the hero, so the first one is
                  offered here too. Hidden from 600 px tall, where the slider's title carries it, and on
                  a screen 500 px tall or less (a phone held sideways), where there is no room. */}
              <PromoGuide variant="link" className="lg:hidden [@media(max-height:599px)]:min-h-9 [@media(max-height:500px)]:hidden max-lg:[@media(min-height:600px)]:hidden" cta />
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

      {/* ── Everything in one app: the main features (owner, 25 Dec 2026). Replaces "Selling in
             chats?", the three steps and "In every account" (see FEATURES). ── */}
      <section aria-labelledby="landing-features" className="border-b border-border bg-card py-16 sm:py-24" data-testid="landing-features">
        <div className={CONTAINER}>
          <div className="max-w-2xl">
            <h2 id="landing-features" className={H2}>{tr('featuresTitle', 'Everything in one app.')}</h2>
            <p className="mt-3 text-lg leading-relaxed text-muted-foreground">{tr('featuresLead', 'If you can post on social media, you can do all of this.')}</p>
          </div>
          <ul className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ key, title, desc, Icon }) => (
              <li key={key} className="min-w-0">
                <span aria-hidden="true" className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
                <h3 className="mt-4 text-base font-semibold">{tr(`features.${key}.title`, title)}</h3>
                <p className="mt-1 text-base leading-7 text-muted-foreground">{tr(`features.${key}.desc`, desc)}</p>
              </li>
            ))}
          </ul>
          <p className="mt-10 text-base text-muted-foreground">
            {tr('templatesNote', '{{n}} ready templates, one for each kind of business.').replace('{{n}}', String(templateCount))}{' '}
            <Link href="/register" className="font-semibold text-primary underline-offset-4 hover:underline">{tr('startBuilding', 'Start building')}</Link>
          </p>
        </div>
      </section>

      {/* ── One app, two feeds: the Personal/Business switch, as stills of the real app
             (core concept audit, 2026-12-25). The stills are frames of the promo videos. ── */}
      <section aria-labelledby="landing-feeds" className="bg-background py-16 sm:py-24" data-testid="landing-feeds">
        <div className={`${CONTAINER} grid items-center gap-12 lg:grid-cols-2`}>
          <div>
            <h2 id="landing-feeds" className={H2}>{tr('feedsTitle', 'One app, two feeds.')}</h2>
            <p className="mt-3 text-lg font-semibold leading-relaxed">{tr('heroOneLine', 'Connect with friends, and discover, chat with, order from and book local businesses, paid straight to the seller.')}</p>
            <p className="mt-2 text-lg leading-relaxed text-muted-foreground">{tr('feedsLead', 'Share your day with friends in the Social feed. Switch once, and the Business feed shows the shops, food and rooms around you.')}</p>
            <ul className="mt-8 space-y-4">
              {[['discovery', 'Friends bring discovery.', 'What your friends share and follow is how you find new places.'],
                ['trust', 'Profiles and chats bring trust.', 'See who runs the shop, read reviews and ask before you buy.'],
                ['return', 'The community brings you back.', 'Your friends and your favourite shops are in the same app.']].map(([key, title, text]) => (
                <li key={key} className="border-l-2 border-primary pl-4">
                  <p className="font-semibold">{tr(`feeds.${key}.title`, title)}</p>
                  <p className="text-muted-foreground">{tr(`feeds.${key}.text`, text)}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-6">
            {/* Screens of the real app (owner, 25 Dec 2026): each shows the Social | Business switch
                with its own tab active. Until then these were promo-video frames
                (/promo/hero-start-…-poster.webp and HERO_SHOT), which stay in the repo. */}
            {[['personal', 'Social feed', '/landing/feed-social-360.webp', '/landing/feed-social-576.webp'],
              ['business', 'Business feed', '/landing/feed-business-360.webp', '/landing/feed-business-576.webp']].map(([key, label, small, large]) => (
              <figure key={key} className="min-w-0">
                <div className="overflow-hidden rounded-[1.5rem] border-4 border-hero-navy bg-hero-navy shadow-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={small} srcSet={`${small} 360w, ${large} 576w`} sizes="(min-width: 1024px) 260px, 45vw" alt={tr(`feeds.${key}.alt3`, key === 'personal' ? 'The app with the Social tab selected: a designer\'s photo post, its menu open to switch between his Personal Profile and his Business Profile' : 'The app with the Business tab selected: a clinic\'s contact strip, then a fashion house\'s products with Order buttons')} width={360} height={844} loading="lazy" decoding="async" className="h-auto w-full" />
                </div>
                <figcaption className="mt-3 text-center text-sm font-semibold">{tr(`feeds.${key}.${key === 'personal' ? 'label2' : 'label'}`, label)}</figcaption>
              </figure>
            ))}
            {/* The open menu in the Social screen (owner, 25 Dec 2026: show that people "can toggle easily"). */}
            <p className="col-span-2 text-center text-sm text-muted-foreground" data-testid="landing-feeds-toggle">{tr('feeds.toggleNote', 'On every post, switch between the person and their business in one tap.')}</p>
          </div>
        </div>
      </section>

      {/* ── Preview (landing redesign 2026-12-24): what you can build, with the templates' own
             sample photos, and a door for buyers ── */}
      <section aria-labelledby="landing-demos" className="bg-background py-16 sm:py-24" data-testid="landing-demos">
        <div className={CONTAINER}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 id="landing-demos" className={H2}>{tr('demosTitle3', 'Your website, ready in minutes.')}</h2>
              <p className="mt-3 text-lg leading-relaxed text-muted-foreground">{tr('heroTwoSkills', 'Two skills you already have, posting photos and writing, are all you need to build your business website, change any part of it, and run your business through your network.')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
              <Link href="/register" className="inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-primary underline-offset-4 hover:underline">
                {tr('demosCta', 'Build yours free')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              {/* The "Try it first" clip, where a visitor decides whether to try (landing review 2026-12-24). */}
              <PromoGuide variant="link" video="try" className={CLIP_LINK} cta />
            </div>
          </div>
          {/* Stacked on phones, three across from tablets (owner, 24 Dec 2026: "Preview stacked cards"):
              nothing is cut off or hidden behind a swipe. */}
          <ul aria-label={tr('demosRegion2', 'Demo websites')} className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-3 md:gap-6">
            {DEMOS.map(({ key, photo, name, kind, items }) => (
              <li key={key} className="flex min-w-0 gap-4 rounded-xl border border-border bg-card p-3 md:block md:border-0 md:bg-transparent md:p-0">
                <div className="relative aspect-square w-28 shrink-0 overflow-hidden rounded-lg bg-muted min-[400px]:w-32 md:aspect-[4/3] md:w-auto md:rounded-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={DEMO_BLUR[photo]} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover blur-lg" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={demoPhoto(photo, 800)} srcSet={`${demoPhoto(photo, 480)} 480w, ${demoPhoto(photo, 800)} 800w`} sizes="(min-width: 768px) 33vw, 128px" alt="" width={800} height={600} loading="lazy" decoding="async" className="relative h-full w-full object-cover" />
                  <span className="absolute left-2 top-2 rounded bg-card px-1.5 py-0.5 text-xs font-semibold text-foreground md:left-3 md:top-3">{tr('demoBadge', 'Demo')}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold md:mt-4 md:text-lg">{name}</h3>
                  <p className="text-sm text-muted-foreground">{tr(`demos.${key}.kind2`, kind)}</p>
                  <ul className="mt-2 space-y-1 text-sm md:mt-3 md:space-y-1.5">
                    {items.map(([item, price]) => (
                      <li key={item} className="flex justify-between gap-3"><span className="min-w-0 truncate text-muted-foreground">{item}</span><span className="shrink-0 font-medium tabular-nums">{price} {tr('birr', 'Birr')}</span></li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs text-muted-foreground">{tr('demosNote3', 'Demo businesses made from our templates.')} {tr('photosBy', 'Photos:')} {DEMO_PHOTO_CREDITS.join(', ')}.</p>

          <div className="mt-14 border-t border-border pt-10 sm:flex sm:items-center sm:justify-between sm:gap-8">
            <div>
              <h3 className="text-xl font-semibold">{tr('findTitle', 'Looking for something?')}</h3>
              <p className="mt-1 text-base text-muted-foreground">{tr('findLead', 'Find shops, food, rooms, services and offices near you, then order or book without an account. Pay the seller directly.')}</p>
              {/* "Track an order" (feature clip, 24 Dec 2026): a buyer's step, so it sits with the buyers' door. */}
              <PromoGuide variant="link" video="track" className={`mt-2 ${CLIP_LINK}`} cta />
            </div>
            <ul className="mt-5 flex flex-wrap gap-2 sm:mt-0 sm:justify-end">
              {BUY_LINKS.map(({ href, label, ...link }) => (
                <li key={href}>
                  <Link href={href} className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold hover:border-foreground">{tr(`buy.${'key' in link ? link.key : href.slice(1)}`, label)}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── Proof placeholders (preview builds only; SHOW_PROOF_PLACEHOLDERS): where real reviews
             and numbers go after launch. Filled only with real, consented data. ── */}
      {SHOW_PROOF_PLACEHOLDERS && (
        <section aria-labelledby="landing-proof" className="border-t border-border bg-background py-16 sm:py-20" data-testid="landing-proof">
          <div className={CONTAINER}>
            <p className="inline-block rounded border border-dashed border-warning px-2 py-1 text-xs font-semibold text-foreground">{tr('proofPlaceholder', 'Placeholder: real reviews and numbers after launch')}</p>
            <h2 id="landing-proof" className={`mt-4 ${H2}`}>{tr('proofTitle', 'What sellers say')}</h2>
            <dl className="mt-8 grid grid-cols-3 gap-4 border-y border-border py-6 text-center">
              {[tr('statBusinesses', 'Businesses'), tr('statOrders', 'Orders'), tr('statCities', 'Cities')].map((label) => (
                <div key={label}>
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-3xl font-bold tabular-nums text-muted-foreground">—</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-8 grid gap-6 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <li key={n} className="rounded-xl border border-dashed border-border p-6">
                  <div aria-hidden="true" className="space-y-2">
                    <div className="h-3 w-full rounded bg-muted" />
                    <div className="h-3 w-11/12 rounded bg-muted" />
                    <div className="h-3 w-2/3 rounded bg-muted" />
                  </div>
                  <p className="mt-5 text-sm font-semibold">{tr('proofSeller', 'Seller name, business, city')}</p>
                  <p className="text-xs text-muted-foreground">{tr('proofConsent', 'Shown only with the seller\'s written consent')}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── More features (22–24 Dec 2026) was a list of three clips; since the landing review of
             2026-12-24 each clip sits in the section about its subject: Try it first by the demo shops,
             More kinds of business under the business kinds, Safe and private in the trust section. ── */}
      {/* ── Built for ── */}
      <section aria-labelledby="landing-audience" className="border-b border-border bg-card py-12">
        <div className={CONTAINER}>
          <h2 id="landing-audience" className="text-center text-lg font-semibold">
            {tr('builtFor2', 'For every kind of business and organisation')}
          </h2>
          <ul data-page-guide="landing-stats" className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {AUDIENCES.map(({ key, title, desc, Icon }) => (
              <li key={key} className="flex flex-col items-center gap-2 rounded-xl px-2 py-3 text-center">
                <Icon className="h-6 w-6 text-foreground/70" aria-hidden="true" />
                <span className="text-sm font-semibold">{tr(`audiences.${key}.title`, title)}</span>
                <span className="text-xs leading-5 text-muted-foreground">{tr(`audiences.${key}.desc`, desc)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-center">
            <PromoGuide variant="link" video="kinds" className={CLIP_LINK} cta />
          </div>
        </div>
      </section>

      {/* ── How it works (the three steps) was here until 25 Dec 2026: the features section and the
             hero's three steps say it now. ── */}
      {/* ── Trust ── */}
      <section aria-labelledby="landing-trust" className="bg-background py-20 sm:py-24">
        <div className={`${CONTAINER} grid gap-12 lg:grid-cols-2 lg:items-center`}>
          <div>
            <h2 id="landing-trust" className={H2}>{tr('trustTitle', 'From showroom to payment, in one place.')}</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              {tr('trustLead', 'Customers find you nearby, see your showroom, message you, pay you directly and leave a review once their order is complete.')}
            </p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {TRUST.map(({ key, title, Icon }) => (
                <li key={key} className="flex items-center gap-3 text-base font-medium">
                  <Icon className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />
                  {tr(`trust.${key}`, title)}
                </li>
              ))}
            </ul>
            <PromoGuide variant="link" video="safe" className={`mt-4 ${CLIP_LINK}`} cta />
            {/* "In every account" (the six parts of an account) was here until 25 Dec 2026: the features section lists them now. */}
          </div>
          <div aria-hidden="true" className="relative overflow-hidden rounded-2xl bg-muted p-6 pt-12 sm:p-10">
            <span className="absolute left-6 top-4 z-10 text-xs font-semibold text-muted-foreground">{tr('dash.example', 'Example dashboard')}</span>
            <div className="relative mx-auto max-w-sm rounded-[2rem] bg-hero-navy p-3 shadow-xl">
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

      {/* ── Questions (landing review 2026-12-24) ── */}
      <section aria-labelledby="landing-faq" className="border-t border-border bg-background py-20 sm:py-24" data-testid="landing-faq">
        <div className={`${CONTAINER} grid gap-10 lg:grid-cols-[1fr_2fr]`}>
          <div>
            <h2 id="landing-faq" className={H2}>{tr('faqTitle', 'Questions before you start')}</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              {tr('faqLead', 'Something else? Write to us:')}{' '}
              <a href={mailto()} className="font-semibold text-primary underline underline-offset-4">{CONTACT_EMAIL}</a>
            </p>
          </div>
          <div className="divide-y divide-border border-y border-border">
            {FAQ.map(({ key, q, a }) => (
              <details key={key} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                  {tr(`faq.${key}.q`, q)}
                  <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                </summary>
                <p className="pb-5 pr-9 text-base leading-7 text-muted-foreground">{tr(`faq.${key}.a`, a)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final call to action ── */}
      <section aria-labelledby="landing-cta" className="bg-brand-blue py-20 text-white sm:py-24">
        <div className={`${CONTAINER} text-center`}>
          <p className="text-sm font-semibold text-white">{tr('ctaEyebrow2', 'Founding businesses')}</p>
          <h2 id="landing-cta" className={`mt-3 ${H2}`}>{tr('ctaFounding2', 'Be one of the first on Nodbusiness.')}</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-white">
            {tr('ctaLead2', 'Build your website in minutes, change it whenever you want, and reach the people who find you.')}
          </p>
          <div data-page-guide="landing-cta-section" className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/register" className={ON_BLUE_PRIMARY}>
              {tr('tryFree', 'Try it free')}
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
