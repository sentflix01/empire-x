'use client';
import { neighbour, onePageFields, splitFields, studioPage, studioPages, type SitePage } from '@/lib/sitePages';
import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowDown, ArrowUp, GripVertical, Plus, Search, X, Circle, type LucideIcon, UtensilsCrossed, Clock, Wallet,
  Award, Briefcase, CalendarCheck, FolderOpen, GitBranch, Handshake, HelpCircle, Images, Info, Mail, MapPin, Megaphone, MessageSquareQuote, PlayCircle, Send, ShoppingBag, Sparkles, Tag, TrendingUp, Users, Zap, Share2, Building2, Package, Navigation, Bookmark,
  FileText, CalendarHeart, BadgeCheck, UserPlus, GraduationCap, ClipboardList, Table, Download, Timer, Columns3, Milestone, Calculator, BellRing, Stamp, IdCard, Car, PackageSearch, PawPrint, MapPinned,
  ArrowLeftRight, BarChart2, BedDouble, CalendarDays, ChefHat, Gift, HardHat, Heart, Hotel, Map as MapIcon, Sprout, Store, Truck,
} from 'lucide-react';
import { sectionToOffer } from '@/lib/sectionCopies';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { type SectionType } from '@/lib/builderSections';
import { gapAt, placeFromGap } from '@/lib/sectionOrder';
import { useLocalizedSections } from '@/lib/useLocalizedSections';
import { Trans, useTranslation } from 'react-i18next';
import LeftToDo, { type LeftToDoData } from '@/components/showroom/studio/LeftToDo';
import type { TodoPlace } from '@/lib/studioTodo';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

// Section icons by the names the catalogue uses (lib/builderSections.ts).
const ICONS: Record<string, LucideIcon> = { UtensilsCrossed, Clock, Wallet, Award, Briefcase, CalendarCheck, FolderOpen, GitBranch, Handshake, HelpCircle, Images, Info, Mail, MapPin, Megaphone, MessageSquareQuote, PlayCircle, Send, ShoppingBag, Sparkles, Tag, TrendingUp, Users, Zap, Share2, Building2, Package, Navigation, Bookmark, FileText, CalendarHeart, BadgeCheck, UserPlus, GraduationCap, ClipboardList, Table, Download, Timer, Columns3, Milestone, Calculator, BellRing, Stamp, IdCard, Car, PackageSearch, PawPrint, MapPinned,
  ArrowLeftRight, BarChart2, BedDouble, CalendarDays, ChefHat, Gift, HardHat, Heart, Hotel, Map: MapIcon, Sprout, Store, Truck };

/** title and desc are translation keys. */
export const SECTION_GROUPS = [
  { id: 'top', title: 'studio.groups.top', desc: 'studio.groups.topDesc', keys: ['hero', 'offer', 'countdown', 'cta', 'video'] },
  {
    id: 'middle',
    title: 'studio.groups.middle',
    desc: 'studio.groups.middleDesc',
    keys: [
      'about', 'features', 'items', 'menu', 'gallery', 'team', 'faq', 'pricing', 'services', 'portfolio',
      'stats', 'process', 'caseStudies', 'partners', 'awards', 'booking', 'industries', 'inventory_catalog',
      'live_location_tracking',
      // Sections added by the category audits (300-type build run, 11 Dec 2026: they could not be added here).
      'quote_request', 'rooms', 'rentals', 'tours', 'event_request', 'classes', 'school_application', 'catering',
      'event_schedule', 'gift_cards', 'properties', 'vehicles_for_sale', 'animals', 'before_after', 'certifications',
      'brands', 'job_openings',
      // Owner, 23 Dec 2026 ("Keep all 12").
      'free_text', 'good_to_know', 'latest_news', 'info_table', 'compare', 'journey', 'payment_plan', 'downloads', 'waiting_list', 'loyalty_card', 'memberships',
    ],
  },
  { id: 'bottom', title: 'studio.groups.bottom', desc: 'studio.groups.bottomDesc', keys: ['payment_info', 'delivery', 'parcel_tracking', 'branches', 'hours', 'map', 'contact', 'social', 'newsletter', 'save_showroom', 'feed_ticker'] },
];

