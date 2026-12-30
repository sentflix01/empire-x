'use client';
/**
 * The round "+" button above the AI Assistant, and its menu (owner, 30 Dec 2026;
 * DECISIONS 2026-12-30, "Quick actions button").
 *
 * An owner gets Orders (with the number waiting), Add a product, Create a post,
 * Edit website and Analytics; someone without a business gets Create a post,
 * Add a story, New message and Start a business. The Page guide is in the menu.
 *
 * The menu is a modal dialog, so the floating buttons step aside while it is
 * open (app/globals.css). Most entries are plain links: forms with unsaved
 * changes ask first (lib/useUnsavedWarning.ts).
 */
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { BarChart3, CircleFadingPlus, Globe, MessageCircle, Package, PenLine, Plus, ShoppingBag, Store, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { AuthUser } from '@/lib/AuthContext';
import { fetchBusinessOverview, todoOrdersHref, type BusinessOverviewItem } from '@/lib/api/businessOverview';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { postStory, STORY_ADDED_EVENT } from '@/lib/postStory';
import { requestPageAction } from '@/lib/quickActions';
import { useKnownBusinessWaiting } from '@/lib/useBusinessWaiting';
import { useFeatureFlag } from '@/lib/useFeatureFlag';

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

/** Studio for the business's website, or the first step of making one (the same links as My business). */
const websiteHref = (b: BusinessOverviewItem) =>
  b.website ? `/showroom/create?edit=${encodeURIComponent(b.website.id)}` : '/showroom/create?step=3';

export default function QuickActions({ user, buttonStyle, anchor, onPointerDown, wasDragged, fallback }: Props) {
  const { t } = useTranslation();
  const on = useFeatureFlag('quick-actions', true);
  const storiesOn = useFeatureFlag('stories', true);
  const waiting = useKnownBusinessWaiting(user.id);
  const isOwner = user.has_business !== false;
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [businesses, setBusinesses] = useState<BusinessOverviewItem[] | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const storyFile = useRef<HTMLInputElement>(null);
  const afterClose = useRef<(() => void) | null>(null);
  const list = useRef<HTMLUListElement>(null);

  // Which website "Edit website" opens. Until the answer is here, or when it fails, it opens My business.
  useEffect(() => {
    if (!open || !isOwner) return;
    let live = true;
    fetchBusinessOverview().then((o) => { if (live) setBusinesses(o.businesses); }, () => undefined);
    return () => { live = false; };
  }, [open, isOwner]);

  // The list changed under the finger or the keyboard: focus goes to its first entry.
  useEffect(() => { if (choosing) list.current?.querySelector<HTMLElement>('a, button')?.focus(); }, [choosing]);

  if (!on) return fallback;

  const waitingName = waiting > 0
    ? String(t('myBusiness.cardWaiting', { count: waiting })).replace(String(waiting), badgeText(waiting))
    : '';

  const website: Action = businesses && businesses.length > 1
    ? { key: 'website', icon: Globe, label: t('myBusiness.editWebsite'), run: () => setChoosing(true), stay: true }
    : {
      key: 'website', icon: Globe,
      label: businesses?.length === 1 && !businesses[0].website ? t('myBusiness.makeWebsite') : t('myBusiness.editWebsite'),
      href: businesses?.length === 1 ? websiteHref(businesses[0]) : '/business',
    };
  const post: Action = { key: 'post', icon: PenLine, label: t('quickActions.createPost'), href: '/feed', after: () => requestPageAction('post') };

  const actions: Action[] = choosing && businesses
    ? businesses.map((b) => ({
      key: b.id, icon: Globe, href: websiteHref(b),
      label: b.website ? b.name : t('quickActions.noWebsiteYet', { name: b.name }),
    }))
    : isOwner
      ? [
        {
          key: 'orders', icon: ShoppingBag, label: t('nav.orders'), badge: waiting, note: waitingName,
          href: waiting > 0 ? todoOrdersHref('waiting') : '/orders?tab=selling',
        },
        { key: 'product', icon: Package, label: t('myBusiness.addProduct'), href: '/products/create' },
        post,
        website,
        { key: 'analytics', icon: BarChart3, label: t('common.analytics'), href: '/analytics' },
      ]
      : [
        post,
        ...(storiesOn ? [{ key: 'story', icon: CircleFadingPlus, label: t('quickActions.addStory'), run: () => storyFile.current?.click() }] : []),
        { key: 'message', icon: MessageCircle, label: t('messages.newMessageLabel'), href: '/messages', after: () => requestPageAction('message') },
        { key: 'start', icon: Store, label: t('myBusiness.start'), href: '/business/create' },
      ];

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next) setChoosing(false);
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
      await postStory(file);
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
        aria-label={waitingName ? `${t('quickActions.title')}, ${waitingName}` : t('quickActions.title')}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-floating-launcher=""
      >
        <Plus className="size-7" aria-hidden="true" />
        {waiting > 0 && <span aria-hidden="true" className={BADGE}>{badgeText(waiting)}</span>}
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
          <DialogPrimitive.Title className={choosing ? 'mx-2 rounded-xl bg-background px-3 py-1 text-sm font-semibold text-foreground' : 'sr-only'}>
            {choosing ? t('quickActions.whichWebsite') : t('quickActions.title')}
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
                if (choosing) { setChoosing(false); list.current?.querySelector<HTMLElement>('a, button')?.focus(); return; }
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
