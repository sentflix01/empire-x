'use client';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SectionLayoutKind } from '@/lib/sectionLayout';

/** The layout the owner chose for the section being drawn; null is "as designed". */
export const LayoutContext = createContext<SectionLayoutKind | null>(null);

interface Props { className: string; as?: 'div' | 'ul'; children: React.ReactNode }

/**
 * The cards of a section. As designed it is the plain element it always was;
 * grid and list only change the classes (app/globals.css, [data-look]).
 * In a card, `data-card-photo` marks its photo and `data-card-icon` a small
 * round picture, which a list puts on the left.
 */
export default function CardList({ className, as: Tag = 'div', children }: Props) {
  const look = useContext(LayoutContext);
  if (look === 'slides') return <Slides as={Tag}>{children}</Slides>;
  return look ? <Tag data-look={look}>{children}</Tag> : <Tag className={className}>{children}</Tag>;
}

/** A row that scrolls sideways: by touch, by keyboard, or with the two buttons. It never moves by itself. */
function Slides({ as: Tag, children }: { as: 'div' | 'ul'; children: React.ReactNode }) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const [can, setCan] = useState({ back: false, on: false });
  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const back = el.scrollLeft > 2;
    const on = el.scrollLeft < el.scrollWidth - el.clientWidth - 2;
    setCan((was) => (was.back === back && was.on === on ? was : { back, on }));
  }, []);
  // Also after the cards themselves change (a photo that loads, a card the owner adds).
  useEffect(() => {
    measure();
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [measure, children]);

  const move = (way: 1 | -1) => {
    const el = box.current;
    const card = el?.firstElementChild?.firstElementChild as HTMLElement | null | undefined;
    if (!el || !card) return;
    const step = card.offsetWidth + 12;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: way * Math.max(step, Math.floor(el.clientWidth / step) * step), behavior: calm ? 'auto' : 'smooth' });
  };
  const button = 'inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-secondary aria-disabled:cursor-default aria-disabled:opacity-40';
  const more = can.back || can.on;
  return (
    <>
      <div ref={box} onScroll={measure} role="region" aria-label={t('site.slides.label')} tabIndex={more ? 0 : undefined} data-look="slides"
        className="no-scrollbar relative -m-1 overflow-x-auto p-1 focus-visible:outline-2 focus-visible:outline-primary">
        <Tag>{children}</Tag>
      </div>
      {more && (
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" className={button} aria-disabled={!can.back} aria-label={t('site.slides.back')} onClick={() => move(-1)}><ChevronLeft className="h-5 w-5" aria-hidden="true" /></button>
          <button type="button" className={button} aria-disabled={!can.on} aria-label={t('site.slides.next')} onClick={() => move(1)}><ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
        </div>
      )}
    </>
  );
}
