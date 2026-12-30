'use client';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { baseKey } from '@/lib/sectionCopies';
import { SITE_PAGES, hasPageChoice, isSitePage, pageKey } from '@/lib/sitePages';

/** "Page" of a section in Studio: Home, or one of the named pages (Pro). */
function PageField({ secKey, page, onChange }: { secKey: string; page: unknown; onChange: (key: string, value: unknown) => void }) {
  const { t } = useTranslation();
  const on = useFeatureFlag('site-pages', true);
  if (!on || !hasPageChoice(baseKey(secKey))) return null;
  const id = `page-${secKey}`;
  return (
    <div className="border-t border-border/40 pt-3">
      <label htmlFor={id} className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        {t('builder.page.title')}{' '}
        <span className="rounded-full bg-brand-secondary-subtle px-2 py-0.5 text-[10px] font-bold text-brand-secondary">{t('billing.tier.pro')}</span>
      </label>
      <select id={id} value={isSitePage(page) ? page : ''} onChange={(e) => onChange(pageKey(secKey), e.target.value)}
        className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40">
        <option value="">{t('site.pages.home')}</option>
        {SITE_PAGES.map((p) => <option key={p} value={p}>{t(`site.pages.${p}`)}</option>)}
      </select>
    </div>
  );
}

/** Redrawn only when its own value changes, as the section's fields are. */
export default React.memo(PageField);
