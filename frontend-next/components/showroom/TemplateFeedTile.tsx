'use client';
/**
 * TemplateFeedTile: one template on Studio's template step, shown as the
 * business feed card its site will get once published (owner, 14 Dec 2026:
 * "let every template look like the business feed").
 *
 * - The card is the real BusinessFeedCard in display-only mode: it is inert
 *   (no focus, no clicks inside) except the Spotlight's tab row and the
 *   strip's arrows and dots, so people can open every section of the
 *   template (owner, 16 Dec 2026). Those controls never select the template;
 *   clicking anywhere else on the tile does, as before. The name row under
 *   the card is the button for keyboards and screen readers.
 * - "Starter | Premium" switches which sample the card shows. It only changes
 *   the view; the next step still shows both samples.
 * - The card is drawn at the width of a feed card and scaled down as a whole
 *   when the tile is narrower, so it keeps the feed's look at any grid size.
 * - Cards (and their photos) are only drawn once the tile comes near the
 *   screen.
 * - Under the card, a credit line names the photographers of the sample
 *   photos the card shows (owner, 14 Dec 2026). It reads the photos from the
 *   drawn card, so it credits exactly what is on screen.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ImageIcon } from 'lucide-react';
import { BusinessFeedCard } from '@/components/feed/BusinessShowroomFeed';
import { canonicalTypeName, getShowroomTemplateSamples, type SampleOptions, type ShowroomSampleId } from '@/lib/showroomTemplateSamples';
import { PREVIEW_PHOTO_WIDTHS, templateFeedBusiness } from '@/lib/templateFeedPreview';
import { isSamplePhoto } from '@/lib/samplePhotos';
import SamplePhotoCreditLine from '@/components/showroom/SamplePhotoCreditLine';

/** Width (px) the feed card is drawn at before scaling: about a feed card on a phone. */
export const FEED_CARD_WIDTH = 340;
/** Height (px) kept for a card that is not drawn yet, at FEED_CARD_WIDTH. */
const PLACEHOLDER_HEIGHT = 470;

export interface TemplateFeedTileProps {
  template: { id: string; name: string; category: string };
  selected: boolean;
  onSelect: () => void;
  sampleOptions: SampleOptions;
  /** Shown as the owner on the card: the signed-in person, else "Your name". */
  ownerName: string;
}

/** True once the element has come within 300 px of the screen (always true without IntersectionObserver). */
function useNearScreen<T extends Element>() {
  const ref = useRef<T | null>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    if (!ref.current || typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); }
    }, { rootMargin: '300px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);
  return [ref, near] as const;
}

/** The element's width in px, kept up to date (0 until measured). */
function useWidth<T extends Element>(ref: React.RefObject<T | null>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/** The sample photo addresses of the images drawn inside the element, kept up to date. */
function useShownSamplePhotos<T extends Element>(ref: React.RefObject<T | null>, key: unknown) {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const el = ref.current;
    if (!el) { setUrls([]); return; }
    const read = () => {
      const next = [...new Set(Array.from(el.querySelectorAll('img'), (img) => img.getAttribute('src') ?? '').filter(isSamplePhoto))];
      setUrls((prev) => (prev.length === next.length && prev.every((u, i) => u === next[i]) ? prev : next));
    };
    read();
    if (typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver(read);
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
    return () => mo.disconnect();
  }, [ref, key]);
  return urls;
}

