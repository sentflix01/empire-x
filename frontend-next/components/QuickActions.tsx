'use client';
/**
 * The round "+" button above the AI Assistant, and its menu (owner, 30 Dec 2026;
 * DECISIONS 2026-12-30, "Quick actions button").
 *
 * An owner gets Add a product, Messages, Add business story, Products / Services
 * and View site (owner, 31 Dec 2026; Orders is in the top bar); someone without a
 * business gets Create a post, Add a story, New message and Start a business.
 * Both lists go from the shortest words to the longest (owner, 1 Jan 2027).
 * The Page guide is in the menu.
 *
 * The menu is a modal dialog, so the floating buttons step aside while it is
 * open (app/globals.css). Most entries are plain links: forms with unsaved
 * changes ask first (lib/useUnsavedWarning.ts).
 */
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { CircleFadingPlus, Globe, LayoutList, MessageCircle, Package, PenLine, Plus, RotateCcw, Store, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { AuthUser } from '@/lib/AuthContext';
import { fetchBusinessOverview, type BusinessOverview, type BusinessOverviewItem } from '@/lib/api/businessOverview';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { postStory, STORY_ADDED_EVENT } from '@/lib/postStory';
import { requestPageAction } from '@/lib/quickActions';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { useKnownUnreadChats } from '@/lib/useMessagesBadge';

interface Props {
  user: AuthUser;
  /** Size, and the place someone dragged the buttons to. */
  buttonStyle: React.CSSProperties;
  /** Where the AI Assistant button was dragged to; null in the starting place. */
  anchor: { x: number; y: number } | null;
  onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => void;
  /** True when the press that just ended moved the buttons instead of tapping. */
  wasDragged: () => boolean;
  /** The Page guide button, shown instead when the quick_actions flag is off. */
  fallback: React.ReactElement;
}

interface Action {
  key: string;
  icon: LucideIcon;
  label: string;
  /** A link; without it `run` does it here. */
  href?: string;
  /** Runs once the menu has closed. */
  after?: () => void;
  /** Runs inside the tap (the file picker needs that). */
  run?: () => void;
  /** Keeps the menu open. */
  stay?: boolean;
  badge?: number;
  /** Said after the label: what the badge counts. */
  note?: string;
}

const COIN = 'flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg';
const ROW = 'group relative flex min-h-12 max-w-full items-center gap-3 rounded-full text-start focus-visible:outline-none';
const WORDS = 'rounded-xl bg-foreground px-3.5 py-2 text-[15px] font-semibold leading-5 text-background group-hover:underline group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background';
const BADGE = 'absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs font-bold text-white';
const badgeText = (n: number) => (n > 9 ? '9+' : String(n));

/** How wide each label shows, in px; without a canvas, its number of letters. */
function widths(labels: string[]): number[] {
  const pen = document.createElement('canvas').getContext?.('2d');
  if (!pen) return labels.map((label) => label.length);
  pen.font = `600 15px ${getComputedStyle(document.body).fontFamily}`; // as WORDS
  return labels.map((label) => pen.measureText(label).width);
}
/** The entries' keys, shortest words first. */
function byWidth(actions: Action[]): string[] {
  const width = widths(actions.map((a) => a.label));
  return actions.map((a, i) => ({ key: a.key, width: width[i] })).sort((a, b) => a.width - b.width).map((a) => a.key);
}

/** What an owner is choosing from: the entries that depend on their businesses. */
type Choice = 'story' | 'list' | 'site';

const studioHref = (site: { id: string }, section?: string) =>
  `/showroom/create?edit=${encodeURIComponent(site.id)}${section ? `&section=${section}` : ''}`;
const planHref = (b: BusinessOverviewItem) => `/business/subscription?businessId=${encodeURIComponent(b.id)}`;
/** An older API does not say: the server then refuses with its own words. */
const canPostStory = (b: BusinessOverviewItem) => b.live !== false;
const servicesSites = (o: BusinessOverview) =>
  o.businesses.filter((b) => b.website && b.website_state !== 'taken_down' && b.website.section_types.includes('services'));

export default function QuickActions({ user, buttonStyle, anchor, onPointerDown, wasDragged, fallback }: Props) {
  const { t } = useTranslation();
  const on = useFeatureFlag('quick-actions', true);
  const storiesOn = useFeatureFlag('stories', true);
  const unread = useKnownUnreadChats(user.id);
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState<Choice | null>(null);
  const [overview, setOverview] = useState<BusinessOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  /** Set when the menu opens and kept while it is open, so an entry never moves under the finger. */
  const [order, setOrder] = useState<string[]>([]);
  const isOwner = user.has_business !== false && overview?.businesses.length !== 0;
  /** The business the chosen photo or video is for; null: a personal story. */
  const storyFor = useRef<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const storyFile = useRef<HTMLInputElement>(null);
  const afterClose = useRef<(() => void) | null>(null);
  const list = useRef<HTMLUListElement>(null);

  // What they sell and which websites they have. Asked again each time the menu opens; the last answer shows meanwhile.
  const asks = open && user.has_business !== false;
  useEffect(() => {
    if (!asks) return;
    let live = true;
    fetchBusinessOverview().then((o) => { if (live) { setOverview(o); setFailed(false); } }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [asks, attempt]);

  // Asked once ahead of time, so the first opening already has the right words in the right order.
  const warm = on && user.has_business !== false && !overview;
  useEffect(() => {
    if (!warm) return;
    let live = true;
    const timer = setTimeout(() => {
      fetchBusinessOverview().then((o) => { if (live) setOverview((now) => now ?? o); }, () => undefined); // opening the menu asks again
    }, 2000);
    return () => { live = false; clearTimeout(timer); };
  }, [warm]);

  // The list changed under the finger or the keyboard: focus goes to its first entry.
  const ready = overview !== null;
  useEffect(() => { if (choosing) list.current?.querySelector<HTMLElement>('a, button')?.focus(); }, [choosing, ready, failed]);

  if (!on) return fallback;

  const pickStory = (businessId: string | null) => { storyFor.current = businessId; storyFile.current?.click(); };
  const ask = (choice: Choice) => ({ run: () => setChoosing(choice), stay: true });

  /** One business and its story: the file picker, or its plan when nobody could see the story. */
  const storyOf = (b: BusinessOverviewItem, label: string, planLabel: string): Action => (canPostStory(b)
    ? { key: b.id, icon: CircleFadingPlus, label, run: () => pickStory(b.id) }
    : { key: b.id, icon: CircleFadingPlus, label: planLabel, href: planHref(b) });

  /** One business and its website, as visitors see it; or the step that is missing before they can. */
  const siteOf = (b: BusinessOverviewItem, named: boolean): Action => {
    const name = b.name;
    const site = b.website;
    if (!site) return { key: b.id, icon: Globe, label: named ? t('quickActions.noWebsiteYet', { name }) : t('myBusiness.makeWebsite'), href: '/showroom/create?step=3' };
    if (b.website_state === 'taken_down') return { key: b.id, icon: Globe, label: named ? t('quickActions.takenDownOf', { name }) : t('quickActions.takenDown'), href: `/showrooms/${encodeURIComponent(site.id)}` };
    if (b.website_state === 'draft') return { key: b.id, icon: Globe, label: named ? t('quickActions.draftOf', { name }) : t('quickActions.finishDraft'), href: studioHref(site) };
    const address = site.slug ? `/showroom/${encodeURIComponent(site.slug)}` : `/showrooms/${encodeURIComponent(site.id)}`;
    return { key: b.id, icon: Globe, label: named ? name : t('profile.viewSite'), href: `${address}?view=visitor` };
  };

  const productList: Action = { key: 'products', icon: Package, label: t('business.products'), href: '/business/inventory' };
  const servicesOf = (b: BusinessOverviewItem): Action => (
    { key: b.id, icon: LayoutList, label: t('quickActions.servicesOf', { name: b.name }), href: studioHref(b.website!, 'services') });

  /** Products, Services or both: what this owner has. Services are kept on the website, products in their own list. */
  const listAction = (): Action => {
    const base = { key: 'list', icon: LayoutList };
    if (!overview) return { ...base, label: t('quickActions.productsAndServices'), ...ask('list') };
    const services = servicesSites(overview);
    if (!services.length) return { ...base, label: t('business.products'), href: '/business/inventory' };
    if (overview.products !== 0) return { ...base, label: t('quickActions.productsAndServices'), ...ask('list') };
    return services.length === 1
      ? { ...base, label: t('quickActions.services'), href: studioHref(services[0].website!, 'services') }
      : { ...base, label: t('quickActions.services'), ...ask('list') };
  };

  const unreadWords = t('quickActions.unread', { count: unread }).replace(String(unread), badgeText(unread));
  const ownerActions = (): Action[] => {
    const only = overview?.businesses.length === 1 ? overview.businesses[0] : null;
    return [
      { key: 'product', icon: Package, label: t('myBusiness.addProduct'), href: '/products/create' },
      { key: 'message', icon: MessageCircle, label: t('nav.messages'), href: '/messages', badge: unread, note: unread ? unreadWords : undefined },
      ...(!storiesOn ? [] : only
        ? [{ ...storyOf(only, t('quickActions.addBusinessStory'), t('quickActions.storyNeedsPlan')), key: 'story' }]
        : [{ key: 'story', icon: CircleFadingPlus, label: t('quickActions.addBusinessStory'), ...ask('story') }]),
      listAction(),
      only ? { ...siteOf(only, false), key: 'site' } : { key: 'site', icon: Globe, label: t('profile.viewSite'), ...ask('site') },
    ];
  };

  const choices = (choice: Choice): Action[] => {
    if (!overview) return failed ? [{ key: 'retry', icon: RotateCcw, label: t('common.retry'), run: () => { setFailed(false); setAttempt((n) => n + 1); }, stay: true }] : [];
    if (choice === 'story') return overview.businesses.map((b) => storyOf(b, b.name, t('quickActions.nameNeedsPlan', { name: b.name })));
    if (choice === 'site') return overview.businesses.map((b) => siteOf(b, true));
    return [...(overview.products !== 0 ? [productList] : []), ...servicesSites(overview).map(servicesOf)];
  };
  const choiceTitle = choosing && !overview ? t(failed ? 'quickActions.loadFailed' : 'quickActions.loading')
    : choosing === 'list' && overview?.products !== 0 ? t('quickActions.productsOrServices') : t('quickActions.whichBusiness');

  const main: Action[] = isOwner ? ownerActions()
    : [
      { key: 'post', icon: PenLine, label: t('quickActions.createPost'), href: '/feed', after: () => requestPageAction('post') },
      ...(storiesOn ? [{ key: 'story', icon: CircleFadingPlus, label: t('quickActions.addStory'), run: () => pickStory(null) }] : []),
      { key: 'message', icon: MessageCircle, label: t('messages.newMessageLabel'), href: '/messages', after: () => requestPageAction('message') },
      { key: 'start', icon: Store, label: t('myBusiness.start'), href: '/business/create' },
    ];
  const inOrder = () => {
    const keys = main.every((a) => order.includes(a.key)) ? order : byWidth(main); // another list than the menu opened with
    return [...main].sort((a, b) => keys.indexOf(a.key) - keys.indexOf(b.key));
  };
  // A list of businesses keeps its own order: sorted by length, a name would be hard to find.
  const actions = !open ? [] : isOwner && choosing ? choices(choosing) : inOrder();

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next) { setOrder(byWidth(main)); setChoosing(null); setFailed(false); }
  };
  const close = (after?: () => void) => { afterClose.current = after ?? null; setOpen(false); };
  const choose = (action: Action) => {
    action.run?.();
    if (!action.stay) close(action.after);
  };

  const addStory = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const note = toast.loading(t('quickActions.addingStory'));
    try {
      await postStory(file, storyFor.current);
      window.dispatchEvent(new Event(STORY_ADDED_EVENT));
      toast.success(t('quickActions.storyAdded'), { id: note });
    } catch (error) {
      toast.error(apiErrorMessage(error, t('quickActions.storyFailed')), { id: note });
    }
  };

  // The menu grows up from the AI Assistant's place. It opens towards the wider side of the screen,
  // and is pushed down as far as a low screen needs (a phone on its side), where the list scrolls and ✕ stays.
  const width = typeof window === 'undefined' ? 0 : window.innerWidth;
  const height = typeof window === 'undefined' ? 0 : window.innerHeight;
  const onLeft = anchor !== null && anchor.x + 28 < width / 2;
  const tall = actions.length * 56 + 80;
  const place = {
    bottom: `max(0px, min(var(--menu-bottom), calc(100dvh - ${tall}px)))`,
    ...(anchor ? { '--menu-bottom': `${height - anchor.y - 56 - 8}px` } : {}),
    ...(anchor && onLeft ? { left: Math.max(0, Math.min(anchor.x - 8, width - 320)) } : {}),
    ...(anchor && !onLeft ? { right: Math.max(0, Math.min(width - anchor.x - 56 - 8, width - 320)) } : {}),
  } as React.CSSProperties;
  const side = onLeft ? 'items-start' : 'items-end';
  const row = onLeft ? 'flex-row' : 'flex-row-reverse';

  return (
    <DialogPrimitive.Root open={open} onOpenChange={changeOpen}>
      <button
        ref={trigger}
        type="button"
        onClick={() => { if (!wasDragged()) changeOpen(true); }}
        onPointerDown={onPointerDown}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+10.5rem)] right-5 md:bottom-[5.5rem] md:right-6 z-guide-launcher flex touch-none cursor-grab items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xl shadow-primary/25 ring-1 ring-inset ring-white/35 transition-transform duration-200 hover:scale-110 active:cursor-grabbing"
        style={buttonStyle}
        title={t('quickActions.title')}
        aria-label={t('quickActions.title')}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-floating-launcher=""
      >
        <Plus className="size-7" aria-hidden="true" />
      </button>
      {/* Outside the menu: the file comes back after the menu has closed. */}
      <input ref={storyFile} type="file" accept="image/*,video/*" className="hidden" onChange={addStory} data-testid="quick-story-file" />

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-background/90" />
        <DialogPrimitive.Content
          aria-modal="true"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus({ preventScroll: true });
            const run = afterClose.current;
            afterClose.current = null;
            run?.();
          }}
          className={`fixed z-modal flex max-h-dvh w-80 max-w-[calc(100vw-0.75rem)] flex-col outline-none [--menu-bottom:calc(env(safe-area-inset-bottom)+5.5rem)] md:[--menu-bottom:1rem] ${onLeft ? '' : anchor ? '' : 'right-3 md:right-4'} ${side}`}
          style={place}
          // The empty part beside the entries closes the menu, like the page behind it.
          onClick={(event) => { if (event.target === event.currentTarget) close(); }}
        >
          <DialogPrimitive.Title aria-live="polite" className={choosing ? 'mx-2 rounded-xl bg-background px-3 py-1 text-sm font-semibold text-foreground' : 'sr-only'}>
            {choosing ? choiceTitle : t('quickActions.title')}
          </DialogPrimitive.Title>
          <ul ref={list} className={`flex min-h-0 max-w-full flex-col gap-2 overflow-y-auto p-2 ${side}`}>
            {actions.map((action) => {
              const Icon = action.icon;
              // The words come first in the name, then what the badge counts (WCAG 2.5.3).
              const face = (
                <>
                  <span className={`${WORDS} min-w-0 break-words`}>{action.label}</span>
                  {action.note && <span className="sr-only">, {action.note}</span>}
                  <span className={`${COIN} relative`}>
                    <Icon className="size-[22px]" aria-hidden="true" />
                    {Boolean(action.badge) && <span aria-hidden="true" className={BADGE}>{badgeText(action.badge!)}</span>}
                  </span>
                </>
              );
              const shared = { className: `${ROW} ${onLeft ? 'flex-row-reverse' : 'flex-row'}`, onClick: () => choose(action) };
              return (
                <li key={action.key} className="max-w-full">
                  {action.href ? <Link href={action.href} {...shared}>{face}</Link> : <button type="button" {...shared}>{face}</button>}
                </li>
              );
            })}
          </ul>
          <div className={`flex shrink-0 items-center gap-2 px-2 pb-2 pt-1 ${row}`}>
            <DialogPrimitive.Close
              aria-label={t('quickActions.close')}
              className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-1 ring-inset ring-white/35"
            >
              <X className="size-7" aria-hidden="true" />
            </DialogPrimitive.Close>
            <button
              type="button"
              onClick={() => {
                if (choosing) { setChoosing(null); list.current?.querySelector<HTMLElement>('a, button')?.focus(); return; }
                close(() => window.dispatchEvent(new Event('nodbusiness:open-page-guide')));
              }}
              className="min-h-12 rounded-full border-2 border-primary bg-card px-4 text-sm font-semibold text-primary hover:bg-secondary"
            >
              {choosing ? t('quickActions.back') : t('tours.launcher')}
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
