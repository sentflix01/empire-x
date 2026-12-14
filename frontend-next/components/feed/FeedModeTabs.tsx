'use client';
import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Store, Users } from 'lucide-react';
import { IDENTITY } from '@/lib/colorTokens';
import type { ActiveView } from '@/lib/ProfileViewContext';

interface Props {
  value: ActiveView;
  onChange: (next: ActiveView) => void;
}

const TABS: ReadonlyArray<{ value: ActiveView; labelKey: string; icon: typeof Users }> = [
  { value: 'personal', labelKey: 'nav.social', icon: Users },
  { value: 'business', labelKey: 'nav.business', icon: Store },
];

/**
 * Social | Business tabs at the top of the feed (navigation_v2, DECISIONS
 * 2026-11-26). They replace the Personal | Business pill under Home in the
 * sidebar and the Social-Feed / Business-Feed buttons of the phone bottom bar.
 * "Social" is the label of the existing 'personal' feed mode.
 *
 * WAI-ARIA tabs: one tab in the tab order, arrow keys / Home / End move and
 * select (the feed switches at once, as the old buttons did).
 */
export default function FeedModeTabs({ value, onChange }: Props) {
  const { t } = useTranslation();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const select = (index: number) => {
    const tab = TABS[(index + TABS.length) % TABS.length];
    refs.current[TABS.indexOf(tab)]?.focus();
    if (tab.value !== value) onChange(tab.value);
  };

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const moves: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: TABS.length - 1 };
    if (e.key in moves) { e.preventDefault(); select(moves[e.key]); }
  };

  return (
    <div
      role="tablist"
      aria-label={String(t('nav.feedMode'))}
      data-page-guide="feed-mode-tabs"
      className="grid grid-cols-2 gap-1 rounded-2xl border border-border bg-card p-1"
    >
      {TABS.map((tab, i) => {
        const selected = tab.value === value;
        const Icon = tab.icon;
        return (
          <button
            key={tab.value}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="tab"
            id={`feed-mode-tab-${tab.value}`}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => { if (!selected) onChange(tab.value); }}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`flex min-h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card ${selected ? 'text-white shadow-sm' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
            style={selected ? { background: IDENTITY[tab.value].css } : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            {String(t(tab.labelKey))}
          </button>
        );
      })}
    </div>
  );
}