export default function TemplateFeedTile({ template, selected, onSelect, sampleOptions, ownerName }: TemplateFeedTileProps) {
  const { t } = useTranslation();
  const [sampleId, setSampleId] = useState<ShowroomSampleId>('starter');
  const [boxRef, near] = useNearScreen<HTMLDivElement>();
  const width = useWidth(boxRef);
  // Narrower than a feed card: draw it at feed size and scale the whole card down.
  const scale = width > 0 && width < FEED_CARD_WIDTH ? width / FEED_CARD_WIDTH : 1;
  // A narrow tile (about 3 per row on a phone) gets a compact switch and label.
  const narrow = width > 0 && width < 200;
  // Smaller cards load smaller photos.
  const widths = scale < 0.6 ? { cover: 400, photo: 200 } : PREVIEW_PHOTO_WIDTHS;
  const cardRef = useRef<HTMLDivElement>(null);

  const biz = useMemo(() => {
    if (!near) return null;
    const samples = getShowroomTemplateSamples(canonicalTypeName(template.id, template.category), template.category, sampleOptions);
    const sample = samples.find((s) => s.id === sampleId) ?? samples[0];
    return sample ? templateFeedBusiness(sample, { templateId: template.id, category: template.category, widths }) : null;
    // widths only changes with the scale band.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, template.id, template.category, sampleOptions, sampleId, widths.cover]);
  const shownPhotos = useShownSamplePhotos(cardRef, biz);

  const labels: Record<ShowroomSampleId, string> = {
    starter: t('showroomWizard.starter', 'Starter'),
    premium: t('showroomWizard.premium', 'Premium'),
  };

  return (
    // The card click is a mouse shortcut; the name button below selects the
    // template for keyboard and screen-reader users (audit NB-070).
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      data-testid="template-tile"
      onClick={(e) => {
        // A tab, arrow or dot inside the card only changes what the card shows.
        if ((e.target as Element).closest?.('[data-testid="template-feed-card"] button')) return;
        onSelect();
      }}
      className={`relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:bg-card ${
        selected ? 'border-primary shadow-md ring-2 ring-primary/70' : 'border-border/50 hover:border-primary/40'
      }`}
    >
      {/* Which sample the card shows; does not select the template. Compact on narrow tiles. */}
      <div className={`flex items-center justify-between gap-1 px-1.5 pt-1.5 ${narrow ? '' : 'flex-wrap'}`}>
        <div
          role="group"
          aria-label={t('showroomWizard.sampleSwitch', { name: template.name, defaultValue: 'Sample to show for {{name}}' })}
          className={`grid grid-cols-2 rounded-full border border-border/60 bg-secondary/40 p-0.5 ${narrow ? 'w-full' : ''}`}
        >
          {(['starter', 'premium'] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={sampleId === id}
              onClick={(e) => { e.stopPropagation(); setSampleId(id); }}
              className={`truncate rounded-full py-0.5 font-bold transition-colors ${
                narrow ? 'px-0.5 text-[9px] tracking-tight' : 'px-2 text-[10px] uppercase tracking-wide'
              } ${sampleId === id ? 'bg-primary text-white' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {labels[id]}
            </button>
          ))}
        </div>
        {narrow ? (
          <span className="sr-only">{t('showroomWizard.samplePhotos', 'Sample photos')}</span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
            <ImageIcon className="h-3 w-3" aria-hidden="true" />
            {t('showroomWizard.samplePhotos', 'Sample photos')}
          </span>
        )}
      </div>

      {/* The feed card: display-only except the Spotlight's tabs, arrows and dots. */}
      <div ref={boxRef} className="mt-1.5 w-full overflow-hidden px-1.5">
        {biz ? (
          <div
            ref={cardRef}
            data-testid="template-feed-card"
            className="select-none"
            style={scale < 1 ? { width: FEED_CARD_WIDTH, zoom: scale } : undefined}
          >
            <BusinessFeedCard biz={biz} ownerName={ownerName} preview />
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="w-full animate-pulse rounded-2xl bg-secondary/40"
            style={{ aspectRatio: `${FEED_CARD_WIDTH} / ${PLACEHOLDER_HEIGHT}` }}
          />
        )}
      </div>

      {/* Credits for the sample photos on the card; its links open the photographer's page, not the template. */}
      <div role="presentation" onClick={(e) => e.stopPropagation()} className="px-2 pt-1">
        <SamplePhotoCreditLine urls={shownPhotos} className={`line-clamp-2 leading-snug ${narrow ? 'text-[9px]' : 'text-[10px]'}`} />
      </div>

      {/* The name row: selects the template (keyboard and screen readers). */}
      <button
        type="button"
        aria-pressed={selected}
        onClick={(e) => { e.stopPropagation(); onSelect(); }}
        className="mt-auto w-full rounded-b-xl p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      >
        <span className="flex items-center gap-1">
          {selected && <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />}
          <span className="truncate text-xs font-semibold leading-tight">{template.name}</span>
        </span>
        <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
          {t('showroomWizard.samplesReady', { count: 2 })}
        </span>
      </button>
    </div>
  );
}
