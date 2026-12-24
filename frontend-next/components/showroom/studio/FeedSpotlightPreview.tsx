'use client';
/**
 * FeedSpotlightPreview — live preview of how the business card's Spotlight
 * strip will look in the feeds. Rendered by the same BusinessSpotlight
 * component that visitors actually see.
 */
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/showroomWizard';
import '@/lib/english/studio';
import BusinessSpotlight from '@/components/feed/BusinessSpotlight';
import { SPOTLIGHT_LABELS, chosenSlides } from '@/lib/spotlight';
import { useLocalizedSections } from '@/lib/useLocalizedSections';

export interface FeedSpotlightPreviewProps {
  sections: Array<Record<string, any>>;
  spotlightMode: 'off' | 'single' | 'carousel' | null;
  spotlightSectionIds: string[];
  themeColor: string;
  /** Second colour of the site's gradient (defaults to the first). */
  themeColor2?: string;
  businessName: string;
  ownerId: string;
  businessId?: string | null;
  /** The site is live and the editor has changes not published yet: the feed still shows the live version. */
  unpublishedChanges?: boolean;
  /** Opens a section's form in Studio ("Fill it in"). */
  onFillSection?: (type: string) => void;
  /** The site's description: an empty About shows it, as on the website and the feed. */
  description?: string;
}

export default function FeedSpotlightPreview({
  sections,
  spotlightMode,
  spotlightSectionIds,
  themeColor,
  themeColor2,
  businessName,
  ownerId,
  businessId,
  unpublishedChanges = false,
  onFillSection,
  description = '',
}: FeedSpotlightPreviewProps) {
  const { t } = useTranslation();
  const { getSection } = useLocalizedSections();
  // What the strip really draws (it reports back once products are known);
  // the header and the note always agree with it.
  const [drawn, setDrawn] = useState<string[] | null>(null);
  const chosen = spotlightMode === 'single' || spotlightMode === 'carousel';
  const status = chosen ? chosenSlides(sections as never, spotlightSectionIds, 1) : null;
  const drawnChosen = drawn ? drawn.filter((t) => spotlightSectionIds.includes(t)) : null;
  const shown = !chosen ? 0 : drawnChosen ? drawnChosen.length : status ? (spotlightMode === 'single' ? Math.min(1, status.shown.length) : status.shown.length) : 0;
  // Chosen but not drawn: no content yet, or a catalogue with no products.
  const notShown = chosen
    ? [...new Set(spotlightSectionIds)].filter((t) => (drawnChosen ? !drawnChosen.includes(t) : status?.empty.includes(t)) && (spotlightMode !== 'single' || t === spotlightSectionIds[0]))
    : [];
  return (
    <div className="p-4 space-y-3">
      {/* Section header */}
      <div className="flex items-center gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t('showroomWizard.livePreview')}
        </p>
        <span className="h-px flex-1 bg-border" />
        <p className="text-xs text-muted-foreground">
          {spotlightMode === 'off'
            ? t('studio.spot.off')
            : spotlightMode === null || !status
            ? t('studio.spot.auto')
            : notShown.length > 0
            ? t('studio.spot.tabs', { count: shown + notShown.length })
            : shown > 1
            ? t('studio.spot.tabs', { count: shown })
            : shown === 1 ? t('studio.spot.oneSection') : t('studio.spot.auto')}
        </p>
      </div>
      {unpublishedChanges && (
        <p data-testid="spotlight-unpublished-note" className="rounded-lg bg-primary/10 px-3 py-2 text-xs text-foreground">
          {t('studio.spot.unpublishedNote')}
        </p>
      )}

      {spotlightMode === 'off' ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            {t('studio.spot.offNote')}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-border/60 overflow-hidden bg-card shadow-sm">
          {/* Simulated business card header */}
          <div
            className="h-12 w-full"
            style={{ background: `linear-gradient(135deg, ${themeColor}, ${themeColor2 || themeColor})` }}
            aria-hidden="true"
          />
          <p className="truncate px-3 pt-2 text-xs font-bold">{businessName}</p>

          {/* The actual spotlight strip */}
          <BusinessSpotlight
            sections={sections}
            spotlightMode={spotlightMode}
            spotlightSectionIds={spotlightSectionIds}
            themeColor={themeColor}
            ownerId={ownerId}
            businessId={businessId ?? null}
            profile={{ business_name: businessName, display_name: businessName, business_description: description }}
            isOwner
            eager
            onShownChange={setDrawn}
            showEmptyChosen
            onFillSection={onFillSection}
          />
        </div>
      )}

      {/* Ticked sections without content are dashed tabs in this preview only (owner, 17 Nov 2026). */}
      {notShown.length > 0 && (
        <p data-testid="spotlight-empty-note" className="text-xs text-muted-foreground">
          {t('studio.spot.emptyNote', { tabs: notShown.map((id) => getSection(id)?.label ?? SPOTLIGHT_LABELS[id] ?? id).join(', ') })}
        </p>
      )}

      <p className="text-xs text-muted-foreground text-center leading-relaxed">
        {spotlightMode === 'off'
          ? t('studio.spot.hintOff')
          : spotlightSectionIds.length > 1
          ? t('studio.spot.hintTabs')
          : t('studio.spot.hintFill')}
      </p>
    </div>
  );
}