export function TierBadge({ tier }: { tier: SectionType['tier'] }) {
  const { t } = useTranslation();
  if (tier !== 'premium' && tier !== 'pro') return null;
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${tier === 'pro'
      ? 'bg-brand-secondary-subtle text-brand-secondary'
      : 'bg-primary-subtle text-primary'}`}>
      {tier === 'pro' ? t('billing.tier.pro') : t('billing.tier.premium')}
    </span>
  );
}

/**
 * The spoken name of a button that adds a section. A Premium or Pro badge is
 * part of the button's visible text, so it is in the name too (WCAG 2.5.3
 * Label in Name: voice-control users say what they see).
 */
export function addSectionName(t: (key: string, opts?: Record<string, unknown>) => string, sec: Pick<SectionType, 'label' | 'tier'>): string {
  if (sec.tier === 'premium' || sec.tier === 'pro') {
    return t('studio.addSectionTier', { name: sec.label, tier: t(sec.tier === 'pro' ? 'billing.tier.pro' : 'billing.tier.premium') });
  }
  return t('studio.addSection', { name: sec.label });
}

export function SectionIcon({ icon, active }: { icon: string; active?: boolean }) {
  const Icon = ICONS[icon] ?? Circle;
  return (
    <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? "bg-primary text-white" : "bg-secondary text-muted-foreground"}`}>
      <Icon className="h-4 w-4" />
    </span>
  );
}

export interface SectionsPanelProps {
  activeSections: string[];
  onToggle: (key: string) => void;
  onMove: (key: string, dir: -1 | 1) => void;
  /** Share of the chosen sections' fields that are filled in (0–100). */
  completion: number;
  /** Flag studio_show_problems: "% filled" opens a list of what is left. Left out, it is plain text. */
  leftToDo?: { read: () => LeftToDoData; onOpen: (place: TodoPlace, opener: HTMLElement | null) => void };
  plan: { label: string; price: number; tier: string };
  dark?: boolean;
  /** The section chosen here or in the Live preview (flag studio_preview_editing). */
  selectedKey?: string | null;
  /** Choosing a row shows that section in the preview. Left out, rows are plain text. */
  onSelect?: (key: string) => void;
  /**
   * Flag studio_section_drag: each row gets a grip to drag it to a new place;
   * `to` counts the rows shown. Left out, rows move with the arrows only.
   */
  onReorder?: (key: string, to: number) => void;
  /** Several pages (flag site_pages, lib/sitePages.ts). `formData` holds each section's page. */
  formData?: Record<string, unknown>;
  openPage?: SitePage;
  onOpenPage?: (page: SitePage) => void;
  onSetPages?: (fields: Record<string, string>) => void;
}

/** Pixels from the list's top or bottom edge where a drag scrolls it. */
const EDGE = 48;

type Drag = { key: string; name: string; from: number; gap: number; pointerId: number };

/**
 * The website as an ordered list of pieces ("On your page", same order as the
 * live site) plus the catalogue to add more. Rows are at least 44px tall and
 * every control is a labelled button, so it works by touch and screen reader.
 */
