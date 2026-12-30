'use client';
import React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { SitePage } from '@/lib/sitePages';

/**
 * The page links at the top of a website with several pages. Always in view,
 * never behind a menu button: hidden links are found far less often. On a small
 * screen they wrap to a second line. In Studio's preview (`onChoose`) they are buttons.
 */
export default function SiteNav({ pages, current, address, onChoose }: {
  pages: readonly SitePage[]; current: SitePage; address?: (page: SitePage) => string; onChoose?: (page: SitePage) => void;
}) {
  const { t } = useTranslation();
  if (pages.length < 2) return null;
  const look = (on: boolean) => `inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${on ? 'border-primary' : 'border-transparent'}`;
  return (
    <nav aria-label={t('site.pages.nav')} data-site-nav className="border-b border-border/50 bg-card px-2">
      <ul className="flex flex-wrap justify-center">
        {pages.map((page) => (
          <li key={page}>
            {onChoose ? (
              <button type="button" onClick={() => onChoose(page)} aria-current={page === current ? 'page' : undefined} className={look(page === current)}>{t(`site.pages.${page}`)}</button>
            ) : (
              <Link href={address!(page)} aria-current={page === current ? 'page' : undefined} className={look(page === current)}>{t(`site.pages.${page}`)}</Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
