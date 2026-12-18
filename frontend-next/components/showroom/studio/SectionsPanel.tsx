'use client';
import React, { useId, useState } from 'react';
import {
  ArrowDown, ArrowUp, Plus, Search, X, Circle, type LucideIcon, UtensilsCrossed, Clock, Wallet,
  Award, Briefcase, CalendarCheck, FolderOpen, GitBranch, Handshake, HelpCircle, Images, Info, Mail, MapPin, Megaphone, MessageSquareQuote, PlayCircle, Send, ShoppingBag, Sparkles, Tag, TrendingUp, Users, Zap, Share2, Building2, Package, Navigation, Bookmark,
  FileText, CalendarHeart, BadgeCheck, UserPlus, GraduationCap, ClipboardList, Car, PackageSearch, PawPrint, MapPinned,
  ArrowLeftRight, BarChart2, BedDouble, CalendarDays, ChefHat, Gift, HardHat, Heart, Hotel, Map as MapIcon, Sprout, Store, Truck,
} from 'lucide-react';
import { type SectionType } from '@/lib/builderSections';
import { useLocalizedSections } from '@/lib/useLocalizedSections';
import { Trans, useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

// Section icons by the names the catalogue uses (lib/builderSections.ts).
const ICONS: Record<string, LucideIcon> = { UtensilsCrossed, Clock, Wallet, Award, Briefcase, CalendarCheck, FolderOpen, GitBranch, Handshake, HelpCircle, Images, Info, Mail, MapPin, Megaphone, MessageSquareQuote, PlayCircle, Send, ShoppingBag, Sparkles, Tag, TrendingUp, Users, Zap, Share2, Building2, Package, Navigation, Bookmark, FileText, CalendarHeart, BadgeCheck, UserPlus, GraduationCap, ClipboardList, Car, PackageSearch, PawPrint, MapPinned,
  ArrowLeftRight, BarChart2, BedDouble, CalendarDays, ChefHat, Gift, HardHat, Heart, Hotel, Map: MapIcon, Sprout, Store, Truck };

/** title and desc are translation keys. */
export const SECTION_GROUPS = [
  { id: 'top', title: 'studio.groups.top', desc: 'studio.groups.topDesc', keys: ['hero', 'offer', 'cta', 'video'] },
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
  plan: { label: string; price: number; tier: string };
  dark?: boolean;
  /** The section chosen here or in the Live preview (flag studio_preview_editing). */
  selectedKey?: string | null;
  /** Choosing a row shows that section in the preview. Left out, rows are plain text. */
  onSelect?: (key: string) => void;
}

/**
 * The website as an ordered list of pieces ("On your page", same order as the
 * live site) plus the catalogue to add more. Rows are at least 44px tall and
 * every control is a labelled button, so it works by touch and screen reader.
 */
export default function SectionsPanel({ activeSections, onToggle, onMove, completion, plan, dark = false, selectedKey = null, onSelect }: SectionsPanelProps) {
  const { t } = useTranslation();
  const { getSection } = useLocalizedSections();
  const onPage = activeSections.map((k) => getSection(k)).filter((s): s is SectionType => Boolean(s));
  const surface = dark ? 'bg-inverse text-inverse-foreground/70' : 'bg-card text-foreground';
  const line = dark ? 'border-foreground/20' : 'border-border/60';
  const [query, setQuery] = useState('');
  const searchId = useId();
  const q = query.trim().toLowerCase();
  const matches = (sec: SectionType) => !q || `${sec.label} ${sec.key} ${sec.purpose ?? ''}`.toLowerCase().includes(q);
  const groups = SECTION_GROUPS.map((group) => ({
    ...group,
    available: group.keys.map((k) => getSection(k)).filter((s): s is SectionType => Boolean(s) && !activeSections.includes(s!.key) && matches(s!)),
  }));
  const noMatch = q !== '' && groups.every((g) => g.available.length === 0);

  return (
    <div className={`flex h-full min-h-0 flex-col ${surface}`}>
      <div className={`flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2 ${line}`}>
        <p className="text-sm font-bold">{t('studio.yourPage')}</p>
        <span className="text-xs text-muted-foreground">{t('studio.sectionsFilled', { count: onPage.length, pct: completion })}</span>
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className="ml-auto inline-flex min-h-8 items-center rounded-full border border-primary/30 bg-primary-subtle px-2.5 text-[11px] font-semibold text-primary-subtle-foreground">
              {t('studio.needsPlan', { plan: plan.label, price: plan.price.toLocaleString() })}
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[min(18rem,calc(100vw-2rem))] text-sm">
            <p><Trans i18nKey="studio.planNeeded" values={{ plan: plan.label, price: plan.price.toLocaleString() }} components={{ b: <strong /> }} /></p>
            <p className="mt-2 text-xs text-muted-foreground">{t('studio.planRules')}</p>
          </PopoverContent>
        </Popover>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <section aria-label={t('studio.onPage')} className={`border-b ${line}`}>
          <h3 className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t('studio.onPageOrder')}</h3>
          {onPage.length === 0 && <p className="px-3 pb-3 text-sm text-muted-foreground">{t('studio.nothingYet')}</p>}
          <ol>
            {onPage.map((sec, i) => (
              <li key={sec.key} data-selected={selectedKey === sec.key || undefined}
                className={`flex min-h-12 items-center gap-2 px-3 py-1 ${selectedKey === sec.key ? 'bg-primary-subtle ring-1 ring-inset ring-primary' : ''} ${dark ? 'hover:bg-muted-foreground/40' : 'hover:bg-secondary/50'}`}>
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
                <TierBadge tier={sec.tier} />
                <button type="button" onClick={() => onMove(sec.key, -1)} disabled={i === 0} aria-label={t('studio.moveUp', { name: sec.label })}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-25">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => onMove(sec.key, 1)} disabled={i === onPage.length - 1} aria-label={t('studio.moveDown', { name: sec.label })}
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
                    <button type="button" onClick={() => onToggle(sec.key)} aria-label={t('studio.addSection', { name: sec.label })}
                      className={`flex min-h-12 w-full items-center gap-2 px-3 py-1 text-left ${dark ? 'hover:bg-muted-foreground/40' : 'hover:bg-secondary/50'}`}>
                      <SectionIcon icon={sec.icon} />
                      <span className="min-w-0 flex-1 truncate text-sm">{sec.label}</span>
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