export default function SectionsPanel({ activeSections, onToggle, onMove, completion, leftToDo, plan, dark = false, selectedKey = null, onSelect, onReorder, formData, openPage = 'home', onOpenPage, onSetPages }: SectionsPanelProps) {
  const { t } = useTranslation();
  const { getSection } = useLocalizedSections();
  const onPage = activeSections.map((k) => getSection(k)).filter((s): s is SectionType => Boolean(s));
  const surface = dark ? 'bg-inverse text-inverse-foreground/70' : 'bg-card text-foreground';
  const line = dark ? 'border-foreground/20' : 'border-border/60';
  const copiesOn = useFeatureFlag('section-copies', true);
  const pagesOn = useFeatureFlag('site-pages', true);
  const pages = studioPages(onPage.map((s) => s.key), formData);
  const several = pages.length > 1;
  const isShown = () => true;
  const canMove = (key: string, dir: -1 | 1) => neighbour(onPage.map((s) => s.key), formData, key, dir, isShown) !== null;
  const split = pagesOn && onSetPages ? splitFields(onPage.map((s) => s.key)) : null;
  const pageOpen = pages.includes(openPage) ? openPage : 'home';
  const [query, setQuery] = useState('');
  const searchId = useId();
  const q = query.trim().toLowerCase();
  const matches = (sec: SectionType) => !q || `${sec.label} ${sec.key} ${sec.purpose ?? ''}`.toLowerCase().includes(q);
  const groups = SECTION_GROUPS.map((group) => ({
    ...group,
    available: group.keys.map((k) => getSection(sectionToOffer(activeSections, k, copiesOn) ?? '')).filter((s): s is SectionType => Boolean(s) && matches(s!)),
  }));
  const noMatch = q !== '' && groups.every((g) => g.available.length === 0);

  // ── Dragging a row (flag studio_section_drag). The grip is for pointer and
  // touch only; keyboard and screen-reader users have the arrow buttons
  // (WCAG 2.2 SC 2.5.7: dragging always has a single-pointer alternative).
  const scrollBox = useRef<HTMLDivElement>(null);
  const rowList = useRef<HTMLOListElement>(null);
  const [drag, setDragState] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const setDrag = (d: Drag | null) => { dragRef.current = d; setDragState(d); };
  const [dragNote, setDragNote] = useState('');
  const pointerY = useRef(0);
  const count = onPage.length;
  // The latest values for the window listeners, without re-adding them.
  const live = useRef({ count, onReorder, t });
  useEffect(() => { live.current = { count, onReorder, t }; });

  const startDrag = (e: React.PointerEvent, key: string, name: string, from: number) => {
    if (!onReorder || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    pointerY.current = e.clientY;
    setDragNote('');
    setDrag({ key, name, from, gap: from, pointerId: e.pointerId });
  };

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    let frame = 0;
    const put = (d: Drag | null) => { dragRef.current = d; setDragState(d); };
    const gapUnder = (y: number) =>
      gapAt(y, Array.from(rowList.current?.children ?? []).map((el) => el.getBoundingClientRect()));
    const update = () => {
      const d = dragRef.current;
      if (!d) return;
      const gap = gapUnder(pointerY.current);
      if (gap !== d.gap) put({ ...d, gap });
    };
    const mine = (e: PointerEvent) => e.pointerId === dragRef.current?.pointerId;
    const onMoveEvt = (e: PointerEvent) => { if (!mine(e)) return; pointerY.current = e.clientY; update(); };
    const finish = (drop: boolean) => {
      const d = dragRef.current;
      if (!d) return;
      put(null);
      const { count: n, onReorder: reorder, t: tr } = live.current;
      const to = placeFromGap(d.from, d.gap, n);
      if (drop && to !== d.from && reorder) {
        reorder(d.key, to);
        setDragNote(tr('studio.sectionDrag.moved', { name: d.name, n: to + 1, count: n }));
      } else if (!drop) {
        setDragNote(tr('studio.sectionDrag.cancelled', { name: d.name, n: d.from + 1 }));
      }
    };
    const onUp = (e: PointerEvent) => { if (mine(e)) finish(true); };
    const onCancel = (e: PointerEvent) => { if (mine(e)) finish(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Esc ends the drag only; Studio's own Esc handlers do not also run.
      e.preventDefault();
      e.stopPropagation();
      finish(false);
    };
    // Near the list's top or bottom edge the list scrolls, faster closer in.
    const tick = () => {
      const box = scrollBox.current;
      if (box) {
        const r = box.getBoundingClientRect();
        const y = pointerY.current;
        let step = 0;
        if (y < r.top + EDGE) step = -Math.ceil(((r.top + EDGE - y) / EDGE) * 12);
        else if (y > r.bottom - EDGE) step = Math.ceil(((y - (r.bottom - EDGE)) / EDGE) * 12);
        if (step) { box.scrollTop += step; update(); }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener('pointermove', onMoveEvt);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMoveEvt);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [dragging]);

  const dropTo = drag ? placeFromGap(drag.from, drag.gap, count) : -1;
  const showLine = drag !== null && dropTo !== drag.from;

  return (
    <div className={`flex h-full min-h-0 flex-col ${surface}`}>
      <div data-page-guide="showroom-builder" className={`flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2 ${line}`}>
        <p className="text-sm font-bold">{t('studio.yourPage')}</p>
        {leftToDo
          ? <LeftToDo dark={dark} label={t('studio.sectionsFilled', { count: onPage.length, pct: completion })} read={leftToDo.read} onOpen={leftToDo.onOpen} />
          : <span className="text-xs text-muted-foreground">{t('studio.sectionsFilled', { count: onPage.length, pct: completion })}</span>}
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className="ml-auto inline-flex min-h-8 items-center rounded-full border border-primary/30 bg-primary-subtle px-2.5 text-[11px] font-semibold text-primary-subtle-foreground">
              {plan.price ? t('studio.needsPlan', { plan: plan.label, price: plan.price.toLocaleString() }) : t('studio.fitsFree')}
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[min(18rem,calc(100vw-2rem))] text-sm">
            <p><Trans i18nKey={plan.price ? 'studio.planNeeded' : 'studio.freeEnough'} values={{ plan: plan.label, price: plan.price.toLocaleString() }} components={{ b: <strong /> }} /></p>
            <p className="mt-2 text-xs text-muted-foreground">{t('studio.planRules')}</p>
          </PopoverContent>
        </Popover>
      </div>

      <div ref={scrollBox} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${drag ? 'select-none' : ''}`}>
        {split && (several || Object.values(split).some(Boolean)) && (
          <section aria-label={t('studio.pages.title')} className={`border-b px-3 py-3 ${line}`}>
            <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t('studio.pages.title')}{' '}<TierBadge tier="pro" /></h3>
            {several ? (
              <>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {pages.map((p) => (
                    <li key={p}>
                      <button type="button" onClick={() => onOpenPage?.(p)} aria-current={p === pageOpen ? 'page' : undefined}
                        className={`min-h-9 rounded-full border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${p === pageOpen ? 'border-primary bg-primary text-white' : 'border-border hover:bg-secondary hover:text-foreground'}`}>
                        {t(`site.pages.${p}`)}
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">{t('studio.pages.help')}</p>
                <button type="button" onClick={() => onSetPages!(onePageFields(onPage.map((s) => s.key)))} className="tap-target mt-2 text-xs font-semibold text-primary underline underline-offset-2">{t('studio.pages.one')}</button>
              </>
            ) : (
              <>
                <p className="mt-1 text-xs text-muted-foreground">{t('studio.pages.intro')}</p>
                <button type="button" onClick={() => onSetPages!(split)} className="mt-2 min-h-9 rounded-full border border-primary/40 px-3 text-xs font-semibold text-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{t('studio.pages.split')}</button>
              </>
            )}
          </section>
        )}
        <section aria-label={t('studio.onPage')} className={`border-b ${line}`}>
          <h3 className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t('studio.onPageOrder')}</h3>
          {onPage.length === 0 && <p className="px-3 pb-3 text-sm text-muted-foreground">{t('studio.nothingYet')}</p>}
          <ol ref={rowList}>
            {onPage.map((sec, i) => (
              <li key={sec.key} data-selected={selectedKey === sec.key || undefined} data-dragging={drag?.key === sec.key || undefined}
                className={`relative flex min-h-12 items-center gap-2 px-3 py-1 ${selectedKey === sec.key ? 'bg-primary-subtle ring-1 ring-inset ring-primary' : ''} ${drag?.key === sec.key ? 'opacity-60' : ''} ${dark ? 'hover:bg-muted-foreground/40' : 'hover:bg-secondary/50'}`}>
                {showLine && (drag!.gap === i || (i === count - 1 && drag!.gap === count)) && (
                  <span aria-hidden="true" data-drop-line
                    className={`pointer-events-none absolute inset-x-2 z-10 h-0.5 rounded-full bg-primary ${drag!.gap === i ? '-top-px' : '-bottom-px'}`} />
                )}
                {onReorder && (
                  <span aria-hidden="true" data-section-grip={sec.key} title={t('studio.sectionDrag.grip', { name: sec.label })}
                    onPointerDown={(e) => startDrag(e, sec.key, sec.label, i)}
                    className={`-ml-2 flex h-9 w-6 shrink-0 touch-none items-center justify-center rounded text-muted-foreground hover:text-foreground ${drag ? 'cursor-grabbing' : 'cursor-grab'}`}>
                    <GripVertical className="h-4 w-4" />
                  </span>
                )}
                <span className="w-4 shrink-0 text-center text-xs font-semibold text-muted-foreground">{i + 1}</span>
                <SectionIcon icon={sec.icon} active />
                {onSelect ? (
                  <button type="button" onClick={() => onSelect(sec.key)} aria-current={selectedKey === sec.key ? 'true' : undefined}
                    aria-label={t('studio.previewEdit.showInPreview', { name: sec.label })}
                    className="min-w-0 flex-1 truncate rounded text-left text-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    {sec.label}
                  </button>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{sec.label}</span>
                )}
                {several && <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">{t(`site.pages.${studioPage(sec.key, formData)}`)}</span>}
                <TierBadge tier={sec.tier} />
                <button type="button" onClick={() => onMove(sec.key, -1)} disabled={!canMove(sec.key, -1)} aria-label={t('studio.moveUp', { name: sec.label })}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-25">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => onMove(sec.key, 1)} disabled={!canMove(sec.key, 1)} aria-label={t('studio.moveDown', { name: sec.label })}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-25">
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => onToggle(sec.key)} aria-label={t('studio.removeSection', { name: sec.label })}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive-subtle hover:text-destructive">
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ol>
          {onReorder && <p role="status" className="sr-only">{dragNote}</p>}
        </section>

        <div className={`sticky top-0 z-10 border-b px-3 py-2 ${line} ${dark ? 'bg-inverse' : 'bg-card'}`}>
          <label htmlFor={searchId} className="sr-only">{t('studio.findSection')}</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input id={searchId} type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={t('studio.findSectionPlaceholder')} autoComplete="off"
              className="h-11 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40" />
          </div>
        </div>
        {noMatch && (
          <p role="status" className="px-3 py-4 text-sm text-muted-foreground">
            {t('studio.noSectionMatch', { query: query.trim() })}
          </p>
        )}
        {groups.map((group) => {
          const { available } = group;
          if (available.length === 0) return null;
          return (
            <section key={group.id} aria-label={t('studio.addTo', { area: t(group.title).toLowerCase() })} className={`border-b last:border-b-0 ${line}`}>
              <div className="px-3 pb-1 pt-3">
                <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t('studio.addArea', { area: t(group.title) })}</h3>
                <p className="text-xs text-muted-foreground">{t(group.desc)}</p>
              </div>
              <ul>
                {available.map((sec) => (
                  <li key={sec.key}>
                    <button type="button" onClick={() => onToggle(sec.key)} aria-label={addSectionName(t as never, sec)}
                      className={`flex min-h-12 w-full items-center gap-2 px-3 py-1 text-left ${dark ? 'hover:bg-muted-foreground/40' : 'hover:bg-secondary/50'}`}>
                      <SectionIcon icon={sec.icon} />
                      <span className="min-w-0 flex-1 truncate text-sm">{sec.label}</span>
                      {' '}
                      <TierBadge tier={sec.tier} />
                      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/30 text-primary">
                        <Plus className="h-4 w-4" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
